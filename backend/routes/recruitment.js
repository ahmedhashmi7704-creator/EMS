const express = require('express');
const router  = express.Router();
const { JobOpening, Applicant } = require('../models/Recruitment');
const Employee = require('../models/Employee');
const { protect, adminOnly } = require('../middleware/auth');

const STAGES = ['applied','shortlisted','interview','offer','selected','rejected','hired'];

/* ── Job Openings ───────────────────────────────────── */
router.get('/jobs', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.status) q.status = req.query.status;
    const data = await JobOpening.find(q).populate('postedBy','name').sort({ createdAt: -1 });
    // attach applicant counts
    const ids = data.map(j => j._id);
    const counts = await Applicant.aggregate([
      { $match: { jobOpening: { $in: ids } } },
      { $group: { _id: '$jobOpening', count: { $sum: 1 } } }
    ]);
    const countMap = {};
    counts.forEach(c => { countMap[c._id.toString()] = c.count; });
    const out = data.map(j => ({ ...j.toObject(), applicantCount: countMap[j._id.toString()] || 0 }));
    res.json({ success: true, data: out });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/jobs', protect, adminOnly, async (req, res) => {
  try {
    const { title, department, description, requirements, employmentType, numberOfPositions, status } = req.body;
    if (!title || !department) return res.status(400).json({ success: false, message: 'Title and department required.' });
    const j = await JobOpening.create({
      title, department, description, requirements,
      employmentType: employmentType || 'full_time',
      numberOfPositions: numberOfPositions || 1,
      status: status || 'open',
      postedBy: req.user._id
    });
    res.status(201).json({ success: true, data: j, message: 'Job opening created.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/jobs/:id', protect, adminOnly, async (req, res) => {
  try {
    const { title, department, description, requirements, employmentType, numberOfPositions, status } = req.body;
    const update = {};
    if (title !== undefined) update.title = title;
    if (department !== undefined) update.department = department;
    if (description !== undefined) update.description = description;
    if (requirements !== undefined) update.requirements = requirements;
    if (employmentType !== undefined) update.employmentType = employmentType;
    if (numberOfPositions !== undefined) update.numberOfPositions = numberOfPositions;
    if (status !== undefined) update.status = status;
    const j = await JobOpening.findByIdAndUpdate(req.params.id, update, { new: true });
    if (!j) return res.status(404).json({ success: false, message: 'Job opening not found.' });
    res.json({ success: true, data: j, message: 'Job opening updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/jobs/:id', protect, adminOnly, async (req, res) => {
  try {
    await Applicant.deleteMany({ jobOpening: req.params.id });
    await JobOpening.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Job opening and its applicants deleted.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

/* ── Applicants ─────────────────────────────────────── */
router.get('/applicants', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.jobOpening) q.jobOpening = req.query.jobOpening;
    if (req.query.stage)      q.stage = req.query.stage;
    const data = await Applicant.find(q).populate('jobOpening','title department').populate('convertedToEmployee','name employeeId').sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/applicants', protect, adminOnly, async (req, res) => {
  try {
    const { jobOpening, name, email, phone, resume, resumeName, coverLetter, isRehire, previousEmployeeId, registrationDetails, notes } = req.body;
    if (!jobOpening || !name || !email) return res.status(400).json({ success: false, message: 'Job opening, name and email required.' });
    const job = await JobOpening.findById(jobOpening);
    if (!job) return res.status(404).json({ success: false, message: 'Job opening not found.' });
    if (resume && !/^data:(application\/pdf|image\/(png|jpe?g));base64,/.test(resume))
      return res.status(400).json({ success: false, message: 'Resume must be a PDF or image file.' });
    const a = await Applicant.create({
      jobOpening, name, email, phone, resume, resumeName, coverLetter,
      isRehire: !!isRehire, previousEmployeeId: previousEmployeeId || '', registrationDetails: registrationDetails || '',
      notes, addedBy: req.user._id
    });
    res.status(201).json({ success: true, data: a, message: 'Applicant added.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Move applicant to a stage (Applied -> Shortlisted -> Interview -> Offer -> Selected -> Hired, or Rejected at any time)
router.put('/applicants/:id/stage', protect, adminOnly, async (req, res) => {
  try {
    const { stage } = req.body;
    if (!STAGES.includes(stage)) return res.status(400).json({ success: false, message: 'Invalid stage.' });
    const a = await Applicant.findByIdAndUpdate(req.params.id, { stage }, { new: true });
    if (!a) return res.status(404).json({ success: false, message: 'Applicant not found.' });
    res.json({ success: true, data: a, message: `Applicant moved to ${stage}.` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Update interview details
router.put('/applicants/:id/interview', protect, adminOnly, async (req, res) => {
  try {
    const { date, interviewer, score, feedback } = req.body;
    const a = await Applicant.findById(req.params.id);
    if (!a) return res.status(404).json({ success: false, message: 'Applicant not found.' });
    a.interview = {
      date: date ? new Date(date) : a.interview?.date,
      interviewer: interviewer ?? a.interview?.interviewer,
      score: score !== undefined ? Number(score) : a.interview?.score,
      feedback: feedback ?? a.interview?.feedback
    };
    if (a.stage === 'applied' || a.stage === 'shortlisted') a.stage = 'interview';
    await a.save();
    res.json({ success: true, data: a, message: 'Interview details saved.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Issue offer letter
router.put('/applicants/:id/offer', protect, adminOnly, async (req, res) => {
  try {
    const { salary, joiningDate, notes } = req.body;
    const a = await Applicant.findById(req.params.id);
    if (!a) return res.status(404).json({ success: false, message: 'Applicant not found.' });
    a.offerLetter = { issuedAt: new Date(), salary: Number(salary)||0, joiningDate: joiningDate ? new Date(joiningDate) : null, notes: notes||'' };
    a.stage = 'offer';
    await a.save();
    res.json({ success: true, data: a, message: 'Offer letter issued.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Convert applicant to employee (creates Employee record)
router.post('/applicants/:id/hire', protect, adminOnly, async (req, res) => {
  try {
    const a = await Applicant.findById(req.params.id).populate('jobOpening');
    if (!a) return res.status(404).json({ success: false, message: 'Applicant not found.' });
    if (a.convertedToEmployee) return res.status(400).json({ success: false, message: 'Applicant already converted to employee.' });

    const { password, position } = req.body;
    if (!password) return res.status(400).json({ success: false, message: 'A temporary password is required for the new account.' });

    const emp = await Employee.create({
      name: a.name,
      email: a.email,
      password,
      department: a.jobOpening?.department || 'General',
      position: position || a.jobOpening?.title || 'Employee',
      phone: a.phone,
      salary: a.offerLetter?.salary || 0,
      joinDate: a.offerLetter?.joiningDate || new Date(),
      employmentType: a.jobOpening?.employmentType || 'full_time'
    });

    a.convertedToEmployee = emp._id;
    a.stage = 'hired';
    await a.save();

    res.status(201).json({ success: true, data: { applicant: a, employee: { id: emp._id, employeeId: emp.employeeId, name: emp.name, email: emp.email } }, message: `${emp.name} hired and employee account created (${emp.employeeId}).` });
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ success: false, message: 'An employee with this email already exists.' });
    res.status(500).json({ success: false, message: err.message });
  }
});

router.delete('/applicants/:id', protect, adminOnly, async (req, res) => {
  try { await Applicant.findByIdAndDelete(req.params.id); res.json({ success: true, message: 'Applicant removed.' }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
