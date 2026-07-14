import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getEmployees, allLeaves, allAttendance, payrollStats } from '../../api';
import { Users, Clock, FileText, DollarSign, Briefcase, BarChart2, Building2, FileBox, UserMinus, Bell, RotateCcw, Wallet, Clock4 ,UsersRound} from 'lucide-react';
import { usePendingCounts } from '../../context/PendingCountsContext';
import toast from 'react-hot-toast';

// ── Default tile definitions (key = setPage target) ─────────────────────────
const DEFAULT_TILES = [
  { key: 'employees',     label: 'Employees',     icon: 'Users',      badge: 'employees',  color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'attendance',    label: 'Attendance',    icon: 'Clock',      badge: 'attendance', color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'leavemanage',   label: 'Leaves',        icon: 'FileText',   badge: 'leaves',     color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'payroll',       label: 'Payroll',       icon: 'DollarSign', badge: 'payroll',    color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'finance',       label: 'Finance',       icon: 'Wallet',                          color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'timings',       label: 'Office Timing', icon: 'Clock4',                          color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'recruitment',   label: 'Recruitment',   icon: 'Briefcase',                       color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'announcements', label: 'Announcements', icon: 'Bell',                            color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'analytics',     label: 'Analytics',     icon: 'BarChart2',                       color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'organization',  label: 'Organization',  icon: 'Building2',                       color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'separations',   label: 'Separations',   icon: 'UserMinus',                       color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'others',        label: 'Others',        icon: 'FileBox',                         color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
  { key: 'reports',       label: 'Reports',       icon: 'BarChart2',                       color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
   { key: 'holidays',       label: 'Holidays', icon: 'Clock4',                          color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
   { key: 'analytics',       label: 'Analytics', icon: 'BarChart2',                          color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
 
   { key: 'teams',        label: 'Teams',        icon: 'UsersRound',                         color: 'linear-gradient(160deg, var(--primary) 50%, var(--primary-d) 100%)' },
];

const ICONS = { Users, Clock, FileText, DollarSign, Briefcase, BarChart2, Building2, FileBox, UserMinus, Bell, Wallet, Clock4 , UsersRound};

// ── Always decode uid from JWT — sync, no async, never "null"/"undefined" ───
function getUid() {
  try {
    const t = localStorage.getItem('hrms_token');
    if (!t) return 'guest';
    const id = JSON.parse(atob(t.split('.')[1])).id;
    return id ? String(id) : 'guest';
  } catch { return 'guest'; }
}

const storageKey = uid => `hrms3_dash_admin_${uid}`;

function loadOrder(uid, defaults) {
  try {
    const saved = localStorage.getItem(storageKey(uid));
    if (!saved) return defaults;
    const keys    = JSON.parse(saved);
    const sorted  = keys.map(k => defaults.find(t => t.key === k)).filter(Boolean);
    const missing = defaults.filter(t => !keys.includes(t.key));
    return [...sorted, ...missing];
  } catch { return defaults; }
}

function saveOrder(uid, tiles) {
  try { localStorage.setItem(storageKey(uid), JSON.stringify(tiles.map(t => t.key))); } catch {}
}

export default function AdminDashboard({ setPage }) {
  const { user } = useAuth();
  const { counts } = usePendingCounts();

  // uid always from JWT — consistent between mount (before auth resolves) and after
  const uid = getUid();

  const [stats, setStats]   = useState({ emp: 0, present: 0, leaves: 0, payroll: 'PKR 0' });
  const fetched = useRef(false);

  // ── Tile order — loaded synchronously from localStorage ─────────────────
  const [tiles, setTiles] = useState(() => loadOrder(uid, DEFAULT_TILES));

  // ── Drag state ──────────────────────────────────────────────────────────
  const dragIdx  = useRef(null);
  const dragOver = useRef(null);
  const [dragging, setDragging] = useState(null);
  const [overIdx,  setOverIdx]  = useState(null);

  const onDragStart = useCallback(idx => {
    dragIdx.current = idx;
    setDragging(idx);
  }, []);

  const onDragEnter = useCallback(idx => {
    dragOver.current = idx;
    setOverIdx(idx);
  }, []);

  const onDragEnd = useCallback(() => {
    const from = dragIdx.current;
    const to   = dragOver.current;
    if (from !== null && to !== null && from !== to) {
      setTiles(prev => {
        const next = [...prev];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        // uid is from outer scope closure — always the JWT uid, never stale
        saveOrder(uid, next);
        return next;
      });
      toast.success('Layout saved!', { duration: 1500, icon: '✅' });
    }
    dragIdx.current  = null;
    dragOver.current = null;
    setDragging(null);
    setOverIdx(null);
  }, [uid]);

  const resetOrder = useCallback(() => {
    setTiles(DEFAULT_TILES);
    saveOrder(uid, DEFAULT_TILES);
    toast.success('Layout reset to default', { duration: 1500 });
  }, [uid]);

  // ── Data load (cached 90s) ───────────────────────────────────────────────
  useEffect(() => {
    if (fetched.current || !user?._id) return;
    fetched.current = true;
    (async () => {
      const CACHE_KEY = `hrms3_admin_dash_stats_${uid}`;
      try {
        const cached = sessionStorage.getItem(CACHE_KEY);
        if (cached) {
          const { ts, data } = JSON.parse(cached);
          if (Date.now() - ts < 90000) { setStats(data); return; }
        }
      } catch {}
      try {
        const today = new Date().toISOString().split('T')[0];
        const [eR, lR, aR, pR] = await Promise.allSettled([
          getEmployees(), allLeaves({ status: 'pending' }), allAttendance({ date: today }), payrollStats()
        ]);
        const emps   = eR.status === 'fulfilled' ? eR.value.data.data           : [];
        const leaves = lR.status === 'fulfilled' ? lR.value.data.data           : [];
        const att    = aR.status === 'fulfilled' ? aR.value.data.count          : 0;
        const pay    = pR.status === 'fulfilled' ? pR.value.data.data.totalPaid : 0;
        const data   = { emp: emps.length, present: att, leaves: leaves.length, payroll: `PKR ${pay.toLocaleString()}` };
        setStats(data);
        try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data })); } catch {}
      } catch (e) { console.error(e); }
    })();
  }, [user?._id, uid]);

  const statValue = key => {
    const m = { employees: stats.emp, attendance: stats.present, leavemanage: stats.leaves, payroll: stats.payroll };
    return m[key] ?? null;
  };

  const g = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };

  return (
    <div className="fade-in">
      <div className="mb6">
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800 }}>{g()}, {user?.name?.split(' ')[0]} </h2>
      </div>

      {/* Drag hint + reset */}
      <div className="dnd-hint">
        <span className="dnd-hint-dot"/>
      
        <button className="dnd-reset" onClick={resetOrder}><RotateCcw size={11} style={{marginRight:4,verticalAlign:'middle'}}/>Reset order</button>
      </div>

      {/* ── Draggable tile grid ── */}
      <div className="sg">
        {tiles.map((tile, idx) => {
          const IconComp = ICONS[tile.icon];
          const val = statValue(tile.key);
          return (
            <div
              key={tile.key}
              className={`sc dnd-tile${dragging === idx ? ' dnd-dragging' : ''}${overIdx === idx && dragging !== idx ? ' dnd-over' : ''}`}
              draggable
              onClick={() => setPage(tile.key)}
              onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; onDragStart(idx); }}
              onDragEnter={e => { e.preventDefault(); onDragEnter(idx); }}
              onDragOver={e => e.preventDefault()}
              onDragEnd={onDragEnd}
              onDrop={e => { e.preventDefault(); onDragEnd(); }}
              style={{ background: tile.color, userSelect: 'none' }}
              title={`Click to open ${tile.label} · Drag to reorder`}
            >
              <div className="si" style={{ background: 'rgba(255,255,255,.18)' }}>
                {IconComp && <IconComp size={26} color="#fff" />}
              </div>
              <div style={{ flex: 1 }}>
                <div className="sv" style={{ display:'flex', alignItems:'center', gap:6 }}>
                  {tile.label}
                  {tile.badge && counts && counts[tile.badge] > 0 && (
                    <span style={{ display:'inline-flex', alignItems:'center', justifyContent:'center', minWidth:18, height:18, padding:'0 5px', borderRadius:9, background:'rgba(255,255,255,0.25)', color:'#fff', fontSize:'0.6rem', fontWeight:800 }}>
                      {counts[tile.badge] > 99 ? '99+' : counts[tile.badge]}
                    </span>
                  )}
                </div>
                {val !== null && <div className="sl">{val}</div>}
              </div>
              <span className="dnd-grip" title="Drag to reorder">⠿⠿</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
