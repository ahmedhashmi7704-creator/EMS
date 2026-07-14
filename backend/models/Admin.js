const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const s = new mongoose.Schema({
  name:          { type: String, required: true, trim: true },
  email:         { type: String, required: true, unique: true, lowercase: true, trim: true },
  password:      { type: String, required: true, select: false },
  role:          { type: String, enum: ['super_admin', 'admin', 'hr_head'], required: true },
  phone:         { type: String, trim: true },
  isActive:      { type: Boolean, default: true },
  profilePicture:{ type: String, default: '' },
  lastLogin:     Date,
  loginAttempts: { type: Number, default: 0 },
  lockUntil:     Date
}, { timestamps: true });

s.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const ok = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(this.password);
  if (!ok) return next(new Error('Password needs 8+ chars, upper, lower, number & special char'));
  this.password = await bcrypt.hash(this.password, 12);
  next();
});
s.methods.comparePassword = async function (c) { return bcrypt.compare(c, this.password); };
s.methods.isLocked = function () { return !!(this.lockUntil && this.lockUntil > Date.now()); };
s.methods.incAttempts = async function () {
  if (this.lockUntil && this.lockUntil < Date.now())
    return this.updateOne({ $set: { loginAttempts: 1 }, $unset: { lockUntil: 1 } });
  const u = { $inc: { loginAttempts: 1 } };
  if (this.loginAttempts + 1 >= 5) u.$set = { lockUntil: Date.now() + 2 * 60 * 60 * 1000 };
  return this.updateOne(u);
};
module.exports = mongoose.model('Admin', s);
