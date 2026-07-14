const express = require('express');
const router  = express.Router();
const { Separation } = require('../models/Separation');
const Employee = require('../models/Employee');
const { Team } = require('../models/Projects');
const { protect, adminOnly } = require('../middleware/auth');

/* ── List all separations ──────────────────────────── */
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.stage)  q.stage  = req.query.stage;
    if (req.query.status) q.status = req.query.status;
    const data = await Separation.find(q).populate('employee','name employeeId department position profilePicture').populate('approvedBy','name').sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

/* ── Start a separation (resignation / termination) ─── */
router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const { employeeId, type, resignationDate, lastWorkingDate, reason } = req.body;
    if (!employeeId) return res.status(400).json({ success: false, message: 'Employee required.' });
    const existing = await Separation.findOne({ employee: employeeId, status: { $in: ['pending','in_progress'] } });
    if (existing) return res.status(400).json({ success: false, message: 'An active separation already exists for this employee.' });
    const s = await Separation.create({
      employee: employeeId, type: type || 'resignation',
      resignationDate: resignationDate ? new Date(resignationDate) : new Date(),
      lastWorkingDate: lastWorkingDate ? new Date(lastWorkingDate) : null,
      reason: reason || '', stage: 'resignation', status: 'pending'
    });
    await Employee.findByIdAndUpdate(employeeId, { employmentStatus: type === 'termination' ? 'terminated' : 'resigned' });
    await s.populate('employee','name employeeId department');
    res.status(201).json({ success: true, data: s, message: 'Separation process started.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

/* ── Approval stage ──────────────────────────────────── */
router.put('/:id/approve', protect, adminOnly, async (req, res) => {
  try {
    const { approvalNote, lastWorkingDate } = req.body;
    const s = await Separation.findById(req.params.id);
    if (!s) return res.status(404).json({ success: false, message: 'Not found.' });
    s.stage = 'approval';
    s.status = 'in_progress';
    s.approvedBy = req.user._id;
    s.approvedAt = new Date();
    s.approvalNote = approvalNote || '';
    if (lastWorkingDate) s.lastWorkingDate = new Date(lastWorkingDate);
    await s.save();
    res.json({ success: true, data: s, message: 'Resignation approved. Moving to clearance.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

/* ── Clearance stage ─────────────────────────────────── */
router.put('/:id/clearance', protect, adminOnly, async (req, res) => {
  try {
    const { itClearance, financeClearance, adminClearance, assetsReturned, notes } = req.body;
    const s = await Separation.findById(req.params.id);
    if (!s) return res.status(404).json({ success: false, message: 'Not found.' });
    s.clearance = {
      itClearance: !!itClearance, financeClearance: !!financeClearance,
      adminClearance: !!adminClearance, assetsReturned: !!assetsReturned,
      notes: notes || '', clearedAt: new Date(), clearedBy: req.user._id
    };
    const allCleared = itClearance && financeClearance && adminClearance && assetsReturned;
    if (allCleared) s.stage = 'clearance';
    await s.save();
    res.json({ success: true, data: s, message: allCleared ? 'Clearance complete. Moving to final settlement.' : 'Clearance saved (incomplete).' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

/* ── Final settlement stage ──────────────────────────── */
router.put('/:id/settlement', protect, adminOnly, async (req, res) => {
  try {
    const { pendingSalary, leaveEncashment, deductions, otherAdjustments, notes } = req.body;
    const s = await Separation.findById(req.params.id);
    if (!s) return res.status(404).json({ success: false, message: 'Not found.' });
    s.finalSettlement = {
      pendingSalary: Number(pendingSalary)||0, leaveEncashment: Number(leaveEncashment)||0,
      deductions: Number(deductions)||0, otherAdjustments: Number(otherAdjustments)||0,
      notes: notes || '', paidAt: new Date()
    };
    s.stage = 'final_settlement';
    await s.save();
    res.json({ success: true, data: s, message: `Final settlement recorded: PKR ${s.finalSettlement.totalAmount.toLocaleString()}` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

/* ── Exit stage — finalize, deactivate employee ──────── */
router.put('/:id/exit', protect, adminOnly, async (req, res) => {
  try {
    const s = await Separation.findById(req.params.id);
    if (!s) return res.status(404).json({ success: false, message: 'Not found.' });
    s.stage = 'exit';
    s.status = 'completed';
    s.exitDate = new Date();
    s.exitedBy = req.user._id;
    await s.save();

    await Employee.findByIdAndUpdate(s.employee, { isActive: false, employmentStatus: 'exited' });

    await s.populate('employee','name employeeId');
    res.json({ success: true, data: s, message: `${s.employee?.name} has exited the company.` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

/* ── Cancel separation ────────────────────────────────── */
router.put('/:id/cancel', protect, adminOnly, async (req, res) => {
  try {
    const s = await Separation.findById(req.params.id);
    if (!s) return res.status(404).json({ success: false, message: 'Not found.' });
    s.status = 'cancelled';
    await s.save();
    await Employee.findByIdAndUpdate(s.employee, { employmentStatus: 'active' });
    res.json({ success: true, data: s, message: 'Separation cancelled.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/:id', protect, adminOnly, async (req, res) => {
  try { await Separation.findByIdAndDelete(req.params.id); res.json({ success: true, message: 'Deleted.' }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

/* ── Others: Exit Employees & Exit Teams ─────────────── */
router.get('/exits/employees', protect, adminOnly, async (req, res) => {
  try {
    const employees = await Employee.find({ employmentStatus: 'exited' }).select('-password').sort({ updatedAt: -1 });
    const separations = await Separation.find({ employee: { $in: employees.map(e=>e._id) }, status: 'completed' }).sort({ exitDate: -1 });
    const sepMap = {};
    separations.forEach(s => { sepMap[s.employee.toString()] = s; });
    const out = employees.map(e => ({ employee: e, separation: sepMap[e._id.toString()] || null }));
    res.json({ success: true, data: out });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.get('/exits/teams', protect, adminOnly, async (req, res) => {
  try {
    const data = await Team.find({ status: 'exited' }).populate('teamLead','name employeeId').populate('members','name employeeId').sort({ exitedAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
