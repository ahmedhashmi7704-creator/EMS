const express  = require('express');
const router   = express.Router();
const jwt      = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const Admin    = require('../models/Admin');
const Employee = require('../models/Employee');
const { protect, superAdmin } = require('../middleware/auth');

const genToken = (id, userType) => jwt.sign({ id, userType }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE });
const emailFree = async (email) => { const [a,e] = await Promise.all([Admin.findOne({email}), Employee.findOne({email})]); return !a && !e; };

// ── Single Login for Everyone ──────────────────────────
router.post('/login', [
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').notEmpty().withMessage('Password required')
], async (req, res) => {
  try {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(400).json({ success: false, message: errs.array()[0].msg });
    const { email, password } = req.body;

    // Check admin first
    const admin = await Admin.findOne({ email }).select('+password +loginAttempts +lockUntil');
    if (admin) {
      if (admin.isLocked()) return res.status(423).json({ success: false, message: 'Account locked 2 hrs (too many failed attempts).' });
      if (!(await admin.comparePassword(password))) { await admin.incAttempts(); return res.status(401).json({ success: false, message: 'Invalid email or password.' }); }
      if (!admin.isActive) return res.status(403).json({ success: false, message: 'Account deactivated.' });
      await Admin.findByIdAndUpdate(admin._id, { $set: { loginAttempts: 0, lastLogin: new Date() }, $unset: { lockUntil: 1 } });
      return res.json({ success: true, token: genToken(admin._id, 'admin'), user: { id: admin._id, name: admin.name, email: admin.email, role: admin.role }, userType: 'admin' });
    }

    // Check employee
    const emp = await Employee.findOne({ email }).select('+password +loginAttempts +lockUntil');
    if (emp) {
      if (emp.isLocked()) return res.status(423).json({ success: false, message: 'Account locked 2 hrs.' });
      if (!(await emp.comparePassword(password))) { await emp.incAttempts(); return res.status(401).json({ success: false, message: 'Invalid email or password.' }); }
      if (!emp.isActive) return res.status(403).json({ success: false, message: 'Account deactivated. Contact HR.' });
      await Employee.findByIdAndUpdate(emp._id, { $set: { loginAttempts: 0, lastLogin: new Date() }, $unset: { lockUntil: 1 } });
      return res.json({ success: true, token: genToken(emp._id, 'employee'), user: { id: emp._id, employeeId: emp.employeeId, name: emp.name, email: emp.email, department: emp.department, position: emp.position }, userType: 'employee' });
    }

    return res.status(401).json({ success: false, message: 'Invalid email or password.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Employee Register ─────────────────────────────────
router.post('/register', [
  body('name').trim().isLength({ min: 2 }).withMessage('Name required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/).withMessage('8+ chars, upper, lower, number & symbol'),
  body('department').trim().notEmpty().withMessage('Department required'),
  body('position').trim().notEmpty().withMessage('Position required')
], async (req, res) => {
  try {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(400).json({ success: false, message: errs.array()[0].msg });
    const { name, email, password, department, position, phone } = req.body;
    if (!(await emailFree(email))) return res.status(400).json({ success: false, message: 'Email already registered.' });
    const emp = await Employee.create({ name, email, password, department, position, phone });
    return res.status(201).json({ success: true, message: 'Account created! You can now log in.', token: genToken(emp._id, 'employee'), user: { id: emp._id, employeeId: emp.employeeId, name: emp.name, email: emp.email, department: emp.department, position: emp.position }, userType: 'employee' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Get Me ────────────────────────────────────────────
router.get('/me', protect, (req, res) => res.json({ success: true, user: req.user, userType: req.userType }));

// ── Upload / Update My Profile Picture ────────────────
// Accepts a base64 data URL (image). Uses a larger body limit just for this route.
router.put('/profile-picture', protect, async (req, res) => {
  try {
    const { image } = req.body;
    if (!image) return res.status(400).json({ success: false, message: 'Image data required.' });
    if (!/^data:image\/(png|jpe?g|webp|gif);base64,/.test(image))
      return res.status(400).json({ success: false, message: 'Invalid image format. Use PNG, JPG, WEBP or GIF.' });
    if (image.length > 1.5 * 1024 * 1024)
      return res.status(400).json({ success: false, message: 'Image too large. Please use a smaller picture.' });

    const Model = req.userType === 'admin' ? Admin : Employee;
    const updated = await Model.findByIdAndUpdate(req.user._id, { profilePicture: image }, { new: true }).select('-password');
    res.json({ success: true, data: { profilePicture: updated.profilePicture }, message: 'Profile picture updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Remove My Profile Picture ─────────────────────────
router.delete('/profile-picture', protect, async (req, res) => {
  try {
    const Model = req.userType === 'admin' ? Admin : Employee;
    await Model.findByIdAndUpdate(req.user._id, { profilePicture: '' });
    res.json({ success: true, message: 'Profile picture removed.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Create Admin (super_admin only) ──────────────────
router.post('/create-admin', protect, superAdmin, [
  body('name').trim().isLength({ min: 2 }).withMessage('Name required'),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/).withMessage('8+ chars with symbol'),
  body('role').isIn(['admin', 'hr_head']).withMessage('Role must be admin or hr_head')
], async (req, res) => {
  try {
    const errs = validationResult(req);
    if (!errs.isEmpty()) return res.status(400).json({ success: false, message: errs.array()[0].msg });
    const { name, email, password, role, phone } = req.body;
    if (!(await emailFree(email))) return res.status(400).json({ success: false, message: 'Email already in use.' });
    const a = await Admin.create({ name, email, password, role, phone });
    res.status(201).json({ success: true, message: `${role} created`, user: { id: a._id, name: a.name, email: a.email, role: a.role } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── List Admins ───────────────────────────────────────
router.get('/admins', protect, superAdmin, async (req, res) => {
  try { const data = await Admin.find().select('-password').sort({ createdAt: -1 }); res.json({ success: true, data }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Toggle Admin ──────────────────────────────────────
router.put('/admins/:id/toggle', protect, superAdmin, async (req, res) => {
  try {
    const a = await Admin.findById(req.params.id);
    if (!a) return res.status(404).json({ success: false, message: 'Not found' });
    if (a._id.toString() === req.user._id.toString()) return res.status(400).json({ success: false, message: 'Cannot deactivate yourself' });
    a.isActive = !a.isActive; await a.save({ validateBeforeSave: false });
    res.json({ success: true, message: `${a.isActive ? 'Activated' : 'Deactivated'}` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Change Password (self) ────────────────────────────
router.put('/change-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) return res.status(400).json({ success: false, message: 'Both passwords required.' });
    if (newPassword.length < 6) return res.status(400).json({ success: false, message: 'New password must be at least 6 characters.' });
    const Model = req.userType === 'employee' ? Employee : Admin;
    const user  = await Model.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ success: false, message: 'User not found.' });
    const ok = await user.comparePassword(currentPassword);
    if (!ok) return res.status(401).json({ success: false, message: 'Current password is incorrect.' });
    user.password = newPassword;
    await user.save();
    res.json({ success: true, message: 'Password changed successfully.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Update own profile info ───────────────────────────
router.put('/me', protect, async (req, res) => {
  try {
    const Model   = req.userType === 'employee' ? Employee : Admin;
    const allowed = ['name', 'phone', 'address', 'gender', 'dateOfBirth', 'cnic', 'bankDetails', 'emergencyContact'];
    const update  = {};
    allowed.forEach(k => { if (req.body[k] !== undefined) update[k] = req.body[k]; });
    const updated = await Model.findByIdAndUpdate(req.user._id, update, { new: true, runValidators: false }).select('-password');
    res.json({ success: true, data: updated, message: 'Profile updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
