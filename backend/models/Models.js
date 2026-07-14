const mongoose = require('mongoose');

/* ── Attendance ─────────────────────────────────────── */
// const attSchema = new mongoose.Schema({
//   employee:    { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
//   date:        { type: Date, required: true },
//   checkIn:     Date, checkOut: Date,
//   status:      { type: String, enum: ['present','absent','late','half_day','on_leave'], default: 'present' },
//   hoursWorked: { type: Number, default: 0 }
// }, { timestamps: true });
// attSchema.index({ employee: 1, date: 1 }, { unique: true });
// attSchema.pre('save', function (next) {
//   if (this.checkIn && this.checkOut)
//     this.hoursWorked = Math.round((this.checkOut - this.checkIn) / 36000) / 100;
//   next();
// });
// const Attendance = mongoose.model('Attendance', attSchema);

// /* ── Attendance Correction Request ───────────────────── */
// // Employee asks HR/Admin to add or fix a check-in/check-out for a given date
// const attReqSchema = new mongoose.Schema({
//   employee:   { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
//   date:       { type: Date, required: true },
//   checkIn:    { type: String, default: '' },  // 'HH:MM' as entered by the employee
//   checkOut:   { type: String, default: '' },  // 'HH:MM' as entered by the employee
//   reason:     { type: String, required: true, maxlength: 500 },
//   status:     { type: String, enum: ['pending','approved','rejected'], default: 'pending' },
//   reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
//   reviewNote: { type: String, maxlength: 300 },
//   reviewedAt: Date
// }, { timestamps: true });
// const AttendanceRequest = mongoose.model('AttendanceRequest', attReqSchema);


const attSchema = new mongoose.Schema({
  employee:         { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  date:             { type: Date, required: true },
  checkIn:          Date, checkOut: Date,
  status:           { type: String, enum: ['present','absent','late','half_day','on_leave'], default: 'present' },
  hoursWorked:      { type: Number, default: 0 },
  fromRequest:      { type: mongoose.Schema.Types.ObjectId, ref: 'AttendanceRequest', default: null },
  lockedByRequest:  { type: Boolean, default: false }   // true = attendance was set by an approved request; employee cannot self-mark
}, { timestamps: true });
attSchema.index({ employee: 1, date: 1 }, { unique: true });
attSchema.pre('save', function (next) {
  if (this.checkIn && this.checkOut)
    this.hoursWorked = Math.round((this.checkOut - this.checkIn) / 36000) / 100;
  next();
});
const Attendance = mongoose.model('Attendance', attSchema);

/* ── Attendance Correction Request ───────────────────── */
// Employee asks HR/Admin to add or fix a check-in/check-out for a given date
const attReqSchema = new mongoose.Schema({
  employee:   { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  date:       { type: Date, required: true },
  checkIn:    { type: String, default: '' },  // 'HH:MM' as entered by the employee
  checkOut:   { type: String, default: '' },  // 'HH:MM' as entered by the employee
  reason:     { type: String, required: true, maxlength: 500 },
  status:     { type: String, enum: ['pending','approved','rejected'], default: 'pending' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  reviewNote: { type: String, maxlength: 300 },
  reviewedAt: Date
}, { timestamps: true });
const AttendanceRequest = mongoose.model('AttendanceRequest', attReqSchema);

/* ── Leave ──────────────────────────────────────────── */
const leaveSchema = new mongoose.Schema({
  employee:   { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  leaveType:  { type: String, enum: ['annual','sick','casual','paid','unpaid','other'], required: true },
  startDate:  { type: Date, required: true },
  endDate:    { type: Date, required: true },
  totalDays:  Number,
  reason:     { type: String, required: true, maxlength: 500 },
  status:     { type: String, enum: ['pending','approved','rejected','cancelled'], default: 'pending' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  reviewNote: { type: String, maxlength: 300 },
  reviewedAt: Date
}, { timestamps: true });
leaveSchema.pre('save', function (next) {
  if (this.startDate && this.endDate)
    this.totalDays = Math.round((this.endDate - this.startDate) / (1000 * 60 * 60 * 24)) + 1;
  next();
});
const Leave = mongoose.model('Leave', leaveSchema);

/* ── Payroll ─────────────────────────────────────────── */
const paySchema = new mongoose.Schema({
  employee:        { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  month:           { type: Number, required: true, min: 1, max: 12 },
  year:            { type: Number, required: true },
  basicSalary:     { type: Number, default: 0 },
  allowances:      { housing:{type:Number,default:0}, transport:{type:Number,default:0}, medical:{type:Number,default:0}, other:{type:Number,default:0} },
  deductions:      { tax:{type:Number,default:0}, insurance:{type:Number,default:0}, loan:{type:Number,default:0}, other:{type:Number,default:0} },
  overtime:        { hours:{type:Number,default:0}, amount:{type:Number,default:0} },
  totalAllowances: { type: Number, default: 0 },
  totalDeductions: { type: Number, default: 0 },
  grossSalary:     { type: Number, default: 0 },
  netSalary:       { type: Number, default: 0 },
  status:          { type: String, enum: ['draft','processed','paid'], default: 'draft' },
  paidAt: Date,
  generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  notes: String
}, { timestamps: true });
paySchema.index({ employee: 1, month: 1, year: 1 }, { unique: true });
paySchema.pre('save', function (next) {
  this.totalAllowances = Object.values(this.allowances).reduce((a,b) => a+b, 0);
  this.totalDeductions = Object.values(this.deductions).reduce((a,b) => a+b, 0);
  this.grossSalary = this.basicSalary + this.totalAllowances + this.overtime.amount;
  this.netSalary   = this.grossSalary - this.totalDeductions;
  next();
});
const Payroll = mongoose.model('Payroll', paySchema);

/* ── Advance Salary Request ──────────────────────────── */
const advanceSchema = new mongoose.Schema({
  employee:    { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  amount:      { type: Number, required: true, min: 1 },
  reason:      { type: String, required: true, maxlength: 500 },
  status:      { type: String, enum: ['pending','approved','rejected','paid'], default: 'pending' },
  reviewedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  reviewNote:  { type: String, maxlength: 300 },
  reviewedAt:  Date,
  paidAt:      Date,
  // Once paid, this can be deducted from a future payroll period via the 'loan' deduction
  deductedInPayroll: { type: mongoose.Schema.Types.ObjectId, ref: 'Payroll', default: null }
}, { timestamps: true });
const AdvanceSalary = mongoose.model('AdvanceSalary', advanceSchema);

/* ── Announcement ────────────────────────────────────── */
const annSchema = new mongoose.Schema({
  title:     { type: String, required: true, trim: true },
  message:   { type: String, required: true, trim: true },
  category:  { type: String, enum: ['holiday','policy','hr','general','training'], default: 'general' },
  priority:  { type: String, enum: ['high','medium','low'], default: 'medium' },
  target:    { type: String, default: 'All' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });
const Announcement = mongoose.model('Announcement', annSchema);

module.exports = { Attendance, AttendanceRequest, Leave, Payroll, AdvanceSalary, Announcement };

/* ── Leave Balance ───────────────────────────────────── */
const leaveTypeField = (def) => ({ total: { type: Number, default: def }, used: { type: Number, default: 0 }, encashed: { type: Number, default: 0 } });
const leaveTypeHistoryField = () => ({ total: Number, used: Number, encashed: Number });

const leaveBalanceSchema = new mongoose.Schema({
  employee:  { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, unique: true },
  year:      { type: Number, default: () => new Date().getFullYear() },
  annual:    leaveTypeField(10),
  sick:      leaveTypeField(3),
  casual:    leaveTypeField(2),
  paid:      leaveTypeField(2),
  unpaid:    leaveTypeField(1),
  other:     leaveTypeField(2),
  // History of previous years saved permanently
  history:   [{
    year:      Number,
    annual:    leaveTypeHistoryField(),
    sick:      leaveTypeHistoryField(),
    casual:    leaveTypeHistoryField(),
    paid:      leaveTypeHistoryField(),
    unpaid:    leaveTypeHistoryField(),
    other:     leaveTypeHistoryField(),
    renewedAt: Date,
    renewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
  }]
}, { timestamps: true });
const LeaveBalance = mongoose.model('LeaveBalance', leaveBalanceSchema);

/* ── Leave Encashment ────────────────────────────────── */
// One encashment record can cover multiple leave categories for the same employee/run
const leaveEncashmentSchema = new mongoose.Schema({
  employee:     { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  year:         { type: Number, required: true },
  dailyRate:    { type: Number, default: 0 },
  items:        [{
    leaveType:   { type: String, enum: ['annual','sick','casual','paid','unpaid','other'], required: true },
    leaveDays:   { type: Number, required: true },
    dailyRate:   { type: Number, required: true },
    amount:      { type: Number, required: true }
  }],
  totalAmount:  { type: Number, required: true },
  expenseRef:   { type: mongoose.Schema.Types.ObjectId, ref: 'Expense', default: null },
  processedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  notes:        String
}, { timestamps: true });
const LeaveEncashment = mongoose.model('LeaveEncashment', leaveEncashmentSchema);

/* ── Holiday ─────────────────────────────────────────── */
const holidaySchema = new mongoose.Schema({
  name:        { type: String, required: true, trim: true },
  date:        { type: Date, required: true },
  type:        { type: String, enum: ['public','eid','company','other'], default: 'public' },
  description: { type: String, maxlength: 300 },
  createdBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });
const Holiday = mongoose.model('Holiday', holidaySchema);

/* ── Office Timing ───────────────────────────────────── */
const officeTimingSchema = new mongoose.Schema({
  name:         { type: String, required: true, trim: true },
  startTime:    { type: String, required: true },
  endTime:      { type: String, required: true },
  halfDayAfter: { type: String, default: '11:00' },
  isDefault:    { type: Boolean, default: false },
  createdBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });
const OfficeTiming = mongoose.model('OfficeTiming', officeTimingSchema);

/* ── Employee Timing Override ────────────────────────── */
const empTimingSchema = new mongoose.Schema({
  employee:    { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true, unique: true },
  timing:      { type: mongoose.Schema.Types.ObjectId, ref: 'OfficeTiming' },
  customStart: String,
  customEnd:   String,
  notes:       String,
  updatedBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });
const EmployeeTiming = mongoose.model('EmployeeTiming', empTimingSchema);

/* ── Monthly Report ──────────────────────────────────── */
const reportSchema = new mongoose.Schema({
  employee:    { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  month:       { type: Number, required: true, min: 1, max: 12 },
  year:        { type: Number, required: true },
  type:        { type: String, enum: ['attendance','leave','expense','combined'], default: 'combined' },
  data:        { type: mongoose.Schema.Types.Mixed },
  sentAt:      Date,
  sentBy:      { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });
const Report = mongoose.model('Report', reportSchema);

/* ── Company Expense ─────────────────────────────────── */
const expenseSchema = new mongoose.Schema({
  title:        { type: String, required: true, trim: true },
  amount:       { type: Number, required: true, min: 0 },
  category:     { type: String, enum: ['salary','utilities','rent','equipment','travel','maintenance','reimbursement','loan','provident_fund','other'], default: 'other' },
  date:         { type: Date, required: true, default: Date.now },
  description:  { type: String, maxlength: 500 },
  addedBy:        { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  payrollRef:     { type: mongoose.Schema.Types.ObjectId, ref: 'Payroll', default: null },
  encashmentRef:  { type: mongoose.Schema.Types.ObjectId, ref: 'LeaveEncashment', default: null },
  advanceRef:     { type: mongoose.Schema.Types.ObjectId, ref: 'AdvanceSalary', default: null },
  overtimeRef:    { type: mongoose.Schema.Types.ObjectId, ref: 'OvertimeRequest', default: null },
  reimbursementRef: { type: mongoose.Schema.Types.ObjectId, ref: 'Reimbursement', default: null },
  loanRef:        { type: mongoose.Schema.Types.ObjectId, ref: 'Loan', default: null },
  pfRef:          { type: mongoose.Schema.Types.ObjectId, ref: 'PFWithdrawal', default: null },
  isAutoSalary:   { type: Boolean, default: false }
}, { timestamps: true });
const Expense = mongoose.model('Expense', expenseSchema);

module.exports.LeaveBalance    = LeaveBalance;
module.exports.LeaveEncashment = LeaveEncashment;
module.exports.Holiday        = Holiday;
module.exports.OfficeTiming   = OfficeTiming;
module.exports.EmployeeTiming = EmployeeTiming;
module.exports.Report         = Report;
module.exports.Expense        = Expense;

/* ── Leave Encashment Request ─────────────────────────────
   Employee asks to cash out leave days. On approval this is processed
   through the same logic as the admin-direct LeaveEncashment flow above
   (balance deducted, LeaveEncashment record + Expense created). */
const leaveEncashmentRequestSchema = new mongoose.Schema({
  employee:   { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  items:      [{
    leaveType: { type: String, enum: ['annual','sick','casual','paid','unpaid','other'], required: true },
    leaveDays: { type: Number, required: true, min: 1 }
  }],
  reason:     { type: String, required: true, maxlength: 500 },
  status:     { type: String, enum: ['pending','approved','rejected'], default: 'pending' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  reviewNote: { type: String, maxlength: 300 },
  reviewedAt: Date,
  // Set once approved & processed into an actual LeaveEncashment record
  encashment: { type: mongoose.Schema.Types.ObjectId, ref: 'LeaveEncashment', default: null }
}, { timestamps: true });
const LeaveEncashmentRequest = mongoose.model('LeaveEncashmentRequest', leaveEncashmentRequestSchema);

/* ── Overtime Request ──────────────────────────────────────
   Employee logs extra hours worked on a given date. HR/Admin approves or
   rejects, then marks paid out — which logs a company expense, mirroring
   the Advance Salary lifecycle (pending → approved → paid). */
const overtimeSchema = new mongoose.Schema({
  employee:    { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  date:        { type: Date, required: true },
  hours:       { type: Number, required: true, min: 0.5, max: 12 },
  ratePerHour: { type: Number, default: 0 },
  amount:      { type: Number, default: 0 },
  reason:      { type: String, required: true, maxlength: 500 },
  status:      { type: String, enum: ['pending','approved','rejected','paid'], default: 'pending' },
  reviewedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  reviewNote:  { type: String, maxlength: 300 },
  reviewedAt:  Date,
  paidAt:      Date
}, { timestamps: true });
const OvertimeRequest = mongoose.model('OvertimeRequest', overtimeSchema);

/* ── Reimbursement Request ─────────────────────────────────
   Employee claims back money spent out-of-pocket (travel, medical, etc).
   Same pending → approved → paid lifecycle, paid step logs an expense. */
const reimbursementSchema = new mongoose.Schema({
  employee:    { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  category:    { type: String, enum: ['travel','medical','equipment','food','other'], default: 'other' },
  amount:      { type: Number, required: true, min: 1 },
  expenseDate: { type: Date, required: true },
  description: { type: String, required: true, maxlength: 500 },
  status:      { type: String, enum: ['pending','approved','rejected','paid'], default: 'pending' },
  reviewedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  reviewNote:  { type: String, maxlength: 300 },
  reviewedAt:  Date,
  paidAt:      Date
}, { timestamps: true });
const Reimbursement = mongoose.model('Reimbursement', reimbursementSchema);

/* ── Loan Request ───────────────────────────────────────────
   Employee applies for a loan with a proposed tenure. HR/Admin reviews,
   confirms the monthly installment, and disburses (logs an expense).
   Once active, repayments are recorded against it as payroll deductions
   happen, and the employee can request to change the installment amount
   via the LoanAdjustment flow below. */
const loanSchema = new mongoose.Schema({
  employee:           { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  amount:             { type: Number, required: true, min: 1 },
  tenureMonths:       { type: Number, required: true, min: 1, max: 60 },
  monthlyInstallment: { type: Number, default: 0 },
  reason:             { type: String, required: true, maxlength: 500 },
  status:             { type: String, enum: ['pending','approved','rejected','active','completed'], default: 'pending' },
  reviewedBy:         { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  reviewNote:         { type: String, maxlength: 300 },
  reviewedAt:         Date,
  disbursedAt:        Date,
  outstandingBalance: { type: Number, default: 0 },
  totalRepaid:        { type: Number, default: 0 },
  payments:           [{ amount: Number, paidAt: { type: Date, default: Date.now }, note: String }]
}, { timestamps: true });
const Loan = mongoose.model('Loan', loanSchema);

/* ── Loan Adjustment Request ─────────────────────────────────
   Employee on an active loan asks HR/Admin to change the fixed monthly
   deduction amount (pay it off faster, or ease up for a tight month). */
const loanAdjustmentSchema = new mongoose.Schema({
  employee:             { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  loan:                 { type: mongoose.Schema.Types.ObjectId, ref: 'Loan', required: true },
  currentInstallment:   { type: Number, required: true },
  requestedInstallment: { type: Number, required: true, min: 1 },
  reason:               { type: String, required: true, maxlength: 500 },
  status:               { type: String, enum: ['pending','approved','rejected'], default: 'pending' },
  reviewedBy:           { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  reviewNote:           { type: String, maxlength: 300 },
  reviewedAt:           Date
}, { timestamps: true });
const LoanAdjustment = mongoose.model('LoanAdjustment', loanAdjustmentSchema);

/* ── Provident Fund Withdrawal Request ───────────────────────
   Same pending → approved → paid lifecycle as Advance Salary. */
const pfWithdrawalSchema = new mongoose.Schema({
  employee:   { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  amount:     { type: Number, required: true, min: 1 },
  reason:     { type: String, required: true, maxlength: 500 },
  status:     { type: String, enum: ['pending','approved','rejected','paid'], default: 'pending' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  reviewNote: { type: String, maxlength: 300 },
  reviewedAt: Date,
  paidAt:     Date
}, { timestamps: true });
const PFWithdrawal = mongoose.model('PFWithdrawal', pfWithdrawalSchema);

module.exports.LeaveEncashmentRequest = LeaveEncashmentRequest;
module.exports.OvertimeRequest        = OvertimeRequest;
module.exports.Reimbursement          = Reimbursement;
module.exports.Loan                   = Loan;
module.exports.LoanAdjustment         = LoanAdjustment;
module.exports.PFWithdrawal           = PFWithdrawal;
