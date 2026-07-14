const express = require('express');
const router  = express.Router();
const { OfficeTiming, EmployeeTiming } = require('../models/Models');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/', protect, async (req, res) => {
  try { const data = await OfficeTiming.find().sort({ createdAt: -1 }); res.json({ success: true, data }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/', protect, adminOnly, async (req, res) => {
  try {
    const { name, startTime, endTime, halfDayAfter, isDefault } = req.body;
    if (!name || !startTime || !endTime) return res.status(400).json({ success: false, message: 'Name, start and end time required.' });
    if (isDefault) await OfficeTiming.updateMany({}, { isDefault: false });
    const t = await OfficeTiming.create({ name, startTime, endTime, halfDayAfter: halfDayAfter || '11:00', isDefault: isDefault || false, createdBy: req.user._id });
    res.status(201).json({ success: true, data: t, message: 'Timing created.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const { name, startTime, endTime, halfDayAfter, isDefault } = req.body;
    if (isDefault) await OfficeTiming.updateMany({ _id: { $ne: req.params.id } }, { isDefault: false });
    const t = await OfficeTiming.findByIdAndUpdate(req.params.id, { name, startTime, endTime, halfDayAfter, isDefault }, { new: true });
    res.json({ success: true, data: t, message: 'Timing updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/:id', protect, adminOnly, async (req, res) => {
  try { await OfficeTiming.findByIdAndDelete(req.params.id); res.json({ success: true, message: 'Timing deleted.' }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.get('/employee-overrides', protect, adminOnly, async (req, res) => {
  try {
    const data = await EmployeeTiming.find().populate('employee','name employeeId department').populate('timing','name startTime endTime');
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/employee/:employeeId', protect, adminOnly, async (req, res) => {
  try {
    const { timingId, customStart, customEnd, notes } = req.body;
    const update = { updatedBy: req.user._id, notes: notes || '' };
    if (timingId)    update.timing      = timingId;
    if (customStart) update.customStart = customStart;
    if (customEnd)   update.customEnd   = customEnd;
    const t = await EmployeeTiming.findOneAndUpdate({ employee: req.params.employeeId }, update, { upsert: true, new: true }).populate('timing','name startTime endTime');
    res.json({ success: true, data: t, message: 'Employee timing updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
