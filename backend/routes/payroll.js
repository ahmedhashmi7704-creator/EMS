const express  = require('express');
const router   = express.Router();
const { Payroll, Expense, AdvanceSalary, OvertimeRequest, Reimbursement, Loan, LoanAdjustment, PFWithdrawal } = require('../models/Models');
const Employee = require('../models/Employee');
const { protect, adminOnly, employeeOnly } = require('../middleware/auth');

router.get('/stats', protect, adminOnly, async (req, res) => {
  try {
    const m = new Date().getMonth() + 1, y = new Date().getFullYear();
    const [total, paid, pending, agg] = await Promise.all([
      Payroll.countDocuments({ month: m, year: y }),
      Payroll.countDocuments({ month: m, year: y, status: 'paid' }),
      Payroll.countDocuments({ month: m, year: y, status: 'processed' }),
      Payroll.aggregate([{ $match: { month: m, year: y, status: 'paid' } }, { $group: { _id: null, total: { $sum: '$netSalary' } } }])
    ]);
    res.json({ success: true, data: { total, paid, processed: pending, draft: 0, totalPaid: agg[0]?.total || 0 } });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.month) q.month = Number(req.query.month);
    if (req.query.year)  q.year  = Number(req.query.year);
    const d = await Payroll.find(q).populate('employee', 'name employeeId department').sort({ year: -1, month: -1 });
    res.json({ success: true, data: d, count: d.length });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/my', protect, employeeOnly, async (req, res) => {
  try {
    const d = await Payroll.find({ employee: req.user._id }).sort({ year: -1, month: -1 });
    res.json({ success: true, data: d });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.post('/generate', protect, adminOnly, async (req, res) => {
  try {
    const { employeeId, month, year, allowances, deductions, overtime, notes } = req.body;
    if (!employeeId || !month || !year)
      return res.status(400).json({ success: false, message: 'Employee, month and year required.' });
    const emp = await Employee.findById(employeeId);
    if (!emp) return res.status(404).json({ success: false, message: 'Employee not found.' });
    const ex = await Payroll.findOne({ employee: employeeId, month: Number(month), year: Number(year) });
    if (ex) return res.status(400).json({ success: false, message: 'Payroll already generated for this period.' });
    const p = await Payroll.create({
      employee: employeeId, month: Number(month), year: Number(year),
      basicSalary: emp.salary || 0,
      allowances: allowances || {}, deductions: deductions || {}, overtime: overtime || {},
      notes, generatedBy: req.user._id, status: 'processed'
    });
    await p.populate('employee', 'name employeeId department');
    res.status(201).json({ success: true, data: p, message: 'Payroll generated!' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// Mark payroll as paid — auto-creates a salary expense entry
router.put('/:id/pay', protect, adminOnly, async (req, res) => {
  try {
    const p = await Payroll.findByIdAndUpdate(req.params.id, { status: 'paid', paidAt: new Date() }, { new: true })
      .populate('employee', 'name employeeId');
    if (!p) return res.status(404).json({ success: false, message: 'Not found.' });

    // Auto-add to company expenses so it shows in expense reports
    const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
    const alreadyExists = await Expense.findOne({ category: 'salary', payrollRef: p._id });
    if (!alreadyExists) {
      await Expense.create({
        title:       `Salary — ${p.employee?.name} (${MONTHS[(p.month||1)-1]} ${p.year})`,
        amount:      p.netSalary || 0,
        category:    'salary',
        date:        p.paidAt || new Date(),
        description: `Auto-generated from payroll. Employee: ${p.employee?.employeeId}`,
        addedBy:     req.user._id,
        payrollRef:  p._id,
        isAutoSalary: true
      });
    }

    res.json({ success: true, data: p, message: `Salary paid and added to company expenses.` });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

/* ── Advance Salary ───────────────────────────────────
   Employee applies for an advance against their salary; HR/Admin reviews
   (approve/reject) and can mark it as paid out. Once paid, it can optionally
   be linked to a future payroll run as a 'loan' deduction. */

// Employee: submit a new advance salary request
router.post('/advance', protect, employeeOnly, async (req, res) => {
  try {
    const { amount, reason } = req.body;
    const amt = Number(amount);
    if (!amt || amt <= 0) return res.status(400).json({ success: false, message: 'Enter a valid amount.' });
    if (!reason || reason.trim().length < 5) return res.status(400).json({ success: false, message: 'Reason must be at least 5 characters.' });

    const emp = await Employee.findById(req.user._id);
    if (emp?.salary && amt > emp.salary) {
      return res.status(400).json({ success: false, message: `Amount cannot exceed your basic salary of PKR ${emp.salary.toLocaleString()}.` });
    }

    const pending = await AdvanceSalary.findOne({ employee: req.user._id, status: { $in: ['pending', 'approved'] } });
    if (pending) return res.status(400).json({ success: false, message: 'You already have an active advance salary request.' });

    const adv = await AdvanceSalary.create({ employee: req.user._id, amount: amt, reason: reason.trim() });
    res.status(201).json({ success: true, data: adv, message: 'Advance salary request submitted.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// Employee: view own advance salary requests
router.get('/advance/my', protect, employeeOnly, async (req, res) => {
  try {
    const data = await AdvanceSalary.find({ employee: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// Employee: cancel a still-pending request
router.delete('/advance/:id/cancel', protect, employeeOnly, async (req, res) => {
  try {
    const adv = await AdvanceSalary.findOne({ _id: req.params.id, employee: req.user._id });
    if (!adv) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (adv.status !== 'pending') return res.status(400).json({ success: false, message: 'Only pending requests can be cancelled.' });
    await AdvanceSalary.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Request cancelled.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// Admin/HR: view all advance salary requests (optional status filter)
router.get('/advance/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.status) q.status = req.query.status;
    const data = await AdvanceSalary.find(q)
      .populate('employee', 'name employeeId department salary')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// Admin/HR: approve or reject a request
router.put('/advance/:id/review', protect, adminOnly, async (req, res) => {
  try {
    const { status, reviewNote } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid status.' });
    const adv = await AdvanceSalary.findById(req.params.id);
    if (!adv) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (adv.status !== 'pending') return res.status(400).json({ success: false, message: 'Request already reviewed.' });
    adv.status = status; adv.reviewNote = reviewNote || ''; adv.reviewedBy = req.user._id; adv.reviewedAt = new Date();
    await adv.save();
    await adv.populate([{ path: 'employee', select: 'name employeeId department salary' }, { path: 'reviewedBy', select: 'name' }]);
    res.json({ success: true, data: adv, message: `Advance salary ${status}.` });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// Admin/HR: mark an approved advance as paid out — also logs it as a company expense
router.put('/advance/:id/pay', protect, adminOnly, async (req, res) => {
  try {
    const adv = await AdvanceSalary.findById(req.params.id).populate('employee', 'name employeeId');
    if (!adv) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (adv.status !== 'approved') return res.status(400).json({ success: false, message: 'Only approved requests can be paid.' });
    adv.status = 'paid'; adv.paidAt = new Date();
    await adv.save();

    const alreadyExists = await Expense.findOne({ advanceRef: adv._id });
    if (!alreadyExists) {
      await Expense.create({
        title:       `Advance Salary — ${adv.employee?.name}`,
        amount:      adv.amount,
        category:    'salary',
        date:        adv.paidAt,
        description: `Advance salary paid out. Employee: ${adv.employee?.employeeId}.`,
        addedBy:     req.user._id,
        advanceRef:  adv._id,
        isAutoSalary: true
      });
    }
    res.json({ success: true, data: adv, message: 'Advance salary marked as paid.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

/* ── Overtime Request ──────────────────────────────────
   Employee logs extra hours for a specific date. HR/Admin reviews, then
   marks paid (auto-logs a company expense), mirroring Advance Salary.
   Rate assumption: basic salary ÷ 26 working days ÷ 8 hours per day. */

router.post('/overtime', protect, employeeOnly, async (req, res) => {
  try {
    const { date, hours, reason } = req.body;
    const h = Number(hours);
    if (!date) return res.status(400).json({ success: false, message: 'Date is required.' });
    if (!h || h <= 0 || h > 12) return res.status(400).json({ success: false, message: 'Hours must be between 0.5 and 12.' });
    if (!reason || reason.trim().length < 5) return res.status(400).json({ success: false, message: 'Reason must be at least 5 characters.' });

    const dup = await OvertimeRequest.findOne({ employee: req.user._id, date: new Date(date), status: { $ne: 'rejected' } });
    if (dup) return res.status(400).json({ success: false, message: 'An overtime request already exists for this date.' });

    const emp = await Employee.findById(req.user._id);
    const ratePerHour = Math.round((emp?.salary || 0) / 26 / 8);
    const amount = Math.round(ratePerHour * h);

    const ot = await OvertimeRequest.create({ employee: req.user._id, date: new Date(date), hours: h, ratePerHour, amount, reason: reason.trim() });
    res.status(201).json({ success: true, data: ot, message: 'Overtime request submitted.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/overtime/my', protect, employeeOnly, async (req, res) => {
  try { const data = await OvertimeRequest.find({ employee: req.user._id }).sort({ date: -1 }); res.json({ success: true, data }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.delete('/overtime/:id/cancel', protect, employeeOnly, async (req, res) => {
  try {
    const ot = await OvertimeRequest.findOne({ _id: req.params.id, employee: req.user._id });
    if (!ot) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (ot.status !== 'pending') return res.status(400).json({ success: false, message: 'Only pending requests can be cancelled.' });
    await OvertimeRequest.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Request cancelled.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/overtime/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {}; if (req.query.status) q.status = req.query.status;
    const data = await OvertimeRequest.find(q).populate('employee', 'name employeeId department').populate('reviewedBy', 'name').sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.put('/overtime/:id/review', protect, adminOnly, async (req, res) => {
  try {
    const { status, reviewNote } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid status.' });
    const ot = await OvertimeRequest.findById(req.params.id);
    if (!ot) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (ot.status !== 'pending') return res.status(400).json({ success: false, message: 'Already reviewed.' });
    ot.status = status; ot.reviewNote = reviewNote || ''; ot.reviewedBy = req.user._id; ot.reviewedAt = new Date();
    await ot.save();
    await ot.populate('employee', 'name employeeId department');
    res.json({ success: true, data: ot, message: `Overtime request ${status}.` });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.put('/overtime/:id/pay', protect, adminOnly, async (req, res) => {
  try {
    const ot = await OvertimeRequest.findById(req.params.id).populate('employee', 'name employeeId');
    if (!ot) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (ot.status !== 'approved') return res.status(400).json({ success: false, message: 'Only approved requests can be paid.' });
    ot.status = 'paid'; ot.paidAt = new Date();
    await ot.save();

    const alreadyExistsOT = await Expense.findOne({ overtimeRef: ot._id });
    if (!alreadyExistsOT) {
      await Expense.create({
        title:        `Overtime — ${ot.employee?.name} (${ot.hours}h)`,
        amount:       ot.amount,
        category:     'salary',
        date:         ot.paidAt,
        description:  `Overtime paid for ${new Date(ot.date).toLocaleDateString()}. Employee: ${ot.employee?.employeeId}`,
        addedBy:      req.user._id,
        overtimeRef:  ot._id,
        isAutoSalary: true
      });
    }

    res.json({ success: true, data: ot, message: 'Overtime marked as paid.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

/* ── Reimbursement Request ─────────────────────────────
   Employee claims back money spent out-of-pocket (travel, medical, etc).
   Same pending → approved → paid lifecycle, paid step logs an expense. */

router.post('/reimbursement', protect, employeeOnly, async (req, res) => {
  try {
    const { category, amount, expenseDate, description } = req.body;
    const amt = Number(amount);
    if (!amt || amt <= 0) return res.status(400).json({ success: false, message: 'Enter a valid amount.' });
    if (!expenseDate) return res.status(400).json({ success: false, message: 'Expense date is required.' });
    if (!description || description.trim().length < 5) return res.status(400).json({ success: false, message: 'Description must be at least 5 characters.' });
    const cat = ['travel', 'medical', 'equipment', 'food', 'other'].includes(category) ? category : 'other';

    const r = await Reimbursement.create({ employee: req.user._id, category: cat, amount: amt, expenseDate: new Date(expenseDate), description: description.trim() });
    res.status(201).json({ success: true, data: r, message: 'Reimbursement request submitted.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/reimbursement/my', protect, employeeOnly, async (req, res) => {
  try { const data = await Reimbursement.find({ employee: req.user._id }).sort({ createdAt: -1 }); res.json({ success: true, data }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.delete('/reimbursement/:id/cancel', protect, employeeOnly, async (req, res) => {
  try {
    const r = await Reimbursement.findOne({ _id: req.params.id, employee: req.user._id });
    if (!r) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (r.status !== 'pending') return res.status(400).json({ success: false, message: 'Only pending requests can be cancelled.' });
    await Reimbursement.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Request cancelled.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/reimbursement/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {}; if (req.query.status) q.status = req.query.status;
    const data = await Reimbursement.find(q).populate('employee', 'name employeeId department').populate('reviewedBy', 'name').sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.put('/reimbursement/:id/review', protect, adminOnly, async (req, res) => {
  try {
    const { status, reviewNote } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid status.' });
    const r = await Reimbursement.findById(req.params.id);
    if (!r) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (r.status !== 'pending') return res.status(400).json({ success: false, message: 'Already reviewed.' });
    r.status = status; r.reviewNote = reviewNote || ''; r.reviewedBy = req.user._id; r.reviewedAt = new Date();
    await r.save();
    await r.populate('employee', 'name employeeId department');
    res.json({ success: true, data: r, message: `Reimbursement ${status}.` });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.put('/reimbursement/:id/pay', protect, adminOnly, async (req, res) => {
  try {
    const r = await Reimbursement.findById(req.params.id).populate('employee', 'name employeeId');
    if (!r) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (r.status !== 'approved') return res.status(400).json({ success: false, message: 'Only approved requests can be paid.' });
    r.status = 'paid'; r.paidAt = new Date();
    await r.save();

    const alreadyExistsR = await Expense.findOne({ reimbursementRef: r._id });
    if (!alreadyExistsR) {
      await Expense.create({
        title:            `Reimbursement — ${r.employee?.name} (${r.category})`,
        amount:           r.amount,
        category:         'reimbursement',
        date:             r.paidAt,
        description:      `${r.description}. Employee: ${r.employee?.employeeId}`,
        addedBy:          req.user._id,
        reimbursementRef: r._id,
        isAutoSalary:     true
      });
    }

    res.json({ success: true, data: r, message: 'Reimbursement marked as paid.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

/* ── Loan Request ───────────────────────────────────────
   Employee applies for a loan with a proposed tenure; HR/Admin reviews,
   confirms the installment, and disburses (auto-logs a company expense).
   Once active, Admin records repayments as they happen, and the employee
   can request to change the monthly installment via Loan Adjustment. */

router.post('/loan', protect, employeeOnly, async (req, res) => {
  try {
    const { amount, tenureMonths, reason } = req.body;
    const amt = Number(amount), tenure = Number(tenureMonths);
    if (!amt || amt <= 0) return res.status(400).json({ success: false, message: 'Enter a valid loan amount.' });
    if (!tenure || tenure < 1 || tenure > 60) return res.status(400).json({ success: false, message: 'Tenure must be between 1 and 60 months.' });
    if (!reason || reason.trim().length < 5) return res.status(400).json({ success: false, message: 'Reason must be at least 5 characters.' });

    const active = await Loan.findOne({ employee: req.user._id, status: { $in: ['pending', 'approved', 'active'] } });
    if (active) return res.status(400).json({ success: false, message: 'You already have an active or pending loan request.' });

    const monthlyInstallment = Math.ceil(amt / tenure);
    const loan = await Loan.create({ employee: req.user._id, amount: amt, tenureMonths: tenure, monthlyInstallment, reason: reason.trim() });
    res.status(201).json({ success: true, data: loan, message: 'Loan request submitted.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/loan/my', protect, employeeOnly, async (req, res) => {
  try { const data = await Loan.find({ employee: req.user._id }).sort({ createdAt: -1 }); res.json({ success: true, data }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.delete('/loan/:id/cancel', protect, employeeOnly, async (req, res) => {
  try {
    const loan = await Loan.findOne({ _id: req.params.id, employee: req.user._id });
    if (!loan) return res.status(404).json({ success: false, message: 'Loan not found.' });
    if (loan.status !== 'pending') return res.status(400).json({ success: false, message: 'Only pending requests can be cancelled.' });
    await Loan.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Request cancelled.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/loan/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {}; if (req.query.status) q.status = req.query.status;
    const data = await Loan.find(q).populate('employee', 'name employeeId department salary').populate('reviewedBy', 'name').sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.put('/loan/:id/review', protect, adminOnly, async (req, res) => {
  try {
    const { status, reviewNote, monthlyInstallment } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid status.' });
    const loan = await Loan.findById(req.params.id);
    if (!loan) return res.status(404).json({ success: false, message: 'Loan not found.' });
    if (loan.status !== 'pending') return res.status(400).json({ success: false, message: 'Already reviewed.' });
    if (status === 'approved' && monthlyInstallment) loan.monthlyInstallment = Number(monthlyInstallment);
    loan.status = status; loan.reviewNote = reviewNote || ''; loan.reviewedBy = req.user._id; loan.reviewedAt = new Date();
    await loan.save();
    await loan.populate('employee', 'name employeeId department');
    res.json({ success: true, data: loan, message: `Loan ${status}.` });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.put('/loan/:id/disburse', protect, adminOnly, async (req, res) => {
  try {
    const loan = await Loan.findById(req.params.id).populate('employee', 'name employeeId');
    if (!loan) return res.status(404).json({ success: false, message: 'Loan not found.' });
    if (loan.status !== 'approved') return res.status(400).json({ success: false, message: 'Only approved loans can be disbursed.' });
    loan.status = 'active'; loan.disbursedAt = new Date(); loan.outstandingBalance = loan.amount;
    await loan.save();

    const alreadyExistsL = await Expense.findOne({ loanRef: loan._id });
    if (!alreadyExistsL) {
      await Expense.create({
        title:        `Loan Disbursement — ${loan.employee?.name}`,
        amount:       loan.amount,
        category:     'loan',
        date:         loan.disbursedAt,
        description:  `Loan disbursed. Tenure: ${loan.tenureMonths} month(s) at PKR ${loan.monthlyInstallment.toLocaleString()}/mo. Employee: ${loan.employee?.employeeId}`,
        addedBy:      req.user._id,
        loanRef:      loan._id,
        isAutoSalary: true
      });
    }

    res.json({ success: true, data: loan, message: 'Loan disbursed.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

// Admin: record a repayment against an active loan (e.g. once a payroll deduction clears)
router.put('/loan/:id/record-payment', protect, adminOnly, async (req, res) => {
  try {
    const { amount, note } = req.body;
    const amt = Number(amount);
    if (!amt || amt <= 0) return res.status(400).json({ success: false, message: 'Enter a valid payment amount.' });
    const loan = await Loan.findById(req.params.id);
    if (!loan) return res.status(404).json({ success: false, message: 'Loan not found.' });
    if (loan.status !== 'active') return res.status(400).json({ success: false, message: 'Only active loans can receive payments.' });

    loan.payments.push({ amount: amt, note: note || '' });
    loan.totalRepaid += amt;
    loan.outstandingBalance = Math.max(0, loan.outstandingBalance - amt);
    if (loan.outstandingBalance === 0) loan.status = 'completed';
    await loan.save();
    await loan.populate('employee', 'name employeeId department');
    res.json({ success: true, data: loan, message: loan.status === 'completed' ? 'Final payment recorded — loan completed!' : 'Payment recorded.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

/* ── Loan Adjustment Request ───────────────────────────
   Employee on an active loan asks to change the fixed monthly deduction. */

router.post('/loan/:loanId/adjustment', protect, employeeOnly, async (req, res) => {
  try {
    const { requestedInstallment, reason } = req.body;
    const reqAmt = Number(requestedInstallment);
    if (!reqAmt || reqAmt <= 0) return res.status(400).json({ success: false, message: 'Enter a valid installment amount.' });
    if (!reason || reason.trim().length < 5) return res.status(400).json({ success: false, message: 'Reason must be at least 5 characters.' });

    const loan = await Loan.findOne({ _id: req.params.loanId, employee: req.user._id });
    if (!loan) return res.status(404).json({ success: false, message: 'Loan not found.' });
    if (loan.status !== 'active') return res.status(400).json({ success: false, message: 'Only an active loan can have its installment adjusted.' });
    if (reqAmt > loan.outstandingBalance) return res.status(400).json({ success: false, message: 'Installment cannot exceed the outstanding balance.' });

    const pending = await LoanAdjustment.findOne({ loan: loan._id, status: 'pending' });
    if (pending) return res.status(400).json({ success: false, message: 'You already have a pending adjustment request for this loan.' });

    const adj = await LoanAdjustment.create({
      employee: req.user._id, loan: loan._id,
      currentInstallment: loan.monthlyInstallment, requestedInstallment: reqAmt, reason: reason.trim()
    });
    res.status(201).json({ success: true, data: adj, message: 'Loan adjustment request submitted.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/loan/adjustment/my', protect, employeeOnly, async (req, res) => {
  try {
    const data = await LoanAdjustment.find({ employee: req.user._id }).populate('loan', 'amount monthlyInstallment outstandingBalance status').sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.delete('/loan/adjustment/:id/cancel', protect, employeeOnly, async (req, res) => {
  try {
    const adj = await LoanAdjustment.findOne({ _id: req.params.id, employee: req.user._id });
    if (!adj) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (adj.status !== 'pending') return res.status(400).json({ success: false, message: 'Only pending requests can be cancelled.' });
    await LoanAdjustment.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Request cancelled.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/loan/adjustment/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {}; if (req.query.status) q.status = req.query.status;
    const data = await LoanAdjustment.find(q)
      .populate('employee', 'name employeeId department')
      .populate('loan', 'amount monthlyInstallment outstandingBalance')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.put('/loan/adjustment/:id/review', protect, adminOnly, async (req, res) => {
  try {
    const { status, reviewNote } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid status.' });
    const adj = await LoanAdjustment.findById(req.params.id);
    if (!adj) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (adj.status !== 'pending') return res.status(400).json({ success: false, message: 'Already reviewed.' });

    if (status === 'approved') {
      const loan = await Loan.findById(adj.loan);
      if (!loan || loan.status !== 'active') return res.status(400).json({ success: false, message: 'Linked loan is no longer active.' });
      loan.monthlyInstallment = adj.requestedInstallment;
      await loan.save();
    }
    adj.status = status; adj.reviewNote = reviewNote || ''; adj.reviewedBy = req.user._id; adj.reviewedAt = new Date();
    await adj.save();
    await adj.populate([{ path: 'employee', select: 'name employeeId department' }, { path: 'loan', select: 'amount monthlyInstallment outstandingBalance' }]);
    res.json({ success: true, data: adj, message: `Loan adjustment ${status}.` });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

/* ── Provident Fund Withdrawal Request ─────────────────
   Same pending → approved → paid lifecycle as Advance Salary. */

router.post('/pf-withdrawal', protect, employeeOnly, async (req, res) => {
  try {
    const { amount, reason } = req.body;
    const amt = Number(amount);
    if (!amt || amt <= 0) return res.status(400).json({ success: false, message: 'Enter a valid amount.' });
    if (!reason || reason.trim().length < 5) return res.status(400).json({ success: false, message: 'Reason must be at least 5 characters.' });

    const pending = await PFWithdrawal.findOne({ employee: req.user._id, status: { $in: ['pending', 'approved'] } });
    if (pending) return res.status(400).json({ success: false, message: 'You already have an active PF withdrawal request.' });

    const pf = await PFWithdrawal.create({ employee: req.user._id, amount: amt, reason: reason.trim() });
    res.status(201).json({ success: true, data: pf, message: 'PF withdrawal request submitted.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/pf-withdrawal/my', protect, employeeOnly, async (req, res) => {
  try { const data = await PFWithdrawal.find({ employee: req.user._id }).sort({ createdAt: -1 }); res.json({ success: true, data }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.delete('/pf-withdrawal/:id/cancel', protect, employeeOnly, async (req, res) => {
  try {
    const pf = await PFWithdrawal.findOne({ _id: req.params.id, employee: req.user._id });
    if (!pf) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (pf.status !== 'pending') return res.status(400).json({ success: false, message: 'Only pending requests can be cancelled.' });
    await PFWithdrawal.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Request cancelled.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.get('/pf-withdrawal/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {}; if (req.query.status) q.status = req.query.status;
    const data = await PFWithdrawal.find(q).populate('employee', 'name employeeId department').populate('reviewedBy', 'name').sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.put('/pf-withdrawal/:id/review', protect, adminOnly, async (req, res) => {
  try {
    const { status, reviewNote } = req.body;
    if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid status.' });
    const pf = await PFWithdrawal.findById(req.params.id);
    if (!pf) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (pf.status !== 'pending') return res.status(400).json({ success: false, message: 'Already reviewed.' });
    pf.status = status; pf.reviewNote = reviewNote || ''; pf.reviewedBy = req.user._id; pf.reviewedAt = new Date();
    await pf.save();
    await pf.populate('employee', 'name employeeId department');
    res.json({ success: true, data: pf, message: `PF withdrawal ${status}.` });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

router.put('/pf-withdrawal/:id/pay', protect, adminOnly, async (req, res) => {
  try {
    const pf = await PFWithdrawal.findById(req.params.id).populate('employee', 'name employeeId');
    if (!pf) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (pf.status !== 'approved') return res.status(400).json({ success: false, message: 'Only approved requests can be paid.' });
    pf.status = 'paid'; pf.paidAt = new Date();
    await pf.save();

    const alreadyExistsPF = await Expense.findOne({ pfRef: pf._id });
    if (!alreadyExistsPF) {
      await Expense.create({
        title:        `PF Withdrawal — ${pf.employee?.name}`,
        amount:       pf.amount,
        category:     'provident_fund',
        date:         pf.paidAt,
        description:  `Provident fund withdrawal paid. Employee: ${pf.employee?.employeeId}`,
        addedBy:      req.user._id,
        pfRef:        pf._id,
        isAutoSalary: true
      });
    }

    res.json({ success: true, data: pf, message: 'PF withdrawal marked as paid.' });
  } catch (e) { res.status(500).json({ success: false, message: e.message }); }
});

module.exports = router;
