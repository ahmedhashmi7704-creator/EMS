// const express = require('express');
// const router  = express.Router();
// const { Attendance, AttendanceRequest } = require('../models/Models');
// const { protect, adminOnly, employeeOnly } = require('../middleware/auth');

// // helper: UTC midnight for today (timezone-safe)
// function utcMidnight(offsetMinutes) {
//   const now = new Date();
//   // shift by client timezone offset if sent, otherwise use server UTC
//   const local = offsetMinutes !== undefined
//     ? new Date(now.getTime() - offsetMinutes * 60000)
//     : now;
//   return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
// }

// router.post('/checkin', protect, employeeOnly, async (req, res) => {
//   try {
//     const tz  = parseInt(req.body.tz, 10);
//     const s   = utcMidnight(isNaN(tz) ? undefined : tz);
//     const e   = new Date(s.getTime() + 86400000);

//     // Check for existing record first
//     const existing = await Attendance.findOne({ employee: req.user._id, date: { $gte: s, $lt: e } });
//     if (existing?.checkIn) {
//       return res.status(400).json({ success: false, message: 'Already checked in today.' });
//     }

//     const now    = new Date();
//     const nineAM = new Date(s.getTime() + 9 * 3600000);
//     const status = now > nineAM ? 'late' : 'present';

//     // Use findOneAndUpdate with upsert to avoid E11000 duplicate key on race conditions
//     const rec = await Attendance.findOneAndUpdate(
//       { employee: req.user._id, date: { $gte: s, $lt: e } },
//       { $set: { employee: req.user._id, date: s, checkIn: now, status } },
//       { new: true, upsert: true, setDefaultsOnInsert: true }
//     );
//     res.status(201).json({ success: true, data: rec, message: 'Checked in!' });
//   } catch (err) {
//     if (err.code === 11000) {
//       return res.status(400).json({ success: false, message: 'Already checked in today.' });
//     }
//     res.status(500).json({ success: false, message: err.message });
//   }
// });

// router.put('/checkout', protect, employeeOnly, async (req, res) => {
//   try {
//     const tz  = parseInt(req.body.tz, 10);
//     const s   = utcMidnight(isNaN(tz) ? undefined : tz);
//     const e   = new Date(s.getTime() + 86400000);
//     const rec = await Attendance.findOne({ employee: req.user._id, date: { $gte: s, $lt: e } });
//     if (!rec?.checkIn) return res.status(400).json({ success: false, message: 'No check-in found today.' });
//     if (rec.checkOut) return res.status(400).json({ success: false, message: 'Already checked out.' });
//     rec.checkOut = new Date(); await rec.save();
//     res.json({ success: true, data: rec, message: `Checked out! Hours: ${rec.hoursWorked}` });
//   } catch (err) { res.status(500).json({ success: false, message: err.message }); }
// });

// router.get('/my', protect, employeeOnly, async (req, res) => {
//   try {
//     const { month, year, tz } = req.query;
//     const tzOff = parseInt(tz, 10);
//     const q = { employee: req.user._id };
//     if (month && year) {
//       const m = parseInt(month, 10) - 1;
//       const y = parseInt(year, 10);
//       q.date = { $gte: new Date(Date.UTC(y, m, 1)), $lte: new Date(Date.UTC(y, m + 1, 0, 23, 59, 59)) };
//     }
//     const records = await Attendance.find(q).sort({ date: -1 });
//     // Find today's record using UTC midnight comparison
//     const todayUTC = utcMidnight(isNaN(tzOff) ? undefined : tzOff);
//     const todayRecord = records.find(r => {
//       const d = new Date(r.date);
//       return d.getUTCFullYear() === todayUTC.getUTCFullYear()
//           && d.getUTCMonth()    === todayUTC.getUTCMonth()
//           && d.getUTCDate()     === todayUTC.getUTCDate();
//     }) || null;
//     res.json({ success: true, data: records, todayRecord });
//   } catch (err) { res.status(500).json({ success: false, message: err.message }); }
// });

// router.get('/all', protect, adminOnly, async (req, res) => {
//   try {
//     const { employeeId, month, year, date } = req.query;
//     const q = {};
//     if (employeeId) q.employee = employeeId;
//     if (date) { const d=new Date(date); d.setHours(0,0,0,0); const n=new Date(d); n.setDate(d.getDate()+1); q.date={$gte:d,$lt:n}; }
//     else if (month && year) q.date = { $gte: new Date(year, month-1, 1), $lte: new Date(year, month, 0, 23, 59, 59) };
//     const records = await Attendance.find(q).populate('employee','name employeeId department').sort({ date: -1 });
//     res.json({ success: true, data: records, count: records.length });
//   } catch (err) { res.status(500).json({ success: false, message: err.message }); }
// });

// /* ── Attendance Correction Requests ──────────────────────
//    Employee asks HR/Admin to add or fix a check-in/check-out for a given
//    date (e.g. forgot to check in, system issue, etc). Admin/HR review and,
//    if approved, the actual Attendance record is created/updated. */

// const toTimeOnDate = (dateStr, hhmm) => {
//   if (!hhmm) return null;
//   const [h, m] = hhmm.split(':').map(Number);
//   const d = new Date(dateStr);
//   d.setHours(h || 0, m || 0, 0, 0);
//   return d;
// };

// // Employee: submit a correction request
// router.post('/request', protect, employeeOnly, async (req, res) => {
//   try {
//     const { date, checkIn, checkOut, reason } = req.body;
//     if (!date) return res.status(400).json({ success: false, message: 'Date is required.' });
//     if (!checkIn && !checkOut) return res.status(400).json({ success: false, message: 'Provide at least a check-in or check-out time.' });
//     if (!reason || reason.trim().length < 5) return res.status(400).json({ success: false, message: 'Reason must be at least 5 characters.' });

//     const reqDate = new Date(date);
//     if (reqDate > new Date()) return res.status(400).json({ success: false, message: 'Cannot request a future date.' });

//     const ar = await AttendanceRequest.create({
//       employee: req.user._id, date: reqDate, checkIn: checkIn || '', checkOut: checkOut || '', reason: reason.trim()
//     });
//     res.status(201).json({ success: true, data: ar, message: 'Attendance request submitted.' });
//   } catch (err) { res.status(500).json({ success: false, message: err.message }); }
// });

// // Employee: view own requests
// router.get('/request/my', protect, employeeOnly, async (req, res) => {
//   try {
//     const data = await AttendanceRequest.find({ employee: req.user._id }).sort({ createdAt: -1 });
//     res.json({ success: true, data });
//   } catch (err) { res.status(500).json({ success: false, message: err.message }); }
// });

// // Employee: cancel a still-pending request
// router.delete('/request/:id/cancel', protect, employeeOnly, async (req, res) => {
//   try {
//     const ar = await AttendanceRequest.findOne({ _id: req.params.id, employee: req.user._id });
//     if (!ar) return res.status(404).json({ success: false, message: 'Request not found.' });
//     if (ar.status !== 'pending') return res.status(400).json({ success: false, message: 'Only pending requests can be cancelled.' });
//     await AttendanceRequest.findByIdAndDelete(req.params.id);
//     res.json({ success: true, message: 'Request cancelled.' });
//   } catch (err) { res.status(500).json({ success: false, message: err.message }); }
// });

// // Admin/HR: view all correction requests (optional status filter)
// router.get('/request/all', protect, adminOnly, async (req, res) => {
//   try {
//     const q = {};
//     if (req.query.status) q.status = req.query.status;
//     const data = await AttendanceRequest.find(q)
//       .populate('employee', 'name employeeId department')
//       .populate('reviewedBy', 'name')
//       .sort({ createdAt: -1 });
//     res.json({ success: true, data });
//   } catch (err) { res.status(500).json({ success: false, message: err.message }); }
// });

// // Admin/HR: approve or reject — on approval, create/update the real Attendance record
// router.put('/request/:id/review', protect, adminOnly, async (req, res) => {
//   try {
//     const { status, reviewNote } = req.body;
//     if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid status.' });

//     const ar = await AttendanceRequest.findById(req.params.id);
//     if (!ar) return res.status(404).json({ success: false, message: 'Request not found.' });
//     if (ar.status !== 'pending') return res.status(400).json({ success: false, message: 'Request already reviewed.' });

//     if (status === 'approved') {
//       const s = new Date(ar.date); s.setHours(0, 0, 0, 0);
//       const e = new Date(s); e.setDate(e.getDate() + 1);
//       let rec = await Attendance.findOne({ employee: ar.employee, date: { $gte: s, $lt: e } });

//       const newCheckIn  = ar.checkIn  ? toTimeOnDate(s, ar.checkIn)  : (rec?.checkIn  || null);
//       const newCheckOut = ar.checkOut ? toTimeOnDate(s, ar.checkOut) : (rec?.checkOut || null);

//       if (rec) {
//         if (newCheckIn)  rec.checkIn  = newCheckIn;
//         if (newCheckOut) rec.checkOut = newCheckOut;
//         if (rec.status === 'absent') rec.status = 'present';
//         await rec.save();
//       } else {
//         rec = await Attendance.create({
//           employee: ar.employee, date: s, checkIn: newCheckIn, checkOut: newCheckOut, status: 'present'
//         });
//       }
//     }

//     ar.status = status; ar.reviewNote = reviewNote || ''; ar.reviewedBy = req.user._id; ar.reviewedAt = new Date();
//     await ar.save();
//     await ar.populate([{ path: 'employee', select: 'name employeeId department' }, { path: 'reviewedBy', select: 'name' }]);
//     res.json({ success: true, data: ar, message: `Attendance request ${status}.` });
//   } catch (err) { res.status(500).json({ success: false, message: err.message }); }
// });

// module.exports = router;

const express = require('express');
const router  = express.Router();
const { Attendance, AttendanceRequest } = require('../models/Models');
const { protect, adminOnly, employeeOnly } = require('../middleware/auth');

// ── UTC midnight helper ────────────────────────────────────────────────────────
function utcMidnight(offsetMinutes) {
  const now   = new Date();
  const local = offsetMinutes !== undefined
    ? new Date(now.getTime() - offsetMinutes * 60000)
    : now;
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
}

// ── Shared: check if an approved request exists for employee+date ──────────────
async function getApprovedRequest(employeeId, dayStart, dayEnd) {
  return AttendanceRequest.findOne({
    employee: employeeId,
    date:     { $gte: dayStart, $lt: dayEnd },
    status:   'approved',
  });
}

// ── POST /checkin ──────────────────────────────────────────────────────────────
router.post('/checkin', protect, employeeOnly, async (req, res) => {
  try {
    const tz = parseInt(req.body.tz, 10);
    const s  = utcMidnight(isNaN(tz) ? undefined : tz);
    const e  = new Date(s.getTime() + 86400000);

    // Block if an approved attendance request already covers today
    const approvedReq = await getApprovedRequest(req.user._id, s, e);
    if (approvedReq) {
      return res.status(400).json({
        success: false,
        message: 'Attendance already marked via an approved request. You cannot self check-in.',
      });
    }

    const existing = await Attendance.findOne({ employee: req.user._id, date: { $gte: s, $lt: e } });
    if (existing?.checkIn) {
      return res.status(400).json({ success: false, message: 'Already checked in today.' });
    }

    const now    = new Date();
    const nineAM = new Date(s.getTime() + 9 * 3600000);
    const status = now > nineAM ? 'late' : 'present';

    const rec = await Attendance.findOneAndUpdate(
      { employee: req.user._id, date: { $gte: s, $lt: e } },
      { $set: { employee: req.user._id, date: s, checkIn: now, status } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    res.status(201).json({ success: true, data: rec, message: 'Checked in!' });
  } catch (err) {
    if (err.code === 11000) return res.status(400).json({ success: false, message: 'Already checked in today.' });
    res.status(500).json({ success: false, message: err.message });
  }
});

// ── PUT /checkout ──────────────────────────────────────────────────────────────
router.put('/checkout', protect, employeeOnly, async (req, res) => {
  try {
    const tz = parseInt(req.body.tz, 10);
    const s  = utcMidnight(isNaN(tz) ? undefined : tz);
    const e  = new Date(s.getTime() + 86400000);

    // Block checkout if record was locked by an approved request
    const rec = await Attendance.findOne({ employee: req.user._id, date: { $gte: s, $lt: e } });
    if (rec?.lockedByRequest) {
      return res.status(400).json({
        success: false,
        message: 'Attendance already marked via an approved request.',
      });
    }
    if (!rec?.checkIn) return res.status(400).json({ success: false, message: 'No check-in found today.' });
    if (rec.checkOut)  return res.status(400).json({ success: false, message: 'Already checked out.' });

    rec.checkOut = new Date();
    await rec.save();
    res.json({ success: true, data: rec, message: `Checked out! Hours: ${rec.hoursWorked}` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── GET /my ───────────────────────────────────────────────────────────────────
router.get('/my', protect, employeeOnly, async (req, res) => {
  try {
    const { month, year, tz } = req.query;
    const tzOff  = parseInt(tz, 10);
    const q      = { employee: req.user._id };
    if (month && year) {
      const m = parseInt(month, 10) - 1;
      const y = parseInt(year,  10);
      q.date  = { $gte: new Date(Date.UTC(y, m, 1)), $lte: new Date(Date.UTC(y, m + 1, 0, 23, 59, 59)) };
    }
    const records = await Attendance.find(q).sort({ date: -1 });

    const todayUTC   = utcMidnight(isNaN(tzOff) ? undefined : tzOff);
    const todayEnd   = new Date(todayUTC.getTime() + 86400000);
    const todayRecord = records.find(r => {
      const d = new Date(r.date);
      return d.getUTCFullYear() === todayUTC.getUTCFullYear()
          && d.getUTCMonth()    === todayUTC.getUTCMonth()
          && d.getUTCDate()     === todayUTC.getUTCDate();
    }) || null;

    // Tell the frontend whether today is locked by an approved request
    const todayApprovedRequest = await getApprovedRequest(req.user._id, todayUTC, todayEnd);

    res.json({
      success: true,
      data: records,
      todayRecord,
      todayLockedByRequest: !!todayApprovedRequest,
    });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── GET /all (admin) ──────────────────────────────────────────────────────────
// Returns one record per employee per day — if lockedByRequest, that is the
// canonical record; never returns duplicates.
router.get('/all', protect, adminOnly, async (req, res) => {
  try {
    const { employeeId, month, year, date } = req.query;
    const q = {};
    if (employeeId) q.employee = employeeId;
    if (date) {
      const d = new Date(date); d.setHours(0, 0, 0, 0);
      const n = new Date(d);    n.setDate(d.getDate() + 1);
      q.date  = { $gte: d, $lt: n };
    } else if (month && year) {
      q.date = {
        $gte: new Date(year, month - 1, 1),
        $lte: new Date(year, month, 0, 23, 59, 59),
      };
    }

    const records = await Attendance
      .find(q)
      .populate('employee', 'name employeeId department')
      .populate('fromRequest')
      .sort({ date: -1 });

    // Deduplicate: if multiple records exist for same employee+day (legacy data),
    // prefer the lockedByRequest one; otherwise take the first (most recent).
    const seen = new Map();
    const deduped = [];
    for (const rec of records) {
      const key = `${rec.employee?._id}_${new Date(rec.date).toISOString().split('T')[0]}`;
      if (!seen.has(key)) {
        seen.set(key, rec);
        deduped.push(rec);
      } else if (rec.lockedByRequest) {
        // Replace the existing entry with the request-approved one
        const idx = deduped.findIndex(r => `${r.employee?._id}_${new Date(r.date).toISOString().split('T')[0]}` === key);
        if (idx !== -1) deduped[idx] = rec;
      }
    }

    res.json({ success: true, data: deduped, count: deduped.length });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ── Attendance Correction Requests ────────────────────────────────────────────

const toTimeOnDate = (dateStr, hhmm) => {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date(dateStr);
  d.setHours(h || 0, m || 0, 0, 0);
  return d;
};

// Employee: submit a correction request
router.post('/request', protect, employeeOnly, async (req, res) => {
  try {
    const { date, checkIn, checkOut, reason } = req.body;
    if (!date)                return res.status(400).json({ success: false, message: 'Date is required.' });
    if (!checkIn && !checkOut) return res.status(400).json({ success: false, message: 'Provide at least a check-in or check-out time.' });
    if (!reason || reason.trim().length < 5) return res.status(400).json({ success: false, message: 'Reason must be at least 5 characters.' });

    const reqDate = new Date(date);
    if (reqDate > new Date()) return res.status(400).json({ success: false, message: 'Cannot request a future date.' });

    // Prevent duplicate pending request for same employee + date
    const dupCheck = await AttendanceRequest.findOne({
      employee: req.user._id,
      date:     { $gte: new Date(date), $lt: new Date(new Date(date).getTime() + 86400000) },
      status:   'pending',
    });
    if (dupCheck) return res.status(400).json({ success: false, message: 'You already have a pending request for this date.' });

    const ar = await AttendanceRequest.create({
      employee: req.user._id,
      date:     reqDate,
      checkIn:  checkIn  || '',
      checkOut: checkOut || '',
      reason:   reason.trim(),
    });
    res.status(201).json({ success: true, data: ar, message: 'Attendance request submitted.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Employee: view own requests
router.get('/request/my', protect, employeeOnly, async (req, res) => {
  try {
    const data = await AttendanceRequest.find({ employee: req.user._id }).sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Employee: cancel a still-pending request
router.delete('/request/:id/cancel', protect, employeeOnly, async (req, res) => {
  try {
    const ar = await AttendanceRequest.findOne({ _id: req.params.id, employee: req.user._id });
    if (!ar) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (ar.status !== 'pending') return res.status(400).json({ success: false, message: 'Only pending requests can be cancelled.' });
    await AttendanceRequest.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Request cancelled.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Admin/HR: view all correction requests (optional status filter)
router.get('/request/all', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.status) q.status = req.query.status;
    const data = await AttendanceRequest.find(q)
      .populate('employee',   'name employeeId department')
      .populate('reviewedBy', 'name')
      .sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Admin/HR: approve or reject
// On APPROVE  → upsert the Attendance record, mark lockedByRequest = true, store fromRequest ref
//               Delete any unlocked duplicate for the same employee+day to prevent double records
// On REJECT   → if a lockedByRequest record exists for that day, remove the lock so employee can self-mark
router.put('/request/:id/review', protect, adminOnly, async (req, res) => {
  try {
    const { status, reviewNote } = req.body;
    if (!['approved', 'rejected'].includes(status))
      return res.status(400).json({ success: false, message: 'Invalid status.' });

    const ar = await AttendanceRequest.findById(req.params.id);
    if (!ar) return res.status(404).json({ success: false, message: 'Request not found.' });
    if (ar.status !== 'pending') return res.status(400).json({ success: false, message: 'Request already reviewed.' });

    const s = new Date(ar.date); s.setHours(0, 0, 0, 0);
    const e = new Date(s);       e.setDate(e.getDate() + 1);

    if (status === 'approved') {
      const newCheckIn  = ar.checkIn  ? toTimeOnDate(s, ar.checkIn)  : null;
      const newCheckOut = ar.checkOut ? toTimeOnDate(s, ar.checkOut) : null;

      // Remove any self-marked (non-locked) record for the same day to prevent duplicates
      await Attendance.deleteMany({
        employee:        ar.employee,
        date:            { $gte: s, $lt: e },
        lockedByRequest: { $ne: true },
      });

      // Upsert the single canonical attendance record, locked by this request
      await Attendance.findOneAndUpdate(
        { employee: ar.employee, date: { $gte: s, $lt: e } },
        {
          $set: {
            employee:        ar.employee,
            date:            s,
            checkIn:         newCheckIn,
            checkOut:        newCheckOut,
            status:          'present',
            fromRequest:     ar._id,
            lockedByRequest: true,
          },
        },
        { new: true, upsert: true, setDefaultsOnInsert: true }
      );
    }

    if (status === 'rejected') {
      // If this request had previously been approved (edge case re-review), unlock the record
      await Attendance.updateMany(
        { employee: ar.employee, date: { $gte: s, $lt: e }, fromRequest: ar._id },
        { $set: { lockedByRequest: false, fromRequest: null } }
      );
    }

    ar.status     = status;
    ar.reviewNote = reviewNote || '';
    ar.reviewedBy = req.user._id;
    ar.reviewedAt = new Date();
    await ar.save();
    await ar.populate([
      { path: 'employee',   select: 'name employeeId department' },
      { path: 'reviewedBy', select: 'name' },
    ]);

    res.json({ success: true, data: ar, message: `Attendance request ${status}.` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
