const express = require('express');
const router  = express.Router();
const { body, validationResult } = require('express-validator');
const { Leave, LeaveBalance, Holiday, LeaveEncashment, Expense, LeaveEncashmentRequest } = require('../models/Models');
const Employee = require('../models/Employee');
const { protect, adminOnly, employeeOnly } = require('../middleware/auth');

const LEAVE_TYPES = ['annual','sick','casual','paid','unpaid','other'];
const DEFAULT_LIMITS = { annual: 10, sick: 3, casual: 2, paid: 2, unpaid: 1, other: 2 };

async function getOrCreateBalance(employeeId) {
  let bal = await LeaveBalance.findOne({ employee: employeeId });
  if (!bal) bal = await LeaveBalance.create({ employee: employeeId });
  return bal;
}

class EncashmentError extends Error {
  constructor(message, status) { super(message); this.status = status || 400; }
}

// Validates requested items against a balance WITHOUT mutating/saving it.
// Used by the employee-facing request flow (deduction happens later, on admin approval).
function validateEncashmentItems(bal, items) {
  if (!Array.isArray(items) || items.length === 0)
    throw new EncashmentError('At least one leave category required.', 400);
  const checked = [];
  for (const item of items) {
    const { leaveType, leaveDays } = item;
    if (!LEAVE_TYPES.includes(leaveType) || !leaveDays || Number(leaveDays) <= 0) continue;
    if (!bal[leaveType]) continue;
    const remaining = bal[leaveType].total - bal[leaveType].used;
    if (Number(leaveDays) > remaining)
      throw new EncashmentError(`Only ${remaining} ${leaveType} leave(s) available for encashment.`, 400);
    checked.push({ leaveType, leaveDays: Number(leaveDays) });
  }
  if (checked.length === 0) throw new EncashmentError('No valid leave categories selected.', 400);
  return checked;
}

// Shared core: deducts balance, creates the LeaveEncashment record + linked Expense.
// Used by BOTH the admin-direct /encash route and the employee-request approval route,
// so the two flows can never drift out of sync.
async function processEncashment(employeeId, items, processedById, notes) {
  const emp = await Employee.findById(employeeId);
  if (!emp) throw new EncashmentError('Employee not found.', 404);

  const bal = await getOrCreateBalance(employeeId);
  const dailyRate = Math.round((emp.salary || 0) / 30);
  const finalItems = [];
  let totalAmount = 0;

  // Validate all items first (no mutation yet)
  for (const item of items) {
    const { leaveType, leaveDays } = item;
    if (!LEAVE_TYPES.includes(leaveType) || !leaveDays || Number(leaveDays) <= 0) continue;
    if (!bal[leaveType]) continue;
    const remaining = bal[leaveType].total - bal[leaveType].used;
    if (Number(leaveDays) > remaining)
      throw new EncashmentError(`Only ${remaining} ${leaveType} leave(s) available for encashment.`, 400);
  }

  // Apply deductions and build items
  for (const item of items) {
    const { leaveType, leaveDays } = item;
    if (!LEAVE_TYPES.includes(leaveType) || !leaveDays || Number(leaveDays) <= 0) continue;
    if (!bal[leaveType]) continue;
    const days   = Number(leaveDays);
    const amount = dailyRate * days;
    bal[leaveType].used     += days;
    bal[leaveType].encashed  = (bal[leaveType].encashed || 0) + days;
    finalItems.push({ leaveType, leaveDays: days, dailyRate, amount });
    totalAmount += amount;
  }

  if (finalItems.length === 0)
    throw new EncashmentError('No valid leave categories selected.', 400);

  await bal.save();

  const enc = await LeaveEncashment.create({
    employee: employeeId, year: bal.year, items: finalItems,
    totalAmount, processedBy: processedById, notes: notes || ''
  });

  const typeSummary = finalItems.map(i => `${i.leaveDays} ${i.leaveType}`).join(', ');
  const expense = await Expense.create({
    title:       `Leave Encashment — ${emp.name} (${typeSummary})`,
    amount:      totalAmount,
    category:    'salary',
    date:        new Date(),
    description: `Leave encashment. Daily rate: PKR ${dailyRate}`,
    addedBy:     processedById,
    isAutoSalary: true,
    encashmentRef: enc._id
  });
  enc.expenseRef = expense._id;
  await enc.save();

  await enc.populate('employee','name employeeId department');
  return { enc, totalAmount, dailyRate, finalItems };
}

// ── Employee: Apply leave ─────────────────────────────
router.post('/request', protect, employeeOnly, [
  body('leaveType').isIn(LEAVE_TYPES),
  body('startDate').isISO8601(),
  body('endDate').isISO8601(),
  body('reason').trim().isLength({ min: 10, max: 500 })
], async (req, res) => {
  try {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(400).json({ success: false, message: errs.array()[0].msg });
    const { leaveType, startDate, endDate, reason } = req.body;
    const s = new Date(startDate), e = new Date(endDate);
    if (s > e) return res.status(400).json({ success: false, message: 'End must be after start.' });
    const totalDays = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
    const overlap = await Leave.findOne({ employee: req.user._id, status: { $in: ['pending','approved'] }, startDate: { $lte: e }, endDate: { $gte: s } });
    if (overlap) return res.status(400).json({ success: false, message: 'Overlapping leave exists.' });

    const bal = await getOrCreateBalance(req.user._id);
    const key = leaveType;
    if (bal[key]) {
      const remaining = bal[key].total - bal[key].used;
      if (totalDays > remaining) return res.status(400).json({ success: false, message: `Only ${remaining} ${leaveType} leave(s) remaining.` });
    }

    const leave = await Leave.create({ employee: req.user._id, leaveType, startDate: s, endDate: e, reason });
    res.status(201).json({ success: true, data: leave, message: 'Leave request submitted!' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Employee: My leaves ───────────────────────────────
router.get('/my', protect, employeeOnly, async (req, res) => {
  try {
    const data    = await Leave.find({ employee: req.user._id }).populate('reviewedBy','name role').sort({ createdAt: -1 });
    const balance = await getOrCreateBalance(req.user._id);
    res.json({ success: true, data, balance });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Employee: Cancel leave ────────────────────────────
router.delete('/:id/cancel', protect, employeeOnly, async (req, res) => {
  try {
    const l = await Leave.findOne({ _id: req.params.id, employee: req.user._id });
    if (!l) return res.status(404).json({ success: false, message: 'Not found' });
    if (l.status !== 'pending') return res.status(400).json({ success: false, message: 'Only pending leaves can be cancelled.' });
    l.status = 'cancelled'; await l.save();
    res.json({ success: true, message: 'Cancelled.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Admin: All leaves ─────────────────────────────────
router.get('/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.status) q.status = req.query.status;
    if (req.query.employeeId) q.employee = req.query.employeeId;
    const data = await Leave.find(q).populate('employee','name employeeId department').populate('reviewedBy','name role').sort({ createdAt: -1 });
    res.json({ success: true, data, count: data.length });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Admin: Review leave (approve/reject) ──────────────
router.put('/:id/review', protect, adminOnly, async (req, res) => {
  try {
    const l = await Leave.findById(req.params.id);
    if (!l) return res.status(404).json({ success: false, message: 'Not found' });
    if (l.status !== 'pending') return res.status(400).json({ success: false, message: 'Already reviewed.' });
    if (req.body.status === 'approved') {
      const bal = await getOrCreateBalance(l.employee);
      const key = l.leaveType;
      if (bal[key]) {
        const remaining = bal[key].total - bal[key].used;
        if (l.totalDays > remaining) return res.status(400).json({ success: false, message: `Insufficient ${l.leaveType} balance.` });
        bal[key].used += l.totalDays;
        await bal.save();
      }
    }
    l.status = req.body.status; l.reviewedBy = req.user._id;
    l.reviewNote = req.body.reviewNote || ''; l.reviewedAt = new Date();
    await l.save();
    res.json({ success: true, data: l, message: `Leave ${req.body.status}.` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Admin: Assign leave manually ─────────────────────
router.post('/assign', protect, adminOnly, async (req, res) => {
  try {
    const { employeeId, leaveType, startDate, endDate, reason, status } = req.body;
    if (!employeeId || !leaveType || !startDate || !endDate)
      return res.status(400).json({ success: false, message: 'All fields required.' });
    const s = new Date(startDate), e = new Date(endDate);
    const totalDays = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
    const finalStatus = status || 'approved';
    if (finalStatus === 'approved') {
      const bal = await getOrCreateBalance(employeeId);
      const key = leaveType;
      if (bal[key]) { bal[key].used += totalDays; await bal.save(); }
    }
    const leave = await Leave.create({
      employee: employeeId, leaveType, startDate: s, endDate: e,
      reason: reason || 'Assigned by admin', status: finalStatus,
      reviewedBy: req.user._id, reviewedAt: new Date()
    });
    await leave.populate('employee','name employeeId department');
    res.status(201).json({ success: true, data: leave, message: 'Leave assigned.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Admin: Edit leave ─────────────────────────────────
router.put('/:id/edit', protect, adminOnly, async (req, res) => {
  try {
    const { leaveType, startDate, endDate, reason, status } = req.body;
    const l = await Leave.findById(req.params.id);
    if (!l) return res.status(404).json({ success: false, message: 'Not found' });
    if (leaveType) l.leaveType = leaveType;
    if (startDate) l.startDate = new Date(startDate);
    if (endDate)   l.endDate   = new Date(endDate);
    if (reason)    l.reason    = reason;
    if (status)    l.status    = status;
    if (l.startDate && l.endDate)
      l.totalDays = Math.round((l.endDate - l.startDate) / (1000*60*60*24)) + 1;
    await l.save();
    res.json({ success: true, data: l, message: 'Leave updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Admin: Delete leave ───────────────────────────────
router.delete('/:id/delete', protect, adminOnly, async (req, res) => {
  try {
    await Leave.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Leave deleted.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Admin: All leave balances ─────────────────────────
router.get('/balances', protect, adminOnly, async (req, res) => {
  try {
    const bals = await LeaveBalance.find().populate('employee','name employeeId department');
    res.json({ success: true, data: bals });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Admin: Adjust leave balance (any type) ────────────
router.put('/balance/:employeeId', protect, adminOnly, async (req, res) => {
  try {
    const bal = await getOrCreateBalance(req.params.employeeId);
    LEAVE_TYPES.forEach(type => {
      if (req.body[type] !== undefined && bal[type]) {
        bal[type].total = Number(req.body[type]);
      }
    });
    await bal.save();
    res.json({ success: true, data: bal, message: 'Balance updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Admin: Annual renewal — saves history, resets current year ──
router.post('/renew', protect, adminOnly, async (req, res) => {
  try {
    const { employeeId } = req.body;
    const bal = await getOrCreateBalance(employeeId);
    const currentYear = new Date().getFullYear();
    bal.history = bal.history || [];
    const existingHistory = bal.history.find(h => h.year === bal.year);
    if (!existingHistory) {
      const histEntry = { year: bal.year, renewedAt: new Date(), renewedBy: req.user._id };
      LEAVE_TYPES.forEach(type => {
        histEntry[type] = { total: bal[type].total, used: bal[type].used, encashed: bal[type].encashed || 0 };
      });
      bal.history.push(histEntry);
    }
    // Reset for new year using default limits
    bal.year = currentYear;
    LEAVE_TYPES.forEach(type => {
      bal[type] = { total: DEFAULT_LIMITS[type], used: 0, encashed: 0 };
    });
    bal.markModified('history');
    await bal.save();
    res.json({ success: true, data: bal, message: `Leaves renewed for ${currentYear}. Previous year saved to history.` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Admin: Leave encashment — multiple categories at once ──
router.post('/encash', protect, adminOnly, async (req, res) => {
  try {
    const { employeeId, items, notes } = req.body;
    // items: [{ leaveType, leaveDays }, ...]
    if (!employeeId || !Array.isArray(items) || items.length === 0)
      return res.status(400).json({ success: false, message: 'Employee and at least one leave category required.' });

    const result = await processEncashment(employeeId, items, req.user._id, notes);
    res.status(201).json({
      success: true, data: result.enc, totalAmount: result.totalAmount, dailyRate: result.dailyRate,
      message: `Encashed ${result.finalItems.length} category(ies) = PKR ${result.totalAmount.toLocaleString()}`
    });
  } catch (err) { res.status(err.status || 500).json({ success: false, message: err.message }); }
});

// ══════════════════════════════════════════════════════
// Employee: Leave Encashment REQUEST flow
// Employee asks to encash leave; admin reviews and, on approval,
// it's processed through the exact same processEncashment() logic
// used by the admin-direct /encash route above.
// ══════════════════════════════════════════════════════

// Employee: submit a new encashment request
router.post('/encash-request', protect, employeeOnly, async (req, res) => {
  try {
    const { items, reason } = req.body;
    if (!reason || !reason.trim()) return res.status(400).json({ success: false, message: 'Reason is required.' });

    const existing = await LeaveEncashmentRequest.findOne({ employee: req.user._id, status: 'pending' });
    if (existing) return res.status(400).json({ success: false, message: 'You already have a pending leave encashment request.' });

    const bal = await getOrCreateBalance(req.user._id);
    const checked = validateEncashmentItems(bal, items);

    const r = await LeaveEncashmentRequest.create({ employee: req.user._id, items: checked, reason: reason.trim() });
    res.status(201).json({ success: true, data: r, message: 'Leave encashment request submitted!' });
  } catch (err) { res.status(err.status || 500).json({ success: false, message: err.message }); }
});

// Employee: view own encashment requests
router.get('/encash-request/my', protect, employeeOnly, async (req, res) => {
  try {
    const data = await LeaveEncashmentRequest.find({ employee: req.user._id })
      .populate('reviewedBy', 'name role').populate('encashment').sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Employee: cancel a pending encashment request
router.delete('/encash-request/:id/cancel', protect, employeeOnly, async (req, res) => {
  try {
    const r = await LeaveEncashmentRequest.findOne({ _id: req.params.id, employee: req.user._id });
    if (!r) return res.status(404).json({ success: false, message: 'Not found' });
    if (r.status !== 'pending') return res.status(400).json({ success: false, message: 'Only pending requests can be cancelled.' });
    await LeaveEncashmentRequest.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Request cancelled.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Admin: view all encashment requests (optional ?status= filter)
router.get('/encash-request/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.status) q.status = req.query.status;
    const data = await LeaveEncashmentRequest.find(q)
      .populate('employee', 'name employeeId department salary')
      .populate('reviewedBy', 'name role').sort({ createdAt: -1 });
    res.json({ success: true, data, count: data.length });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Admin: review (approve/reject) an encashment request.
// Approval routes through processEncashment() — same balance-deduction + Expense logic as /encash.
router.put('/encash-request/:id/review', protect, adminOnly, async (req, res) => {
  try {
    const r = await LeaveEncashmentRequest.findById(req.params.id);
    if (!r) return res.status(404).json({ success: false, message: 'Not found' });
    if (r.status !== 'pending') return res.status(400).json({ success: false, message: 'Already reviewed.' });

    if (req.body.status === 'approved') {
      const result = await processEncashment(r.employee, r.items, req.user._id, `Approved request: ${r.reason}`);
      r.encashment = result.enc._id;
    }

    r.status = req.body.status; r.reviewedBy = req.user._id;
    r.reviewNote = req.body.reviewNote || ''; r.reviewedAt = new Date();
    await r.save();
    await r.populate('employee', 'name employeeId department');
    res.json({ success: true, data: r, message: `Leave encashment request ${req.body.status}.` });
  } catch (err) { res.status(err.status || 500).json({ success: false, message: err.message }); }
});

// ── Admin: Encashment history ─────────────────────────
router.get('/encashments', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.employeeId) q.employee = req.query.employeeId;
    const data = await LeaveEncashment.find(q).populate('employee','name employeeId department').populate('processedBy','name').sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Admin: Edit encashment (adjusts balances and linked expense) ──
router.put('/encashments/:id/edit', protect, adminOnly, async (req, res) => {
  try {
    const { items, notes } = req.body;
    const enc = await LeaveEncashment.findById(req.params.id);
    if (!enc) return res.status(404).json({ success: false, message: 'Encashment not found.' });

    const emp = await Employee.findById(enc.employee);
    const bal = await getOrCreateBalance(enc.employee);
    const dailyRate = Math.round((emp.salary || 0) / 30);

    // Revert old items from balance
    enc.items.forEach(old => {
      if (bal[old.leaveType]) {
        bal[old.leaveType].used     = Math.max(0, bal[old.leaveType].used - old.leaveDays);
        bal[old.leaveType].encashed = Math.max(0, (bal[old.leaveType].encashed || 0) - old.leaveDays);
      }
    });

    if (Array.isArray(items) && items.length > 0) {
      // Validate new items against the now-reverted balance
      for (const item of items) {
        const { leaveType, leaveDays } = item;
        if (!LEAVE_TYPES.includes(leaveType) || !leaveDays || Number(leaveDays) <= 0) continue;
        if (!bal[leaveType]) continue;
        const remaining = bal[leaveType].total - bal[leaveType].used;
        if (Number(leaveDays) > remaining) {
          // restore original before erroring out
          enc.items.forEach(old => {
            if (bal[old.leaveType]) {
              bal[old.leaveType].used     += old.leaveDays;
              bal[old.leaveType].encashed  = (bal[old.leaveType].encashed || 0) + old.leaveDays;
            }
          });
          await bal.save();
          return res.status(400).json({ success: false, message: `Only ${remaining} ${leaveType} leave(s) available.` });
        }
      }

      // Apply new items
      const newItems = [];
      let totalAmount = 0;
      items.forEach(item => {
        const { leaveType, leaveDays } = item;
        if (!LEAVE_TYPES.includes(leaveType) || !leaveDays || Number(leaveDays) <= 0) return;
        if (!bal[leaveType]) return;
        const days   = Number(leaveDays);
        const amount = dailyRate * days;
        bal[leaveType].used     += days;
        bal[leaveType].encashed  = (bal[leaveType].encashed || 0) + days;
        newItems.push({ leaveType, leaveDays: days, dailyRate, amount });
        totalAmount += amount;
      });

      enc.items       = newItems;
      enc.totalAmount = totalAmount;
      enc.dailyRate   = dailyRate;

      // Update linked expense
      if (enc.expenseRef) {
        const typeSummary = newItems.map(i => `${i.leaveDays} ${i.leaveType}`).join(', ');
        await Expense.findByIdAndUpdate(enc.expenseRef, {
          title: `Leave Encashment — ${emp.name} (${typeSummary})`,
          amount: totalAmount,
          description: `Leave encashment. Daily rate: PKR ${dailyRate}`
        });
      }
    }

    if (notes !== undefined) enc.notes = notes;
    await bal.save();
    await enc.save();
    await enc.populate('employee','name employeeId department');
    res.json({ success: true, data: enc, message: 'Encashment updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Admin: Delete encashment (reverts balances + removes expense) ──
router.delete('/encashments/:id', protect, adminOnly, async (req, res) => {
  try {
    const enc = await LeaveEncashment.findById(req.params.id);
    if (!enc) return res.status(404).json({ success: false, message: 'Not found.' });

    const bal = await getOrCreateBalance(enc.employee);
    enc.items.forEach(item => {
      if (bal[item.leaveType]) {
        bal[item.leaveType].used     = Math.max(0, bal[item.leaveType].used - item.leaveDays);
        bal[item.leaveType].encashed = Math.max(0, (bal[item.leaveType].encashed || 0) - item.leaveDays);
      }
    });
    await bal.save();

    if (enc.expenseRef) await Expense.findByIdAndDelete(enc.expenseRef);
    await LeaveEncashment.findByIdAndDelete(req.params.id);

    res.json({ success: true, message: 'Encashment deleted and balances reverted.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Holidays ──────────────────────────────────────────
router.get('/holidays', protect, async (req, res) => {
  try {
    const y    = req.query.year || new Date().getFullYear();
    const data = await Holiday.find({ date: { $gte: new Date(y, 0, 1), $lte: new Date(y, 11, 31) } }).sort({ date: 1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/holidays', protect, adminOnly, async (req, res) => {
  try {
    const { name, date, type, description } = req.body;
    if (!name || !date) return res.status(400).json({ success: false, message: 'Name and date required.' });
    const h = await Holiday.create({ name, date: new Date(date), type: type || 'public', description, createdBy: req.user._id });
    res.status(201).json({ success: true, data: h, message: 'Holiday added.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/holidays/:id', protect, adminOnly, async (req, res) => {
  try { await Holiday.findByIdAndDelete(req.params.id); res.json({ success: true, message: 'Holiday removed.' }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
