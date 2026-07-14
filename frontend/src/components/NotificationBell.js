import React, { useState, useRef, useEffect } from 'react';
import { Bell } from 'lucide-react';

/**
 * NotificationBell
 * Shows a bell icon with a badge of total pending items, and a dropdown
 * breaking the total down by category. Clicking a row navigates to the
 * relevant page (and sub-tab, for Payroll categories).
 *
 * items: array of { label, count, page, tab? }
 */
export default function NotificationBell({ items, setPage }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onClick = e => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const visible = items.filter(i => i.count > 0);
  const total   = visible.reduce((s, i) => s + i.count, 0);

  const go = item => {
    setOpen(false);
    if (item.tab) {
      // Stash the target sub-tab so the destination page can read it on mount
      try { window.__emsNavTab = item.tab; } catch {}
    }
    setPage(item.page);
  };

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        onClick={() => setOpen(o => !o)}
        title="Notifications"
        style={{
          position: 'relative', background: 'none', border: 'none', cursor: 'pointer',
          width: 36, height: 36, borderRadius: '50%', display: 'flex',
          alignItems: 'center', justifyContent: 'center', color: 'var(--text)',
          transition: 'background .15s'
        }}
        onMouseEnter={e => e.currentTarget.style.background = 'var(--surface)'}
        onMouseLeave={e => e.currentTarget.style.background = 'none'}
      >
        <Bell size={19} />
        {total > 0 && (
          <span style={{
            position: 'absolute', top: 2, right: 2, minWidth: 16, height: 16, padding: '0 4px',
            borderRadius: 9, background: 'var(--danger, #dc3a4e)', color: '#fff',
            fontSize: '0.62rem', fontWeight: 800, display: 'flex', alignItems: 'center',
            justifyContent: 'center', border: '2px solid #fff', lineHeight: 1
          }}>
            {total > 99 ? '99+' : total}
          </span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: 42, right: 0, width: 290, maxHeight: 380, overflowY: 'auto',
          background: '#fff', borderRadius: 12, boxShadow: '0 12px 32px rgba(20,30,60,.18)',
          border: '1px solid var(--border)', zIndex: 200, padding: 6
        }}>
          <div style={{ padding: '8px 10px 6px', fontWeight: 800, fontSize: '0.8rem', color: 'var(--text)', borderBottom: '1px solid var(--border)', marginBottom: 4 }}>
            Notifications {total > 0 && <span style={{ color: 'var(--muted)', fontWeight: 600 }}>({total})</span>}
          </div>
          {visible.length === 0 ? (
            <div style={{ padding: '20px 10px', textAlign: 'center', color: 'var(--muted)', fontSize: '0.78rem' }}>
              You're all caught up 🎉
            </div>
          ) : (
            visible.map(item => (
              <button
                key={item.label}
                onClick={() => go(item)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  background: 'none', border: 'none', padding: '9px 10px', borderRadius: 8,
                  cursor: 'pointer', textAlign: 'left', fontSize: '0.8rem', color: 'var(--text)',
                  transition: 'background .12s'
                }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--surface)'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}
              >
                <span style={{ fontWeight: 600 }}>{item.label}</span>
                <span style={{
                  minWidth: 20, height: 20, padding: '0 5px', borderRadius: 10,
                  background: 'var(--primary-l, #eaf1fe)', color: 'var(--primary)',
                  fontWeight: 800, fontSize: '0.7rem', display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  {item.count > 99 ? '99+' : item.count}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
