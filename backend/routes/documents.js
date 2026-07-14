const express = require('express');
const router  = express.Router();
const { EmployeeDocument } = require('../models/Separation');
const { protect } = require('../middleware/auth');

const DOC_TYPES = ['cnic','passport','degree','certificate','contract','resume','other'];

// Get documents — admin can fetch for any employee, employees only their own
router.get('/:employeeId', protect, async (req, res) => {
  try {
    if (req.userType === 'employee' && req.params.employeeId !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Access denied.' });
    const data = await EmployeeDocument.find({ employee: req.params.employeeId }).sort({ type: 1, createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Upload a document — admin for any employee, employee for self
router.post('/:employeeId', protect, async (req, res) => {
  try {
    if (req.userType === 'employee' && req.params.employeeId !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Access denied.' });
    const { type, fileName, fileData, mimeType, notes } = req.body;
    if (!fileName || !fileData) return res.status(400).json({ success: false, message: 'File required.' });
    if (!/^data:(application\/pdf|image\/(png|jpe?g|webp));base64,/.test(fileData))
      return res.status(400).json({ success: false, message: 'Only PDF, PNG, JPG or WEBP files are allowed.' });
    const doc = await EmployeeDocument.create({
      employee: req.params.employeeId,
      type: DOC_TYPES.includes(type) ? type : 'other',
      fileName, fileData, mimeType: mimeType || '',
      notes: notes || '',
      uploadedByType: req.userType,
      uploadedBy: req.user._id
    });
    res.status(201).json({ success: true, data: { ...doc.toObject(), fileData: undefined }, message: 'Document uploaded.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Get a single document (with file data) for download/preview
router.get('/file/:docId', protect, async (req, res) => {
  try {
    const doc = await EmployeeDocument.findById(req.params.docId);
    if (!doc) return res.status(404).json({ success: false, message: 'Not found.' });
    if (req.userType === 'employee' && doc.employee.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Access denied.' });
    res.json({ success: true, data: doc });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Delete document — admin only, or employee for own doc
router.delete('/file/:docId', protect, async (req, res) => {
  try {
    const doc = await EmployeeDocument.findById(req.params.docId);
    if (!doc) return res.status(404).json({ success: false, message: 'Not found.' });
    if (req.userType === 'employee' && doc.employee.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Access denied.' });
    await EmployeeDocument.findByIdAndDelete(req.params.docId);
    res.json({ success: true, message: 'Document deleted.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
