import React, { useEffect, useState, useRef } from 'react';
import { downloadReportAsPDF } from '../../utils/reportUtils';
import { useAuth } from '../../context/AuthContext';
import { myAttendance, myLeaves, myPayroll, checkIn, checkOut, applyLeave, cancelLeave, getHolidays, myReports, getReport, getEmployeeDocuments, uploadEmployeeDocument, getDocumentFile, deleteDocument, getTasks, updateTask, applyAdvanceSalary, myAdvanceSalary, cancelAdvanceSalary, requestAttendance, myAttendanceRequests, cancelAttendanceRequest, myProjects, applyEncashmentRequest, myEncashmentRequests, cancelEncashmentRequest, applyOvertime, myOvertime, cancelOvertime, applyReimbursement, myReimbursements, cancelReimbursement, applyLoan, myLoans, cancelLoan as cancelLoanReq, applyLoanAdjustment, myLoanAdjustments, cancelLoanAdjustment, applyPFWithdrawal, myPFWithdrawals, cancelPFWithdrawal } from '../../api';
import { Clock, LogIn, LogOut, Plus, X, Trash2,  } from 'lucide-react';
import { usePendingCounts } from '../../context/PendingCountsContext';
import { BarChart, PieChart } from '../../components/Charts';
import toast from 'react-hot-toast';


// ── Decode JWT to get user id synchronously ──────────────────────────────────
// Always use this for localStorage keys — never user?._id directly, which is
// undefined on first render (before async getMe resolves) causing saves to wrong key.
function getUidFromToken() {
  try {
    const t = localStorage.getItem('hrms_token');
    if (!t) return 'guest';
    const id = JSON.parse(atob(t.split('.')[1])).id;
    return id ? String(id) : 'guest';
  } catch { return 'guest'; }
}

// ── Employee dashboard defaults ───────────────────────────────────────────────
const EMP_TILES_DEFAULT = [
  { key: 'attendance',    label: 'Attendance',    desc: 'View records'           },
  { key: 'leaves',        label: 'Apply Leave',   desc: 'Submit a leave request' },
  { key: 'payroll',       label: 'Payroll',       desc: 'Payslips & requests'    },
  { key: 'projects',      label: 'Projects',      desc: 'Assigned projects'   ,   },
  { key: 'tasks',         label: 'My Tasks',      desc: 'View your tasks'        },
  { key: 'reports',       label: 'My Reports',    desc: 'View your reports'      },
  { key: 'documents',     label: 'Documents',     desc: 'Your files & docs'      },
  { key: 'announcements', label: 'Announcements', desc: 'Company updates'        },
 
];


// Info panels — checkin and leavebal are BOTH swappable.
// When they are in positions 0 and 1 (either order) they render side-by-side.
const EMP_INFO_DEFAULT = [
  { key: 'checkin',     label: 'Check In / Out'       },
  { key: 'leavebal',    label: 'Leave Balance'         },
  { key: 'recentleave', label: 'Recent Leave Requests' },
];

// ── LocalStorage keys always include uid ─────────────────────────────────────
const LS_TILE = uid => `hrms3_emp_tiles_${uid}`;
const LS_INFO = uid => `hrms3_emp_info_${uid}`;

function lsLoad(key, defaults) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaults;
    const keys    = JSON.parse(raw);
    const sorted  = keys.map(k => defaults.find(d => d.key === k)).filter(Boolean);
    const missing = defaults.filter(d => !keys.includes(d.key));
    return [...sorted, ...missing];
  } catch { return defaults; }
}
function lsSave(key, items) {
  try { localStorage.setItem(key, JSON.stringify(items.map(i => i.key))); } catch {}
}

// ── DnD hook ──────────────────────────────────────────────────────────────────
function useDnD(setItems, lsKey) {
  const from  = useRef(null);
  const to    = useRef(null);
  const [dragI, setDragI] = useState(null);
  const [overI, setOverI] = useState(null);

  const start  = i => { from.current = i; setDragI(i); };
  const enter  = i => { to.current   = i; setOverI(i); };
  const end    = () => {
    const f = from.current, t = to.current;
    if (f !== null && t !== null && f !== t) {
      setItems(prev => {
        const next = [...prev];
        const [m] = next.splice(f, 1);
        next.splice(t, 0, m);
        if (lsKey) lsSave(lsKey, next);
        return next;
      });
      toast.success('Saved!', { duration: 800, icon: '✅' });
    }
    from.current = null; to.current = null;
    setDragI(null); setOverI(null);
  };

  const props = i => ({
    draggable: true,
    onDragStart: e => { e.dataTransfer.effectAllowed = 'move'; start(i); },
    onDragEnter: e => { e.preventDefault(); enter(i); },
    onDragOver:  e => e.preventDefault(),
    onDragEnd:   end,
    onDrop:      e => { e.preventDefault(); end(); },
  });

  const cls = i =>
    `dnd-tile${dragI === i ? ' dnd-dragging' : ''}${overI === i && dragI !== i ? ' dnd-over' : ''}`;

  return { props, cls };
}

// ── EmployeeDashboard ─────────────────────────────────────────────────────────
// export function EmployeeDashboard({ setPage }) {
//   const { user } = useAuth();
//   const { counts } = usePendingCounts();
//   // Always use JWT-decoded uid for localStorage keys.
//   // user?._id from context is undefined on first render (async getMe not done yet),
//   // so using it directly would create a different key on first render vs later renders.
//   // getUidFromToken() reads the JWT synchronously — always the same value every render.
//   const uid = getUidFromToken();

//   const [todayRec,     setToday]  = useState(null);
//   const [recentL,      setRecentL]= useState([]);
//   const [leaveBalance, setLBal]   = useState(null);
//   const [ciLoading,    setCiL]    = useState(false);
//   const [coLoading,    setCoL]    = useState(false);
//   const [clockTime,    setClockT] = useState(new Date());

//   // ── DnD — loaded synchronously from localStorage (uid from JWT, always available)
//   const [tiles,     setTiles]     = useState(() => lsLoad(LS_TILE(uid), EMP_TILES_DEFAULT));
//   const [infoItems, setInfoItems] = useState(() => lsLoad(LS_INFO(uid), EMP_INFO_DEFAULT));

//   // useState initializers load saved order synchronously via JWT decode — no useEffect needed

//   const tileDnd = useDnD(setTiles,     LS_TILE(uid));
//   const infoDnd = useDnD(setInfoItems, LS_INFO(uid));

//   const resetAll = () => {
//     setTiles(EMP_TILES_DEFAULT);
//     setInfoItems(EMP_INFO_DEFAULT);
//     lsSave(LS_TILE(uid), EMP_TILES_DEFAULT);
//     lsSave(LS_INFO(uid), EMP_INFO_DEFAULT);
//     toast.success('Layout reset', { duration: 1000 });
//   };

//   // ── Clock ─────────────────────────────────────────────────────────────────
//   useEffect(() => {
//     const t = setInterval(() => setClockT(new Date()), 1000);
//     return () => clearInterval(t);
//   }, []);

//   // ── Data fetch with 60s cache ─────────────────────────────────────────────
//   const hasFetched = useRef(false);
//   const CACHE_KEY  = `hrms_dash_cache_${uid}`;

//   const loadData = React.useCallback(async (force = false) => {
//     if (!force) {
//       try {
//         const c = sessionStorage.getItem(CACHE_KEY);
//         if (c) {
//           const { ts, data } = JSON.parse(c);
//           if (Date.now() - ts < 60000) {
//             setToday(data.todayRecord); setRecentL(data.recentLeaves || []); setLBal(data.leaveBalance);
//             return;
//           }
//         }
//       } catch {}
//     }
//     try {
//       const now = new Date();
//       const [aR, lR] = await Promise.allSettled([
//         myAttendance({ month: now.getMonth() + 1, year: now.getFullYear() }),
//         myLeaves()
//       ]);
//       const todayRecord  = aR.status === 'fulfilled' ? aR.value.data.todayRecord : null;
//       const lData        = lR.status === 'fulfilled' ? lR.value.data : {};
//       const recentLeaves = (lData.data || []).slice(0, 5);
//       const leaveBalance = lData.balance || null;
//       setToday(todayRecord); setRecentL(recentLeaves); setLBal(leaveBalance);
//       try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: { todayRecord, recentLeaves, leaveBalance } })); } catch {}
//     } catch (e) { console.error(e); }
//   }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

//   useEffect(() => {
//     if (hasFetched.current) return;
//     hasFetched.current = true;
//     loadData();
//   }, []); // eslint-disable-line react-hooks/exhaustive-deps

//   // ── Check In / Out ────────────────────────────────────────────────────────
//   const doCheckIn = async () => {
//     setCiL(true);
//     try {
//       const r = await checkIn();
//       toast.success(r.data.message || 'Checked in!');
//       try { sessionStorage.removeItem(CACHE_KEY); } catch {}
//       await loadData(true);
//     } catch (e) { toast.error(e.response?.data?.message || 'Check-in failed'); }
//     setCiL(false);
//   };
//   const doCheckOut = async () => {
//     setCoL(true);
//     try {
//       const r = await checkOut();
//       toast.success(r.data.message || 'Checked out!');
//       try { sessionStorage.removeItem(CACHE_KEY); } catch {}
//       await loadData(true);
//     } catch (e) { toast.error(e.response?.data?.message || 'Check-out failed'); }
//     setCoL(false);
//   };

//   const fmt   = d => d ? new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
//   const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
//   const sb    = s => { const m = { pending: 'b-wa', approved: 'b-ok', rejected: 'b-no', cancelled: 'b-mu' }; return <span className={`badge ${m[s]||'b-mu'}`}>{s}</span>; };

//   const LEAVE_TYPES = [
//     ['Annual','annual','#3b82f6'],['Sick','sick','#f59e0b'],
//     ['Casual','casual','#8b5cf6'],['Paid','paid','#10b981'],
//     ['Unpaid','unpaid','#6b7280'],['Other','other','#6b7280'],
//   ];

//   // ── Render each info panel ────────────────────────────────────────────────
//   const renderPanel = (key, i) => {
//     if (key === 'checkin') return (
//       <div className="clock-card" style={{ margin: 0, borderRadius: 12 }}>
//         <div className="cd">{clockTime.toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' })}</div>
//         <div className="ct">{clockTime.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit', second:'2-digit' })}</div>
//         {todayRec
//           ? <div style={{ display:'flex', gap:12, justifyContent:'center', margin:'8px 0', fontSize:'0.8rem', opacity:0.9, flexWrap:'wrap' }}>
//               <span>✓ In: <strong>{fmt(todayRec.checkIn)}</strong></span>
//               {todayRec.checkOut
//                 ? <span>✓ Out: <strong>{fmt(todayRec.checkOut)}</strong> · <strong>{todayRec.hoursWorked}h</strong></span>
//                 : <span style={{ opacity:0.7 }}>Still working…</span>}
//             </div>
//           : <p style={{ opacity:0.7, fontSize:'0.8rem', margin:'8px 0' }}>Not checked in yet today</p>}
//         <div className="ca">
//           <button className="btn-ci" onClick={doCheckIn} disabled={ciLoading || !!todayRec?.checkIn}>
//             {ciLoading ? <span className="sp" style={{ borderTopColor:'#10b981', width:14, height:14 }} /> : <><LogIn size={14}/> Check In</>}
//           </button>
//           <button className="btn-co" onClick={doCheckOut} disabled={coLoading || !todayRec?.checkIn || !!todayRec?.checkOut}>
//             {coLoading ? <span className="sp" style={{ width:14, height:14 }} /> : <><LogOut size={14}/> Check Out</>}
//           </button>
//         </div>
//         <div style={{ textAlign:'center', marginTop:6, fontSize:'0.65rem', color:'rgba(255,255,255,0.55)' }}>⠿ drag to swap ⠿</div>
//       </div>
//     );

//     if (key === 'leavebal') return (
//       <div className="card" style={{ margin:0 }}>
//         <div className="ch" style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
//           <h3>Leave Balance</h3>
//           <span style={{ fontSize:'0.65rem', color:'var(--muted)' }}>⠿ drag ⠿</span>
//         </div>
//         <div style={{ padding:'10px 14px' }}>
//           {!leaveBalance
//             ? <div className="empty" style={{ padding:'14px 0' }}><div className="empty-i" style={{ fontSize:'1.4rem' }}>📅</div><h4>No balance data</h4></div>
//             : <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:7 }}>
//                 {LEAVE_TYPES.map(([lbl,lk,color]) => {
//                   const b = leaveBalance[lk] || {};
//                   const rem = (b.total||0) - (b.used||0);
//                   return (
//                     <div key={lk} style={{ textAlign:'center', background:'var(--surface)', borderRadius:8, padding:'8px 4px', border:'1px solid var(--border)' }}>
//                       <div style={{ fontSize:'1.25rem', fontWeight:800, color: rem > 0 ? color : 'var(--muted)' }}>{rem}</div>
//                       <div style={{ fontSize:'0.65rem', fontWeight:600, color:'var(--muted)', marginTop:2 }}>{lbl}</div>
//                       <div style={{ fontSize:'0.6rem', color:'var(--muted)', marginTop:1 }}>{b.used||0}/{b.total||0}</div>
//                     </div>
//                   );
//                 })}
//               </div>}
//         </div>
//       </div>
//     );

//     if (key === 'recentleave') return (
//       <div className="card" style={{ margin:0 }}>
//         <div className="ch" style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
//           <h3>Recent Leave Requests</h3>
//           <span style={{ fontSize:'0.65rem', color:'var(--muted)' }}>⠿ drag ⠿</span>
//         </div>
//         <div className="tw">
//           {!recentL.length
//             ? <div className="empty" style={{ padding:'20px 0' }}><div className="empty-i">📋</div><h4>No leave requests yet</h4></div>
//             : <table>
//                 <thead><tr><th>Type</th><th>Days</th><th>From</th><th>Status</th></tr></thead>
//                 <tbody>{recentL.map(l => (
//                   <tr key={l._id}>
//                     <td style={{ textTransform:'capitalize' }}>{l.leaveType}</td>
//                     <td>{l.totalDays}d</td>
//                     <td>{new Date(l.startDate).toLocaleDateString('en-PK',{day:'2-digit',month:'short'})}</td>
//                     <td>{sb(l.status)}</td>
//                   </tr>
//                 ))}</tbody>
//               </table>}
//         </div>
//       </div>
//     );

//     return null;
//   };

//   // Determine if the first two info items should be side-by-side
//   // They go side-by-side when they are 'checkin' and 'leavebal' in any order at positions 0 & 1
//   const topTwo  = infoItems.slice(0, 2);
//   const isTopRow = topTwo.length === 2 &&
//     topTwo.some(x => x.key === 'checkin') &&
//     topTwo.some(x => x.key === 'leavebal');
//   const restInfo = isTopRow ? infoItems.slice(2) : infoItems;

//   return (
//     <div className="fade-in">
//       <div className="mb6">
//         <h2 style={{ fontSize:'1.4rem', fontWeight:800 }}>{greet()}, {user?.name?.split(' ')[0]} </h2>
//         <p className="tc tsm">{user?.employeeId} · {user?.department} · {user?.position}</p>
//       </div>

//       {/* Pending badges summary for employee */}
//       {(counts.myLeaves > 0 || counts.myAttendance > 0 || counts.myPayroll > 0) && (
//         <div style={{ display:'flex', gap:8, marginBottom:14, flexWrap:'wrap' }}>
//           {counts.myLeaves > 0     && <span className="badge b-wa">{counts.myLeaves} leave{counts.myLeaves>1?'s':''} pending</span>}
//           {counts.myAttendance > 0 && <span className="badge b-in">{counts.myAttendance} attendance request{counts.myAttendance>1?'s':''} pending</span>}
//           {counts.myPayroll > 0    && <span className="badge b-mu">{counts.myPayroll} payroll request{counts.myPayroll>1?'s':''} pending</span>}
//         </div>
//       )}

//       {/* Drag hint */}
//       <div className="dnd-hint" style={{ marginBottom:10 }}>
//         <span className="dnd-hint-dot"/>
       
//         <button className="dnd-reset" onClick={resetAll} style={{ display:'flex', alignItems:'center', gap:4 }}>
//           <span>↺</span> Reset
//         </button>
//       </div>

//       {/* ── Top info row: checkin + leavebal side-by-side (draggable to swap) ── */}
//       {isTopRow && (
//         <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:16 }}>
//           {topTwo.map((item, i) => (
//             <div
//               key={item.key}
//               className={infoDnd.cls(i)}
//               style={{ userSelect:'none' }}
//               {...infoDnd.props(i)}
//             >
//               {renderPanel(item.key, i)}
//             </div>
//           ))}
//         </div>
//       )}

//       {/* ── Quick-action tiles ── */}
//       <div className="sg" style={{ marginBottom:16 }}>
//         {tiles.map((tile, i) => (
//           <div
//             key={tile.key}
//             className={`sc ${tileDnd.cls(i)}`}
//             style={{ background:'linear-gradient(160deg, var(--primary) 0%, var(--primary-d) 100%)', userSelect:'none', cursor:'grab' }}
//             onClick={() => setPage(tile.key)}
//             {...tileDnd.props(i)}
//           >
//             <div>
//               <div className="sv">{tile.label}</div>
//               <div className="sl">{tile.desc}</div>
//             </div>
//             <span className="dnd-grip">⠿⠿</span>
//           </div>
//         ))}
//       </div>

//       {/* ── Remaining info panels (recentleave, and any checkin/leavebal if moved out of top) ── */}
//       <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
//         {/* Non-top-row info items */}
//         {!isTopRow && infoItems.map((item, i) => (
//           <div
//             key={item.key}
//             className={`dnd-info-wrap ${infoDnd.cls(i)}`}
//             style={{ userSelect:'none' }}
//             {...infoDnd.props(i)}
//           >
//             {renderPanel(item.key, i)}
//           </div>
//         ))}
//         {/* Rest below tiles when top row is active */}
//         {isTopRow && restInfo.map((item, i) => {
//           const realIdx = i + 2;
//           return (
//             <div
//               key={item.key}
//               className={`dnd-info-wrap ${infoDnd.cls(realIdx)}`}
//               style={{ userSelect:'none' }}
//               {...infoDnd.props(realIdx)}
//             >
//               {renderPanel(item.key, realIdx)}
//             </div>
//           );
//         })}
//       </div>
//     </div>
//   );
// }

// export function EmployeeAttendancePage() {
//   const [records, setRecs]  = useState([]);
//   const [today, setToday]   = useState(null);
//   const [time, setTime]     = useState(new Date());
//   const [loading, setL]     = useState(true);
//   const [ciL, setCiL]       = useState(false);
//   const [coL, setCoL]       = useState(false);
//   const [month, setMonth]   = useState(new Date().getMonth() + 1);
//   const [barData, setBD]    = useState(null);
//   const [pieData, setPD]    = useState(null);
//   const mountRef = useRef(true);
//   const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

//   // ── Attendance correction requests ──
//   const [tab, setTab]         = useState('log');
//   const [arList, setArList]   = useState([]);
//   const [arModal, setArModal] = useState(false);
//   const [arSub, setArSub]     = useState(false);
//   const [arForm, setArForm]   = useState({ date: '', checkIn: '', checkOut: '', reason: '' });
//   const [arErrs, setArErrs]   = useState({});

//   const loadRequests = async () => {
//     try { const r = await myAttendanceRequests(); setArList(r.data.data); } catch { /* noop */ }
//   };

//   useEffect(() => {
//     mountRef.current = true;
//     const t = setInterval(() => setTime(new Date()), 1000);
//     return () => { mountRef.current = false; clearInterval(t); };
//   }, []); // eslint-disable-line react-hooks/exhaustive-deps

//   const load = async () => {
//     setL(true);
//     try {
//       const r = await myAttendance({ month, year: new Date().getFullYear() });
//       if (!mountRef.current) return;
//       const d = r.data.data;
//       setRecs(d);
//       setToday(r.data.todayRecord);

//       const wh = d.filter(r => r.hoursWorked > 0).slice(0, 10).reverse();
//       if (wh.length) setBD({ categories: wh.map(r => new Date(r.date).toLocaleDateString('en', { day: '2-digit', month: 'short' })), series: [{ name: 'Hours', data: wh.map(r => r.hoursWorked) }] });
//       else setBD(null);

//       const st = { present: 0, late: 0, absent: 0 };
//       d.forEach(a => { if (st[a.status] !== undefined) st[a.status]++; });
//       const pd = [{ name: 'Present', y: st.present }, { name: 'Late', y: st.late }, { name: 'Absent', y: st.absent }].filter(x => x.y > 0);
//       setPD(pd.length ? pd : null);
//     } catch { toast.error('Failed to load'); }
//     if (mountRef.current) setL(false);
//   };

//   useEffect(() => { load(); loadRequests(); }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

//   const doCheckIn = async () => {
//     setCiL(true);
//     try { const r = await checkIn(); toast.success(r.data.message); load(); }
//     catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
//     setCiL(false);
//   };
//   const doCheckOut = async () => {
//     setCoL(true);
//     try { const r = await checkOut(); toast.success(r.data.message); load(); }
//     catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
//     setCoL(false);
//   };

//   const todayStr = new Date().toISOString().split('T')[0];

//   const validateAr = () => {
//     const e = {};
//     if (!arForm.date) e.date = 'Required';
//     else if (arForm.date > todayStr) e.date = 'Cannot be a future date';
//     if (!arForm.checkIn && !arForm.checkOut) e.checkIn = 'Provide check-in or check-out';
//     if (arForm.reason.trim().length < 5) e.reason = 'Min 5 characters';
//     return e;
//   };

//   const submitAr = async () => {
//     const e = validateAr(); if (Object.keys(e).length) { setArErrs(e); return; }
//     setArSub(true);
//     try {
//       await requestAttendance(arForm);
//       toast.success('Attendance request submitted!');
//       setArModal(false); setArForm({ date: '', checkIn: '', checkOut: '', reason: '' });
//       loadRequests();
//     } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
//     setArSub(false);
//   };

//   const cancelAr = async id => {
//     if (!window.confirm('Cancel this request?')) return;
//     try { await cancelAttendanceRequest(id); toast.success('Cancelled'); loadRequests(); }
//     catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
//   };

//   const arSb = s => { const m = { pending: 'b-wa', approved: 'b-ok', rejected: 'b-no' }; return <span className={`badge ${m[s] || 'b-mu'}`}>{s}</span>; };

//   const fmt = d => d ? new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
//   const sb  = s => { const m = { present: 'b-ok', absent: 'b-no', late: 'b-wa', half_day: 'b-in', on_leave: 'b-mu' }; return <span className={`badge ${m[s] || 'b-mu'}`}>{s?.replace('_', ' ')}</span>; };
//   const present = records.filter(r => ['present', 'late'].includes(r.status)).length;
//   const hours   = records.reduce((s, r) => s + (r.hoursWorked || 0), 0);

//   return (
//     <div className="fade-in">
//       <div className="jb mb6">
//         <div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>My Attendance</h2><p className="tc tsm">Track your daily attendance and working hours</p></div>
//         <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setArModal(true); setArErrs({}); }}><Plus size={15} /> Apply for Attendance Request </button>
//       </div>

//       <div className="clock-card" style={{height:"", width:""}}>
//         <div className="cd">{time.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
//         <div className="ct">{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
//         {today
//           ? <div style={{ display: 'flex', gap: 18, justifyContent: 'center', margin: '10px 0', fontSize: '0.85rem', opacity: 0.9 }}>
//               <span>✓ In: {fmt(today.checkIn)}</span>
//               {today.checkOut && <span>✓ Out: {fmt(today.checkOut)}</span>}
//             </div>
//           : <p style={{ opacity: 0.75, fontSize: '0.85rem', margin: '10px 0' }}>Not checked in yet today</p>}
//         <div className="ca">
//           <button className="btn-ci" onClick={doCheckIn} disabled={ciL || !!today?.checkIn}>
//             {ciL ? <span className="sp" style={{ borderTopColor: '#10b981' }} /> : <><LogIn size={16} /> Check In</>}
//           </button>
//           <button className="btn-co" onClick={doCheckOut} disabled={coL || !today?.checkIn || !!today?.checkOut}>
//             {coL ? <span className="sp" /> : <><LogOut size={16} /> Check Out</>}
//           </button>
//         </div>
//       </div>

     

//       <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
//         <button className={`btn btn-sm ${tab === 'log' ? 'btn-p' : 'btn-s'}`} onClick={() => setTab('log')}>Attendance Log</button>
//         <button className={`btn btn-sm ${tab === 'requests' ? 'btn-p' : 'btn-s'}`} onClick={() => setTab('requests')}>My Attendance Requests</button>
//       </div>

//       {tab === 'log' && <>
     
//       <div className="card">
//         <div className="ch">
//           <h3>Attendance Log</h3>
//           <select className="fc" style={{ width: 130 }} value={month} onChange={e => setMonth(Number(e.target.value))}>
//             {M.map((m, i) => <option key={i} value={i + 1}>{m} {new Date().getFullYear()}</option>)}
//           </select>
//         </div>
//         <div className="tw">
//           {loading ? <div className="empty"><span className="sp sp-d" style={{ width: 30, height: 30, borderWidth: 3 }} /></div>
//             : records.length === 0
//               ? <div className="empty"><div className="empty-i">📅</div><h4>No records yet</h4></div>
//               : <table>
//                   <thead><tr><th>Date</th><th>Check In</th><th>Check Out</th><th>Hours</th><th>Status</th></tr></thead>
//                   <tbody>
//                     {records.map(r => (
//                       <tr key={r._id}>
//                         <td className="fb tsm">{new Date(r.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</td>
//                         <td style={{ color: 'var(--success)' }}>{fmt(r.checkIn)}</td>
//                         <td style={{ color: r.checkOut ? 'var(--danger)' : 'var(--muted)' }}>{fmt(r.checkOut)}</td>
//                         <td className="fb">{r.hoursWorked ? `${r.hoursWorked}h` : '—'}</td>
//                         <td>{sb(r.status)}</td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>}
//         </div>
//       </div>
//       <br />
// <div className="sg mb6">
//         <div className="sc"><div className="si si-g"><Clock size={20} /></div><div><div className="sv">{present}</div><div className="sl">Days Present</div></div></div>
//         <div className="sc"><div className="si si-a"><Clock size={20} /></div><div><div className="sv">{records.filter(r => r.status === 'late').length}</div><div className="sl">Days Late</div></div></div>
//         <div className="sc"><div className="si si-b"><Clock size={20} /></div><div><div className="sv">{hours.toFixed(1)}h</div><div className="sl">Total Hours</div></div></div>
//       </div>



// <br />
//        <div className="two-col mb6">
//         <div className="card">
//           <div className="ch"><h3>📊 Daily Hours Worked</h3></div>
//           <div className="cb" style={{ padding: 10 }}>
//             {barData ? <BarChart categories={barData.categories} series={barData.series} />
//               : <div className="empty" style={{ padding: '24px 0' }}><p>Check out to see hours data</p></div>}
//           </div>
//         </div>
//         <div className="card">
//           <div className="ch"><h3>🥧 Attendance Status</h3></div>
//           <div className="cb" style={{ padding: 10 }}>
//             {pieData ? <PieChart data={pieData} />
//               : <div className="empty" style={{ padding: '24px 0' }}><p>No records yet</p></div>}
//           </div>
//         </div>
//       </div>
//       </>}
       

//       {tab === 'requests' && (
//         <div className="card">
//           <div className="ch"><h3>My Attendance Requests</h3><span className="badge b-in">{arList.length} requests</span></div>
//           <div className="tw">
//             {arList.length === 0
//               ? <div className="empty"><div className="empty-i">🕓</div><h4>No requests yet</h4><p>Use "Request Correction" to ask HR/Admin to fix a missed check-in or check-out.</p></div>
//               : <table>
//                   <thead><tr><th>Date</th><th>Check In</th><th>Check Out</th><th>Reason</th><th>Status</th><th>Note</th><th></th></tr></thead>
//                   <tbody>
//                     {arList.map(r => (
//                       <tr key={r._id}>
//                         <td className="fb tsm">{new Date(r.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
//                         <td>{r.checkIn || '—'}</td>
//                         <td>{r.checkOut || '—'}</td>
//                         <td className="tc tsm" style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason}</td>
//                         <td>{arSb(r.status)}</td>
//                         <td className="tc tsm">{r.reviewNote || '—'}</td>
//                         <td>{r.status === 'pending' && <button className="btn btn-x btn-sm btn-ic" onClick={() => cancelAr(r._id)}><Trash2 size={13} /></button>}</td>
//                       </tr>
//                     ))}
//                   </tbody>
//                 </table>}
//           </div>
//         </div>
//       )}

//       {arModal && (
//         <div className="ov" onClick={() => setArModal(false)}>
//           <div className="modal" onClick={e => e.stopPropagation()}>
//             <div className="mh"><h3> Attendance Request</h3><button className="mc" onClick={() => setArModal(false)}><X size={18} /></button></div>
//             <div className="fg">
//               <label>Date</label>
//               <input className="fc" type="date" max={todayStr} value={arForm.date} onChange={e => setArForm(f => ({ ...f, date: e.target.value }))} />
//               {arErrs.date && <p className="td tsm mt4">{arErrs.date}</p>}
//             </div>
//             <div className="fr">
//               <div className="fg">
//                 <label>Check In Time</label>
//                 <input className="fc" type="time" value={arForm.checkIn} onChange={e => setArForm(f => ({ ...f, checkIn: e.target.value }))} />
//               </div>
//               <div className="fg">
//                 <label>Check Out Time</label>
//                 <input className="fc" type="time" value={arForm.checkOut} onChange={e => setArForm(f => ({ ...f, checkOut: e.target.value }))} />
//               </div>
//             </div>
//             {arErrs.checkIn && <p className="td tsm" style={{ marginTop: -6, marginBottom: 8 }}>{arErrs.checkIn}</p>}
//             <div className="fg">
//               <label>Reason (min 5 chars)</label>
//               <textarea className="fc" rows={3} value={arForm.reason} onChange={e => setArForm(f => ({ ...f, reason: e.target.value }))} style={{ resize: 'vertical' }} placeholder="E.g. Forgot to check in, system was down, etc." />
//               {arErrs.reason && <p className="td tsm mt4">{arErrs.reason}</p>}
//             </div>
//             <div className="mf">
//               <button className="btn btn-s" onClick={() => setArModal(false)}>Cancel</button>
//               <button className="btn btn-p" style={{ width: 'auto' }} onClick={submitAr} disabled={arSub}>{arSub ? <span className="sp" /> : 'Submit'}</button>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }
export function EmployeeDashboard({ setPage }) {
  const { user } = useAuth();
  const { counts } = usePendingCounts();
  // Always use JWT-decoded uid for localStorage keys.
  // user?._id from context is undefined on first render (async getMe not done yet),
  // so using it directly would create a different key on first render vs later renders.
  // getUidFromToken() reads the JWT synchronously — always the same value every render.
  const uid = getUidFromToken();

  const [todayRec,     setToday]  = useState(null);
  const [recentL,      setRecentL]= useState([]);
  const [leaveBalance, setLBal]   = useState(null);
  const [ciLoading,    setCiL]    = useState(false);
  const [coLoading,    setCoL]    = useState(false);
  const [clockTime,    setClockT] = useState(new Date());
  const [dashLocked,   setDashLocked] = useState(false); // today locked by approved request

  // ── DnD — loaded synchronously from localStorage (uid from JWT, always available)
  const [tiles,     setTiles]     = useState(() => lsLoad(LS_TILE(uid), EMP_TILES_DEFAULT));
  const [infoItems, setInfoItems] = useState(() => lsLoad(LS_INFO(uid), EMP_INFO_DEFAULT));

  // useState initializers load saved order synchronously via JWT decode — no useEffect needed

  const tileDnd = useDnD(setTiles,     LS_TILE(uid));
  const infoDnd = useDnD(setInfoItems, LS_INFO(uid));

  const resetAll = () => {
    setTiles(EMP_TILES_DEFAULT);
    setInfoItems(EMP_INFO_DEFAULT);
    lsSave(LS_TILE(uid), EMP_TILES_DEFAULT);
    lsSave(LS_INFO(uid), EMP_INFO_DEFAULT);
    toast.success('Layout reset', { duration: 1000 });
  };

  // ── Clock ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    const t = setInterval(() => setClockT(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  // ── Data fetch with 60s cache ─────────────────────────────────────────────
  const hasFetched = useRef(false);
  const CACHE_KEY  = `hrms_dash_cache_${uid}`;

  const loadData = React.useCallback(async (force = false) => {
    if (!force) {
      try {
        const c = sessionStorage.getItem(CACHE_KEY);
        if (c) {
          const { ts, data } = JSON.parse(c);
          if (Date.now() - ts < 60000) {
            setToday(data.todayRecord); setDashLocked(!!data.todayLocked); setRecentL(data.recentLeaves || []); setLBal(data.leaveBalance);
            return;
          }
        }
      } catch {}
    }
    try {
      const now = new Date();
      const [aR, lR] = await Promise.allSettled([
        myAttendance({ month: now.getMonth() + 1, year: now.getFullYear() }),
        myLeaves()
      ]);
      const todayRecord  = aR.status === 'fulfilled' ? aR.value.data.todayRecord : null;
      const todayLocked  = aR.status === 'fulfilled' ? !!aR.value.data.todayLockedByRequest : false;
      const lData        = lR.status === 'fulfilled' ? lR.value.data : {};
      const recentLeaves = (lData.data || []).slice(0, 5);
      const leaveBalance = lData.balance || null;
      setToday(todayRecord); setDashLocked(todayLocked); setRecentL(recentLeaves); setLBal(leaveBalance);
      try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: { todayRecord, todayLocked, recentLeaves, leaveBalance } })); } catch {}
    } catch (e) { console.error(e); }
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (hasFetched.current) return;
    hasFetched.current = true;
    loadData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Check In / Out ────────────────────────────────────────────────────────
  const doCheckIn = async () => {
    if (dashLocked || todayRec?.lockedByRequest) {
      toast('Attendance already marked via an approved request.', { icon: '🔒' });
      return;
    }
    setCiL(true);
    try {
      const r = await checkIn();
      toast.success(r.data.message || 'Checked in!');
      try { sessionStorage.removeItem(CACHE_KEY); } catch {}
      await loadData(true);
    } catch (e) { toast.error(e.response?.data?.message || 'Check-in failed'); }
    setCiL(false);
  };
  const doCheckOut = async () => {
    if (dashLocked || todayRec?.lockedByRequest) {
      toast('Attendance already marked via an approved request.', { icon: '🔒' });
      return;
    }
    setCoL(true);
    try {
      const r = await checkOut();
      toast.success(r.data.message || 'Checked out!');
      try { sessionStorage.removeItem(CACHE_KEY); } catch {}
      await loadData(true);
    } catch (e) { toast.error(e.response?.data?.message || 'Check-out failed'); }
    setCoL(false);
  };

  const fmt   = d => d ? new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : null;
  const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
  const sb    = s => { const m = { pending: 'b-wa', approved: 'b-ok', rejected: 'b-no', cancelled: 'b-mu' }; return <span className={`badge ${m[s]||'b-mu'}`}>{s}</span>; };

  const LEAVE_TYPES = [
    ['Annual','annual','#3b82f6'],['Sick','sick','#f59e0b'],
    ['Casual','casual','#8b5cf6'],['Paid','paid','#10b981'],
    ['Unpaid','unpaid','#6b7280'],['Other','other','#6b7280'],
  ];

  // ── Render each info panel ────────────────────────────────────────────────
  const renderPanel = (key, i) => {
    if (key === 'checkin') return (
      <div className="clock-card" style={{ margin: 0, borderRadius: 12 }}>
        <div className="cd">{clockTime.toLocaleDateString('en-US', { weekday:'long', month:'long', day:'numeric' })}</div>
        <div className="ct">{clockTime.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit', second:'2-digit' })}</div>
        {(dashLocked || todayRec?.lockedByRequest)
          ? <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:4, margin:'8px 0' }}>
              <span style={{ fontSize:'0.75rem', opacity:0.9, background:'rgba(255,255,255,0.2)', padding:'3px 10px', borderRadius:20 }}>
                🔒 Marked via approved request
              </span>
              {todayRec && (
                <div style={{ display:'flex', gap:12, fontSize:'0.8rem', opacity:0.9 }}>
                  {todayRec.checkIn  && <span>✓ In: <strong>{fmt(todayRec.checkIn)}</strong></span>}
                  {todayRec.checkOut && <span>✓ Out: <strong>{fmt(todayRec.checkOut)}</strong></span>}
                </div>
              )}
            </div>
          : todayRec
            ? <div style={{ display:'flex', gap:12, justifyContent:'center', margin:'8px 0', fontSize:'0.8rem', opacity:0.9, flexWrap:'wrap' }}>
                <span>✓ In: <strong>{fmt(todayRec.checkIn)}</strong></span>
                {todayRec.checkOut
                  ? <span>✓ Out: <strong>{fmt(todayRec.checkOut)}</strong> · <strong>{todayRec.hoursWorked}h</strong></span>
                  : <span style={{ opacity:0.7 }}>Still working…</span>}
              </div>
            : <p style={{ opacity:0.7, fontSize:'0.8rem', margin:'8px 0' }}>Not checked in yet today</p>
        }
        <div className="ca">
          <button
            className="btn-ci"
            onClick={doCheckIn}
            disabled={ciLoading || !!todayRec?.checkIn || dashLocked || todayRec?.lockedByRequest}
            title={dashLocked || todayRec?.lockedByRequest ? 'Marked via approved request' : ''}
          >
            {ciLoading ? <span className="sp" style={{ borderTopColor:'#10b981', width:14, height:14 }} /> : <><LogIn size={14}/> Check In</>}
          </button>
          <button
            className="btn-co"
            onClick={doCheckOut}
            disabled={coLoading || !todayRec?.checkIn || !!todayRec?.checkOut || dashLocked || todayRec?.lockedByRequest}
            title={dashLocked || todayRec?.lockedByRequest ? 'Marked via approved request' : ''}
          >
            {coLoading ? <span className="sp" style={{ width:14, height:14 }} /> : <><LogOut size={14}/> Check Out</>}
          </button>
        </div>
        <div style={{ textAlign:'center', marginTop:6, fontSize:'0.65rem', color:'rgba(255,255,255,0.55)' }}>⠿ drag to swap ⠿</div>
      </div>
    );

    if (key === 'leavebal') return (
      <div className="card" style={{ margin:0 }}>
        <div className="ch" style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <h3>Leave Balance</h3>
          <span style={{ fontSize:'0.65rem', color:'var(--muted)' }}>⠿ drag ⠿</span>
        </div>
        <div style={{ padding:'10px 14px' }}>
          {!leaveBalance
            ? <div className="empty" style={{ padding:'14px 0' }}><div className="empty-i" style={{ fontSize:'1.4rem' }}>📅</div><h4>No balance data</h4></div>
            : <div style={{ display:'grid', gridTemplateColumns:'repeat(3,1fr)', gap:7 }}>
                {LEAVE_TYPES.map(([lbl,lk,color]) => {
                  const b = leaveBalance[lk] || {};
                  const rem = (b.total||0) - (b.used||0);
                  return (
                    <div key={lk} style={{ textAlign:'center', background:'var(--surface)', borderRadius:8, padding:'8px 4px', border:'1px solid var(--border)' }}>
                      <div style={{ fontSize:'1.25rem', fontWeight:800, color: rem > 0 ? color : 'var(--muted)' }}>{rem}</div>
                      <div style={{ fontSize:'0.65rem', fontWeight:600, color:'var(--muted)', marginTop:2 }}>{lbl}</div>
                      <div style={{ fontSize:'0.6rem', color:'var(--muted)', marginTop:1 }}>{b.used||0}/{b.total||0}</div>
                    </div>
                  );
                })}
              </div>}
        </div>
      </div>
    );

    if (key === 'recentleave') return (
      <div className="card" style={{ margin:0 }}>
        <div className="ch" style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
          <h3>Recent Leave Requests</h3>
          <span style={{ fontSize:'0.65rem', color:'var(--muted)' }}>⠿ drag ⠿</span>
        </div>
        <div className="tw">
          {!recentL.length
            ? <div className="empty" style={{ padding:'20px 0' }}><div className="empty-i">📋</div><h4>No leave requests yet</h4></div>
            : <table>
                <thead><tr><th>Type</th><th>Days</th><th>From</th><th>Status</th></tr></thead>
                <tbody>{recentL.map(l => (
                  <tr key={l._id}>
                    <td style={{ textTransform:'capitalize' }}>{l.leaveType}</td>
                    <td>{l.totalDays}d</td>
                    <td>{new Date(l.startDate).toLocaleDateString('en-PK',{day:'2-digit',month:'short'})}</td>
                    <td>{sb(l.status)}</td>
                  </tr>
                ))}</tbody>
              </table>}
        </div>
      </div>
    );

    return null;
  };

  // Determine if the first two info items should be side-by-side
  // They go side-by-side when they are 'checkin' and 'leavebal' in any order at positions 0 & 1
  const topTwo  = infoItems.slice(0, 2);
  const isTopRow = topTwo.length === 2 &&
    topTwo.some(x => x.key === 'checkin') &&
    topTwo.some(x => x.key === 'leavebal');
  const restInfo = isTopRow ? infoItems.slice(2) : infoItems;

  return (
    <div className="fade-in">
      <div className="mb6">
        <h2 style={{ fontSize:'1.4rem', fontWeight:800 }}>{greet()}, {user?.name?.split(' ')[0]} </h2>
        <p className="tc tsm">{user?.employeeId} · {user?.department} · {user?.position}</p>
      </div>

      {/* Pending badges summary for employee */}
      {(counts.myLeaves > 0 || counts.myAttendance > 0 || counts.myPayroll > 0) && (
        <div style={{ display:'flex', gap:8, marginBottom:14, flexWrap:'wrap' }}>
          {counts.myLeaves > 0     && <span className="badge b-wa">{counts.myLeaves} leave{counts.myLeaves>1?'s':''} pending</span>}
          {counts.myAttendance > 0 && <span className="badge b-in">{counts.myAttendance} attendance request{counts.myAttendance>1?'s':''} pending</span>}
          {counts.myPayroll > 0    && <span className="badge b-mu">{counts.myPayroll} payroll request{counts.myPayroll>1?'s':''} pending</span>}
        </div>
      )}

      {/* Drag hint */}
      <div className="dnd-hint" style={{ marginBottom:10 }}>
        <span className="dnd-hint-dot"/>
       
        <button className="dnd-reset" onClick={resetAll} style={{ display:'flex', alignItems:'center', gap:4 }}>
          <span>↺</span> Reset
        </button>
      </div>

      {/* ── Top info row: checkin + leavebal side-by-side (draggable to swap) ── */}
      {isTopRow && (
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginBottom:16 }}>
          {topTwo.map((item, i) => (
            <div
              key={item.key}
              className={infoDnd.cls(i)}
              style={{ userSelect:'none' }}
              {...infoDnd.props(i)}
            >
              {renderPanel(item.key, i)}
            </div>
          ))}
        </div>
      )}

      {/* ── Quick-action tiles ── */}
      <div className="sg" style={{ marginBottom:16 }}>
        {tiles.map((tile, i) => (
          <div
            key={tile.key}
            className={`sc ${tileDnd.cls(i)}`}
            style={{ background:'linear-gradient(160deg, var(--primary) 0%, var(--primary-d) 100%)', userSelect:'none', cursor:'grab' }}
            onClick={() => setPage(tile.key)}
            {...tileDnd.props(i)}
          >
            <div>
              <div className="sv">{tile.label}</div>
              <div className="sl">{tile.desc}</div>
            </div>
            <span className="dnd-grip">⠿⠿</span>
          </div>
        ))}
      </div>

      {/* ── Remaining info panels (recentleave, and any checkin/leavebal if moved out of top) ── */}
      <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
        {/* Non-top-row info items */}
        {!isTopRow && infoItems.map((item, i) => (
          <div
            key={item.key}
            className={`dnd-info-wrap ${infoDnd.cls(i)}`}
            style={{ userSelect:'none' }}
            {...infoDnd.props(i)}
          >
            {renderPanel(item.key, i)}
          </div>
        ))}
        {/* Rest below tiles when top row is active */}
        {isTopRow && restInfo.map((item, i) => {
          const realIdx = i + 2;
          return (
            <div
              key={item.key}
              className={`dnd-info-wrap ${infoDnd.cls(realIdx)}`}
              style={{ userSelect:'none' }}
              {...infoDnd.props(realIdx)}
            >
              {renderPanel(item.key, realIdx)}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function EmployeeAttendancePage() {
  const [records, setRecs]  = useState([]);
  const [today, setToday]   = useState(null);
  const [time, setTime]     = useState(new Date());
  const [loading, setL]     = useState(true);
  const [ciL, setCiL]           = useState(false);
  const [coL, setCoL]           = useState(false);
  const [todayLocked, setLocked] = useState(false); // true = approved request covers today
  const [month, setMonth]       = useState(new Date().getMonth() + 1);
  const [barData, setBD]        = useState(null);
  const [pieData, setPD]        = useState(null);
  const mountRef = useRef(true);
  const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  // ── Attendance correction requests ──
  const [tab, setTab]         = useState('log');
  const [arList, setArList]   = useState([]);
  const [arModal, setArModal] = useState(false);
  const [arSub, setArSub]     = useState(false);
  const [arForm, setArForm]   = useState({ date: '', checkIn: '', checkOut: '', reason: '' });
  const [arErrs, setArErrs]   = useState({});

  const loadRequests = async () => {
    try { const r = await myAttendanceRequests(); setArList(r.data.data); } catch { /* noop */ }
  };

  useEffect(() => {
    mountRef.current = true;
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => { mountRef.current = false; clearInterval(t); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const load = async () => {
    setL(true);
    try {
      const r = await myAttendance({ month, year: new Date().getFullYear() });
      if (!mountRef.current) return;
      const d = r.data.data;
      setRecs(d);
      setToday(r.data.todayRecord);
      setLocked(!!r.data.todayLockedByRequest);

      const wh = d.filter(r => r.hoursWorked > 0).slice(0, 10).reverse();
      if (wh.length) setBD({ categories: wh.map(r => new Date(r.date).toLocaleDateString('en', { day: '2-digit', month: 'short' })), series: [{ name: 'Hours', data: wh.map(r => r.hoursWorked) }] });
      else setBD(null);

      const st = { present: 0, late: 0, absent: 0 };
      d.forEach(a => { if (st[a.status] !== undefined) st[a.status]++; });
      const pd = [{ name: 'Present', y: st.present }, { name: 'Late', y: st.late }, { name: 'Absent', y: st.absent }].filter(x => x.y > 0);
      setPD(pd.length ? pd : null);
    } catch { toast.error('Failed to load'); }
    if (mountRef.current) setL(false);
  };

  useEffect(() => { load(); loadRequests(); }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  const doCheckIn = async () => {
    if (todayLocked || today?.lockedByRequest) {
      toast('Attendance already marked via an approved request.', { icon: '🔒' });
      return;
    }
    setCiL(true);
    try { const r = await checkIn(); toast.success(r.data.message); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
    setCiL(false);
  };
  const doCheckOut = async () => {
    if (todayLocked || today?.lockedByRequest) {
      toast('Attendance already marked via an approved request.', { icon: '🔒' });
      return;
    }
    setCoL(true);
    try { const r = await checkOut(); toast.success(r.data.message); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
    setCoL(false);
  };

  const todayStr = new Date().toISOString().split('T')[0];

  const validateAr = () => {
    const e = {};
    if (!arForm.date) e.date = 'Required';
    else if (arForm.date > todayStr) e.date = 'Cannot be a future date';
    if (!arForm.checkIn && !arForm.checkOut) e.checkIn = 'Provide check-in or check-out';
    if (arForm.reason.trim().length < 5) e.reason = 'Min 5 characters';
    return e;
  };

  const submitAr = async () => {
    const e = validateAr(); if (Object.keys(e).length) { setArErrs(e); return; }
    setArSub(true);
    try {
      await requestAttendance(arForm);
      toast.success('Attendance request submitted!');
      setArModal(false); setArForm({ date: '', checkIn: '', checkOut: '', reason: '' });
      loadRequests();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    setArSub(false);
  };

  const cancelAr = async id => {
    if (!window.confirm('Cancel this request?')) return;
    try { await cancelAttendanceRequest(id); toast.success('Cancelled'); loadRequests(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const arSb = s => { const m = { pending: 'b-wa', approved: 'b-ok', rejected: 'b-no' }; return <span className={`badge ${m[s] || 'b-mu'}`}>{s}</span>; };

  const fmt = d => d ? new Date(d).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
  const sb  = s => { const m = { present: 'b-ok', absent: 'b-no', late: 'b-wa', half_day: 'b-in', on_leave: 'b-mu' }; return <span className={`badge ${m[s] || 'b-mu'}`}>{s?.replace('_', ' ')}</span>; };
  const present = records.filter(r => ['present', 'late'].includes(r.status)).length;
  const hours   = records.reduce((s, r) => s + (r.hoursWorked || 0), 0);

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>My Attendance</h2><p className="tc tsm">Track your daily attendance and working hours</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setArModal(true); setArErrs({}); }}><Plus size={15} /> Apply for Attendance Request </button>
      </div>

      <div className="clock-card" style={{height:"", width:""}}>
        <div className="cd">{time.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</div>
        <div className="ct">{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
        {(todayLocked || today?.lockedByRequest)
          ? <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, margin: '10px 0' }}>
              <span style={{ fontSize: '0.8rem', opacity: 0.9, background: 'rgba(255,255,255,0.2)', padding: '4px 12px', borderRadius: 20 }}>
                🔒 Attendance marked via approved request
              </span>
              {today && (
                <div style={{ display: 'flex', gap: 18, fontSize: '0.85rem', opacity: 0.9 }}>
                  {today.checkIn  && <span>✓ In: {fmt(today.checkIn)}</span>}
                  {today.checkOut && <span>✓ Out: {fmt(today.checkOut)}</span>}
                </div>
              )}
            </div>
          : today
            ? <div style={{ display: 'flex', gap: 18, justifyContent: 'center', margin: '10px 0', fontSize: '0.85rem', opacity: 0.9 }}>
                <span>✓ In: {fmt(today.checkIn)}</span>
                {today.checkOut && <span>✓ Out: {fmt(today.checkOut)}</span>}
              </div>
            : <p style={{ opacity: 0.75, fontSize: '0.85rem', margin: '10px 0' }}>Not checked in yet today</p>
        }
        <div className="ca">
          <button
            className="btn-ci"
            onClick={doCheckIn}
            disabled={ciL || !!today?.checkIn || todayLocked || today?.lockedByRequest}
            title={todayLocked || today?.lockedByRequest ? 'Attendance already marked via approved request' : ''}
          >
            {ciL ? <span className="sp" style={{ borderTopColor: '#10b981' }} /> : <><LogIn size={16} /> Check In</>}
          </button>
          <button
            className="btn-co"
            onClick={doCheckOut}
            disabled={coL || !today?.checkIn || !!today?.checkOut || todayLocked || today?.lockedByRequest}
            title={todayLocked || today?.lockedByRequest ? 'Attendance already marked via approved request' : ''}
          >
            {coL ? <span className="sp" /> : <><LogOut size={16} /> Check Out</>}
          </button>
        </div>
      </div>

     

      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button className={`btn btn-sm ${tab === 'log' ? 'btn-p' : 'btn-s'}`} onClick={() => setTab('log')}>Attendance Log</button>
        <button className={`btn btn-sm ${tab === 'requests' ? 'btn-p' : 'btn-s'}`} onClick={() => setTab('requests')}>My Attendance Requests</button>
      </div>

      {tab === 'log' && <>
     
      <div className="card">
        <div className="ch">
          <h3>Attendance Log</h3>
          <select className="fc" style={{ width: 130 }} value={month} onChange={e => setMonth(Number(e.target.value))}>
            {M.map((m, i) => <option key={i} value={i + 1}>{m} {new Date().getFullYear()}</option>)}
          </select>
        </div>
        <div className="tw">
          {loading ? <div className="empty"><span className="sp sp-d" style={{ width: 30, height: 30, borderWidth: 3 }} /></div>
            : records.length === 0
              ? <div className="empty"><div className="empty-i">📅</div><h4>No records yet</h4></div>
              : <table>
                  <thead><tr><th>Date</th><th>Check In</th><th>Check Out</th><th>Hours</th><th>Status</th></tr></thead>
                  <tbody>
                    {records.map(r => (
                      <tr key={r._id}>
                        <td className="fb tsm">{new Date(r.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}</td>
                        <td style={{ color: 'var(--success)' }}>{fmt(r.checkIn)}</td>
                        <td style={{ color: r.checkOut ? 'var(--danger)' : 'var(--muted)' }}>{fmt(r.checkOut)}</td>
                        <td className="fb">{r.hoursWorked ? `${r.hoursWorked}h` : '—'}</td>
                        <td>{sb(r.status)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>}
        </div>
      </div>
      <br />
<div className="sg mb6">
        <div className="sc"><div className="si si-g"><Clock size={20} /></div><div><div className="sv">{present}</div><div className="sl">Days Present</div></div></div>
        <div className="sc"><div className="si si-a"><Clock size={20} /></div><div><div className="sv">{records.filter(r => r.status === 'late').length}</div><div className="sl">Days Late</div></div></div>
        <div className="sc"><div className="si si-b"><Clock size={20} /></div><div><div className="sv">{hours.toFixed(1)}h</div><div className="sl">Total Hours</div></div></div>
      </div>



<br />
       <div className="two-col mb6">
        <div className="card">
          <div className="ch"><h3>📊 Daily Hours Worked</h3></div>
          <div className="cb" style={{ padding: 10 }}>
            {barData ? <BarChart categories={barData.categories} series={barData.series} />
              : <div className="empty" style={{ padding: '24px 0' }}><p>Check out to see hours data</p></div>}
          </div>
        </div>
        <div className="card">
          <div className="ch"><h3>🥧 Attendance Status</h3></div>
          <div className="cb" style={{ padding: 10 }}>
            {pieData ? <PieChart data={pieData} />
              : <div className="empty" style={{ padding: '24px 0' }}><p>No records yet</p></div>}
          </div>
        </div>
      </div>
      </>}
       

      {tab === 'requests' && (
        <div className="card">
          <div className="ch"><h3>My Attendance Requests</h3><span className="badge b-in">{arList.length} requests</span></div>
          <div className="tw">
            {arList.length === 0
              ? <div className="empty"><div className="empty-i">🕓</div><h4>No requests yet</h4><p>Use "Request Correction" to ask HR/Admin to fix a missed check-in or check-out.</p></div>
              : <table>
                  <thead><tr><th>Date</th><th>Check In</th><th>Check Out</th><th>Reason</th><th>Status</th><th>Note</th><th></th></tr></thead>
                  <tbody>
                    {arList.map(r => (
                      <tr key={r._id}>
                        <td className="fb tsm">{new Date(r.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
                        <td>{r.checkIn || '—'}</td>
                        <td>{r.checkOut || '—'}</td>
                        <td className="tc tsm" style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason}</td>
                        <td>{arSb(r.status)}</td>
                        <td className="tc tsm">{r.reviewNote || '—'}</td>
                        <td>{r.status === 'pending' && <button className="btn btn-x btn-sm btn-ic" onClick={() => cancelAr(r._id)}><Trash2 size={13} /></button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>}
          </div>
        </div>
      )}

      {arModal && (
        <div className="ov" onClick={() => setArModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="mh"><h3> Attendance Request</h3><button className="mc" onClick={() => setArModal(false)}><X size={18} /></button></div>
            <div className="fg">
              <label>Date</label>
              <input className="fc" type="date" max={todayStr} value={arForm.date} onChange={e => setArForm(f => ({ ...f, date: e.target.value }))} />
              {arErrs.date && <p className="td tsm mt4">{arErrs.date}</p>}
            </div>
            <div className="fr">
              <div className="fg">
                <label>Check In Time</label>
                <input className="fc" type="time" value={arForm.checkIn} onChange={e => setArForm(f => ({ ...f, checkIn: e.target.value }))} />
              </div>
              <div className="fg">
                <label>Check Out Time</label>
                <input className="fc" type="time" value={arForm.checkOut} onChange={e => setArForm(f => ({ ...f, checkOut: e.target.value }))} />
              </div>
            </div>
            {arErrs.checkIn && <p className="td tsm" style={{ marginTop: -6, marginBottom: 8 }}>{arErrs.checkIn}</p>}
            <div className="fg">
              <label>Reason (min 5 chars)</label>
              <textarea className="fc" rows={3} value={arForm.reason} onChange={e => setArForm(f => ({ ...f, reason: e.target.value }))} style={{ resize: 'vertical' }} placeholder="E.g. Forgot to check in, system was down, etc." />
              {arErrs.reason && <p className="td tsm mt4">{arErrs.reason}</p>}
            </div>
            <div className="mf">
              <button className="btn btn-s" onClick={() => setArModal(false)}>Cancel</button>
              <button className="btn btn-p" style={{ width: 'auto' }} onClick={submitAr} disabled={arSub}>{arSub ? <span className="sp" /> : 'Submit'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const LTYPES = ['annual', 'sick', 'casual', 'paid', 'unpaid', 'other'];

export function EmployeeLeavePage() {
  const [leaves, setLeaves] = useState([]);
  const [loading, setL]     = useState(true);
  const [modal, setModal]   = useState(false);
  const [sub, setSub]       = useState(false);
  const [form, setForm]     = useState({ leaveType: 'annual', startDate: '', endDate: '', reason: '' });
  const [errs, setErrs]     = useState({});
  const [barData, setBD]    = useState(null);
  const [pieData, setPD]    = useState(null);
  const [balance, setBalance] = useState(null);
  const [holidays, setHols]   = useState([]);
  const [leaveTab, setLTab]   = useState('my');
  const fetched = useRef(false);

  const load = async (force = false) => {
    if (!force && fetched.current) return;
    fetched.current = true; setL(true);
    try {
      const [lr, hr] = await Promise.all([myLeaves(), getHolidays({year:new Date().getFullYear()})]);
      const r = lr; const d = r.data.data;
      if (r.data.balance) setBalance(r.data.balance);
      if (hr.data.data) setHols(hr.data.data);
      setLeaves(d);
      const tm = {}; d.forEach(l => { tm[l.leaveType] = (tm[l.leaveType] || 0) + (l.totalDays || 1); });
      if (Object.keys(tm).length) setBD({ categories: Object.keys(tm).map(t => t.charAt(0).toUpperCase() + t.slice(1)), series: [{ name: 'Days', data: Object.values(tm) }] });
      const st = { pending: 0, approved: 0, rejected: 0, cancelled: 0 };
      d.forEach(l => { if (st[l.status] !== undefined) st[l.status]++; });
      setPD([{ name: 'Pending', y: st.pending }, { name: 'Approved', y: st.approved }, { name: 'Rejected', y: st.rejected }, { name: 'Cancelled', y: st.cancelled }].filter(x => x.y > 0));
    } catch { toast.error('Failed'); }
    setL(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const validate = () => {
    const e = {};
    if (!form.startDate) e.startDate = 'Required';
    if (!form.endDate) e.endDate = 'Required';
    if (form.startDate && form.endDate && form.startDate > form.endDate) e.endDate = 'End must be after start';
    if (form.reason.trim().length < 10) e.reason = 'Min 10 characters';
    return e;
  };

  const submit = async () => {
    const e = validate(); if (Object.keys(e).length) { setErrs(e); return; }
    setSub(true);
    try {
      await applyLeave(form); toast.success('Leave submitted!');
      setModal(false); setForm({ leaveType: 'annual', startDate: '', endDate: '', reason: '' });
      fetched.current = false; load(true);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    setSub(false);
  };

  const cancel = async id => {
    if (!window.confirm('Cancel this request?')) return;
    try { await cancelLeave(id); toast.success('Cancelled'); fetched.current = false; load(true); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const today = new Date().toISOString().split('T')[0];
  const sb = s => { const m = { pending: 'b-wa', approved: 'b-ok', rejected: 'b-no', cancelled: 'b-mu' }; return <span className={`badge ${m[s] || 'b-mu'}`}>{s}</span>; };

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>My Leaves</h2><p className="tc tsm">Apply and track your leave requests</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setModal(true); setErrs({}); }}><Plus size={15} /> Apply</button>
      </div>

      {balance && <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10,marginBottom:16}}>
        {[['Annual',balance.annual,'b-ok'],['Sick',balance.sick,'b-wa'],['Casual',balance.casual,'b-in'],['Paid',balance.paid,'b-ok'],['Unpaid',balance.unpaid,'b-mu'],['Other',balance.other,'b-mu']].map(([t,b,c])=>(
          <div key={t} className="card" style={{padding:'12px 16px',textAlign:'center'}}>
            <div style={{fontSize:'1.3rem',fontWeight:800}}>{(b?.total||0)-(b?.used||0)} left</div>
            <span className={`badge ${c}`}>{t} Leave</span>
            <div className="tc tsm" style={{fontSize:'0.72rem'}}>{b?.used||0} used of {b?.total||0}</div>
          </div>
        ))}
      </div>}

      <div style={{display:'flex',gap:8,marginBottom:12}}>
        <button className={`btn btn-sm ${leaveTab==='my'?'btn-p':'btn-s'}`} onClick={()=>setLTab('my')}>My Requests</button>
        <button className={`btn btn-sm ${leaveTab==='holidays'?'btn-p':'btn-s'}`} onClick={()=>setLTab('holidays')}>Holidays Calendar</button>
      </div>

      {leaveTab==='holidays' && <div className="card mb6"><div className="ch"><h3>Holidays {new Date().getFullYear()}</h3></div><div className="tw">
        {holidays.length===0?<div className="empty">No holidays added yet</div>
        :<table><thead><tr><th>Holiday</th><th>Date</th><th>Type</th></tr></thead>
          <tbody>{holidays.map(h=>(
            <tr key={h._id}><td className="fb">{h.name}</td><td>{new Date(h.date).toLocaleDateString('en-PK')}</td><td><span className="badge b-in">{h.type}</span></td></tr>
          ))}</tbody>
        </table>}
      </div></div>}

      {leaveTab==='my' && <>
     

      <div className="card">
        <div className="tw">
          {loading ? <div className="empty"><span className="sp sp-d" style={{ width: 30, height: 30, borderWidth: 3 }} /></div>
            : leaves.length === 0
              ? <div className="empty"><div className="empty-i">📋</div><h4>No requests yet</h4></div>
              : <table>
                  <thead><tr><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Reason</th><th>Status</th><th>Note</th><th></th></tr></thead>
                  <tbody>
                    {leaves.map(l => (
                      <tr key={l._id}>
                        <td style={{ textTransform: 'capitalize', fontWeight: 600 }}>{l.leaveType}</td>
                        <td className="tsm">{new Date(l.startDate).toLocaleDateString()}</td>
                        <td className="tsm">{new Date(l.endDate).toLocaleDateString()}</td>
                        <td className="fb">{l.totalDays}d</td>
                        <td className="tc tsm" style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{l.reason}</td>
                        <td>{sb(l.status)}</td>
                        <td className="tc tsm">{l.reviewNote || '—'}</td>
                        <td>{l.status === 'pending' && <button className="btn btn-x btn-sm btn-ic" onClick={() => cancel(l._id)}><Trash2 size={13} /></button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>}
        </div>
      </div>
     < br />
      <div className="two-col mb6">
        <div className="card">
          <div className="ch"><h3>📊 Days by Leave Type</h3></div>
          <div className="cb" style={{ padding: 10 }}>
            {barData ? <BarChart categories={barData.categories} series={barData.series} />
              : <div className="empty" style={{ padding: '24px 0' }}><p>No leaves yet</p></div>}
          </div>
        </div>
        <div className="card">
          <div className="ch"><h3>🥧 Leave Status</h3></div>
          <div className="cb" style={{ padding: 10 }}>
            {pieData ? <PieChart data={pieData} />
              : <div className="empty" style={{ padding: '24px 0' }}><p>No leaves yet</p></div>}
          </div>
        </div>
      </div>
      </>}

      {modal && (
        <div className="ov" onClick={() => setModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="mh"><h3>Apply for Leave</h3><button className="mc" onClick={() => setModal(false)}><X size={18} /></button></div>
            <div className="fg">
              <label>Leave Type</label>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {LTYPES.map(t => <button key={t} type="button" className={`btn btn-sm ${form.leaveType === t ? 'btn-p' : 'btn-s'}`} onClick={() => setForm(f => ({ ...f, leaveType: t }))}>{t.charAt(0).toUpperCase() + t.slice(1)}</button>)}
              </div>
            </div>
            <div className="fr">
              <div className="fg">
                <label>Start Date</label>
                <input className="fc" type="date" min={today} value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
                {errs.startDate && <p className="td tsm mt4">{errs.startDate}</p>}
              </div>
              <div className="fg">
                <label>End Date</label>
                <input className="fc" type="date" min={form.startDate || today} value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} />
                {errs.endDate && <p className="td tsm mt4">{errs.endDate}</p>}
              </div>
            </div>
            {form.startDate && form.endDate && form.startDate <= form.endDate && (
              <div className="al al-i">Duration: <strong>{Math.floor((new Date(form.endDate) - new Date(form.startDate)) / 86400000) + 1} day(s)</strong></div>
            )}
            <div className="fg">
              <label>Reason (min 10 chars)</label>
              <textarea className="fc" rows={3} value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} style={{ resize: 'vertical' }} />
              {errs.reason && <p className="td tsm mt4">{errs.reason}</p>}
            </div>
            <div className="mf">
              <button className="btn btn-s" onClick={() => setModal(false)}>Cancel</button>
              <button className="btn btn-p" style={{ width: 'auto' }} onClick={submit} disabled={sub}>{sub ? <span className="sp" /> : 'Submit'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const MSHORT = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const EMP_LTYPES = ['annual','sick','casual','paid','unpaid','other'];

// ── Shared badge helper (used across all new tab components) ──
const reqSb = s => {
  const m = { pending:'b-wa', approved:'b-in', rejected:'b-no', paid:'b-ok', active:'b-ok', completed:'b-mu' };
  return <span className={`badge ${m[s]||'b-mu'}`}>{s}</span>;
};

// ══════════════════════════════════════════════════════
// Leave Encashment Tab
// ══════════════════════════════════════════════════════
function LeaveEncashmentTab() {
  const [list, setList]   = useState([]);
  const [modal, setModal] = useState(false);
  const [sub, setSub]     = useState(false);
  const [balance, setBal] = useState({});
  const [items, setItems] = useState(EMP_LTYPES.map(t => ({ leaveType: t, leaveDays: '', selected: false })));
  const [reason, setReason] = useState('');

  const load = async () => {
    try {
      const [rr, lr] = await Promise.all([myEncashmentRequests(), myLeaves()]);
      setList(rr.data.data);
      setBal(lr.data.balance || {});
    } catch { /* noop */ }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openModal = () => {
    setItems(EMP_LTYPES.map(t => ({ leaveType: t, leaveDays: '', selected: false })));
    setReason(''); setModal(true);
  };

  const submit = async () => {
    if (!reason.trim()) { toast.error('Reason is required'); return; }
    const selected = items.filter(i => i.selected && Number(i.leaveDays) > 0)
      .map(i => ({ leaveType: i.leaveType, leaveDays: Number(i.leaveDays) }));
    if (!selected.length) { toast.error('Select at least one leave category with days'); return; }
    setSub(true);
    try {
      await applyEncashmentRequest({ items: selected, reason: reason.trim() });
      toast.success('Encashment request submitted!');
      setModal(false); load();
    } catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
    setSub(false);
  };

  const cancel = async id => {
    if (!window.confirm('Cancel this request?')) return;
    try { await cancelEncashmentRequest(id); toast.success('Cancelled'); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const hasPending = list.some(r => r.status === 'pending');

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h3>Leave Encashment Requests</h3><p className="tc tsm">Request to convert unused leave days to cash</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={openModal} disabled={hasPending} title={hasPending ? 'You already have a pending request' : ''}>
          <Plus size={15} /> New Request
        </button>
      </div>
      <div className="card mb6">
        <div className="ch"><h3>Leave Balance</h3></div>
        <div className="cb" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {EMP_LTYPES.map(t => {
            const b = balance[t] || {}; const rem = (b.total || 0) - (b.used || 0);
            return <div key={t} style={{ background: 'var(--surface)', borderRadius: 8, padding: '10px 16px', minWidth: 90 }}>
              <div className="tc tsm" style={{ textTransform: 'capitalize', marginBottom: 4 }}>{t}</div>
              <div className="fb" style={{ fontSize: '1.1rem', color: rem > 0 ? 'var(--success)' : 'var(--muted)' }}>{rem}</div>
              <div className="tc tsm">days left</div>
            </div>;
          })}
        </div>
      </div>
      <div className="card">
        <div className="tw">
          {list.length === 0
            ? <div className="empty"><div className="empty-i">💵</div><h4>No encashment requests yet</h4></div>
            : <table>
                <thead><tr><th>Categories</th><th>Reason</th><th>Status</th><th>Note</th><th>Date</th><th></th></tr></thead>
                <tbody>{list.map(r => (
                  <tr key={r._id}>
                    <td className="tsm">{r.items?.map(i => `${i.leaveDays}d ${i.leaveType}`).join(', ')}</td>
                    <td className="tc tsm" style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason}</td>
                    <td>{reqSb(r.status)}</td>
                    <td className="tc tsm">{r.reviewNote || '—'}</td>
                    <td className="tsm">{new Date(r.createdAt).toLocaleDateString()}</td>
                    <td>{r.status === 'pending' && <button className="btn btn-x btn-sm btn-ic" onClick={() => cancel(r._id)}><Trash2 size={13} /></button>}</td>
                  </tr>
                ))}</tbody>
              </table>}
        </div>
      </div>
      {modal && (
        <div className="ov" onClick={() => setModal(false)}>
          <div className="modal" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
            <div className="mh"><h3>Request Leave Encashment</h3><button className="mc" onClick={() => setModal(false)}><X size={18} /></button></div>
            <div className="al al-i" style={{ marginBottom: 10 }}>Amount is calculated as (Salary / 30) × Days. Admin will review before processing.</div>
            <div className="fb tsm" style={{ margin: '8px 0 6px' }}>Select leave categories to encash</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
              {items.map((item, idx) => {
                const b = balance[item.leaveType] || {}; const rem = (b.total || 0) - (b.used || 0);
                return (
                  <div key={item.leaveType} style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--surface)', borderRadius: 8, padding: '8px 10px' }}>
                    <input type="checkbox" checked={item.selected} onChange={e => { const it = [...items]; it[idx] = { ...it[idx], selected: e.target.checked }; setItems(it); }} />
                    <span style={{ textTransform: 'capitalize', minWidth: 55, fontSize: '0.82rem' }}>{item.leaveType}</span>
                    <span className="tc tsm" style={{ minWidth: 28 }}>{rem}d</span>
                    <input className="fc" type="number" min="0" max={rem} placeholder="Days" disabled={!item.selected} value={item.leaveDays}
                      onChange={e => { const it = [...items]; it[idx] = { ...it[idx], leaveDays: e.target.value }; setItems(it); }}
                      style={{ flex: 1 }} />
                  </div>
                );
              })}
            </div>
            <div className="fg"><label>Reason</label><textarea className="fc" rows={2} value={reason} onChange={e => setReason(e.target.value)} style={{ resize: 'vertical' }} placeholder="Why are you requesting encashment?" /></div>
            <div className="mf"><button className="btn btn-s" onClick={() => setModal(false)}>Cancel</button><button className="btn btn-p" style={{ width: 'auto' }} onClick={submit} disabled={sub}>{sub ? <span className="sp" /> : 'Submit Request'}</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════
// Overtime Tab
// ══════════════════════════════════════════════════════
function OvertimeTab() {
  const [list, setList]   = useState([]);
  const [modal, setModal] = useState(false);
  const [sub, setSub]     = useState(false);
  const [form, setForm]   = useState({ date: '', hours: '', reason: '' });
  const [errs, setErrs]   = useState({});

  const load = async () => { try { const r = await myOvertime(); setList(r.data.data); } catch { /* noop */ } };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const validate = () => {
    const e = {};
    if (!form.date) e.date = 'Select a date';
    const h = Number(form.hours);
    if (!h || h <= 0 || h > 12) e.hours = 'Enter hours between 0.5 and 12';
    if (form.reason.trim().length < 5) e.reason = 'Min 5 characters';
    return e;
  };

  const submit = async () => {
    const e = validate(); if (Object.keys(e).length) { setErrs(e); return; }
    setSub(true);
    try {
      await applyOvertime({ date: form.date, hours: Number(form.hours), reason: form.reason.trim() });
      toast.success('Overtime request submitted!');
      setModal(false); setForm({ date: '', hours: '', reason: '' }); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    setSub(false);
  };

  const cancel = async id => {
    if (!window.confirm('Cancel this request?')) return;
    try { await cancelOvertime(id); toast.success('Cancelled'); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h3>Overtime Requests</h3><p className="tc tsm">Log extra hours worked beyond regular schedule</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setModal(true); setErrs({}); }}><Plus size={15} /> New Request</button>
      </div>
      <div className="card">
        <div className="tw">
          {list.length === 0
            ? <div className="empty"><div className="empty-i">⏰</div><h4>No overtime requests yet</h4></div>
            : <table>
                <thead><tr><th>Date</th><th>Hours</th><th>Amount</th><th>Reason</th><th>Status</th><th>Note</th><th></th></tr></thead>
                <tbody>{list.map(r => (
                  <tr key={r._id}>
                    <td className="tsm">{new Date(r.date).toLocaleDateString()}</td>
                    <td className="fb">{r.hours}h</td>
                    <td className="ts fb">{r.amount ? `PKR ${r.amount.toLocaleString()}` : '—'}</td>
                    <td className="tc tsm" style={{ maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason}</td>
                    <td>{reqSb(r.status)}</td>
                    <td className="tc tsm">{r.reviewNote || '—'}</td>
                    <td>{r.status === 'pending' && <button className="btn btn-x btn-sm btn-ic" onClick={() => cancel(r._id)}><Trash2 size={13} /></button>}</td>
                  </tr>
                ))}</tbody>
              </table>}
        </div>
      </div>
      {modal && (
        <div className="ov" onClick={() => setModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="mh"><h3>Request Overtime</h3><button className="mc" onClick={() => setModal(false)}><X size={18} /></button></div>
            <div className="al al-i" style={{ marginBottom: 10 }}>Rate is calculated as Salary / 26 days / 8 hrs. Admin will review and approve payout.</div>
            <div className="fg"><label>Date</label><input className="fc" type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />{errs.date && <p className="td tsm mt4">{errs.date}</p>}</div>
            <div className="fg"><label>Hours Worked</label><input className="fc" type="number" min="0.5" max="12" step="0.5" placeholder="e.g. 2.5" value={form.hours} onChange={e => setForm(f => ({ ...f, hours: e.target.value }))} />{errs.hours && <p className="td tsm mt4">{errs.hours}</p>}</div>
            <div className="fg"><label>Reason</label><textarea className="fc" rows={3} value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} style={{ resize: 'vertical' }} placeholder="What work was done in overtime?" />{errs.reason && <p className="td tsm mt4">{errs.reason}</p>}</div>
            <div className="mf"><button className="btn btn-s" onClick={() => setModal(false)}>Cancel</button><button className="btn btn-p" style={{ width: 'auto' }} onClick={submit} disabled={sub}>{sub ? <span className="sp" /> : 'Submit'}</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════
// Reimbursement Tab
// ══════════════════════════════════════════════════════
const REIMB_CATS = ['travel','medical','equipment','food','other'];
function ReimbursementTab() {
  const [list, setList]   = useState([]);
  const [modal, setModal] = useState(false);
  const [sub, setSub]     = useState(false);
  const [form, setForm]   = useState({ category: 'travel', amount: '', expenseDate: '', description: '' });
  const [errs, setErrs]   = useState({});

  const load = async () => { try { const r = await myReimbursements(); setList(r.data.data); } catch { /* noop */ } };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const validate = () => {
    const e = {};
    if (Number(form.amount) <= 0) e.amount = 'Enter a valid amount';
    if (!form.expenseDate) e.expenseDate = 'Select the expense date';
    if (form.description.trim().length < 5) e.description = 'Min 5 characters';
    return e;
  };

  const submit = async () => {
    const e = validate(); if (Object.keys(e).length) { setErrs(e); return; }
    setSub(true);
    try {
      await applyReimbursement({ category: form.category, amount: Number(form.amount), expenseDate: form.expenseDate, description: form.description.trim() });
      toast.success('Reimbursement request submitted!');
      setModal(false); setForm({ category: 'travel', amount: '', expenseDate: '', description: '' }); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    setSub(false);
  };

  const cancel = async id => {
    if (!window.confirm('Cancel this request?')) return;
    try { await cancelReimbursement(id); toast.success('Cancelled'); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h3>Reimbursement Requests</h3><p className="tc tsm">Claim back work-related expenses</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setModal(true); setErrs({}); }}><Plus size={15} /> New Request</button>
      </div>
      <div className="card">
        <div className="tw">
          {list.length === 0
            ? <div className="empty"><div className="empty-i">🧾</div><h4>No reimbursement requests yet</h4></div>
            : <table>
                <thead><tr><th>Category</th><th>Amount</th><th>Expense Date</th><th>Description</th><th>Status</th><th>Note</th><th></th></tr></thead>
                <tbody>{list.map(r => (
                  <tr key={r._id}>
                    <td><span className="badge b-in" style={{ textTransform: 'capitalize' }}>{r.category}</span></td>
                    <td className="fb ts">PKR {r.amount?.toLocaleString()}</td>
                    <td className="tsm">{new Date(r.expenseDate).toLocaleDateString()}</td>
                    <td className="tc tsm" style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.description}</td>
                    <td>{reqSb(r.status)}</td>
                    <td className="tc tsm">{r.reviewNote || '—'}</td>
                    <td>{r.status === 'pending' && <button className="btn btn-x btn-sm btn-ic" onClick={() => cancel(r._id)}><Trash2 size={13} /></button>}</td>
                  </tr>
                ))}</tbody>
              </table>}
        </div>
      </div>
      {modal && (
        <div className="ov" onClick={() => setModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="mh"><h3>Request Reimbursement</h3><button className="mc" onClick={() => setModal(false)}><X size={18} /></button></div>
            <div className="fg"><label>Category</label><select className="fc" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>{REIMB_CATS.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}</select></div>
            <div className="fg"><label>Amount (PKR)</label><input className="fc" type="number" min="1" placeholder="e.g. 5000" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />{errs.amount && <p className="td tsm mt4">{errs.amount}</p>}</div>
            <div className="fg"><label>Expense Date</label><input className="fc" type="date" value={form.expenseDate} onChange={e => setForm(f => ({ ...f, expenseDate: e.target.value }))} />{errs.expenseDate && <p className="td tsm mt4">{errs.expenseDate}</p>}</div>
            <div className="fg"><label>Description</label><textarea className="fc" rows={3} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} style={{ resize: 'vertical' }} placeholder="Describe the expense and its purpose" />{errs.description && <p className="td tsm mt4">{errs.description}</p>}</div>
            <div className="mf"><button className="btn btn-s" onClick={() => setModal(false)}>Cancel</button><button className="btn btn-p" style={{ width: 'auto' }} onClick={submit} disabled={sub}>{sub ? <span className="sp" /> : 'Submit'}</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════
// Loan Tab (Loan Request + Loan Adjustment sub-section)
// ══════════════════════════════════════════════════════
function LoanTab() {
  const [loans, setLoans]         = useState([]);
  const [adjs, setAdjs]           = useState([]);
  const [loanModal, setLoanModal] = useState(false);
  const [adjModal, setAdjModal]   = useState(false);
  const [sub, setSub]             = useState(false);
  const [loanForm, setLF]         = useState({ amount: '', tenureMonths: '', reason: '' });
  const [adjForm, setAF]          = useState({ requestedInstallment: '', reason: '' });
  const [loanErrs, setLE]         = useState({});
  const [adjErrs, setAE]          = useState({});

  const load = async () => {
    try {
      const [lr, ar] = await Promise.all([myLoans(), myLoanAdjustments()]);
      setLoans(lr.data.data); setAdjs(ar.data.data);
    } catch { /* noop */ }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const activeLoan = loans.find(l => l.status === 'active');
  const hasPendingLoan = loans.some(l => l.status === 'pending');
  const hasPendingAdj  = adjs.some(a => a.status === 'pending');

  const validateLoan = () => {
    const e = {};
    if (Number(loanForm.amount) <= 0) e.amount = 'Enter a valid amount';
    const t = Number(loanForm.tenureMonths);
    if (!t || t < 1 || t > 60) e.tenureMonths = 'Tenure must be 1–60 months';
    if (loanForm.reason.trim().length < 5) e.reason = 'Min 5 characters';
    return e;
  };

  const submitLoan = async () => {
    const e = validateLoan(); if (Object.keys(e).length) { setLE(e); return; }
    setSub(true);
    try {
      await applyLoan({ amount: Number(loanForm.amount), tenureMonths: Number(loanForm.tenureMonths), reason: loanForm.reason.trim() });
      toast.success('Loan request submitted!');
      setLoanModal(false); setLF({ amount: '', tenureMonths: '', reason: '' }); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    setSub(false);
  };

  const cancelLoan = async id => {
    if (!window.confirm('Cancel this loan request?')) return;
    try { await cancelLoanReq(id); toast.success('Cancelled'); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const validateAdj = () => {
    const e = {};
    if (Number(adjForm.requestedInstallment) <= 0) e.requestedInstallment = 'Enter a valid amount';
    if (adjForm.reason.trim().length < 5) e.reason = 'Min 5 characters';
    return e;
  };

  const submitAdj = async () => {
    if (!activeLoan) { toast.error('No active loan found'); return; }
    const e = validateAdj(); if (Object.keys(e).length) { setAE(e); return; }
    setSub(true);
    try {
      await applyLoanAdjustment(activeLoan._id, { requestedInstallment: Number(adjForm.requestedInstallment), reason: adjForm.reason.trim() });
      toast.success('Loan adjustment request submitted!');
      setAdjModal(false); setAF({ requestedInstallment: '', reason: '' }); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    setSub(false);
  };

  const cancelAdj = async id => {
    if (!window.confirm('Cancel this adjustment request?')) return;
    try { await cancelLoanAdjustment(id); toast.success('Cancelled'); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  return (
    <div className="fade-in">
      {/* ── Active Loan Banner ── */}
      {activeLoan && (
        <div className="al al-i mb6">
          <strong>Active Loan:</strong> PKR {activeLoan.amount?.toLocaleString()} — Outstanding: PKR {activeLoan.outstandingBalance?.toLocaleString()} — Monthly instalment: PKR {activeLoan.monthlyInstallment?.toLocaleString()}
        </div>
      )}

      {/* ── Loan Requests ── */}
      <div className="jb mb6">
        <div><h3>Loan Requests</h3><p className="tc tsm">Request a company loan repaid via salary deductions</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setLoanModal(true); setLE({}); }} disabled={hasPendingLoan || !!activeLoan} title={hasPendingLoan ? 'Pending loan exists' : activeLoan ? 'You have an active loan' : ''}>
          <Plus size={15} /> New Loan Request
        </button>
      </div>
      <div className="card mb6">
        <div className="tw">
          {loans.length === 0
            ? <div className="empty"><div className="empty-i">🏦</div><h4>No loan requests yet</h4></div>
            : <table>
                <thead><tr><th>Amount</th><th>Tenure</th><th>Instalment</th><th>Outstanding</th><th>Status</th><th>Date</th><th></th></tr></thead>
                <tbody>{loans.map(r => (
                  <tr key={r._id}>
                    <td className="fb">PKR {r.amount?.toLocaleString()}</td>
                    <td className="tsm">{r.tenureMonths} mo</td>
                    <td className="tsm">{r.monthlyInstallment ? `PKR ${r.monthlyInstallment.toLocaleString()}` : '—'}</td>
                    <td className="tsm">{r.outstandingBalance != null ? `PKR ${r.outstandingBalance.toLocaleString()}` : '—'}</td>
                    <td>{reqSb(r.status)}</td>
                    <td className="tsm">{new Date(r.createdAt).toLocaleDateString()}</td>
                    <td>{r.status === 'pending' && <button className="btn btn-x btn-sm btn-ic" onClick={() => cancelLoan(r._id)}><Trash2 size={13} /></button>}</td>
                  </tr>
                ))}</tbody>
              </table>}
        </div>
      </div>

      {/* ── Loan Adjustment Requests ── */}
      <div className="jb mb6">
        <div><h3>Instalment Adjustment Requests</h3><p className="tc tsm">Request to change your monthly repayment amount</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setAdjModal(true); setAE({}); }} disabled={!activeLoan || hasPendingAdj} title={!activeLoan ? 'No active loan' : hasPendingAdj ? 'Pending adjustment exists' : ''}>
          <Plus size={15} /> Request Adjustment
        </button>
      </div>
      <div className="card">
        <div className="tw">
          {adjs.length === 0
            ? <div className="empty"><div className="empty-i">🔄</div><h4>No adjustment requests yet</h4></div>
            : <table>
                <thead><tr><th>Current Instalment</th><th>Requested Instalment</th><th>Reason</th><th>Status</th><th>Date</th><th></th></tr></thead>
                <tbody>{adjs.map(r => (
                  <tr key={r._id}>
                    <td className="tsm">PKR {r.currentInstallment?.toLocaleString()}</td>
                    <td className="fb ts">PKR {r.requestedInstallment?.toLocaleString()}</td>
                    <td className="tc tsm" style={{ maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason}</td>
                    <td>{reqSb(r.status)}</td>
                    <td className="tsm">{new Date(r.createdAt).toLocaleDateString()}</td>
                    <td>{r.status === 'pending' && <button className="btn btn-x btn-sm btn-ic" onClick={() => cancelAdj(r._id)}><Trash2 size={13} /></button>}</td>
                  </tr>
                ))}</tbody>
              </table>}
        </div>
      </div>

      {/* ── Loan Request Modal ── */}
      {loanModal && (
        <div className="ov" onClick={() => setLoanModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="mh"><h3>Request a Loan</h3><button className="mc" onClick={() => setLoanModal(false)}><X size={18} /></button></div>
            <div className="al al-i" style={{ marginBottom: 10 }}>Monthly instalment = Amount / Tenure. Admin may adjust the instalment on approval.</div>
            <div className="fg"><label>Loan Amount (PKR)</label><input className="fc" type="number" min="1" placeholder="e.g. 100000" value={loanForm.amount} onChange={e => setLF(f => ({ ...f, amount: e.target.value }))} />{loanErrs.amount && <p className="td tsm mt4">{loanErrs.amount}</p>}</div>
            <div className="fg"><label>Repayment Period (months, 1–60)</label><input className="fc" type="number" min="1" max="60" placeholder="e.g. 12" value={loanForm.tenureMonths} onChange={e => setLF(f => ({ ...f, tenureMonths: e.target.value }))} />{loanErrs.tenureMonths && <p className="td tsm mt4">{loanErrs.tenureMonths}</p>}
              {loanForm.amount && loanForm.tenureMonths && <p className="tc tsm mt4">Estimated monthly instalment: PKR {Math.ceil(Number(loanForm.amount) / Number(loanForm.tenureMonths)).toLocaleString()}</p>}
            </div>
            <div className="fg"><label>Reason</label><textarea className="fc" rows={3} value={loanForm.reason} onChange={e => setLF(f => ({ ...f, reason: e.target.value }))} style={{ resize: 'vertical' }} placeholder="Purpose of the loan" />{loanErrs.reason && <p className="td tsm mt4">{loanErrs.reason}</p>}</div>
            <div className="mf"><button className="btn btn-s" onClick={() => setLoanModal(false)}>Cancel</button><button className="btn btn-p" style={{ width: 'auto' }} onClick={submitLoan} disabled={sub}>{sub ? <span className="sp" /> : 'Submit'}</button></div>
          </div>
        </div>
      )}

      {/* ── Adjustment Modal ── */}
      {adjModal && activeLoan && (
        <div className="ov" onClick={() => setAdjModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="mh"><h3>Request Instalment Adjustment</h3><button className="mc" onClick={() => setAdjModal(false)}><X size={18} /></button></div>
            <div className="al al-i" style={{ marginBottom: 10 }}>Current monthly instalment: <strong>PKR {activeLoan.monthlyInstallment?.toLocaleString()}</strong>. Outstanding balance: <strong>PKR {activeLoan.outstandingBalance?.toLocaleString()}</strong>.</div>
            <div className="fg"><label>New Requested Instalment (PKR)</label><input className="fc" type="number" min="1" placeholder="e.g. 8000" value={adjForm.requestedInstallment} onChange={e => setAF(f => ({ ...f, requestedInstallment: e.target.value }))} />{adjErrs.requestedInstallment && <p className="td tsm mt4">{adjErrs.requestedInstallment}</p>}</div>
            <div className="fg"><label>Reason</label><textarea className="fc" rows={3} value={adjForm.reason} onChange={e => setAF(f => ({ ...f, reason: e.target.value }))} style={{ resize: 'vertical' }} placeholder="Why do you need to change the instalment?" />{adjErrs.reason && <p className="td tsm mt4">{adjErrs.reason}</p>}</div>
            <div className="mf"><button className="btn btn-s" onClick={() => setAdjModal(false)}>Cancel</button><button className="btn btn-p" style={{ width: 'auto' }} onClick={submitAdj} disabled={sub}>{sub ? <span className="sp" /> : 'Submit'}</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════
// PF (Provident Fund) Withdrawal Tab
// ══════════════════════════════════════════════════════
function PFWithdrawalTab() {
  const [list, setList]   = useState([]);
  const [modal, setModal] = useState(false);
  const [sub, setSub]     = useState(false);
  const [form, setForm]   = useState({ amount: '', reason: '' });
  const [errs, setErrs]   = useState({});

  const load = async () => { try { const r = await myPFWithdrawals(); setList(r.data.data); } catch { /* noop */ } };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const validate = () => {
    const e = {};
    if (Number(form.amount) <= 0) e.amount = 'Enter a valid amount';
    if (form.reason.trim().length < 5) e.reason = 'Min 5 characters';
    return e;
  };

  const submit = async () => {
    const e = validate(); if (Object.keys(e).length) { setErrs(e); return; }
    setSub(true);
    try {
      await applyPFWithdrawal({ amount: Number(form.amount), reason: form.reason.trim() });
      toast.success('PF withdrawal request submitted!');
      setModal(false); setForm({ amount: '', reason: '' }); load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    setSub(false);
  };

  const cancel = async id => {
    if (!window.confirm('Cancel this request?')) return;
    try { await cancelPFWithdrawal(id); toast.success('Cancelled'); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const hasPending = list.some(r => r.status === 'pending');

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h3>PF Withdrawal Requests</h3><p className="tc tsm">Request a partial or full provident fund withdrawal</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setModal(true); setErrs({}); }} disabled={hasPending} title={hasPending ? 'You already have a pending request' : ''}>
          <Plus size={15} /> New Request
        </button>
      </div>
      <div className="card">
        <div className="tw">
          {list.length === 0
            ? <div className="empty"><div className="empty-i">🏧</div><h4>No PF withdrawal requests yet</h4></div>
            : <table>
                <thead><tr><th>Amount</th><th>Reason</th><th>Status</th><th>Note</th><th>Requested</th><th></th></tr></thead>
                <tbody>{list.map(r => (
                  <tr key={r._id}>
                    <td className="fb ts">PKR {r.amount?.toLocaleString()}</td>
                    <td className="tc tsm" style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason}</td>
                    <td>{reqSb(r.status)}</td>
                    <td className="tc tsm">{r.reviewNote || '—'}</td>
                    <td className="tsm">{new Date(r.createdAt).toLocaleDateString()}</td>
                    <td>{r.status === 'pending' && <button className="btn btn-x btn-sm btn-ic" onClick={() => cancel(r._id)}><Trash2 size={13} /></button>}</td>
                  </tr>
                ))}</tbody>
              </table>}
        </div>
      </div>
      {modal && (
        <div className="ov" onClick={() => setModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()}>
            <div className="mh"><h3>Request PF Withdrawal</h3><button className="mc" onClick={() => setModal(false)}><X size={18} /></button></div>
            <div className="fg"><label>Withdrawal Amount (PKR)</label><input className="fc" type="number" min="1" placeholder="e.g. 50000" value={form.amount} onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />{errs.amount && <p className="td tsm mt4">{errs.amount}</p>}</div>
            <div className="fg"><label>Reason</label><textarea className="fc" rows={3} value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} style={{ resize: 'vertical' }} placeholder="Why are you withdrawing from your PF?" />{errs.reason && <p className="td tsm mt4">{errs.reason}</p>}</div>
            <div className="mf"><button className="btn btn-s" onClick={() => setModal(false)}>Cancel</button><button className="btn btn-p" style={{ width: 'auto' }} onClick={submit} disabled={sub}>{sub ? <span className="sp" /> : 'Submit'}</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════
// Main EmployeePayrollPage — now with tabs
// ══════════════════════════════════════════════════════
export function EmployeePayrollPage({ initialTab }) {
  const [tab, setTab]     = useState(initialTab || 'payslips');
  const [slips, setSlips] = useState([]);
  const [sel, setSel]     = useState(null);
  const [loading, setL]   = useState(true);
  const [barData, setBD]  = useState(null);
  const [pieData, setPD]  = useState(null);
  const fetched = useRef(false);

  // ── Advance Salary state ──
  const [advList, setAdvList]   = useState([]);
  const [advModal, setAdvModal] = useState(false);
  const [advSub, setAdvSub]     = useState(false);
  const [advForm, setAdvForm]   = useState({ amount: '', reason: '' });
  const [advErrs, setAdvErrs]   = useState({});

  const loadAdvances = async () => {
    try { const r = await myAdvanceSalary(); setAdvList(r.data.data); } catch { /* noop */ }
  };

  useEffect(() => {
    if (fetched.current) return;
    fetched.current = true;
    (async () => {
      try {
        const r = await myPayroll(); const d = r.data.data;
        setSlips(d);
        if (d.length) setSel(d[0]);
        const mn = new Array(12).fill(0);
        d.forEach(p => { if (p.month >= 1 && p.month <= 12) mn[p.month - 1] = p.netSalary || 0; });
        if (mn.some(v => v > 0)) setBD({ categories: MSHORT, series: [{ name: 'Net Salary', data: mn }] });
        if (d[0]) {
          const p = d[0];
          const pd = [{ name: 'Basic', y: p.basicSalary || 0 }, { name: 'Allowances', y: p.totalAllowances || 0 }, { name: 'Deductions', y: p.totalDeductions || 0 }].filter(x => x.y > 0);
          setPD(pd.length ? pd : null);
        }
      } catch (e) { console.error(e); }
      loadAdvances();
      setL(false);
    })();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const sb    = s => { const m = { draft: 'b-mu', processed: 'b-wa', paid: 'b-ok' }; return <span className={`badge ${m[s]}`}>{s}</span>; };
  const advSb = s => { const m = { pending: 'b-wa', approved: 'b-in', rejected: 'b-no', paid: 'b-ok' }; return <span className={`badge ${m[s] || 'b-mu'}`}>{s}</span>; };
  const hasActiveAdvance = advList.some(a => a.status === 'pending' || a.status === 'approved');

  const validateAdv = () => {
    const e = {};
    const amt = Number(advForm.amount);
    if (!amt || amt <= 0) e.amount = 'Enter a valid amount';
    if (advForm.reason.trim().length < 5) e.reason = 'Min 5 characters';
    return e;
  };

  const submitAdv = async () => {
    const e = validateAdv(); if (Object.keys(e).length) { setAdvErrs(e); return; }
    setAdvSub(true);
    try {
      await applyAdvanceSalary({ amount: Number(advForm.amount), reason: advForm.reason });
      toast.success('Advance salary request submitted!');
      setAdvModal(false); setAdvForm({ amount: '', reason: '' });
      loadAdvances();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
    setAdvSub(false);
  };

  const cancelAdv = async id => {
    if (!window.confirm('Cancel this request?')) return;
    try { await cancelAdvanceSalary(id); toast.success('Cancelled'); loadAdvances(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const TABS = [
    ['payslips',' Payslips'], ['advance',' Advance Salary'],
    ['encashment',' Leave Encashment'], ['overtime',' Overtime'],
    ['reimbursement',' Reimbursement'], ['loan',' Loan'],
    ['pf',' PF Withdrawal']
  ];

  if (loading) return <div className="empty" style={{ marginTop: 80 }}><span className="sp sp-d" style={{ width: 36, height: 36, borderWidth: 3 }} /></div>;

  return (
    <div className="fade-in">
      <div className="mb6">
        <h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>My Payroll</h2>
        <p className="tc tsm">Payslips and payroll requests</p>
      </div>

      {/* ── Tab Bar ── */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18 }}>
        {TABS.map(([k, label]) => (
          <button key={k} className={`btn btn-sm ${tab === k ? 'btn-p' : 'btn-s'}`} onClick={() => setTab(k)}>{label}</button>
        ))}
      </div>

      {/* ── Payslips Tab ── */}
      {tab === 'payslips' && (
        <div className="fade-in">
          {!slips.length ? (
            <div className="empty" style={{ marginTop: 40 }}><div className="empty-i">💰</div><h4>No payslips yet</h4><p>Generated by HR when salary is processed.</p></div>
          ) : (<>
            <div className="card mb6">
              <div className="ch"><h3>Payslip History</h3></div>
              <div>
                {slips.map(p => (
                  <button key={p._id} onClick={() => setSel(p)}
                    style={{ padding: '14px 18px', background: sel?._id === p._id ? 'var(--primary-l)' : 'transparent', border: 'none', borderBottom: '1px solid var(--border)', borderLeft: sel?._id === p._id ? '3px solid var(--primary)' : '3px solid transparent', textAlign: 'left', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', width: '100%', transition: 'all .15s' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.875rem' }}>{MONTHS[p.month - 1]} {p.year}</div>
                      <div style={{ marginTop: 3 }}>{sb(p.status)}</div>
                    </div>
                    <div style={{ fontWeight: 800, color: 'var(--success)' }}>PKR {p.netSalary?.toLocaleString()}</div>
                  </button>
                ))}
              </div>
            </div>
            {sel && (
              <div className="card fade-in mb6">
                <div className="ch"><h3>{MONTHS[sel.month - 1]} {sel.year}</h3>{sb(sel.status)}</div>
                <div className="cb">
                  <p style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--muted)', marginBottom: 8 }}>EARNINGS</p>
                  <div className="pr"><span>Basic Salary</span><span className="fb">PKR {sel.basicSalary?.toLocaleString()}</span></div>
                  {sel.allowances?.housing   > 0 && <div className="pr"><span className="tc">Housing</span>  <span className="ts">+PKR {sel.allowances.housing.toLocaleString()}</span></div>}
                  {sel.allowances?.transport > 0 && <div className="pr"><span className="tc">Transport</span><span className="ts">+PKR {sel.allowances.transport.toLocaleString()}</span></div>}
                  {sel.allowances?.medical   > 0 && <div className="pr"><span className="tc">Medical</span>  <span className="ts">+PKR {sel.allowances.medical.toLocaleString()}</span></div>}
                  {sel.allowances?.other     > 0 && <div className="pr"><span className="tc">Other Allow.</span><span className="ts">+PKR {sel.allowances.other.toLocaleString()}</span></div>}
                  {sel.overtime?.amount      > 0 && <div className="pr"><span className="tc">Overtime ({sel.overtime.hours}h)</span><span className="ts">+PKR {sel.overtime.amount.toLocaleString()}</span></div>}
                  <div className="pr"><span className="fb">Gross Salary</span><span className="fb">PKR {sel.grossSalary?.toLocaleString()}</span></div>
                  <p style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--muted)', margin: '12px 0 8px' }}>DEDUCTIONS</p>
                  {Object.entries(sel.deductions || {}).filter(([, v]) => v > 0).map(([k, v]) => (
                    <div className="pr" key={k}><span className="tc">{k.charAt(0).toUpperCase() + k.slice(1)}</span><span className="td">-PKR {v.toLocaleString()}</span></div>
                  ))}
                  <div className="pt"><span>💵 Net Salary</span><span style={{ color: 'var(--success)', fontSize: '1.1rem' }}>PKR {sel.netSalary?.toLocaleString()}</span></div>
                  {sel.notes && <div className="al al-i" style={{ marginTop: 14 }}><strong>Note:</strong> {sel.notes}</div>}
                  {sel.paidAt && <p className="tc tsm mt4">Paid on {new Date(sel.paidAt).toLocaleDateString()}</p>}
                </div>
              </div>
            )}
            <div className="two-col mb6">
              <div className="card">
                <div className="ch"><h3>📊 Monthly Net Salary</h3></div>
                <div className="cb" style={{ padding: 10 }}>
                  {barData ? <BarChart categories={barData.categories} series={barData.series} /> : <div className="empty" style={{ padding: '24px 0' }}><p>No data yet</p></div>}
                </div>
              </div>
              <div className="card">
                <div className="ch"><h3>🥧 Latest Payslip Breakdown</h3></div>
                <div className="cb" style={{ padding: 10 }}>
                  {pieData ? <PieChart data={pieData} /> : <div className="empty" style={{ padding: '24px 0' }}><p>No data yet</p></div>}
                </div>
              </div>
            </div>
          </>)}
        </div>
      )}

      {/* ── Advance Salary Tab ── */}
      {tab === 'advance' && (
        <div className="fade-in">
          <div className="jb mb6">
            <div><h3>Advance Salary Requests</h3><p className="tc tsm">Request a portion of your salary in advance</p></div>
            <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setAdvModal(true); setAdvErrs({}); }} disabled={hasActiveAdvance} title={hasActiveAdvance ? 'You already have an active request' : ''}>
              <Plus size={15} /> New Request
            </button>
          </div>
          <div className="card">
            <div className="tw">
              {advList.length === 0
                ? <div className="empty"><div className="empty-i">💸</div><h4>No advance salary requests yet</h4></div>
                : <table>
                    <thead><tr><th>Amount</th><th>Reason</th><th>Status</th><th>Note</th><th>Requested</th><th></th></tr></thead>
                    <tbody>
                      {advList.map(a => (
                        <tr key={a._id}>
                          <td className="fb">PKR {a.amount?.toLocaleString()}</td>
                          <td className="tc tsm" style={{ maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.reason}</td>
                          <td>{advSb(a.status)}</td>
                          <td className="tc tsm">{a.reviewNote || '—'}</td>
                          <td className="tsm">{new Date(a.createdAt).toLocaleDateString()}</td>
                          <td>{a.status === 'pending' && <button className="btn btn-x btn-sm btn-ic" onClick={() => cancelAdv(a._id)}><Trash2 size={13} /></button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>}
            </div>
          </div>
          {advModal && (
            <div className="ov" onClick={() => setAdvModal(false)}>
              <div className="modal" onClick={e => e.stopPropagation()}>
                <div className="mh"><h3>Request Advance Salary</h3><button className="mc" onClick={() => setAdvModal(false)}><X size={18} /></button></div>
                <div className="fg"><label>Amount (PKR)</label><input className="fc" type="number" min="1" value={advForm.amount} onChange={e => setAdvForm(f => ({ ...f, amount: e.target.value }))} placeholder="e.g. 20000" />{advErrs.amount && <p className="td tsm mt4">{advErrs.amount}</p>}</div>
                <div className="fg"><label>Reason (min 5 chars)</label><textarea className="fc" rows={3} value={advForm.reason} onChange={e => setAdvForm(f => ({ ...f, reason: e.target.value }))} style={{ resize: 'vertical' }} placeholder="Why do you need this advance?" />{advErrs.reason && <p className="td tsm mt4">{advErrs.reason}</p>}</div>
                <div className="mf"><button className="btn btn-s" onClick={() => setAdvModal(false)}>Cancel</button><button className="btn btn-p" style={{ width: 'auto' }} onClick={submitAdv} disabled={advSub}>{advSub ? <span className="sp" /> : 'Submit'}</button></div>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'encashment'    && <LeaveEncashmentTab />}
      {tab === 'overtime'      && <OvertimeTab />}
      {tab === 'reimbursement' && <ReimbursementTab />}
      {tab === 'loan'          && <LoanTab />}
      {tab === 'pf'            && <PFWithdrawalTab />}
    </div>
  );
}



export function EmployeeReportsPage() {
  const [reports, setReps] = useState([]);
  const [loading, setL]    = useState(true);
  const [viewModal, setVM] = useState(null);
  const MOS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const fD  = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
  const pk  = n => `PKR ${(n||0).toLocaleString()}`;

  const load = async () => {
    setL(true);
    try { const r = await myReports(); setReps(r.data.data); }
    catch { toast.error('Failed to load reports'); }
    setL(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const doView = async id => {
    try { const r = await getReport(id); setVM(r.data.data); }
    catch { toast.error('Failed to load report'); }
  };

  const doDownload = report => { downloadReportAsPDF(report); };

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>My Reports</h2><p className="tc tsm">Monthly reports sent to you by HR or Admin</p></div>
        <span className="badge b-in">{reports.length} report{reports.length!==1?'s':''}</span>
      </div>

      {!loading && reports.length === 0 && (
        <div className="al al-w" style={{marginBottom:16}}>
          No reports have been sent to you yet. Reports are generated and sent by HR or Admin.
        </div>
      )}

      <div className="card"><div className="tw">
        {loading ? <div className="empty"><span className="sp sp-d" style={{width:28,height:28,borderWidth:3}}/></div>
        : reports.length===0 ? <div className="empty"><div className="empty-i">No reports yet</div></div>
        : <table><thead><tr><th>Period</th><th>Report Type</th><th>Sent On</th><th>Actions</th></tr></thead>
          <tbody>{reports.map(r=>(
            <tr key={r._id}>
              <td className="fb">{MOS[(r.month||1)-1]} {r.year}</td>
              <td><span className="badge b-in">{r.type}</span></td>
              <td className="tsm">{fD(r.sentAt)}</td>
              <td><div style={{display:'flex',gap:6}}>
                <button className="btn btn-s btn-sm" onClick={()=>doView(r._id)}>View</button>
                <button className="btn btn-p btn-sm" onClick={()=>doView(r._id).then(()=>{})||doDownload(r)}>Download PDF</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>

      {viewModal && <div className="ov" onClick={()=>setVM(null)}><div className="modal" style={{maxWidth:640}} onClick={e=>e.stopPropagation()}>
        <div className="mh">
          <h3>Report: {MOS[(viewModal.month||1)-1]} {viewModal.year}</h3>
          <div style={{display:'flex',gap:6}}>
            <button className="btn btn-s btn-sm" onClick={()=>doDownload(viewModal)}>Download PDF</button>
            <button className="mc" onClick={()=>setVM(null)}><X size={18}/></button>
          </div>
        </div>
        {viewModal.data && <div style={{padding:'12px 20px',overflowY:'auto',maxHeight:'70vh'}}>
          <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8,marginBottom:16}}>
            {[['Present',viewModal.data.attendance?.summary?.present||0,'b-ok'],['Late',viewModal.data.attendance?.summary?.late||0,'b-wa'],['Absent',viewModal.data.attendance?.summary?.absent||0,'b-no'],['Half Day',viewModal.data.attendance?.summary?.half_day||0,'b-in'],['On Leave',viewModal.data.attendance?.summary?.on_leave||0,'b-mu'],['Total Hours',(viewModal.data.attendance?.summary?.totalHours||0).toFixed(1)+'h','b-mu']].map(([l,v,c])=>(
              <div key={l} style={{textAlign:'center',background:'var(--surface)',padding:'10px',borderRadius:8}}>
                <div style={{fontSize:'1.3rem',fontWeight:800}}>{v}</div>
                <span className={`badge ${c}`}>{l}</span>
              </div>
            ))}
          </div>
          {viewModal.data.leaves?.records?.length > 0 && <>
            <p style={{fontWeight:700,marginBottom:6}}>Leaves ({viewModal.data.leaves?.total} days)</p>
            {viewModal.data.leaves.records.map(l=>(
              <div key={l._id} style={{display:'flex',gap:8,alignItems:'center',padding:'4px 0',borderBottom:'1px solid var(--border)'}}>
                <span className="badge b-in">{l.leaveType}</span>
                <span className="tsm">{fD(l.startDate)} to {fD(l.endDate)} ({l.totalDays} days)</span>
                <span className={`badge ${l.status==='approved'?'b-ok':l.status==='rejected'?'b-no':'b-wa'}`}>{l.status}</span>
              </div>
            ))}
          </>}
          {viewModal.data.payroll && <>
            <p style={{fontWeight:700,margin:'12px 0 6px'}}>Payroll</p>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8,background:'var(--surface)',padding:12,borderRadius:8}}>
              {[['Basic Salary',pk(viewModal.data.payroll.basicSalary)],['Deductions',pk(viewModal.data.payroll.totalDeductions)],['Net Pay',pk(viewModal.data.payroll.netSalary)]].map(([l,v])=>(
                <div key={l}><div className="tc tsm">{l}</div><div className="fb">{v}</div></div>
              ))}
            </div>
          </>}
        </div>}
        <div className="mf">
          <button className="btn btn-s" onClick={()=>setVM(null)}>Close</button>
          <button className="btn btn-p" style={{width:'auto'}} onClick={()=>doDownload(viewModal)}>Download PDF</button>
        </div>
      </div></div>}
    </div>
  );
}


export function EmployeeDocumentsPage() {
  const { user } = useAuth();
  const [docs, setDocs] = useState([]);
  const [loading, setLoad] = useState(true);
  const [docForm, setDocForm] = useState({ type:'other', notes:'' });
  const [uploading, setUploading] = useState(false);
  const inputRef = useRef(null);

  const load = async () => {
    setLoad(true);
    try { const r = await getEmployeeDocuments(user.id || user._id); setDocs(r.data.data); }
    catch { toast.error('Failed to load documents'); }
    setLoad(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = () => inputRef.current?.click();

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('File too large (max 5MB)'); e.target.value=''; return; }
    setUploading(true);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      await uploadEmployeeDocument(user.id || user._id, { type: docForm.type, fileName: file.name, fileData: dataUrl, mimeType: file.type, notes: docForm.notes });
      toast.success('Document uploaded');
      setDocForm({ type:'other', notes:'' });
      load();
    } catch(err) { toast.error(err.response?.data?.message || err.message || 'Upload failed'); }
    setUploading(false);
    e.target.value = '';
  };

  const doDel = async (docId) => { try { await deleteDocument(docId); toast.success('Deleted'); load(); } catch { toast.error('Failed'); } };

  const doView = async (docId) => {
    try {
      const r = await getDocumentFile(docId);
      const { fileData, mimeType, fileName } = r.data.data;
      const base64 = fileData.includes(',') ? fileData.split(',')[1] : fileData;
      const mime   = mimeType || 'application/octet-stream';
      const bytes  = atob(base64);
      const arr    = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
      const blob   = new Blob([arr], { type: mime });
      const url    = URL.createObjectURL(blob);
      if (mime.startsWith('image/') || mime === 'application/pdf') {
        window.open(url, '_blank');
      } else {
        const a = document.createElement('a'); a.href = url; a.download = fileName || 'document'; a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (err) { toast.error('Failed to open document'); console.error(err); }
  };

  return (
    <div className="fade-in">
      <div className="jb mb6"><div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>My Documents</h2><p className="tc tsm">Upload and manage your personal documents</p></div></div>

      <div className="card" style={{ padding: 16, marginBottom: 16 }}>
        <div className="fr">
          <div className="fg"><label>Document Type</label><select className="fc" value={docForm.type} onChange={e=>setDocForm(f=>({...f,type:e.target.value}))}>
            <option value="cnic">CNIC</option><option value="passport">Passport</option><option value="degree">Degree</option><option value="certificate">Certificate</option><option value="contract">Contract</option><option value="resume">Resume</option><option value="other">Other</option>
          </select></div>
          <div className="fg"><label>Notes</label><input className="fc" value={docForm.notes} onChange={e=>setDocForm(f=>({...f,notes:e.target.value}))} placeholder="Optional" /></div>
        </div>
        <button className="btn btn-ok btn-sm" onClick={pick} disabled={uploading}><Plus size={14}/> {uploading ? 'Uploading...' : 'Upload Document (PDF/Image, max 5MB)'}</button>
        <input ref={inputRef} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" style={{ display: 'none' }} onChange={handleFile} />
      </div>

      <div className="card"><div className="tw">
        {loading ? <div className="empty"><span className="sp sp-d" style={{ width: 28, height: 28, borderWidth: 3 }} /></div>
        : docs.length === 0 ? <div className="empty">No documents uploaded yet</div>
        : <table><thead><tr><th>Type</th><th>File</th><th>Notes</th><th>Uploaded</th><th>Action</th></tr></thead>
          <tbody>{docs.map(d => (
            <tr key={d._id}>
              <td><span className="badge b-in">{d.type}</span></td>
              <td className="tsm">{d.fileName}</td>
              <td className="tsm">{d.notes || 'N/A'}</td>
              <td className="tsm">{new Date(d.createdAt).toLocaleDateString('en-PK')}</td>
              <td><div style={{ display: 'flex', gap: 4 }}>
                <button className="btn btn-s btn-sm" onClick={() => doView(d._id)}>View</button>
                <button className="btn btn-x btn-sm" onClick={() => doDel(d._id)}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>
    </div>
  );
}


const PSTATUS_BADGE = { planning: 'b-mu', running: 'b-in', completed: 'b-ok', on_hold: 'b-wa', cancelled: 'b-no' };

export function EmployeeProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoad] = useState(true);
  const { user } = useAuth();

  const load = async () => {
    setLoad(true);
    try { const r = await myProjects(); setProjects(r.data.data); }
    catch { toast.error('Failed to load projects'); }
    setLoad(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const fD = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
  // const pk = n => `PKR ${(n || 0).toLocaleString()}`;

  if (loading) return <div className="empty" style={{ marginTop: 80 }}><span className="sp sp-d" style={{ width: 36, height: 36, borderWidth: 3 }} /></div>;

  if (projects.length === 0) {
    return (
      <div className="fade-in">
        <div className="mb6"><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>My Projects</h2><p className="tc tsm">Projects you've been assigned to</p></div>
        <div className="empty" style={{ marginTop: 40 }}>
          <div className="empty-i">📁</div>
          <h4>No projects assigned yet</h4>
          <p>When Admin or HR assigns you to a project, it will appear here with full details.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fade-in">
      <div className="jb mb6"><div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>My Projects</h2><p className="tc tsm">Projects you've been assigned to</p></div><span className="badge b-in">{projects.length} project{projects.length !== 1 ? 's' : ''}</span></div>

      <div className="sg">
        {projects.map(p => {
          const allMembers = [...(p.members || []), ...((p.team?.members) || [])];
          const seen = new Set();
          const uniqueMembers = allMembers.filter(m => { if (!m?._id || seen.has(m._id)) return false; seen.add(m._id); return true; });
          const isManager = p.manager?._id === user?._id;

          return (
            <div key={p._id} className="card" style={{ padding: 18 }}>
              <div className="jb" style={{ alignItems: 'flex-start' }}>
                <div>
                  <div className="fb" style={{ fontSize: '1.05rem' }}>{p.name}</div>
                  {p.client && <div className="tc tsm" style={{ marginTop: 2 }}>Client: {p.client}</div>}
                </div>
                <span className={`badge ${PSTATUS_BADGE[p.status]}`}>{p.status?.replace('_', ' ')}</span>
              </div>

              {isManager && <div className="badge b-ok" style={{ marginTop: 8, display: 'inline-block' }}>You are the Project Manager</div>}

              {p.description && <p className="tsm" style={{ margin: '10px 0', color: 'var(--text)' }}>{p.description}</p>}

              <div className="two-col" style={{ marginTop: 12, gap: 10 }}>
                <div className="tsm"><span className="fb">Manager: </span>{p.manager?.name || 'Unassigned'}</div>
                <div className="tsm"><span className="fb">Team: </span>{p.team?.name || 'No team'}</div>
                {/* <div className="tsm"><span className="fb">Budget: </span>{pk(p.budget)}</div> */}
                <div className="tsm"><span className="fb">Duration: </span>{fD(p.startDate)} – {fD(p.endDate)}</div>
              </div>

              {p.taskStats?.total > 0 && (
                <div className="tsm" style={{ marginTop: 10 }}>
                  <span className="fb">Project Tasks: </span>{p.taskStats.done}/{p.taskStats.total} completed
                </div>
              )}

              <div style={{ marginTop: 14 }}>
                <div className="fb tsm" style={{ marginBottom: 6 }}>Team Members ({uniqueMembers.length})</div>
                {uniqueMembers.length === 0
                  ? <p className="tc tsm">No members listed yet.</p>
                  : <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {uniqueMembers.map(m => (
                        <span key={m._id} className="badge b-mu" title={m.department || ''}>
                          {m.name}{m._id === user?._id ? ' (You)' : ''}
                        </span>
                      ))}
                    </div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}


export function EmployeeTasksPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoad] = useState(true);

  const load = async () => {
    setLoad(true);
    try { const r = await getTasks(); setTasks(r.data.data); }
    catch { toast.error('Failed to load tasks'); }
    setLoad(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const doStatus = async (id, status) => { try { await updateTask(id, { status }); load(); } catch { toast.error('Failed'); } };

  const PRIORITY_BADGE = { low:'b-mu', medium:'b-in', high:'b-wa', urgent:'b-no' };
  const fD = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';

  return (
    <div className="fade-in">
      <div className="jb mb6"><div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>My Tasks</h2><p className="tc tsm">Tasks assigned to you across projects</p></div></div>
      <div className="card"><div className="tw">
        {loading ? <div className="empty"><span className="sp sp-d" style={{ width: 28, height: 28, borderWidth: 3 }} /></div>
        : tasks.length === 0 ? <div className="empty">No tasks assigned to you</div>
        : <table><thead><tr><th>Title</th><th>Project</th><th>Priority</th><th>Due Date</th><th>Status</th></tr></thead>
          <tbody>{tasks.map(t => (
            <tr key={t._id}>
              <td><div className="fb tsm">{t.title}</div>{t.description && <div className="tc tsm" style={{ maxWidth: 240 }}>{t.description}</div>}</td>
              <td className="tsm">{t.project?.name}</td>
              <td><span className={`badge ${PRIORITY_BADGE[t.priority]}`}>{t.priority}</span></td>
              <td className="tsm">{fD(t.dueDate)}</td>
              <td>
                <select className="fc" style={{ padding: '4px 8px', fontSize: '0.75rem', width: 140 }} value={t.status} onChange={e => doStatus(t._id, e.target.value)}>
                  <option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="review">Review</option><option value="done">Done</option>
                </select>
              </td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>
    </div>
  );
}
