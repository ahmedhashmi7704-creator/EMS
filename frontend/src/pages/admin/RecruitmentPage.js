import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { X, Plus } from 'lucide-react';
import {
  getJobOpenings, createJobOpening, updateJobOpening, deleteJobOpening,
  getApplicants, addApplicant, moveApplicantStage, updateInterview, issueOffer, hireApplicant, deleteApplicant
} from '../../api';

const STAGE_LABEL = { applied:'Applied', shortlisted:'Shortlisted', interview:'Interview', offer:'Offer', selected:'Selected', rejected:'Rejected', hired:'Hired' };
const STAGE_BADGE = { applied:'b-mu', shortlisted:'b-in', interview:'b-wa', offer:'b-in', selected:'b-ok', rejected:'b-no', hired:'b-ok' };
const fD = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
const pk = n => `PKR ${(n||0).toLocaleString()}`;

export default function RecruitmentPage() {
  const [tab, setTab] = useState('jobs');
  const [jobs, setJobs] = useState([]);
  const [applicants, setApplicants] = useState([]);
  const [loading, setL] = useState(true);
  const [jobFilter, setJobFilter] = useState('');

  const [jobModal, setJM] = useState(null);
  const [jobForm, setJF] = useState({ title:'', department:'', description:'', requirements:'', employmentType:'full_time', numberOfPositions:1, status:'open' });

  const [appModal, setAM] = useState(false);
  const [appForm, setAF] = useState({ jobOpening:'', name:'', email:'', phone:'', coverLetter:'', isRehire:false, previousEmployeeId:'', registrationDetails:'' });

  const [intModal, setIM] = useState(null);
  const [intForm, setIF] = useState({ date:'', interviewer:'', score:'', feedback:'' });

  const [offerModal, setOM] = useState(null);
  const [offerForm, setOF] = useState({ salary:'', joiningDate:'', notes:'' });

  const [hireModal, setHM] = useState(null);
  const [hireForm, setHF] = useState({ password:'', position:'' });

  const load = async () => {
    setL(true);
    try {
      const [jr, ar] = await Promise.all([getJobOpenings(), getApplicants(jobFilter ? { jobOpening: jobFilter } : {})]);
      setJobs(jr.data.data); setApplicants(ar.data.data);
    } catch { toast.error('Failed to load recruitment data'); }
    setL(false);
  };
  useEffect(() => { load(); }, [jobFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Job openings CRUD ── */
  const doSaveJob = async () => {
    if (!jobForm.title || !jobForm.department) { toast.error('Title and department required'); return; }
    try {
      if (jobModal._id) await updateJobOpening(jobModal._id, jobForm);
      else await createJobOpening(jobForm);
      toast.success('Job opening saved'); setJM(null); load();
    } catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };
  const doDelJob = async id => { try { await deleteJobOpening(id); toast.success('Deleted'); load(); } catch { toast.error('Failed'); } };

  /* ── Applicant pipeline ── */
  const doAddApplicant = async () => {
    if (!appForm.jobOpening || !appForm.name || !appForm.email) { toast.error('Job, name and email required'); return; }
    try { await addApplicant(appForm); toast.success('Applicant added'); setAM(false); setAF({ jobOpening:'', name:'', email:'', phone:'', coverLetter:'', isRehire:false, previousEmployeeId:'', registrationDetails:'' }); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };
  const doMoveStage = async (id, stage) => { try { await moveApplicantStage(id, stage); toast.success(`Moved to ${STAGE_LABEL[stage]}`); load(); } catch (e) { toast.error(e.response?.data?.message || 'Failed'); } };
  const doDelApplicant = async id => { try { await deleteApplicant(id); toast.success('Removed'); load(); } catch { toast.error('Failed'); } };

  const doSaveInterview = async () => {
    try { await updateInterview(intModal._id, intForm); toast.success('Interview saved'); setIM(null); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doIssueOffer = async () => {
    try { await issueOffer(offerModal._id, offerForm); toast.success('Offer letter issued'); setOM(null); load(); }
    catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doHire = async () => {
    if (!hireForm.password) { toast.error('Temporary password required'); return; }
    try {
      const r = await hireApplicant(hireModal._id, hireForm);
      toast.success(r.data.message); setHM(null); load();
    } catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const statusBadge = s => ({ open:'b-ok', closed:'b-no', on_hold:'b-wa' }[s] || 'b-mu');

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Recruitment</h2><p className="tc tsm">Job openings, applicants and hiring pipeline</p></div>
        {tab === 'jobs' && <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => { setJM({}); setJF({ title:'', department:'', description:'', requirements:'', employmentType:'full_time', numberOfPositions:1, status:'open' }); }}><Plus size={15} /> New Job Opening</button>}
        {tab === 'applicants' && <button className="btn btn-p" style={{ width: 'auto' }} onClick={() => setAM(true)}><Plus size={15} /> Add Applicant</button>}
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className={`btn btn-sm ${tab === 'jobs' ? 'btn-p' : 'btn-s'}`} onClick={() => setTab('jobs')}>Job Postings</button>
        <button className={`btn btn-sm ${tab === 'applicants' ? 'btn-p' : 'btn-s'}`} onClick={() => setTab('applicants')}>Applicants Pipeline</button>
      </div>

      {loading ? <div className="empty"><span className="sp sp-d" style={{ width: 28, height: 28, borderWidth: 3 }} /></div> : <>

      {/* ── Job Postings ── */}
      {tab === 'jobs' && <div className="card"><div className="tw">
        {jobs.length === 0 ? <div className="empty">No job openings yet</div>
        : <table><thead><tr><th>Title</th><th>Department</th><th>Type</th><th>Positions</th><th>Applicants</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>{jobs.map(j => (
            <tr key={j._id}>
              <td className="fb">{j.title}</td>
              <td>{j.department}</td>
              <td><span className="badge b-in">{j.employmentType?.replace('_',' ')}</span></td>
              <td>{j.numberOfPositions}</td>
              <td><span className="badge b-mu">{j.applicantCount || 0}</span></td>
              <td><span className={`badge ${statusBadge(j.status)}`}>{j.status?.replace('_',' ')}</span></td>
              <td><div style={{ display: 'flex', gap: 4 }}>
                <button className="btn btn-s btn-sm" onClick={() => { setJM(j); setJF({ title:j.title, department:j.department, description:j.description||'', requirements:j.requirements||'', employmentType:j.employmentType, numberOfPositions:j.numberOfPositions, status:j.status }); }}>Edit</button>
                <button className="btn btn-s btn-sm" onClick={() => { setTab('applicants'); setJobFilter(j._id); }}>View Applicants</button>
                <button className="btn btn-x btn-sm" onClick={() => doDelJob(j._id)}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>}

      {/* ── Applicants Pipeline ── */}
      {tab === 'applicants' && <>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <select className="fc" style={{ width: 240 }} value={jobFilter} onChange={e => setJobFilter(e.target.value)}>
            <option value="">All Job Openings</option>
            {jobs.map(j => <option key={j._id} value={j._id}>{j.title} ({j.department})</option>)}
          </select>
        </div>
        <div className="card"><div className="tw">
          {applicants.length === 0 ? <div className="empty">No applicants yet</div>
          : <table><thead><tr><th>Name</th><th>Job</th><th>Contact</th><th>Stage</th><th>Interview</th><th>Offer</th><th>Actions</th></tr></thead>
            <tbody>{applicants.map(a => (
              <tr key={a._id}>
                <td>
                  <div className="fb tsm">{a.name}</div>
                  {a.isRehire && <span className="badge b-wa" style={{ fontSize: '0.65rem' }}>Rehire</span>}
                </td>
                <td className="tsm">{a.jobOpening?.title}<div className="tc tsm">{a.jobOpening?.department}</div></td>
                <td className="tsm">{a.email}<div className="tc tsm">{a.phone || 'N/A'}</div></td>
                <td><span className={`badge ${STAGE_BADGE[a.stage]}`}>{STAGE_LABEL[a.stage]}</span></td>
                <td className="tsm">
                  {a.interview?.date ? <>{fD(a.interview.date)}<div className="tc tsm">{a.interview.interviewer} · Score: {a.interview.score ?? 'N/A'}</div></> : <span className="tc tsm">Not scheduled</span>}
                </td>
                <td className="tsm">{a.offerLetter?.issuedAt ? pk(a.offerLetter.salary) : <span className="tc tsm">N/A</span>}</td>
                <td><div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  {a.stage !== 'hired' && a.stage !== 'rejected' && <>
                    {a.stage === 'applied' && <button className="btn btn-ok btn-sm" onClick={() => doMoveStage(a._id, 'shortlisted')}>Shortlist</button>}
                    {(a.stage === 'shortlisted') && <button className="btn btn-s btn-sm" onClick={() => { setIM(a); setIF({ date: a.interview?.date ? new Date(a.interview.date).toISOString().split('T')[0] : '', interviewer: a.interview?.interviewer || '', score: a.interview?.score ?? '', feedback: a.interview?.feedback || '' }); }}>Schedule Interview</button>}
                    {a.stage === 'interview' && <button className="btn btn-s btn-sm" onClick={() => { setIM(a); setIF({ date: a.interview?.date ? new Date(a.interview.date).toISOString().split('T')[0] : '', interviewer: a.interview?.interviewer || '', score: a.interview?.score ?? '', feedback: a.interview?.feedback || '' }); }}>Edit Interview</button>}
                    {(a.stage === 'interview') && <button className="btn btn-ok btn-sm" onClick={() => { setOM(a); setOF({ salary: a.offerLetter?.salary || '', joiningDate: a.offerLetter?.joiningDate ? new Date(a.offerLetter.joiningDate).toISOString().split('T')[0] : '', notes: a.offerLetter?.notes || '' }); }}>Issue Offer</button>}
                    {a.stage === 'offer' && <button className="btn btn-ok btn-sm" onClick={() => doMoveStage(a._id, 'selected')}>Mark Selected</button>}
                    {a.stage === 'selected' && <button className="btn btn-ok btn-sm" onClick={() => { setHM(a); setHF({ password:'', position: a.jobOpening?.title || '' }); }}>Create Employee</button>}
                    <button className="btn btn-x btn-sm" onClick={() => doMoveStage(a._id, 'rejected')}>Reject</button>
                  </>}
                  {a.convertedToEmployee && <span className="badge b-ok">Employee #{a.convertedToEmployee.employeeId}</span>}
                  <button className="btn btn-x btn-sm" onClick={() => doDelApplicant(a._id)}>Remove</button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>}
        </div></div>
      </>}
      </>}

      {/* ── Job modal ── */}
      {jobModal && <div className="ov" onClick={() => setJM(null)}><div className="modal" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>{jobModal._id ? 'Edit Job Opening' : 'New Job Opening'}</h3><button className="mc" onClick={() => setJM(null)}><X size={18} /></button></div>
        <div className="fr">
          <div className="fg"><label>Job Title</label><input className="fc" value={jobForm.title} onChange={e => setJF(f => ({ ...f, title: e.target.value }))} placeholder="e.g. Senior Developer" /></div>
          <div className="fg"><label>Department</label><input className="fc" value={jobForm.department} onChange={e => setJF(f => ({ ...f, department: e.target.value }))} placeholder="e.g. IT" /></div>
        </div>
        <div className="fr">
          <div className="fg"><label>Employment Type</label><select className="fc" value={jobForm.employmentType} onChange={e => setJF(f => ({ ...f, employmentType: e.target.value }))}>
            <option value="full_time">Full Time</option><option value="part_time">Part Time</option><option value="contract">Contract</option><option value="intern">Intern</option>
          </select></div>
          <div className="fg"><label>Number of Positions</label><input className="fc" type="number" min="1" value={jobForm.numberOfPositions} onChange={e => setJF(f => ({ ...f, numberOfPositions: e.target.value }))} /></div>
        </div>
        <div className="fg"><label>Status</label><select className="fc" value={jobForm.status} onChange={e => setJF(f => ({ ...f, status: e.target.value }))}>
          <option value="open">Open</option><option value="on_hold">On Hold</option><option value="closed">Closed</option>
        </select></div>
        <div className="fg"><label>Description</label><textarea className="fc" rows={3} value={jobForm.description} onChange={e => setJF(f => ({ ...f, description: e.target.value }))} /></div>
        <div className="fg"><label>Requirements</label><textarea className="fc" rows={3} value={jobForm.requirements} onChange={e => setJF(f => ({ ...f, requirements: e.target.value }))} /></div>
        <div className="mf"><button className="btn btn-s" onClick={() => setJM(null)}>Cancel</button><button className="btn btn-ok" onClick={doSaveJob}>Save</button></div>
      </div></div>}

      {/* ── Add Applicant modal ── */}
      {appModal && <div className="ov" onClick={() => setAM(false)}><div className="modal" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>Add Applicant</h3><button className="mc" onClick={() => setAM(false)}><X size={18} /></button></div>
        <div className="fg"><label>Job Opening</label><select className="fc" value={appForm.jobOpening} onChange={e => setAF(f => ({ ...f, jobOpening: e.target.value }))}>
          <option value="">Select job opening...</option>{jobs.map(j => <option key={j._id} value={j._id}>{j.title} ({j.department})</option>)}
        </select></div>
        <div className="fr">
          <div className="fg"><label>Full Name</label><input className="fc" value={appForm.name} onChange={e => setAF(f => ({ ...f, name: e.target.value }))} /></div>
          <div className="fg"><label>Email</label><input className="fc" type="email" value={appForm.email} onChange={e => setAF(f => ({ ...f, email: e.target.value }))} /></div>
        </div>
        <div className="fg"><label>Phone</label><input className="fc" value={appForm.phone} onChange={e => setAF(f => ({ ...f, phone: e.target.value }))} /></div>
        <div className="fg"><label>Cover Letter / Notes</label><textarea className="fc" rows={3} value={appForm.coverLetter} onChange={e => setAF(f => ({ ...f, coverLetter: e.target.value }))} /></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <input type="checkbox" id="rehire" checked={appForm.isRehire} onChange={e => setAF(f => ({ ...f, isRehire: e.target.checked }))} />
          <label htmlFor="rehire">This is a rehire (previous employee)</label>
        </div>
        {appForm.isRehire && <div className="fr">
          <div className="fg"><label>Previous Employee ID</label><input className="fc" value={appForm.previousEmployeeId} onChange={e => setAF(f => ({ ...f, previousEmployeeId: e.target.value }))} placeholder="e.g. EMP0012" /></div>
          <div className="fg"><label>Registration Details</label><input className="fc" value={appForm.registrationDetails} onChange={e => setAF(f => ({ ...f, registrationDetails: e.target.value }))} placeholder="Notes about rehire" /></div>
        </div>}
        <div className="mf"><button className="btn btn-s" onClick={() => setAM(false)}>Cancel</button><button className="btn btn-ok" onClick={doAddApplicant}>Add Applicant</button></div>
      </div></div>}

      {/* ── Interview modal ── */}
      {intModal && <div className="ov" onClick={() => setIM(null)}><div className="modal" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>Interview — {intModal.name}</h3><button className="mc" onClick={() => setIM(null)}><X size={18} /></button></div>
        <div className="fr">
          <div className="fg"><label>Interview Date</label><input className="fc" type="date" value={intForm.date} onChange={e => setIF(f => ({ ...f, date: e.target.value }))} /></div>
          <div className="fg"><label>Interviewer</label><input className="fc" value={intForm.interviewer} onChange={e => setIF(f => ({ ...f, interviewer: e.target.value }))} /></div>
        </div>
        <div className="fg"><label>Score (0-10)</label><input className="fc" type="number" min="0" max="10" value={intForm.score} onChange={e => setIF(f => ({ ...f, score: e.target.value }))} /></div>
        <div className="fg"><label>Feedback</label><textarea className="fc" rows={3} value={intForm.feedback} onChange={e => setIF(f => ({ ...f, feedback: e.target.value }))} /></div>
        <div className="mf"><button className="btn btn-s" onClick={() => setIM(null)}>Cancel</button><button className="btn btn-ok" onClick={doSaveInterview}>Save</button></div>
      </div></div>}

      {/* ── Offer modal ── */}
      {offerModal && <div className="ov" onClick={() => setOM(null)}><div className="modal" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>Offer Letter — {offerModal.name}</h3><button className="mc" onClick={() => setOM(null)}><X size={18} /></button></div>
        <div className="fr">
          <div className="fg"><label>Offered Salary (PKR)</label><input className="fc" type="number" min="0" value={offerForm.salary} onChange={e => setOF(f => ({ ...f, salary: e.target.value }))} /></div>
          <div className="fg"><label>Joining Date</label><input className="fc" type="date" value={offerForm.joiningDate} onChange={e => setOF(f => ({ ...f, joiningDate: e.target.value }))} /></div>
        </div>
        <div className="fg"><label>Notes</label><textarea className="fc" rows={2} value={offerForm.notes} onChange={e => setOF(f => ({ ...f, notes: e.target.value }))} /></div>
        <div className="mf"><button className="btn btn-s" onClick={() => setOM(null)}>Cancel</button><button className="btn btn-ok" onClick={doIssueOffer}>Issue Offer</button></div>
      </div></div>}

      {/* ── Hire modal ── */}
      {hireModal && <div className="ov" onClick={() => setHM(null)}><div className="modal" style={{ maxWidth: 480 }} onClick={e => e.stopPropagation()}>
        <div className="mh"><h3>Create Employee — {hireModal.name}</h3><button className="mc" onClick={() => setHM(null)}><X size={18} /></button></div>
        <div className="al al-i" style={{ marginBottom: 10 }}>This will create a login account for {hireModal.name} ({hireModal.email}) and mark them as Hired.</div>
        <div className="fg"><label>Position / Title</label><input className="fc" value={hireForm.position} onChange={e => setHF(f => ({ ...f, position: e.target.value }))} /></div>
        <div className="fg"><label>Temporary Password</label><input className="fc" type="text" value={hireForm.password} onChange={e => setHF(f => ({ ...f, password: e.target.value }))} placeholder="8+ chars, upper, lower, number & symbol" /></div>
        <div className="mf"><button className="btn btn-s" onClick={() => setHM(null)}>Cancel</button><button className="btn btn-ok" onClick={doHire}>Create Employee</button></div>
      </div></div>}
    </div>
  );
}
