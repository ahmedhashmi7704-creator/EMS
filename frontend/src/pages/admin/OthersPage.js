import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Avatar from '../../components/Avatar';
import { getExitedEmployees, getExitedTeams, reactivateTeam } from '../../api';

const fD = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
const pk = n => `PKR ${(n||0).toLocaleString()}`;

export default function OthersPage() {
  const [tab, setTab] = useState('employees');
  const [exEmps, setExEmps] = useState([]);
  const [exTeams, setExTeams] = useState([]);
  const [loading, setL] = useState(true);

  const load = async () => {
    setL(true);
    try {
      const [er, tr] = await Promise.all([getExitedEmployees(), getExitedTeams()]);
      setExEmps(er.data.data); setExTeams(tr.data.data);
    } catch { toast.error('Failed to load'); }
    setL(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const doReactivate = async id => { try { await reactivateTeam(id); toast.success('Team reactivated'); load(); } catch { toast.error('Failed'); } };

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Others</h2><p className="tc tsm">Exited employees and exited teams</p></div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className={`btn btn-sm ${tab === 'employees' ? 'btn-p' : 'btn-s'}`} onClick={() => setTab('employees')}>Exit Employees</button>
        <button className={`btn btn-sm ${tab === 'teams' ? 'btn-p' : 'btn-s'}`} onClick={() => setTab('teams')}>Exit Teams</button>
      </div>

      {loading ? <div className="empty"><span className="sp sp-d" style={{ width: 28, height: 28, borderWidth: 3 }} /></div> : <>

      {tab === 'employees' && <div className="card"><div className="tw">
        {exEmps.length === 0 ? <div className="empty">No exited employees</div>
        : <table><thead><tr><th>Employee</th><th>Department</th><th>Position</th><th>Exit Type</th><th>Exit Date</th><th>Final Settlement</th></tr></thead>
          <tbody>{exEmps.map(({ employee: e, separation: s }) => (
            <tr key={e._id}>
              <td><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Avatar src={e.profilePicture} name={e.name} size={28} />
                <div><div className="fb tsm">{e.name}</div><div className="tc tsm">{e.employeeId}</div></div>
              </div></td>
              <td>{e.department}</td>
              <td>{e.position}</td>
              <td><span className="badge b-no">{s?.type || 'N/A'}</span></td>
              <td className="tsm">{fD(s?.exitDate)}</td>
              <td style={{ color: 'var(--success)', fontWeight: 700 }}>{pk(s?.finalSettlement?.totalAmount)}</td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>}

      {tab === 'teams' && <div className="card"><div className="tw">
        {exTeams.length === 0 ? <div className="empty">No exited teams</div>
        : <table><thead><tr><th>Team</th><th>Department</th><th>Lead</th><th>Members</th><th>Exited On</th><th>Action</th></tr></thead>
          <tbody>{exTeams.map(t => (
            <tr key={t._id}>
              <td className="fb">{t.name}</td>
              <td>{t.department || 'N/A'}</td>
              <td>{t.teamLead?.name || 'N/A'}</td>
              <td className="tsm">{(t.members||[]).map(m=>m.name).join(', ') || 'None'}</td>
              <td className="tsm">{fD(t.exitedAt)}</td>
              <td><button className="btn btn-ok btn-sm" onClick={() => doReactivate(t._id)}>Reactivate</button></td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>}

      </>}
    </div>
  );
}
