import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { X, Plus, Layers } from 'lucide-react';
import { getTeams, createTeam, updateTeam, exitTeam, deleteTeam, getEmployees } from '../../api';

export default function TeamsPage() {
  const [teams, setTeams] = useState([]);
  const [employees, setEmps] = useState([]);
  const [loading, setL] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ name:'', department:'', teamLead:'', members:[], description:'' });

  const load = async () => {
    setL(true);
    try {
      const [tr, er] = await Promise.all([getTeams({ status: 'active' }), getEmployees()]);
      setTeams(tr.data.data); setEmps(er.data.data);
    } catch { toast.error('Failed to load teams'); }
    setL(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const doSave = async () => {
    if (!form.name) { toast.error('Team name required'); return; }
    try {
      if (modal._id) await updateTeam(modal._id, form);
      else await createTeam(form);
      toast.success('Team saved'); setModal(null); load();
    } catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doExit = async id => { try { await exitTeam(id); toast.success('Team marked as exited'); load(); } catch { toast.error('Failed'); } };
  const doDel  = async id => { try { await deleteTeam(id); toast.success('Deleted'); load(); } catch (e) { toast.error(e.response?.data?.message || 'Failed'); } };

  const toggleMember = id => setForm(f => ({ ...f, members: f.members.includes(id) ? f.members.filter(m => m !== id) : [...f.members, id] }));

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Teams</h2><p className="tc tsm">Organize employees into teams with team leads</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setModal({}); setForm({ name:'', department:'', teamLead:'', members:[], description:'' }); }}><Plus size={15} /> New Team</button>
      </div>

      {loading ? <div className="empty"><span className="sp sp-d" style={{ width: 28, height: 28, borderWidth: 3 }} /></div>
      : teams.length === 0 ? <div className="empty"><div className="empty-i"><Layers size={40} /></div>No teams created yet</div>
      : <div className="sg">
        {teams.map(t => (
          <div key={t._id} className="card" style={{ padding: 16 }}>
            <div className="jb"><div className="fb" style={{ fontSize: '1rem' }}>{t.name}</div><span className="badge b-in">{t.department || 'General'}</span></div>
            <p className="tc tsm" style={{ margin: '6px 0' }}>{t.description || 'No description'}</p>
            <div className="tsm" style={{ marginBottom: 6 }}><span className="fb">Lead: </span>{t.teamLead?.name || 'Unassigned'}</div>
            <div className="tsm" style={{ marginBottom: 10 }}><span className="fb">Members ({t.members?.length || 0}): </span>{(t.members||[]).map(m=>m.name).join(', ') || 'None'}</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button className="btn btn-s btn-sm" onClick={() => { setModal(t); setForm({ name: t.name, department: t.department||'', teamLead: t.teamLead?._id||'', members: (t.members||[]).map(m=>m._id), description: t.description||'' }); }}>Edit</button>
              <button className="btn btn-x btn-sm" onClick={() => doExit(t._id)}>Exit Team</button>
              <button className="btn btn-x btn-sm" onClick={() => doDel(t._id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>}

      {modal && <div className="ov" onClick={() => setModal(null)}><div className="modal" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>{modal._id ? 'Edit Team' : 'New Team'}</h3><button className="mc" onClick={() => setModal(null)}><X size={18} /></button></div>
        <div className="fr">
          <div className="fg"><label>Team Name</label><input className="fc" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Team A" /></div>
          <div className="fg"><label>Department</label><input className="fc" value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} placeholder="e.g. IT" /></div>
        </div>
        <div className="fg"><label>Team Lead</label><select className="fc" value={form.teamLead} onChange={e => setForm(f => ({ ...f, teamLead: e.target.value }))}>
          <option value="">No lead assigned</option>{employees.map(e => <option key={e._id} value={e._id}>{e.name} ({e.employeeId})</option>)}
        </select></div>
        <div className="fg"><label>Members</label>
          <div style={{ maxHeight: 160, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8, padding: 8 }}>
            {employees.map(e => (
              <div key={e._id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '4px 0' }}>
                <input type="checkbox" checked={form.members.includes(e._id)} onChange={() => toggleMember(e._id)} />
                <span className="tsm">{e.name} — {e.employeeId} ({e.department})</span>
              </div>
            ))}
          </div>
        </div>
        <div className="fg"><label>Description</label><textarea className="fc" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
        <div className="mf"><button className="btn btn-s" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-ok" onClick={doSave}>Save</button></div>
      </div></div>}
    </div>
  );
}
