import React, { useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { usePendingCounts } from '../context/PendingCountsContext';
import {
  LayoutDashboard, Clock, FileText, UserCog, LogOut, Bell,
  BarChart, Wallet, Users, DollarSign, Camera, RotateCcw, Lock,
  Briefcase, FolderKanban, Layers, FileBox, UserMinus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Avatar from './Avatar';
import LiveClock from './LiveClock';
import NotificationBell from './NotificationBell';
import navlogo from '../assets/Bitech.png';
import {  MessageCircle } from 'lucide-react';


const ROLE_LABEL = { super_admin: 'Super Admin', admin: 'Admin', hr_head: 'HR Head', employee: 'Employee' };
const ICON_MAP   = { MessageCircle ,LayoutDashboard, Clock, FileText, UserCog, Bell, BarChart, Wallet, Users, DollarSign, Briefcase, FolderKanban, Layers, FileBox, UserMinus, Clock4: Clock };


// ── Admin nav: 7 items visible, rest surfaced via dashboard tiles ─────────────
const ADMIN_NAV_7 = [
  { label: 'Dashboard',     icon: 'LayoutDashboard', key: 'dashboard'  },
  { label: 'Employees',     icon: 'Users',           key: 'employees',  badge: 'employees'  },
  { label: 'Attendance',    icon: 'Clock',           key: 'attendance', badge: 'attendance' },
  { label: 'Leaves',        icon: 'FileText',        key: 'leavemanage',badge: 'leaves'     },
  { label: 'Payroll',       icon: 'DollarSign',      key: 'payroll'    ,badge: 'payroll' },
  { label: 'Finance',       icon: 'Wallet',          key: 'finance',       },
  { label: 'Office Timing', icon: 'Clock4',          key: 'timings'    },
  { label: 'Profile',       icon: 'UserCog',         key: 'profile'    },
   { label: 'Projects',      icon: 'FolderKanban',    key: 'projects',       },
    { label: 'Tasks',      icon: 'FileText',        key: 'tasks'         },
    //  { label: 'Messages',      icon: 'MessageCircle',   key: 'chat',       badge: 'chatUnread' },
    { label: 'Messages', icon: 'MessageCircle', key: 'chat', badge: 'chatUnread' },
];
const SUPER_EXTRA = { label: 'Admins', icon: 'UserCog', key: 'admins' };

// ── Employee nav ──────────────────────────────────────────────────────────────
const EMP_NAV_DEFAULT = [
  { label: 'Dashboard',     icon: 'LayoutDashboard', key: 'dashboard'     },
  { label: 'Attendance',    icon: 'Clock',           key: 'attendance',   badge: 'myAttendance' },
  { label: 'Leaves',        icon: 'FileText',        key: 'leaves',       badge: 'myLeaves'     },
  { label: 'Payroll',       icon: 'DollarSign',      key: 'payroll',      badge: 'myPayroll'    },
  { label: 'My Tasks',      icon: 'FileText',        key: 'tasks'         },
  { label: 'Documents',     icon: 'FileBox',         key: 'documents'     },
  { label: 'Announcements', icon: 'Bell',            key: 'announcements' },
  { label: 'Profile',       icon: 'UserCog',         key: 'profile'       },
  { label: 'Projects',      icon: 'FolderKanban',    key: 'projects',      conditional: true  },
  { label: 'Reports',       icon: 'BarChart',        key: 'reports'       },
  //  { label: 'Messages',      icon: 'MessageCircle',   key: 'chat',       badge: 'chatUnread' },
  { label: 'Messages', icon: 'MessageCircle', key: 'chat', badge: 'chatUnread' },
];

// ── LocalStorage: keys always include userId (from JWT decode) ────────────────
function getUidFromToken() {
  try {
    const t = localStorage.getItem('hrms_token');
    if (!t) return 'guest';
    return JSON.parse(atob(t.split('.')[1])).id || 'guest';
  } catch { return 'guest'; }
}

function navLsKey(userType, uid) { return `hrms_nav3_${userType}_${uid}`; }

function getDefaults(userType, role) {
  if (userType !== 'employee') {
    return role === 'super_admin' ? [...ADMIN_NAV_7, SUPER_EXTRA] : ADMIN_NAV_7;
  }
  return EMP_NAV_DEFAULT;
}

// Load order from localStorage — always keyed by uid so different users stay isolated
function loadNav(userType, role, uid) {
  const defaults = getDefaults(userType, role);
  try {
    const raw = localStorage.getItem(navLsKey(userType, uid));
    if (!raw) return defaults;
    const keys    = JSON.parse(raw);
    const sorted  = keys.map(k => defaults.find(d => d.key === k)).filter(Boolean);
    const missing = defaults.filter(d => !keys.includes(d.key));
    return [...sorted, ...missing];
  } catch { return defaults; }
}

function saveNav(userType, uid, items) {
  try { localStorage.setItem(navLsKey(userType, uid), JSON.stringify(items.map(i => i.key))); } catch {}
}

// ── TopNav ────────────────────────────────────────────────────────────────────
export default function TopNav({ page, setPage, hasProjects }) {
  const { user, userType, logout } = useAuth();
  const { counts } = usePendingCounts();

  // Resolve uid synchronously from JWT so useState gets correct saved layout
  // on EVERY mount (component remounts on page nav, so useState runs fresh each time)
  const uid      = String(user?._id || getUidFromToken());
  const uType    = userType  || 'admin';
  const uRole    = user?.role;

  // ── Nav items state — loaded synchronously from localStorage ─────────────
  // Key insight: we pass uid/uType directly into the initializer lambda.
  // Since uid comes from JWT (sync), this is correct even before auth resolves.
  const [navItems, setNavItems] = useState(
    () => loadNav(uType, uRole, uid)
  );

  // No useEffect needed — useState initializer already loads correct saved order
  // synchronously via getUidFromToken() on every mount.

  // ── DnD state ─────────────────────────────────────────────────────────────
  const fromIdx = useRef(null);
  const toIdx   = useRef(null);
  const [dragI, setDragI] = useState(null);
  const [overK, setOverK] = useState(null);

  const onDragStart = i   => { fromIdx.current = i; setDragI(i); };
  const onDragEnter = key => { toIdx.current   = key; setOverK(key); };
  const onDragEnd   = ()  => {
    const from = fromIdx.current;
    const toKey = toIdx.current;
    if (from !== null && toKey !== null) {
      setNavItems(prev => {
        const toI = prev.findIndex(x => x.key === toKey);
        if (toI === -1 || from === toI) return prev;
        const next = [...prev];
        const [moved] = next.splice(from, 1);
        next.splice(toI, 0, moved);
        saveNav(uType, uid, next);
        return next;
      });
      toast.success('Nav saved!', { duration: 900, icon: '✅' });
    }
    fromIdx.current = null; toIdx.current = null;
    setDragI(null); setOverK(null);
  };

  const resetNav = () => {
    const def = getDefaults(uType, uRole);
    setNavItems(def);
    saveNav(uType, uid, def);
    toast.success('Nav reset', { duration: 1000 });
  };

  // Apply runtime flags
  const resolved = navItems.map(item =>
    (item.conditional && item.key === 'projects')
      ? { ...item, disabled: !hasProjects }
      : item
  );

  if (!user) return null;

  return (
    <>
      <div className="tn-float">
        <LiveClock />
        <button
          onClick={resetNav}
          title="Reset nav order"
          style={{
            background: 'none', border: '1px solid var(--border)', borderRadius: 7,
            padding: '4px 8px', fontSize: '.68rem', color: 'var(--muted)', cursor: 'pointer',
            width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: 5, marginBottom: 4, fontFamily: 'var(--font-body)'
          }}
        >
          <RotateCcw size={11} /> Reset nav
        </button>
        <button className="btn btn-x btn-sm" title="Sign Out" onClick={logout}>
          <LogOut size={14} /> Sign Out
        </button>
      </div>

      <nav className="topnav">
        <div className="tn-brand">
          <div className="tn-brand-badge">
            <img src={navlogo} alt="Logo" style={{ width: 135, height: 40 }} />
          </div>
          <div className="tn-brand-text"><span>Employees Management System</span></div>
        </div>

        <div className="tn-menu">
          {resolved.map((item, idx) => {
            const Icon      = ICON_MAP[item.icon] || LayoutDashboard;
            const isDrag    = dragI === idx;
            const isOver    = overK === item.key && !isDrag;
            const badgeCount= item.badge && counts ? (counts[item.badge] || 0) : 0;

            const dragAttrs = {
              draggable: true,
              onDragStart: e => { e.dataTransfer.effectAllowed = 'move'; onDragStart(idx); },
              onDragEnter: e => { e.preventDefault(); onDragEnter(item.key); },
              onDragOver:  e => e.preventDefault(),
              onDragEnd:   onDragEnd,
              onDrop:      e => { e.preventDefault(); onDragEnd(); },
            };

            if (item.disabled) {
              return (
                <div key={item.key}
                  className={`tn-item${isDrag ? ' tn-dnd-drag' : ''}${isOver ? ' tn-dnd-over' : ''}`}
                  title="Drag to reorder" {...dragAttrs}>
                  <button className="tn-link tn-disabled"
                    onClick={() => toast.error(item.key === 'projects' ? 'No project assigned yet.' : 'Not available')}>
                    <Icon className="ni" />{item.label}<Lock size={10} style={{ marginLeft: 3 }} />
                  </button>
                </div>
              );
            }

            return (
              <div key={item.key}
                className={`tn-item${isDrag ? ' tn-dnd-drag' : ''}${isOver ? ' tn-dnd-over' : ''}`}
                title={`${item.label} · Drag to reorder`} {...dragAttrs}>
                <button
                  className={`tn-link${page === item.key ? ' active' : ''}`}
                  onClick={() => setPage(item.key)}
                >
                  <Icon className="ni" />
                  {item.label}
                  {badgeCount > 0 && (
                    <span className="tn-badge">{badgeCount > 99 ? '99+' : badgeCount}</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="tn-right">
          <NotificationBell setPage={setPage} items={
            uType === 'employee' ? [
              { label: 'Pending Leaves',        count: counts.myLeaves,         page: 'leaves' },
              { label: 'Pending Attendance',    count: counts.myAttendance,     page: 'attendance' },
              { label: 'Open Tasks',            count: counts.myTasks,          page: 'tasks' },
              { label: 'Active Projects',       count: counts.myProjects,       page: 'projects' },
              { label: 'Advance Salary',        count: counts.myAdvance,        page: 'payroll', tab: 'advance' },
              { label: 'Leave Encashment',      count: counts.myEncashment,     page: 'payroll', tab: 'encashment' },
              { label: 'Overtime',              count: counts.myOvertime,       page: 'payroll', tab: 'overtime' },
              { label: 'Reimbursement',         count: counts.myReimbursement,  page: 'payroll', tab: 'reimbursement' },
              { label: 'Loan',                  count: counts.myLoan,           page: 'payroll', tab: 'loan' },
              { label: 'PF Withdrawal',         count: counts.myPf,             page: 'payroll', tab: 'pf' },
              { label: 'New Announcements',     count: counts.announcements,    page: 'announcements' },
            ] : [
              { label: 'Attendance Requests',   count: counts.attendance,       page: 'attendance', tab: 'requests' },
              { label: 'Leave Requests',        count: counts.leaves,           page: 'leavemanage' },
              { label: 'Advance Salary',        count: counts.advance,          page: 'payroll', tab: 'advance' },
              { label: 'Leave Encashment',      count: counts.encashment,       page: 'payroll', tab: 'encashment' },
              { label: 'Overtime',              count: counts.overtime,         page: 'payroll', tab: 'overtime' },
              { label: 'Reimbursement',         count: counts.reimbursement,    page: 'payroll', tab: 'reimbursement' },
              { label: 'Loan',                  count: counts.loan,             page: 'payroll', tab: 'loan' },
              { label: 'PF Withdrawal',         count: counts.pf,               page: 'payroll', tab: 'pf' },
            ]
          } />
          <div style={{ position: 'relative', cursor: 'pointer' }}
            onClick={() => setPage('profile')} title="Your profile">
            <Avatar src={user.profilePicture} name={user.name} size={34} />
            <span style={{
              position: 'absolute', bottom: -2, right: -2, width: 16, height: 16,
              borderRadius: '50%', background: 'var(--primary)', border: '2px solid #fff',
              color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center',
              pointerEvents: 'none'
            }}>
              <Camera size={9} />
            </span>
          </div>
          <div style={{ lineHeight: 1.15, cursor: 'pointer' }}
            onClick={() => setPage('profile')} title="Your profile">
            <div style={{ fontSize: '.8rem', fontWeight: 700, color: 'var(--text)' }}>{user.name}</div>
            <div style={{ fontSize: '.65rem', color: 'var(--muted)' }}>{ROLE_LABEL[user.role] || 'Employee'}</div>
          </div>
        </div>
      </nav>
    </>
  );
}
