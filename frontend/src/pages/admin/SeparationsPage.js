import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { X, Plus } from 'lucide-react';
import Avatar from '../../components/Avatar';
import {
  getSeparations, startSeparation, approveSeparation, updateClearance,
  updateSettlement, exitSeparation, cancelSeparation, deleteSeparation, getEmployees
} from '../../api';

const fD = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
const pk = n => `PKR ${(n||0).toLocaleString()}`;
const STAGE_LABEL = { resignation:'Resignation', approval:'Approval', clearance:'Clearance', final_settlement:'Final Settlement', exit:'Exit' };
const STAGE_BADGE = { resignation:'b-mu', approval:'b-in', clearance:'b-wa', final_settlement:'b-wa', exit:'b-ok' };

export default function SeparationsPage() {
  const [seps, setSeps] = useState([]);
  const [employees, setEmps] = useState([]);
  const [loading, setL] = useState(true);

  const [startModal, setSM] = useState(false);
  const [startForm, setSF] = useState({ employeeId:'', type:'resignation', resignationDate:new Date().toISOString().split('T')[0], lastWorkingDate:'', reason:'' });

  const [approveModal, setAM] = useState(null);
  const [approveForm, setAF] = useState({ approvalNote:'', lastWorkingDate:'' });

  const [clearModal, setCM] = useState(null);
  const [clearForm, setCF] = useState({ itClearance:false, financeClearance:false, adminClearance:false, assetsReturned:false, notes:'' });

  const [settleModal, setTM] = useState(null);
  const [settleForm, setTF] = useState({ pendingSalary:'', leaveEncashment:'', deductions:'', otherAdjustments:'', notes:'' });

  const load = async () => {
    setL(true);
    try {
      const [sr, er] = await Promise.all([getSeparations(), getEmployees()]);
      setSeps(sr.data.data); setEmps(er.data.data.filter(e => e.isActive));
    } catch { toast.error('Failed to load separations'); }
    setL(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const doStart = async () => {
    if (!startForm.employeeId) { toast.error('Select an employee'); return; }
    try { await startSeparation(startForm); toast.success('Separation process started'); setSM(false); setSF({ employeeId:'', type:'resignation', resignationDate:new Date().toISOString().split('T')[0], lastWorkingDate:'', reason:'' }); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doApprove = async () => { try { await approveSeparation(approveModal._id, approveForm); toast.success('Approved'); setAM(null); load(); } catch (e) { toast.error(e.response?.data?.message || 'Failed'); } };
  const doClearance = async () => { try { const r = await updateClearance(clearModal._id, clearForm); toast.success(r.data.message); setCM(null); load(); } catch (e) { toast.error(e.response?.data?.message || 'Failed'); } };
  const doSettlement = async () => { try { const r = await updateSettlement(settleModal._id, settleForm); toast.success(r.data.message); setTM(null); load(); } catch (e) { toast.error(e.response?.data?.message || 'Failed'); } };
  const doExit = async id => { try { const r = await exitSeparation(id); toast.success(r.data.message); load(); } catch (e) { toast.error(e.response?.data?.message || 'Failed'); } };
  const doCancel = async id => { try { await cancelSeparation(id); toast.success('Cancelled'); load(); } catch { toast.error('Failed'); } };
  const doDel = async id => { try { await deleteSeparation(id); toast.success('Deleted'); load(); } catch { toast.error('Failed'); } };

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Separations</h2><p className="tc tsm">Resignation, approval, clearance, final settlement and exit</p></div>
        <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => setSM(true)}><Plus size={15} /> Start Separation</button>
      </div>

      {loading ? <div className="empty"><span className="sp sp-d" style={{ width: 28, height: 28, borderWidth: 3 }} /></div>
      : seps.length === 0 ? <div className="empty">No separations in progress</div>
      : <div className="card"><div className="tw">
        <table><thead><tr><th>Employee</th><th>Type</th><th>Resignation Date</th><th>Last Working Day</th><th>Stage</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{seps.map(s => (
            <tr key={s._id}>
              <td><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Avatar src={s.employee?.profilePicture} name={s.employee?.name} size={28} />
                <div><div className="fb tsm">{s.employee?.name}</div><div className="tc tsm">{s.employee?.employeeId} · {s.employee?.department}</div></div>
              </div></td>
              <td><span className="badge b-in">{s.type}</span></td>
              <td className="tsm">{fD(s.resignationDate)}</td>
              <td className="tsm">{fD(s.lastWorkingDate)}</td>
              <td><span className={`badge ${STAGE_BADGE[s.stage]}`}>{STAGE_LABEL[s.stage]}</span></td>
              <td><span className={`badge ${s.status==='completed'?'b-ok':s.status==='cancelled'?'b-no':'b-wa'}`}>{s.status}</span></td>
              <td><div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                {s.status !== 'completed' && s.status !== 'cancelled' && <>
                  {s.stage === 'resignation' && <button className="btn btn-ok btn-sm" onClick={() => { setAM(s); setAF({ approvalNote:'', lastWorkingDate: s.lastWorkingDate ? new Date(s.lastWorkingDate).toISOString().split('T')[0] : '' }); }}>Approve</button>}
                  {s.stage === 'approval' && <button className="btn btn-ok btn-sm" onClick={() => { setCM(s); setCF({ itClearance:s.clearance?.itClearance||false, financeClearance:s.clearance?.financeClearance||false, adminClearance:s.clearance?.adminClearance||false, assetsReturned:s.clearance?.assetsReturned||false, notes:s.clearance?.notes||'' }); }}>Clearance</button>}
                  {s.stage === 'approval' && <button className="btn btn-s btn-sm" onClick={() => { setCM(s); setCF({ itClearance:s.clearance?.itClearance||false, financeClearance:s.clearance?.financeClearance||false, adminClearance:s.clearance?.adminClearance||false, assetsReturned:s.clearance?.assetsReturned||false, notes:s.clearance?.notes||'' }); }}>Edit Clearance</button>}
                  {s.stage === 'clearance' && <button className="btn btn-ok btn-sm" onClick={() => { setTM(s); setTF({ pendingSalary:s.finalSettlement?.pendingSalary||'', leaveEncashment:s.finalSettlement?.leaveEncashment||'', deductions:s.finalSettlement?.deductions||'', otherAdjustments:s.finalSettlement?.otherAdjustments||'', notes:s.finalSettlement?.notes||'' }); }}>Final Settlement</button>}
                  {s.stage === 'final_settlement' && <button className="btn btn-ok btn-sm" onClick={() => doExit(s._id)}>Confirm Exit</button>}
                  <button className="btn btn-x btn-sm" onClick={() => doCancel(s._id)}>Cancel</button>
                </>}
                <button className="btn btn-x btn-sm" onClick={() => doDel(s._id)}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table>
      </div></div>}

      {/* ── Start Separation Modal ── */}
      {startModal && <div className="ov" onClick={() => setSM(false)}><div className="modal" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>Start Separation</h3><button className="mc" onClick={() => setSM(false)}><X size={18} /></button></div>
        <div className="fg"><label>Employee</label><select className="fc" value={startForm.employeeId} onChange={e => setSF(f => ({ ...f, employeeId: e.target.value }))}>
          <option value="">Select employee...</option>{employees.map(e => <option key={e._id} value={e._id}>{e.name} ({e.employeeId})</option>)}
        </select></div>
        <div className="fr">
          <div className="fg"><label>Type</label><select className="fc" value={startForm.type} onChange={e => setSF(f => ({ ...f, type: e.target.value }))}>
            <option value="resignation">Resignation</option><option value="termination">Termination</option>
          </select></div>
          <div className="fg"><label>Resignation Date</label><input className="fc" type="date" value={startForm.resignationDate} onChange={e => setSF(f => ({ ...f, resignationDate: e.target.value }))} /></div>
        </div>
        <div className="fg"><label>Last Working Date</label><input className="fc" type="date" value={startForm.lastWorkingDate} onChange={e => setSF(f => ({ ...f, lastWorkingDate: e.target.value }))} /></div>
        <div className="fg"><label>Reason</label><textarea className="fc" rows={2} value={startForm.reason} onChange={e => setSF(f => ({ ...f, reason: e.target.value }))} /></div>
        <div className="mf"><button className="btn btn-s" onClick={() => setSM(false)}>Cancel</button><button className="btn btn-ok" onClick={doStart}>Start</button></div>
      </div></div>}

      {/* ── Approve Modal ── */}
      {approveModal && <div className="ov" onClick={() => setAM(null)}><div className="modal" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>Approve Resignation — {approveModal.employee?.name}</h3><button className="mc" onClick={() => setAM(null)}><X size={18} /></button></div>
        <div className="fg"><label>Last Working Date</label><input className="fc" type="date" value={approveForm.lastWorkingDate} onChange={e => setAF(f => ({ ...f, lastWorkingDate: e.target.value }))} /></div>
        <div className="fg"><label>Approval Note</label><textarea className="fc" rows={2} value={approveForm.approvalNote} onChange={e => setAF(f => ({ ...f, approvalNote: e.target.value }))} /></div>
        <div className="mf"><button className="btn btn-s" onClick={() => setAM(null)}>Cancel</button><button className="btn btn-ok" onClick={doApprove}>Approve</button></div>
      </div></div>}

      {/* ── Clearance Modal ── */}
      {clearModal && <div className="ov" onClick={() => setCM(null)}><div className="modal" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>Exit Clearance — {clearModal.employee?.name}</h3><button className="mc" onClick={() => setCM(null)}><X size={18} /></button></div>
        {[['itClearance','IT Clearance'],['financeClearance','Finance Clearance'],['adminClearance','Admin Clearance'],['assetsReturned','Assets Returned']].map(([k,l]) => (
          <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0' }}>
            <input type="checkbox" checked={clearForm[k]} onChange={e => setCF(f => ({ ...f, [k]: e.target.checked }))} />
            <label>{l}</label>
          </div>
        ))}
        <div className="fg" style={{ marginTop: 8 }}><label>Notes</label><textarea className="fc" rows={2} value={clearForm.notes} onChange={e => setCF(f => ({ ...f, notes: e.target.value }))} /></div>
        <div className="al al-i" style={{ marginTop: 8 }}>All four checkboxes must be ticked to move to Final Settlement.</div>
        <div className="mf"><button className="btn btn-s" onClick={() => setCM(null)}>Cancel</button><button className="btn btn-ok" onClick={doClearance}>Save Clearance</button></div>
      </div></div>}

      {/* ── Final Settlement Modal ── */}
      {settleModal && <div className="ov" onClick={() => setTM(null)}><div className="modal" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>Final Settlement — {settleModal.employee?.name}</h3><button className="mc" onClick={() => setTM(null)}><X size={18} /></button></div>
        <div className="fr">
          <div className="fg"><label>Pending Salary (PKR)</label><input className="fc" type="number" min="0" value={settleForm.pendingSalary} onChange={e => setTF(f => ({ ...f, pendingSalary: e.target.value }))} /></div>
          <div className="fg"><label>Leave Encashment (PKR)</label><input className="fc" type="number" min="0" value={settleForm.leaveEncashment} onChange={e => setTF(f => ({ ...f, leaveEncashment: e.target.value }))} /></div>
        </div>
        <div className="fr">
          <div className="fg"><label>Deductions (PKR)</label><input className="fc" type="number" min="0" value={settleForm.deductions} onChange={e => setTF(f => ({ ...f, deductions: e.target.value }))} /></div>
          <div className="fg"><label>Other Adjustments (PKR)</label><input className="fc" type="number" value={settleForm.otherAdjustments} onChange={e => setTF(f => ({ ...f, otherAdjustments: e.target.value }))} /></div>
        </div>
        <div className="al al-i" style={{ marginBottom: 8 }}>
          Total: {pk((Number(settleForm.pendingSalary)||0) + (Number(settleForm.leaveEncashment)||0) + (Number(settleForm.otherAdjustments)||0) - (Number(settleForm.deductions)||0))}
        </div>
        <div className="fg"><label>Notes</label><textarea className="fc" rows={2} value={settleForm.notes} onChange={e => setTF(f => ({ ...f, notes: e.target.value }))} /></div>
        <div className="mf"><button className="btn btn-s" onClick={() => setTM(null)}>Cancel</button><button className="btn btn-ok" onClick={doSettlement}>Save Settlement</button></div>
      </div></div>}
    </div>
  );
}
