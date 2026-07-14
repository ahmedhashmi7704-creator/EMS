const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

const s = new mongoose.Schema({
  employeeId:    { type: String, unique: true },
  name:          { type: String, required: true, trim: true },
  email:         { type: String, required: true, unique: true, lowercase: true, trim: true },
  password:      { type: String, required: true, select: false },
  department:    { type: String, required: true, trim: true },
  position:      { type: String, required: true, trim: true },
  phone:         { type: String, trim: true },
  salary:        { type: Number, default: 0 },
  joinDate:      { type: Date, default: Date.now },
  isActive:      { type: Boolean, default: true },
  profilePicture:{ type: String, default: '' },
  // ── Personal information ──
  cnic:          { type: String, trim: true, default: '' },
  dateOfBirth:   { type: Date },
  gender:        { type: String, enum: ['male','female','other',''], default: '' },
  address:       { type: String, trim: true, default: '' },
  // ── Job information ──
  manager:       { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },
  employmentType:{ type: String, enum: ['full_time','part_time','contract','intern',''], default: 'full_time' },
  employmentStatus: { type: String, enum: ['active','resigned','terminated','exited'], default: 'active' },
  // ── Bank details ──
  bankDetails: {
    bankName:      { type: String, trim: true, default: '' },
    accountNumber: { type: String, trim: true, default: '' }
  },
  // ── Emergency contact ──
  emergencyContact: {
    name:     { type: String, trim: true, default: '' },
    phone:    { type: String, trim: true, default: '' },
    relation: { type: String, trim: true, default: '' }
  },
  lastLogin:     Date,
  loginAttempts: { type: Number, default: 0 },
  lockUntil:     Date
}, { timestamps: true });

s.pre('save', async function (next) {
  if (this.isNew && !this.employeeId) {
    const c = await mongoose.model('Employee').countDocuments();
    this.employeeId = `EMP${String(c + 1).padStart(4, '0')}`;
  }
  if (!this.isModified('password')) return next();
  const ok = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/.test(this.password);
  if (!ok) return next(new Error('Password needs 8+ chars, upper, lower, number & @$!%*?&'));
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
module.exports = mongoose.model('Employee', s);
