// employees.js
const express  = require('express');
const r1       = express.Router();
const Employee = require('../models/Employee');
const { protect, adminOnly } = require('../middleware/auth');
const { LeaveBalance, Leave, Attendance, Report, Payroll } = require('../models/Models');

r1.get('/', protect, adminOnly, async (req, res) => {
  try { const d = await Employee.find().select('-password').sort({ createdAt: -1 }); res.json({ success: true, data: d, count: d.length }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

r1.put('/:id/toggle', protect, adminOnly, async (req, res) => {
  try {
    const e = await Employee.findById(req.params.id);
    if (!e) return res.status(404).json({ success: false, message: 'Not found' });
    e.isActive = !e.isActive; await e.save({ validateBeforeSave: false });
    res.json({ success: true, message: `Employee ${e.isActive ? 'activated' : 'deactivated'}` });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

r1.put('/:id/salary', protect, adminOnly, async (req, res) => {
  try {
    const { salary } = req.body;
    if (salary === undefined || Number(salary) < 0) return res.status(400).json({ success: false, message: 'Invalid salary' });
    const e = await Employee.findByIdAndUpdate(req.params.id, { salary: Number(salary) }, { new: true }).select('-password');
    if (!e) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, data: e });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// Full employee profile edit (admin/hr)
r1.put('/:id/edit', protect, adminOnly, async (req, res) => {
  try {
    const {
      name, phone, department, position, salary, joinDate,
      cnic, dateOfBirth, gender, address,
      manager, employmentType,
      bankDetails, emergencyContact
    } = req.body;
    const update = {};
    if (name)       update.name       = name;
    if (phone)      update.phone      = phone;
    if (department) update.department = department;
    if (position)   update.position   = position;
    if (salary !== undefined) update.salary = Number(salary);
    if (joinDate)   update.joinDate   = new Date(joinDate);
    if (cnic !== undefined)        update.cnic = cnic;
    if (dateOfBirth)                update.dateOfBirth = new Date(dateOfBirth);
    if (gender !== undefined)      update.gender = gender;
    if (address !== undefined)     update.address = address;
    if (manager !== undefined)     update.manager = manager || null;
    if (employmentType !== undefined) update.employmentType = employmentType;
    if (bankDetails !== undefined) update.bankDetails = bankDetails;
    if (emergencyContact !== undefined) update.emergencyContact = emergencyContact;
    const e = await Employee.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: false }).select('-password');
    if (!e) return res.status(404).json({ success: false, message: 'Employee not found.' });
    res.json({ success: true, data: e, message: 'Employee updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Admin/HR: set an employee's profile picture
r1.put('/:id/picture', protect, adminOnly, async (req, res) => {
  try {
    const { image } = req.body;
    if (!image) return res.status(400).json({ success: false, message: 'Image data required.' });
    if (!/^data:image\/(png|jpe?g|webp|gif);base64,/.test(image))
      return res.status(400).json({ success: false, message: 'Invalid image format. Use PNG, JPG, WEBP or GIF.' });
    if (image.length > 1.5 * 1024 * 1024)
      return res.status(400).json({ success: false, message: 'Image too large. Please use a smaller picture.' });
    const e = await Employee.findByIdAndUpdate(req.params.id, { profilePicture: image }, { new: true }).select('-password');
    if (!e) return res.status(404).json({ success: false, message: 'Employee not found.' });
    res.json({ success: true, data: e, message: 'Profile picture updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Admin/HR: remove an employee's profile picture
r1.delete('/:id/picture', protect, adminOnly, async (req, res) => {
  try {
    const e = await Employee.findByIdAndUpdate(req.params.id, { profilePicture: '' }, { new: true }).select('-password');
    if (!e) return res.status(404).json({ success: false, message: 'Employee not found.' });
    res.json({ success: true, data: e, message: 'Profile picture removed.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Admin: delete employee permanently (and related records)
r1.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    const e = await Employee.findById(req.params.id);
    if (!e) return res.status(404).json({ success: false, message: 'Employee not found.' });

    await Promise.all([
      LeaveBalance.deleteOne({ employee: e._id }),
      Leave.deleteMany({ employee: e._id }),
      Attendance.deleteMany({ employee: e._id }),
      Report.deleteMany({ employee: e._id }),
      Payroll.deleteMany({ employee: e._id })
    ]);

    await Employee.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: `Employee ${e.name} deleted permanently.` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = r1;
