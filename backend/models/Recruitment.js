const mongoose = require('mongoose');

/* ── Job Opening ─────────────────────────────────────── */
const jobOpeningSchema = new mongoose.Schema({
  title:             { type: String, required: true, trim: true },
  department:        { type: String, required: true, trim: true },
  description:       { type: String, default: '', maxlength: 2000 },
  requirements:      { type: String, default: '', maxlength: 2000 },
  employmentType:    { type: String, enum: ['full_time','part_time','contract','intern'], default: 'full_time' },
  numberOfPositions: { type: Number, default: 1, min: 1 },
  status:            { type: String, enum: ['open','closed','on_hold'], default: 'open' },
  postedBy:          { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });
const JobOpening = mongoose.model('JobOpening', jobOpeningSchema);

/* ── Applicant (recruitment pipeline)  Stages: applied -> shortlisted -> interview -> selected -> offer -> hired
 rejected (any stage)
*/
const applicantSchema = new mongoose.Schema({
  jobOpening:    { type: mongoose.Schema.Types.ObjectId, ref: 'JobOpening', required: true },
  name:          { type: String, required: true, trim: true },
  email:         { type: String, required: true, trim: true, lowercase: true },
  phone:         { type: String, default: '', trim: true },
  resume:        { type: String, default: '' },   // base64 / data URL
  resumeName:    { type: String, default: '' },
  coverLetter:   { type: String, default: '', maxlength: 2000 },
  stage:         { type: String, enum: ['applied','shortlisted','interview','offer','selected','rejected','hired'], default: 'applied' },

  // Rehire tracking
  isRehire:             { type: Boolean, default: false },
  previousEmployeeId:   { type: String, default: '' },
  registrationDetails:  { type: String, default: '', maxlength: 1000 },

  // Interview details
  interview: {
    date:        Date,
    interviewer: { type: String, default: '' },
    score:       { type: Number, min: 0, max: 10 },
    feedback:    { type: String, default: '', maxlength: 1000 }
  },

  // Offer letter
  offerLetter: {
    issuedAt:    Date,
    salary:      { type: Number, default: 0 },
    joiningDate: Date,
    notes:       { type: String, default: '' }
  },

  // When hired, link to the created Employee record
  convertedToEmployee: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', default: null },

  notes:      { type: String, default: '', maxlength: 1000 },
  addedBy:    { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });
const Applicant = mongoose.model('Applicant', applicantSchema);

module.exports = { JobOpening, Applicant };
