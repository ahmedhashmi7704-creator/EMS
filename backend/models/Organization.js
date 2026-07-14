const mongoose = require('mongoose');

const organizationSchema = new mongoose.Schema({
  name:               { type: String, default: 'My Company', trim: true },
  logo:               { type: String, default: '' }, // base64 image
  address:            { type: String, default: '', trim: true },
  phone:              { type: String, default: '', trim: true },
  email:              { type: String, default: '', trim: true },
  website:            { type: String, default: '', trim: true },
  taxId:              { type: String, default: '', trim: true },         // NTN / Tax number
  registrationNumber: { type: String, default: '', trim: true },         // company registration number
  updatedBy:          { type: mongoose.Schema.Types.ObjectId, ref: 'Admin' }
}, { timestamps: true });

module.exports = mongoose.model('Organization', organizationSchema);
