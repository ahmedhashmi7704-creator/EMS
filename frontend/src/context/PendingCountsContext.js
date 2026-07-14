// import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
// import {
//   allAttendanceRequests, allLeaves, allEncashmentRequests,
//   allOvertime, allReimbursements, allLoans, allPFWithdrawals, allAdvanceSalary,
//   myAttendanceRequests, myLeaves as myLeavesApi,
//   myEncashmentRequests, myOvertime, myReimbursements,
//   myLoans, myPFWithdrawals, myAdvanceSalary,
//   myProjects as myProjectsApi, getTasks, getAnnouncements,
// } from '../api';

// // ── Default empty counts shape ────────────────────────────────────────────────
// const EMPTY = {
//   // admin/HR badges (nav)
//   attendance: 0,   // attendance correction requests pending
//   leaves:     0,   // leave requests pending
//   payroll:    0,   // overtime+reimb+loan+pf+encashment+advance pending (finance badge, summed)
//   employees:  0,   // (reserved – can use for onboarding pending)
//   // admin/HR granular payroll sub-categories (for notification bell dropdown)
//   advance:       0,
//   encashment:    0,
//   overtime:      0,
//   reimbursement: 0,
//   loan:          0,
//   pf:            0,
//   // employee badges
//   myLeaves:      0,  // their own pending leave requests
//   myAttendance:  0,  // their own pending attendance requests
//   myPayroll:     0,  // their own pending payroll requests (summed)
//   // employee granular payroll sub-categories
//   myAdvance:       0,
//   myEncashment:    0,
//   myOvertime:      0,
//   myReimbursement: 0,
//   myLoan:          0,
//   myPf:            0,
//   // employee misc
//   myProjects:      0,  // assigned active projects
//   myTasks:         0,  // pending/in-progress tasks
//   announcements:   0,  // unread announcements
// };

// const Ctx = createContext({ counts: EMPTY, refresh: () => {} });
// export const usePendingCounts = () => useContext(Ctx);

// const POLL_MS = 90_000;
// const ANN_SEEN_KEY = 'hrms3_ann_last_seen'; // ISO timestamp of last announcements view

// const safeLen = r => {
//   if (r.status !== 'fulfilled') return 0;
//   const d = r.value?.data;
//   if (!d) return 0;
//   if (Array.isArray(d.data))    return d.data.filter(x => x.status === 'pending').length;
//   if (Array.isArray(d))         return d.filter(x => x.status === 'pending').length;
//   return d.count || 0;
// };

// export function PendingCountsProvider({ children, role }) {
//   // role: 'admin' | 'employee'
//   const [counts, setCounts] = useState(EMPTY);
//   const timer  = useRef(null);
//   const alive  = useRef(true);

//   const loadAdmin = useCallback(async () => {
//     try {
//       const [attR, leaveR, encR, ovR, reimR, loanR, pfR, advR] = await Promise.allSettled([
//         allAttendanceRequests({ status: 'pending' }),
//         allLeaves({ status: 'pending' }),
//         allEncashmentRequests({ status: 'pending' }),
//         allOvertime({ status: 'pending' }),
//         allReimbursements({ status: 'pending' }),
//         allLoans({ status: 'pending' }),
//         allPFWithdrawals({ status: 'pending' }),
//         allAdvanceSalary({ status: 'pending' }),
//       ]);
//       if (!alive.current) return;
//       const advance       = safeLen(advR);
//       const encashment     = safeLen(encR);
//       const overtime       = safeLen(ovR);
//       const reimbursement  = safeLen(reimR);
//       const loan           = safeLen(loanR);
//       const pf             = safeLen(pfR);
//       setCounts(p => ({
//         ...p,
//         attendance: safeLen(attR),
//         leaves:     safeLen(leaveR),
//         payroll:    advance + encashment + overtime + reimbursement + loan + pf,
//         advance, encashment, overtime, reimbursement, loan, pf,
//       }));
//     } catch {}
//   }, []);

//   const loadEmployee = useCallback(async () => {
//     try {
//       const [attR, leaveR, encR, ovR, reimR, loanR, pfR, advR, projR, taskR, annR] = await Promise.allSettled([
//         myAttendanceRequests(),
//         myLeavesApi(),
//         myEncashmentRequests(),
//         myOvertime(),
//         myReimbursements(),
//         myLoans(),
//         myPFWithdrawals(),
//         myAdvanceSalary(),
//         myProjectsApi(),
//         getTasks(),
//         getAnnouncements(),
//       ]);
//       if (!alive.current) return;
//       // myLeaves returns {data, balance} not array at top level
//       const myLeavePending = leaveR.status === 'fulfilled'
//         ? (leaveR.value?.data?.data || []).filter(x => x.status === 'pending').length
//         : 0;
//       const myAttPending = attR.status === 'fulfilled'
//         ? (attR.value?.data?.data || []).filter(x => x.status === 'pending').length
//         : 0;
//       const myAdvance       = safeLen(advR);
//       const myEncashment    = safeLen(encR);
//       const myOvertimeCnt   = safeLen(ovR);
//       const myReimbursement = safeLen(reimR);
//       const myLoan          = safeLen(loanR);
//       const myPf            = safeLen(pfR);
//       const myPay           = myAdvance + myEncashment + myOvertimeCnt + myReimbursement + myLoan + myPf;

//       // Active assigned projects (not completed/cancelled)
//       const myProjects = projR.status === 'fulfilled'
//         ? (projR.value?.data?.data || []).filter(p => !['completed','cancelled'].includes(p.status)).length
//         : 0;

//       // Pending/in-progress/review tasks
//       const myTasks = taskR.status === 'fulfilled'
//         ? (taskR.value?.data?.data || []).filter(t => t.status !== 'done').length
//         : 0;

//       // Unread announcements — created after last-seen timestamp
//       let announcements = 0;
//       if (annR.status === 'fulfilled') {
//         const list = annR.value?.data?.data || [];
//         let lastSeen = 0;
//         try { lastSeen = Number(localStorage.getItem(ANN_SEEN_KEY)) || 0; } catch {}
//         announcements = list.filter(a => new Date(a.createdAt).getTime() > lastSeen).length;
//       }

//       setCounts(p => ({
//         ...p,
//         myLeaves: myLeavePending,
//         myAttendance: myAttPending,
//         myPayroll: myPay,
//         myAdvance, myEncashment, myOvertime: myOvertimeCnt, myReimbursement, myLoan, myPf,
//         myProjects, myTasks, announcements,
//       }));
//     } catch {}
//   }, []);

//   const load = role === 'admin' ? loadAdmin : loadEmployee;

//   useEffect(() => {
//     alive.current = true;
//     load();
//     timer.current = setInterval(load, POLL_MS);
//     return () => { alive.current = false; clearInterval(timer.current); };
//   }, [load]);

//   return <Ctx.Provider value={{ counts, refresh: load }}>{children}</Ctx.Provider>;
// }

// // ── Helper: mark announcements as seen (call when employee opens Announcements page) ──
// export function markAnnouncementsSeen() {
//   try { localStorage.setItem(ANN_SEEN_KEY, String(Date.now())); } catch {}
// }


import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
allAttendanceRequests, allLeaves, allEncashmentRequests,
allOvertime, allReimbursements, allLoans, allPFWithdrawals, allAdvanceSalary,
myAttendanceRequests, myLeaves as myLeavesApi,
myEncashmentRequests, myOvertime, myReimbursements,
myLoans, myPFWithdrawals, myAdvanceSalary,
myProjects as myProjectsApi, getTasks, getAnnouncements,
chatUnreadCount,
} from '../api';

// ── Default empty counts shape ────────────────────────────────────────────────
const EMPTY = {
// admin/HR badges (nav)
attendance: 0, // attendance correction requests pending
leaves: 0, // leave requests pending
payroll: 0, // overtime+reimb+loan+pf+encashment+advance pending (finance badge, summed)
employees: 0, // (reserved – can use for onboarding pending)
// admin/HR granular payroll sub-categories (for notification bell dropdown)
advance: 0,
encashment: 0,
overtime: 0,
reimbursement: 0,
loan: 0,
pf: 0,
// employee badges
myLeaves: 0, // their own pending leave requests
myAttendance: 0, // their own pending attendance requests
myPayroll: 0, // their own pending payroll requests (summed)
// employee granular payroll sub-categories
myAdvance: 0,
myEncashment: 0,
myOvertime: 0,
myReimbursement: 0,
myLoan: 0,
myPf: 0,
// employee misc
myProjects: 0, // assigned active projects
myTasks: 0, // pending/in-progress tasks
announcements: 0, // unread announcements
// shared
chatUnread: 0, // unread chat messages (admin + employee)
};

const Ctx = createContext({ counts: EMPTY, refresh: () => {} });
export const usePendingCounts = () => useContext(Ctx);

const POLL_MS = 90_000;
const ANN_SEEN_KEY = 'hrms3_ann_last_seen'; // ISO timestamp of last announcements view

const safeLen = r => {
if (r.status !== 'fulfilled') return 0;
const d = r.value?.data;
if (!d) return 0;
if (Array.isArray(d.data)) return d.data.filter(x => x.status === 'pending').length;
if (Array.isArray(d)) return d.filter(x => x.status === 'pending').length;
return d.count || 0;
};

export function PendingCountsProvider({ children, role }) {
// role: 'admin' | 'employee'
const [counts, setCounts] = useState(EMPTY);
const timer = useRef(null);
const alive = useRef(true);

const loadAdmin = useCallback(async () => {
try {
const [attR, leaveR, encR, ovR, reimR, loanR, pfR, advR, chatR] = await Promise.allSettled([
allAttendanceRequests({ status: 'pending' }),
allLeaves({ status: 'pending' }),
allEncashmentRequests({ status: 'pending' }),
allOvertime({ status: 'pending' }),
allReimbursements({ status: 'pending' }),
allLoans({ status: 'pending' }),
allPFWithdrawals({ status: 'pending' }),
allAdvanceSalary({ status: 'pending' }),
chatUnreadCount(),
]);
if (!alive.current) return;
const advance = safeLen(advR);
const encashment = safeLen(encR);
const overtime = safeLen(ovR);
const reimbursement = safeLen(reimR);
const loan = safeLen(loanR);
const pf = safeLen(pfR);
const chatUnread = chatR.status === 'fulfilled'
? (chatR.value?.data?.data?.count || 0)
: 0;
setCounts(p => ({
...p,
attendance: safeLen(attR),
leaves: safeLen(leaveR),
payroll: advance + encashment + overtime + reimbursement + loan + pf,
advance, encashment, overtime, reimbursement, loan, pf,
chatUnread,
}));
} catch {}
}, []);

const loadEmployee = useCallback(async () => {
try {
const [attR, leaveR, encR, ovR, reimR, loanR, pfR, advR, projR, taskR, annR, chatR] = await Promise.allSettled([
myAttendanceRequests(),
myLeavesApi(),
myEncashmentRequests(),
myOvertime(),
myReimbursements(),
myLoans(),
myPFWithdrawals(),
myAdvanceSalary(),
myProjectsApi(),
getTasks(),
getAnnouncements(),
chatUnreadCount(),
]);
if (!alive.current) return;
// myLeaves returns {data, balance} not array at top level
const myLeavePending = leaveR.status === 'fulfilled'
? (leaveR.value?.data?.data || []).filter(x => x.status === 'pending').length
: 0;
const myAttPending = attR.status === 'fulfilled'
? (attR.value?.data?.data || []).filter(x => x.status === 'pending').length
: 0;
const myAdvance = safeLen(advR);
const myEncashment = safeLen(encR);
const myOvertimeCnt = safeLen(ovR);
const myReimbursement = safeLen(reimR);
const myLoan = safeLen(loanR);
const myPf = safeLen(pfR);
const myPay = myAdvance + myEncashment + myOvertimeCnt + myReimbursement + myLoan + myPf;

// Active assigned projects (not completed/cancelled)
const myProjects = projR.status === 'fulfilled'
? (projR.value?.data?.data || []).filter(p => !['completed','cancelled'].includes(p.status)).length
: 0;

// Pending/in-progress/review tasks
const myTasks = taskR.status === 'fulfilled'
? (taskR.value?.data?.data || []).filter(t => t.status !== 'done').length
: 0;

// Unread announcements — created after last-seen timestamp
let announcements = 0;
if (annR.status === 'fulfilled') {
const list = annR.value?.data?.data || [];
let lastSeen = 0;
try { lastSeen = Number(localStorage.getItem(ANN_SEEN_KEY)) || 0; } catch {}
announcements = list.filter(a => new Date(a.createdAt).getTime() > lastSeen).length;
}

const chatUnread = chatR.status === 'fulfilled'
? (chatR.value?.data?.data?.count || 0)
: 0;

setCounts(p => ({
...p,
myLeaves: myLeavePending,
myAttendance: myAttPending,
myPayroll: myPay,
myAdvance, myEncashment, myOvertime: myOvertimeCnt, myReimbursement, myLoan, myPf,
myProjects, myTasks, announcements,
chatUnread,
}));
} catch {}
}, []);

const load = role === 'admin' ? loadAdmin : loadEmployee;

useEffect(() => {
alive.current = true;
load();
timer.current = setInterval(load, POLL_MS);
return () => { alive.current = false; clearInterval(timer.current); };
}, [load]);

return <Ctx.Provider value={{ counts, refresh: load }}>{children}</Ctx.Provider>;
}

// ── Helper: mark announcements as seen (call when employee opens Announcements page) ──
export function markAnnouncementsSeen() {
try { localStorage.setItem(ANN_SEEN_KEY, String(Date.now())); } catch {}
}
