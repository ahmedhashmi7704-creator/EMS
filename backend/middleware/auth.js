const jwt      = require('jsonwebtoken');
const Admin    = require('../models/Admin');
const Employee = require('../models/Employee');

const protect = async (req, res, next) => {
  try {
    const h = req.headers.authorization;
    if (!h?.startsWith('Bearer ')) return res.status(401).json({ success: false, message: 'Not authorised.' });
    let decoded;
    try { decoded = jwt.verify(h.split(' ')[1], process.env.JWT_SECRET); }
    catch (e) { return res.status(401).json({ success: false, message: e.name === 'TokenExpiredError' ? 'Session expired.' : 'Invalid token.' }); }
    if (decoded.userType === 'admin') {
      const a = await Admin.findById(decoded.id);
      if (!a || !a.isActive) return res.status(401).json({ success: false, message: 'Account not found.' });
      req.user = a; req.userType = 'admin';
    } else {
      const e = await Employee.findById(decoded.id);
      if (!e || !e.isActive) return res.status(401).json({ success: false, message: 'Account not found.' });
      req.user = e; req.userType = 'employee';
    }
    next();
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
};

const adminOnly    = (req, res, next) => req.userType === 'admin'    ? next() : res.status(403).json({ success: false, message: 'Admin only.' });
const superAdmin   = (req, res, next) => (req.userType === 'admin' && req.user.role === 'super_admin') ? next() : res.status(403).json({ success: false, message: 'Super Admin only.' });
const employeeOnly = (req, res, next) => req.userType === 'employee' ? next() : res.status(403).json({ success: false, message: 'Employee only.' });

module.exports = { protect, adminOnly, superAdmin, employeeOnly };
