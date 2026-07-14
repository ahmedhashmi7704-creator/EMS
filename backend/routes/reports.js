const express  = require('express');
const router   = express.Router();
const { Report, Attendance, Leave, Payroll, Expense, AdvanceSalary, OvertimeRequest, Reimbursement, Loan, PFWithdrawal, LeaveEncashment } = require('../models/Models');
const Employee = require('../models/Employee');
const { protect, adminOnly } = require('../middleware/auth');

// ── IMPORTANT: specific routes MUST come before /:id wildcard ──

// ── Generate report ───────────────────────────────────
router.post('/generate', protect, adminOnly, async (req, res) => {
  try {
    const { employeeId, month, year, type } = req.body;
    if (!employeeId || !month || !year)
      return res.status(400).json({ success: false, message: 'Employee, month and year required.' });
    const emp = await Employee.findById(employeeId);
    if (!emp) return res.status(404).json({ success: false, message: 'Employee not found.' });
    const startDate  = new Date(year, month - 1, 1);
    const endDate    = new Date(year, month, 0, 23, 59, 59);
    const attendance = await Attendance.find({ employee: employeeId, date: { $gte: startDate, $lte: endDate } }).sort({ date: 1 });
    const leaves     = await Leave.find({ employee: employeeId, startDate: { $gte: startDate, $lte: endDate } }).sort({ startDate: 1 });
    const payroll    = await Payroll.findOne({ employee: employeeId, month: Number(month), year: Number(year) });
    const attSummary = { present: 0, absent: 0, late: 0, half_day: 0, on_leave: 0, totalHours: 0 };
    attendance.forEach(a => {
      if (attSummary[a.status] !== undefined) attSummary[a.status]++;
      attSummary.totalHours += a.hoursWorked || 0;
    });
    const reportData = {
      employee:   { id: emp._id, name: emp.name, employeeId: emp.employeeId, department: emp.department, position: emp.position, email: emp.email },
      period:     { month: Number(month), year: Number(year) },
      attendance: { records: attendance, summary: attSummary },
      leaves:     { records: leaves, total: leaves.reduce((s, l) => s + (l.totalDays || 0), 0) },
      payroll:    payroll || null
    };
    const report = await Report.create({
      employee: employeeId, month: Number(month), year: Number(year),
      type: type || 'combined', data: reportData, generatedBy: req.user._id
    });
    res.status(201).json({ success: true, data: report, message: 'Report generated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── All reports (admin/hr only) ───────────────────────
router.get('/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.employeeId) q.employee = req.query.employeeId;
    if (req.query.month) q.month = Number(req.query.month);
    if (req.query.year)  q.year  = Number(req.query.year);
    const data = await Report.find(q)
      .populate('employee', 'name employeeId department')
      .populate('generatedBy', 'name')
      .sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Employee: reports sent to me (must be before /:id) ──
router.get('/my', protect, async (req, res) => {
  try {
    const q = { employee: req.user._id, sentAt: { $exists: true, $ne: null } };
    const data = await Report.find(q)
      .populate('generatedBy', 'name')
      .sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Expenses (must be before /:id) ───────────────────
router.get('/expenses/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.category) q.category = req.query.category;
    if (req.query.month && req.query.year)
      q.date = { $gte: new Date(req.query.year, req.query.month - 1, 1), $lte: new Date(req.query.year, req.query.month, 0, 23, 59, 59) };
    else if (req.query.year)
      q.date = { $gte: new Date(req.query.year, 0, 1), $lte: new Date(req.query.year, 11, 31) };
    const data  = await Expense.find(q).populate('addedBy', 'name').sort({ date: -1 });
    const total = data.reduce((s, e) => s + e.amount, 0);
    res.json({ success: true, data, total });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/expenses', protect, adminOnly, async (req, res) => {
  try {
    const { title, amount, category, date, description } = req.body;
    if (!title || !amount) return res.status(400).json({ success: false, message: 'Title and amount required.' });
    const e = await Expense.create({
      title, amount: Number(amount), category: category || 'other',
      date: date ? new Date(date) : new Date(), description, addedBy: req.user._id
    });
    res.status(201).json({ success: true, data: e, message: 'Expense added.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/expenses/:id', protect, adminOnly, async (req, res) => {
  try {
    await Expense.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Deleted.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Send report to employee ───────────────────────────
router.put('/:id/send', protect, adminOnly, async (req, res) => {
  try {
    const r = await Report.findByIdAndUpdate(
      req.params.id,
      { sentAt: new Date(), sentBy: req.user._id },
      { new: true }
    ).populate('employee', 'name employeeId');
    if (!r) return res.status(404).json({ success: false, message: 'Not found.' });
    res.json({ success: true, data: r, message: `Report sent to ${r.employee?.name}.` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Edit report (admin/hr only) ───────────────────────
router.put('/:id/edit', protect, adminOnly, async (req, res) => {
  try {
    const { type, notes } = req.body;
    const r = await Report.findById(req.params.id);
    if (!r) return res.status(404).json({ success: false, message: 'Not found.' });
    if (type)              r.type = type;
    if (notes !== undefined) r.data = { ...(r.data || {}), notes };
    await r.save();
    res.json({ success: true, data: r, message: 'Report updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Delete ────────────────────────────────────────────
router.delete('/:id', protect, adminOnly, async (req, res) => {
  try {
    await Report.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Deleted.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});


// Edit expense (admin/hr only)
router.put('/expenses/:id', protect, adminOnly, async (req, res) => {
  try {
    const exp = await Expense.findById(req.params.id);
    if (!exp) return res.status(404).json({ success: false, message: 'Expense not found.' });
    if (exp.isAutoSalary) return res.status(400).json({ success: false, message: 'Auto-generated salary expenses cannot be edited. Edit via Payroll.' });
    const { title, amount, category, date, description } = req.body;
    if (title)       exp.title       = title;
    if (amount)      exp.amount      = Number(amount);
    if (category)    exp.category    = category;
    if (date)        exp.date        = new Date(date);
    if (description !== undefined) exp.description = description;
    await exp.save();
    res.json({ success: true, data: exp, message: 'Expense updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Monthly expense report summary — full Finance view
router.get('/expenses/summary', protect, adminOnly, async (req, res) => {
  try {
    const { month, year } = req.query;
    if (!month || !year) return res.status(400).json({ success: false, message: 'Month and year required.' });
    const startDate = new Date(year, month - 1, 1);
    const endDate   = new Date(year, month, 0, 23, 59, 59);

    const [expenses, paidPayrolls, encashments] = await Promise.all([
      Expense.find({ date: { $gte: startDate, $lte: endDate } }).populate('addedBy','name').sort({ category:1, date:1 }),
      Payroll.find({ month: Number(month), year: Number(year), status:'paid' }).populate('employee','name employeeId department'),
      LeaveEncashment.find({ createdAt: { $gte: startDate, $lte: endDate } }).populate('employee','name employeeId')
    ]);

    const byCategory = {};
    let grandTotal = 0;
    expenses.forEach(e => {
      if (!byCategory[e.category]) byCategory[e.category] = { total: 0, items: [] };
      byCategory[e.category].total += e.amount;
      byCategory[e.category].items.push(e);
      grandTotal += e.amount;
    });

    const totalSalaryPaid  = paidPayrolls.reduce((s, p) => s + (p.netSalary || 0), 0);
    const totalEncashments = encashments.reduce((s, e) => s + (e.totalAmount || 0), 0);
    // Grand total = all expenses (salaries auto-included as expense entries) + non-salary manual expenses
    const combinedTotal = grandTotal;

    res.json({
      success: true,
      data: {
        period:        { month: Number(month), year: Number(year) },
        expenses,
        byCategory,
        grandTotal,
        payroll:       { records: paidPayrolls, total: totalSalaryPaid },
        encashments:   { records: encashments,  total: totalEncashments },
        combinedTotal,
        totalSalaries: totalSalaryPaid,
        summary: {
          totalSalaries:    totalSalaryPaid,
          totalEncashments: totalEncashments,
          totalOtherCosts:  grandTotal - (byCategory.salary?.total || 0),
          grandTotal:       combinedTotal
        }
      }
    });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Finance: all paid money transactions (advances, overtime, reimbursements, loans, PF) ──
router.get('/finance/paid', protect, adminOnly, async (req, res) => {
  try {
    const [advances, overtimes, reimbursements, loans, pfWithdrawals, encashments] = await Promise.all([
      AdvanceSalary.find({ status: 'paid' }).populate('employee', 'name employeeId department').sort({ paidAt: -1 }),
      OvertimeRequest.find({ status: 'paid' }).populate('employee', 'name employeeId department').sort({ paidAt: -1 }),
      Reimbursement.find({ status: 'paid' }).populate('employee', 'name employeeId department').sort({ paidAt: -1 }),
      Loan.find({ status: { $in: ['active', 'completed'] }, disbursedAt: { $exists: true } }).populate('employee', 'name employeeId department').sort({ disbursedAt: -1 }),
      PFWithdrawal.find({ status: 'paid' }).populate('employee', 'name employeeId department').sort({ paidAt: -1 }),
      LeaveEncashment.find({}).populate('employee', 'name employeeId department').sort({ createdAt: -1 }),
    ]);
    res.json({ success: true, data: { advances, overtimes, reimbursements, loans, pfWithdrawals, encashments } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Single report (wildcard — must be LAST) ───────────
router.get('/:id', protect, async (req, res) => {
  try {
    const r = await Report.findById(req.params.id)
      .populate('employee', 'name employeeId department position email')
      .populate('generatedBy', 'name');
    if (!r) return res.status(404).json({ success: false, message: 'Report not found.' });
    const isAdmin = req.userType === 'admin';
    if (!isAdmin) {
      const empId    = req.user._id.toString();
      const repEmpId = r.employee?._id?.toString() || r.employee?.toString();
      if (empId !== repEmpId) return res.status(403).json({ success: false, message: 'Access denied.' });
      if (!r.sentAt)          return res.status(403).json({ success: false, message: 'Report not sent to you yet.' });
    }
    res.json({ success: true, data: r });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
