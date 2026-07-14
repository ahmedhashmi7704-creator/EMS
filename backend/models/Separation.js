const mongoose = require('mongoose');

/* ── Separation ──────────────────────────────────────────
   Stages: resignation -> approval -> clearance -> final_settlement -> exit
*/
const separationSchema = new mongoose.Schema({
  employee:         { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  type:             { type: String, enum: ['resignation','termination'], default: 'resignation' },
  resignationDate:  { type: Date, default: Date.now },
  lastWorkingDate:  Date,
  reason:           { type: String, default: '', maxlength: 1000 },

  stage:    { type: String, enum: ['resignation','approval','clearance','final_settlement','exit'], default: 'resignation' },
  status:   { type: String, enum: ['pending','in_progress','completed','cancelled'], default: 'pending' },

  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' },
  approvedAt: Date,
  approvalNote: { type: String, default: '' },

  clearance: {
    itClearance:      { type: Boolean, default: false },
    financeClearance: { type: Boolean, default: false },
    adminClearance:   { type: Boolean, default: false },
    assetsReturned:   { type: Boolean, default: false },
    notes:            { type: String, default: '' },
    clearedAt:        Date,
    clearedBy:        { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
  },

  finalSettlement: {
    pendingSalary:    { type: Number, default: 0 },
    leaveEncashment:  { type: Number, default: 0 },
    deductions:       { type: Number, default: 0 },
    otherAdjustments: { type: Number, default: 0 },
    totalAmount:      { type: Number, default: 0 },
    paidAt:           Date,
    notes:            { type: String, default: '' }
  },

  exitDate: Date,
  exitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });

separationSchema.pre('save', function (next) {
  const fs = this.finalSettlement;
  if (fs) fs.totalAmount = (fs.pendingSalary || 0) + (fs.leaveEncashment || 0) + (fs.otherAdjustments || 0) - (fs.deductions || 0);
  next();
});

const Separation = mongoose.model('Separation', separationSchema);

/* ── Employee Document ─────────────────────────────────── */
const employeeDocumentSchema = new mongoose.Schema({
  employee:    { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  type:        { type: String, enum: ['cnic','passport','degree','certificate','contract','resume','other'], default: 'other' },
  fileName:    { type: String, required: true },
  fileData:    { type: String, required: true }, // base64 data URL
  mimeType:    { type: String, default: '' },
  notes:       { type: String, default: '', maxlength: 300 },
  uploadedByType: { type: String, enum: ['admin','employee'], default: 'admin' },
  uploadedBy:  { type: mongoose.Schema.Types.ObjectId, default: null }
}, { timestamps: true });
const EmployeeDocument = mongoose.model('EmployeeDocument', employeeDocumentSchema);

module.exports = { Separation, EmployeeDocument };
