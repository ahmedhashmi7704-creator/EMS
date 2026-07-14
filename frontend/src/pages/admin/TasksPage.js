import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { X, Plus } from 'lucide-react';
import { getTasks, createTask, updateTask, deleteTask, getProjects, getEmployees } from '../../api';

const fD = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
const PRIORITY_BADGE = { low:'b-mu', medium:'b-in', high:'b-wa', urgent:'b-no' };

export default function TasksPage() {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [employees, setEmps] = useState([]);
  const [loading, setL] = useState(true);
  const [filter, setFilter] = useState({ project:'', status:'' });
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({ project:'', title:'', description:'', assignedTo:'', priority:'medium', dueDate:'', status:'todo' });

  const load = async () => {
    setL(true);
    try {
      const [tr, pr, er] = await Promise.all([
        getTasks({ project: filter.project || undefined, status: filter.status || undefined }),
        getProjects(), getEmployees()
      ]);
      setTasks(tr.data.data); setProjects(pr.data.data); setEmps(er.data.data);
    } catch { toast.error('Failed to load tasks'); }
    setL(false);
  };
  useEffect(() => { load(); }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps

  const doSave = async () => {
    if (!form.project || !form.title) { toast.error('Project and title required'); return; }
    try {
      if (modal._id) await updateTask(modal._id, form);
      else await createTask(form);
      toast.success('Task saved'); setModal(null); load();
    } catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doDel = async id => { try { await deleteTask(id); toast.success('Deleted'); load(); } catch { toast.error('Failed'); } };
  const doStatus = async (id, status) => { try { await updateTask(id, { status }); load(); } catch { toast.error('Failed'); } };

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Tasks</h2><p className="tc tsm">Assign and track tasks across projects</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setModal({}); setForm({ project:'', title:'', description:'', assignedTo:'', priority:'medium', dueDate:'', status:'todo' }); }}><Plus size={15} /> New Task</button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <select className="fc" style={{ width: 220 }} value={filter.project} onChange={e => setFilter(f => ({ ...f, project: e.target.value }))}>
          <option value="">All Projects</option>{projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
        </select>
        <select className="fc" style={{ width: 160 }} value={filter.status} onChange={e => setFilter(f => ({ ...f, status: e.target.value }))}>
          <option value="">All Status</option><option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="review">Review</option><option value="done">Done</option>
        </select>
      </div>

      <div className="card"><div className="tw">
        {loading ? <div className="empty"><span className="sp sp-d" style={{ width: 28, height: 28, borderWidth: 3 }} /></div>
        : tasks.length === 0 ? <div className="empty">No tasks found</div>
        : <table><thead><tr><th>Title</th><th>Project</th><th>Assigned To</th><th>Priority</th><th>Due Date</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{tasks.map(t => (
            <tr key={t._id}>
              <td><div className="fb tsm">{t.title}</div>{t.description && <div className="tc tsm" style={{ maxWidth: 200 }}>{t.description}</div>}</td>
              <td className="tsm">{t.project?.name}</td>
              <td className="tsm">{t.assignedTo?.name || 'Unassigned'}</td>
              <td><span className={`badge ${PRIORITY_BADGE[t.priority]}`}>{t.priority}</span></td>
              <td className="tsm">{fD(t.dueDate)}</td>
              <td>
                <select className="fc" style={{ padding: '4px 8px', fontSize: '0.75rem', width: 130 }} value={t.status} onChange={e => doStatus(t._id, e.target.value)}>
                  <option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="review">Review</option><option value="done">Done</option>
                </select>
              </td>
              <td><div style={{ display: 'flex', gap: 4 }}>
                <button className="btn btn-s btn-sm" onClick={() => { setModal(t); setForm({ project: t.project?._id, title: t.title, description: t.description||'', assignedTo: t.assignedTo?._id||'', priority: t.priority, dueDate: t.dueDate ? new Date(t.dueDate).toISOString().split('T')[0] : '', status: t.status }); }}>Edit</button>
                <button className="btn btn-x btn-sm" onClick={() => doDel(t._id)}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>

      {modal && <div className="ov" onClick={() => setModal(null)}><div className="modal" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>{modal._id ? 'Edit Task' : 'New Task'}</h3><button className="mc" onClick={() => setModal(null)}><X size={18} /></button></div>
        <div className="fg"><label>Project</label><select className="fc" value={form.project} onChange={e => setForm(f => ({ ...f, project: e.target.value }))}>
          <option value="">Select project...</option>{projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
        </select></div>
        <div className="fg"><label>Title</label><input className="fc" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Task title" /></div>
        <div className="fg"><label>Description</label><textarea className="fc" rows={2} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} /></div>
        <div className="fr">
          <div className="fg"><label>Assigned Employee</label><select className="fc" value={form.assignedTo} onChange={e => setForm(f => ({ ...f, assignedTo: e.target.value }))}>
            <option value="">Unassigned</option>{employees.map(e => <option key={e._id} value={e._id}>{e.name} ({e.employeeId})</option>)}
          </select></div>
          <div className="fg"><label>Priority</label><select className="fc" value={form.priority} onChange={e => setForm(f => ({ ...f, priority: e.target.value }))}>
            <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
          </select></div>
        </div>
        <div className="fr">
          <div className="fg"><label>Due Date</label><input className="fc" type="date" value={form.dueDate} onChange={e => setForm(f => ({ ...f, dueDate: e.target.value }))} /></div>
          <div className="fg"><label>Status</label><select className="fc" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
            <option value="todo">To Do</option><option value="in_progress">In Progress</option><option value="review">Review</option><option value="done">Done</option>
          </select></div>
        </div>
        <div className="mf"><button className="btn btn-s" onClick={() => setModal(null)}>Cancel</button><button className="btn btn-ok" onClick={doSave}>Save</button></div>
      </div></div>}
    </div>
  );
}
