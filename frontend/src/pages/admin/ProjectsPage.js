import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { X, Plus } from 'lucide-react';
import { getProjects, createProject, updateProject, deleteProject, getTeams, getEmployees } from '../../api';

const fD = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
const pk = n => `PKR ${(n||0).toLocaleString()}`;
const STATUS_BADGE = { planning:'b-mu', running:'b-in', completed:'b-ok', on_hold:'b-wa', cancelled:'b-no' };

export default function ProjectsPage() {
  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [employees, setEmps] = useState([]);
  const [loading, setL] = useState(true);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ name:'', client:'', description:'', startDate:'', endDate:'', budget:'', manager:'', team:'', members:[], status:'planning' });

  const load = async () => {
    setL(true);
    try {
      const [pr, tr, er] = await Promise.all([getProjects(), getTeams({ status: 'active' }), getEmployees()]);
      setProjects(pr.data.data); setTeams(tr.data.data); setEmps(er.data.data);
    } catch { toast.error('Failed to load projects'); }
    setL(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const doSave = async () => {
    if (!form.name) { toast.error('Project name required'); return; }
    try {
      if (modal._id) await updateProject(modal._id, form);
      else await createProject(form);
      toast.success('Project saved'); setModal(null); load();
    } catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doDel = async id => { try { await deleteProject(id); toast.success('Deleted'); load(); } catch { toast.error('Failed'); } };

  const toggleMember = id => setForm(f => ({ ...f, members: f.members.includes(id) ? f.members.filter(m => m !== id) : [...f.members, id] }));

  const openEdit = p => {
    setModal(p);
    setForm({
      name: p.name, client: p.client||'', description: p.description||'',
      startDate: p.startDate ? new Date(p.startDate).toISOString().split('T')[0] : '',
      endDate: p.endDate ? new Date(p.endDate).toISOString().split('T')[0] : '',
      budget: p.budget || '', manager: p.manager?._id || '', team: p.team?._id || '',
      members: (p.members||[]).map(m => m._id), status: p.status
    });
  };

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Projects</h2><p className="tc tsm">Manage projects, managers, teams and budgets</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setModal({}); setForm({ name:'', client:'', description:'', startDate:'', endDate:'', budget:'', manager:'', team:'', members:[], status:'planning' }); }}><Plus size={15} /> New Project</button>
      </div>

      {loading ? <div className="empty"><span className="sp sp-d" style={{ width: 28, height: 28, borderWidth: 3 }} /></div>
      : projects.length === 0 ? <div className="empty">No projects yet</div>
      : <div className="sg">
        {projects.map(p => (
          <div key={p._id} className="card" style={{ padding: 16 }}>
            <div className="jb"><div className="fb" style={{ fontSize: '1rem' }}>{p.name}</div><span className={`badge ${STATUS_BADGE[p.status]}`}>{p.status?.replace('_',' ')}</span></div>
            <p className="tc tsm" style={{ margin: '6px 0' }}>{p.client ? `Client: ${p.client}` : 'No client'}</p>
            <div className="tsm" style={{ marginBottom: 4 }}><span className="fb">Manager: </span>{p.manager?.name || 'Unassigned'}</div>
            <div className="tsm" style={{ marginBottom: 4 }}><span className="fb">Team: </span>{p.team?.name || 'None'} ({(p.members||[]).length} members)</div>
            <div className="tsm" style={{ marginBottom: 4 }}><span className="fb">Budget: </span>{pk(p.budget)}</div>
            <div className="tsm" style={{ marginBottom: 8 }}><span className="fb">Duration: </span>{fD(p.startDate)} - {fD(p.endDate)}</div>
            {p.taskStats?.total > 0 && <div className="tsm" style={{ marginBottom: 8 }}><span className="fb">Tasks: </span>{p.taskStats.done}/{p.taskStats.total} done</div>}
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="btn btn-s btn-sm" onClick={() => openEdit(p)}>Edit</button>
              <button className="btn btn-x btn-sm" onClick={() => doDel(p._id)}>Delete</button>
            </div>
          </div>
        ))}
      </div>}

      {modal && <div className="ov" onClick={() => setModal(null)}><div className="modal" style={{ maxWidth: 600 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>{modal._id ? 'Edit Project' : 'New Project'}</h3><button className="mc" onClick={() => setModal(null)}><X size={18} /></button></div>
        <div className="fr">
          <div className="fg"><label>Project Name</label><input className="fc" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. HRMS Development" /></div>
          <div className="fg"><label>Client</label><input className="fc" value={form.client} onChange={e => setForm(f => ({ ...f, client: e.target.value }))} placeholder="Client name" /></div>
        </div>
        <div className="fr">
          <div className="fg"><label>Start Date</label><input className="fc" type="date" value={form.startDate} onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} /></div>
          <div className="fg"><label>End Date</label><input className="fc" type="date" value={form.endDate} onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} /></div>
        </div>
        <div className="fr">
          <div className="fg"><label>Budget (PKR)</label><input className="fc" type="number" min="0" value={form.budget} onChange={e => setForm(f => ({ ...f, budget: e.target.value }))} /></div>
          <div className="fg"><label>Status</label><select className="fc" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
            <option value="planning">Planning</option><option value="running">Running</option><option value="completed">Completed</option><option value="on_hold">On Hold</option><option value="cancelled">Cancelled</option>
          </select></div>
        </div>
        <div className="fr">
          <div className="fg"><label>Project Manager</label><select className="fc" value={form.manager} onChange={e => setForm(f => ({ ...f, manager: e.target.value }))}>
            <option value="">Unassigned</option>{employees.map(e => <option key={e._id} value={e._id}>{e.name} ({e.employeeId})</option>)}
          </select></div>
          <div className="fg"><label>Team</label><select className="fc" value={form.team} onChange={e => setForm(f => ({ ...f, team: e.target.value }))}>
            <option value="">No team</option>{teams.map(t => <option key={t._id} value={t._id}>{t.name}</option>)}
          </select></div>
        </div>
        <div className="fg"><label>Team Members</label>
          <div style={{ maxHeight: 140, overflowY: 'auto', border: '1px solid var(--border)', borderRadius: 8, padding: 8 }}>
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
