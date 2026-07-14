const mongoose = require('mongoose');

/* ── Team ────────────────────────────────────────────── */
const teamSchema = new mongoose.Schema({
  name:        { type: String, required: true, trim: true },
  department:  { type: String, default: '', trim: true },
  teamLead:    { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },
  members:     [{ type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }],
  description: { type: String, default: '', maxlength: 1000 },
  status:      { type: String, enum: ['active','exited'], default: 'active' },
  exitedAt:    Date,
  createdBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });
const Team = mongoose.model('Team', teamSchema);

/* ── Project ─────────────────────────────────────────── */
const projectSchema = new mongoose.Schema({
  name:        { type: String, required: true, trim: true },
  client:      { type: String, default: '', trim: true },
  description: { type: String, default: '', maxlength: 2000 },
  startDate:   Date,
  endDate:     Date,
  budget:      { type: Number, default: 0, min: 0 },
  manager:     { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },
  team:        { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
  members:     [{ type: mongoose.Schema.Types.ObjectId, ref: 'Employee' }],
  status:      { type: String, enum: ['planning','running','completed','on_hold','cancelled'], default: 'planning' },
  createdBy:   { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });
const Project = mongoose.model('Project', projectSchema);

/* ── Task ────────────────────────────────────────────── */
const taskSchema = new mongoose.Schema({
  project:     { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
  title:       { type: String, required: true, trim: true },
  description: { type: String, default: '', maxlength: 2000 },
  assignedTo:  { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },
  priority:    { type: String, enum: ['low','medium','high','urgent'], default: 'medium' },
  dueDate:     Date,
  status:      { type: String, enum: ['todo','in_progress','review','done'], default: 'todo' },
  assignedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });
const Task = mongoose.model('Task', taskSchema);

module.exports = { Team, Project, Task };
