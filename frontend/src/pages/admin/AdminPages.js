import { allAttendance, allAttendanceRequests, reviewAttendanceRequest } from '../../api';
import {  Calendar } from 'lucide-react';
import { allLeaves, reviewLeave } from '../../api';
import { CheckCircle, XCircle } from 'lucide-react';
import { allPayroll, generatePayroll, markPaid, payrollStats, getEmployees as getEmps, allAdvanceSalary, reviewAdvanceSalary, payAdvanceSalary, allEncashmentRequests, reviewEncashmentRequest, allOvertime, reviewOvertime, payOvertime, allReimbursements, reviewReimbursement, payReimbursement, allLoans, reviewLoan, disburseLoan, recordLoanPayment, allLoanAdjustments, reviewLoanAdjustment, allPFWithdrawals, reviewPFWithdrawal, payPFWithdrawal } from '../../api';
import { Plus, CheckCircle as Check } from 'lucide-react';
import { getAdmins, createAdmin, toggleAdmin } from '../../api';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePendingCounts, markAnnouncementsSeen } from '../../context/PendingCountsContext';
import { getAnnouncements, postAnnouncement, deleteAnnouncement } from '../../api';
import { Bell, Trash2 } from 'lucide-react';
import React, { useEffect, useState, useRef } from 'react';
import { downloadReportAsPDF, downloadExpenseReportAsPDF } from '../../utils/reportUtils';
import { getEmployees, toggleEmployee, updateSalary, editEmployee, deleteEmployeeRecord, setEmployeePicture, removeEmployeePicture } from '../../api';
import { getEmployeeDocuments, uploadEmployeeDocument, deleteDocument, getDocumentFile } from '../../api';
import { Search, UserX, UserCheck, DollarSign, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { BarChart, PieChart } from '../../components/Charts';
import Avatar, { fileToCompressedDataUrl } from '../../components/Avatar';
import {
  assignLeave, editLeave, deleteLeave as delLeave,
  renewLeave, encashLeave, getEncashments as getEnc,
  editEncashment, deleteEncashment
} from '../../api';
import {
  getAllExpenses as getFinExp, addExpense as addFinExp, deleteExpense as delFinExp,
  editExpense as editFinExp, allPayroll as getFinPayroll,
  getFinancePaid
} from '../../api';
import { allLeaveBalances, adjustLeaveBalance, getHolidays, addHoliday, deleteHoliday } from '../../api';
import { generateReport, getAllReports, getReport, sendReport, deleteReport, editReport, getAllExpenses, addExpense, deleteExpense, editExpense, getExpenseSummary, getEmployees as getEmpsR } from '../../api';
import { getTimings, createTiming, updateTiming, deleteTiming, getEmpOverrides, setEmpTiming, getEmployees as getEmpsT } from '../../api';


export function EmployeesPage() {
  const [all, setAll]     = useState([]);
  const [fil, setFil]     = useState([]);
  const [q, setQ]         = useState('');
  const [loading, setL]   = useState(true);
  const [salModal, setSM] = useState(null);
  const [sal, setSal]     = useState('');
  const [salL, setSalL]   = useState(false);
  const [editModal, setEditModal] = useState(null);
  const [editForm, setEditForm]   = useState({});
  const [editL, setEditL]         = useState(false);
  const [delModal, setDelModal]   = useState(null);
  const [delL, setDelL]           = useState(false);
  const [picUploading, setPicUploading] = useState(false);
  const picInputRef = useRef(null);
  const [editTab, setEditTab] = useState('basic');
  const [docs, setDocs] = useState([]);
  const [docsLoading, setDocsLoading] = useState(false);
  const [docForm, setDocForm] = useState({ type:'other', notes:'' });
  const [docUploading, setDocUploading] = useState(false);
  const docInputRef = useRef(null);
  const [deptBar, setDB]  = useState(null);
  const [actPie, setAP]   = useState(null);
  const fetched = useRef(false);

  const load = async (force = false) => {
    if (!force && fetched.current) return;
    fetched.current = true; setL(true);
    try {
      const r = await getEmployees(); const d = r.data.data;
      setAll(d); setFil(d);
      const dm = {}; d.forEach(e => { dm[e.department] = (dm[e.department]||0)+1; });
      if (Object.keys(dm).length) setDB({ categories: Object.keys(dm), series: [{ name: 'Count', data: Object.values(dm) }] });
      const act = d.filter(e=>e.isActive).length; const inact = d.filter(e=>!e.isActive).length;
      setAP([{ name:'Active', y:act },{ name:'Inactive', y:inact }].filter(x=>x.y>0));
    } catch { toast.error('Failed to load'); }
    setL(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const qq=q.toLowerCase(); setFil(all.filter(e=>e.name.toLowerCase().includes(qq)||e.email.toLowerCase().includes(qq)||(e.employeeId||'').toLowerCase().includes(qq)||e.department.toLowerCase().includes(qq))); }, [q, all]);

  const tog = async id => { try { const r=await toggleEmployee(id); toast.success(r.data.message); fetched.current=false; load(true); } catch { toast.error('Failed'); } };
  const updateSal = async () => {
    if (!sal || isNaN(sal) || sal < 0) { toast.error('Invalid salary'); return; }
    setSalL(true);
    try { await updateSalary(salModal._id, Number(sal)); toast.success('Salary updated!'); setSM(null); fetched.current=false; load(true); } catch { toast.error('Failed'); }
    setSalL(false);
  };

  const doEdit = async () => {
    setEditL(true);
    try { await editEmployee(editModal._id, editForm); toast.success('Employee updated!'); setEditModal(null); fetched.current=false; load(true); }
    catch(e) { toast.error(e.response?.data?.message||'Failed'); }
    setEditL(false);
  };

  const doDelete = async () => {
    setDelL(true);
    try { const r = await deleteEmployeeRecord(delModal._id); toast.success(r.data.message||'Employee deleted'); setDelModal(null); fetched.current=false; load(true); }
    catch(e) { toast.error(e.response?.data?.message||'Failed'); }
    setDelL(false);
  };

  const pickPicture = () => picInputRef.current?.click();

  const handlePictureFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !editModal) return;
    setPicUploading(true);
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 300, 0.8);
      const r = await setEmployeePicture(editModal._id, dataUrl);
      toast.success(r.data.message||'Picture updated!');
      setEditModal(m => ({ ...m, profilePicture: r.data.data?.profilePicture || dataUrl }));
      fetched.current=false; load(true);
    } catch(err) { toast.error(err.response?.data?.message||err.message||'Upload failed'); }
    setPicUploading(false);
    e.target.value = '';
  };

  const doRemovePicture = async () => {
    if (!editModal) return;
    setPicUploading(true);
    try {
      await removeEmployeePicture(editModal._id);
      toast.success('Picture removed');
      setEditModal(m => ({ ...m, profilePicture: '' }));
      fetched.current=false; load(true);
    } catch { toast.error('Failed'); }
    setPicUploading(false);
  };

  const loadDocs = async (empId) => {
    setDocsLoading(true);
    try { const r = await getEmployeeDocuments(empId); setDocs(r.data.data); }
    catch { toast.error('Failed to load documents'); }
    setDocsLoading(false);
  };

  const pickDoc = () => docInputRef.current?.click();

  const handleDocFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !editModal) return;
    if (file.size > 5 * 1024 * 1024) { toast.error('File too large (max 5MB)'); e.target.value=''; return; }
    setDocUploading(true);
    try {
      const reader = new FileReader();
      const dataUrl = await new Promise((resolve, reject) => {
        reader.onload = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      await uploadEmployeeDocument(editModal._id, { type: docForm.type, fileName: file.name, fileData: dataUrl, mimeType: file.type, notes: docForm.notes });
      toast.success('Document uploaded');
      setDocForm({ type:'other', notes:'' });
      loadDocs(editModal._id);
    } catch(err) { toast.error(err.response?.data?.message || err.message || 'Upload failed'); }
    setDocUploading(false);
    e.target.value = '';
  };

  const doDelDoc = async (docId) => {
    try { await deleteDocument(docId); toast.success('Document deleted'); loadDocs(editModal._id); }
    catch { toast.error('Failed'); }
  };

  const doViewDoc = async (docId) => {
    try {
      const r = await getDocumentFile(docId);
      const { fileData, mimeType, fileName } = r.data.data;
      // Convert base64 data URL to a Blob URL so browser can open/download it
      const base64 = fileData.includes(',') ? fileData.split(',')[1] : fileData;
      const mime   = mimeType || 'application/octet-stream';
      const bytes  = atob(base64);
      const arr    = new Uint8Array(bytes.length);
      for (let i = 0; i < bytes.length; i++) arr[i] = bytes.charCodeAt(i);
      const blob   = new Blob([arr], { type: mime });
      const url    = URL.createObjectURL(blob);
      const a      = document.createElement('a');
      if (mime.startsWith('image/') || mime === 'application/pdf') {
        window.open(url, '_blank');
      } else {
        a.href = url; a.download = fileName || 'document'; a.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (err) { toast.error('Failed to open document'); console.error(err); }
  };

  return (
    <div className="fade-in">
      <div className="jb mb6"><div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Employees</h2><p className="tc tsm">Manage employee accounts</p></div><span className="badge b-in">{fil.length} total</span></div>
    
      <div className="card">
        <div className="ch">
          <div className="iw" style={{maxWidth:280}}><Search className="ii"/><input className="fc" placeholder="Search..." value={q} onChange={e=>setQ(e.target.value)} style={{paddingLeft:38}}/></div>
        </div>
        <div className="tw">
          {loading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
          :fil.length===0?<div className="empty"><div className="empty-i">👥</div><h4>No employees</h4></div>
          :<table><thead><tr><th>Employee</th><th>ID</th><th>Dept</th><th>Position</th><th>Salary</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{fil.map(e=>(
              <tr key={e._id}>
                <td><div style={{display:'flex',alignItems:'center',gap:8}}>
                  <Avatar src={e.profilePicture} name={e.name} size={32}/>
                  <div><div className="fb tsm">{e.name}</div><div className="tc tsm">{e.email}</div></div>
                </div></td>
                <td><span className="badge b-mu">{e.employeeId}</span></td>
                <td>{e.department}</td><td className="tc tsm">{e.position}</td>
                <td className="fb">PKR {e.salary?.toLocaleString()||'0'}</td>
                <td><span className={`badge ${e.isActive?'b-ok':'b-no'}`}>{e.isActive?'Active':'Inactive'}</span></td>
                <td><div style={{display:'flex',gap:5}}>
                  <button className="btn btn-s btn-sm" onClick={()=>{
                    setEditModal(e);
                    setEditForm({
                      name:e.name, phone:e.phone||'', department:e.department, position:e.position,
                      salary:e.salary||0, joinDate:e.joinDate?new Date(e.joinDate).toISOString().split('T')[0]:'',
                      cnic:e.cnic||'', dateOfBirth:e.dateOfBirth?new Date(e.dateOfBirth).toISOString().split('T')[0]:'',
                      gender:e.gender||'', address:e.address||'',
                      employmentType:e.employmentType||'full_time', manager: e.manager?._id || e.manager || '',
                      bankDetails: { bankName: e.bankDetails?.bankName||'', accountNumber: e.bankDetails?.accountNumber||'' },
                      emergencyContact: { name: e.emergencyContact?.name||'', phone: e.emergencyContact?.phone||'', relation: e.emergencyContact?.relation||'' }
                    });
                    setEditTab('basic');
                    setDocs([]); loadDocs(e._id);
                  }}>Edit</button>
                  <button className="btn btn-s btn-sm btn-ic" title="Set Salary" onClick={()=>{setSM(e);setSal(e.salary||'');}}><DollarSign size={13}/></button>
                  <button className={`btn btn-sm btn-ic ${e.isActive?'btn-x':'btn-ok'}`} onClick={()=>tog(e._id)}>{e.isActive?<UserX size={13}/>:<UserCheck size={13}/>}</button>
                  <button className="btn btn-x btn-sm btn-ic" title="Delete Employee" onClick={()=>setDelModal(e)}><Trash2 size={13}/></button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>}
        </div>
      </div>
      {salModal&&<div className="ov" onClick={()=>setSM(null)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Update Salary — {salModal.name}</h3><button className="mc" onClick={()=>setSM(null)}><X size={18}/></button></div>
        <div className="fg"><label>Monthly Salary (PKR)</label><input className="fc" type="number" min="0" value={sal} onChange={e=>setSal(e.target.value)} placeholder="e.g. 50000"/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setSM(null)}>Cancel</button><button className="btn btn-ok" onClick={updateSal} disabled={salL}>{salL?<span className="sp"/>:'Update'}</button></div>
      </div></div>}

      {editModal&&<div className="ov" onClick={()=>setEditModal(null)}><div className="modal" style={{maxWidth:640}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Edit Employee — {editModal.name}</h3><button className="mc" onClick={()=>setEditModal(null)}><X size={18}/></button></div>
        <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:14}}>
          <Avatar src={editModal.profilePicture} name={editModal.name} size={64}/>
          <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
            <button className="btn btn-s btn-sm" onClick={pickPicture} disabled={picUploading}>{picUploading?'Uploading...':'Upload Picture'}</button>
            {editModal.profilePicture && <button className="btn btn-x btn-sm" onClick={doRemovePicture} disabled={picUploading}>Remove Picture</button>}
            <input ref={picInputRef} type="file" accept="image/*" style={{display:'none'}} onChange={handlePictureFile}/>
          </div>
        </div>

        <div style={{display:'flex',gap:6,marginBottom:14,flexWrap:'wrap'}}>
          {[['basic','Job Info'],['personal','Personal'],['bank','Bank Details'],['emergency','Emergency Contact'],['documents','Documents']].map(([k,l])=>(
            <button key={k} className={`btn btn-sm ${editTab===k?'btn-p':'btn-s'}`} onClick={()=>setEditTab(k)}>{l}</button>
          ))}
        </div>

        {editTab==='basic' && <>
          <div className="fr">
            <div className="fg"><label>Full Name</label><input className="fc" value={editForm.name||''} onChange={e=>setEditForm(f=>({...f,name:e.target.value}))}/></div>
            <div className="fg"><label>Phone</label><input className="fc" value={editForm.phone||''} onChange={e=>setEditForm(f=>({...f,phone:e.target.value}))}/></div>
          </div>
          <div className="fr">
            <div className="fg"><label>Department</label><input className="fc" value={editForm.department||''} onChange={e=>setEditForm(f=>({...f,department:e.target.value}))}/></div>
            <div className="fg"><label>Position / Designation</label><input className="fc" value={editForm.position||''} onChange={e=>setEditForm(f=>({...f,position:e.target.value}))}/></div>
          </div>
          <div className="fr">
            <div className="fg"><label>Monthly Salary (PKR)</label><input className="fc" type="number" min="0" value={editForm.salary||''} onChange={e=>setEditForm(f=>({...f,salary:e.target.value}))}/></div>
            <div className="fg"><label>Joining Date</label><input className="fc" type="date" value={editForm.joinDate||''} onChange={e=>setEditForm(f=>({...f,joinDate:e.target.value}))}/></div>
          </div>
          <div className="fr">
            <div className="fg"><label>Employment Type</label><select className="fc" value={editForm.employmentType||'full_time'} onChange={e=>setEditForm(f=>({...f,employmentType:e.target.value}))}>
              <option value="full_time">Full Time</option><option value="part_time">Part Time</option><option value="contract">Contract</option><option value="intern">Intern</option>
            </select></div>
            <div className="fg"><label>Manager</label><select className="fc" value={editForm.manager||''} onChange={e=>setEditForm(f=>({...f,manager:e.target.value}))}>
              <option value="">No manager</option>{all.filter(emp=>emp._id!==editModal._id).map(emp=><option key={emp._id} value={emp._id}>{emp.name} ({emp.employeeId})</option>)}
            </select></div>
          </div>
        </>}

        {editTab==='personal' && <>
          <div className="fr">
            <div className="fg"><label>CNIC</label><input className="fc" value={editForm.cnic||''} onChange={e=>setEditForm(f=>({...f,cnic:e.target.value}))} placeholder="xxxxx-xxxxxxx-x"/></div>
            <div className="fg"><label>Date of Birth</label><input className="fc" type="date" value={editForm.dateOfBirth||''} onChange={e=>setEditForm(f=>({...f,dateOfBirth:e.target.value}))}/></div>
          </div>
          <div className="fg"><label>Gender</label><select className="fc" value={editForm.gender||''} onChange={e=>setEditForm(f=>({...f,gender:e.target.value}))}>
            <option value="">Not specified</option><option value="male">Male</option><option value="female">Female</option><option value="other">Other</option>
          </select></div>
          <div className="fg"><label>Address</label><textarea className="fc" rows={2} value={editForm.address||''} onChange={e=>setEditForm(f=>({...f,address:e.target.value}))}/></div>
        </>}

        {editTab==='bank' && <>
          <div className="fr">
            <div className="fg"><label>Bank Name</label><input className="fc" value={editForm.bankDetails?.bankName||''} onChange={e=>setEditForm(f=>({...f,bankDetails:{...f.bankDetails,bankName:e.target.value}}))}/></div>
            <div className="fg"><label>Account Number</label><input className="fc" value={editForm.bankDetails?.accountNumber||''} onChange={e=>setEditForm(f=>({...f,bankDetails:{...f.bankDetails,accountNumber:e.target.value}}))}/></div>
          </div>
        </>}

        {editTab==='emergency' && <>
          <div className="fr">
            <div className="fg"><label>Contact Name</label><input className="fc" value={editForm.emergencyContact?.name||''} onChange={e=>setEditForm(f=>({...f,emergencyContact:{...f.emergencyContact,name:e.target.value}}))}/></div>
            <div className="fg"><label>Phone</label><input className="fc" value={editForm.emergencyContact?.phone||''} onChange={e=>setEditForm(f=>({...f,emergencyContact:{...f.emergencyContact,phone:e.target.value}}))}/></div>
          </div>
          <div className="fg"><label>Relation</label><input className="fc" value={editForm.emergencyContact?.relation||''} onChange={e=>setEditForm(f=>({...f,emergencyContact:{...f.emergencyContact,relation:e.target.value}}))} placeholder="e.g. Spouse, Parent, Sibling"/></div>
        </>}

        {editTab==='documents' && <>
          <div className="fr">
            <div className="fg"><label>Document Type</label><select className="fc" value={docForm.type} onChange={e=>setDocForm(f=>({...f,type:e.target.value}))}>
              <option value="cnic">CNIC</option><option value="passport">Passport</option><option value="degree">Degree</option><option value="certificate">Certificate</option><option value="contract">Contract</option><option value="resume">Resume</option><option value="other">Other</option>
            </select></div>
            <div className="fg"><label>Notes</label><input className="fc" value={docForm.notes} onChange={e=>setDocForm(f=>({...f,notes:e.target.value}))} placeholder="Optional"/></div>
          </div>
          <button className="btn btn-s btn-sm" onClick={pickDoc} disabled={docUploading}>{docUploading?'Uploading...':'Upload Document (PDF/Image, max 5MB)'}</button>
          <input ref={docInputRef} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" style={{display:'none'}} onChange={handleDocFile}/>
          <div style={{marginTop:12}}>
            {docsLoading ? <div className="empty"><span className="sp sp-d" style={{width:24,height:24,borderWidth:3}}/></div>
            : docs.length===0 ? <div className="tc tsm">No documents uploaded yet.</div>
            : <table><thead><tr><th>Type</th><th>File</th><th>Notes</th><th>Uploaded</th><th>Action</th></tr></thead>
              <tbody>{docs.map(d=>(
                <tr key={d._id}>
                  <td><span className="badge b-in">{d.type}</span></td>
                  <td className="tsm">{d.fileName}</td>
                  <td className="tsm">{d.notes||'N/A'}</td>
                  <td className="tsm">{new Date(d.createdAt).toLocaleDateString('en-PK')}</td>
                  <td><div style={{display:'flex',gap:4}}>
                    <button className="btn btn-s btn-sm" onClick={()=>doViewDoc(d._id)}>View</button>
                    <button className="btn btn-x btn-sm" onClick={()=>doDelDoc(d._id)}>Delete</button>
                  </div></td>
                </tr>
              ))}</tbody>
            </table>}
          </div>
        </>}

        <div className="mf"><button className="btn btn-s" onClick={()=>setEditModal(null)}>Cancel</button><button className="btn btn-ok" onClick={doEdit} disabled={editL}>{editL?'Saving...':'Save Changes'}</button></div>
      </div></div>}

      {delModal&&<div className="ov" onClick={()=>setDelModal(null)}><div className="modal" style={{maxWidth:440}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Delete Employee</h3><button className="mc" onClick={()=>setDelModal(null)}><X size={18}/></button></div>
        <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:10}}>
          <Avatar src={delModal.profilePicture} name={delModal.name} size={44}/>
          <div><div className="fb">{delModal.name}</div><div className="tc tsm">{delModal.employeeId} - {delModal.department}</div></div>
        </div>
        <div className="al al-w">
          This will permanently delete this employee account along with their attendance, leave, payroll and report records. This cannot be undone.
        </div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setDelModal(null)}>Cancel</button><button className="btn btn-x" onClick={doDelete} disabled={delL}>{delL?'Deleting...':'Delete Permanently'}</button></div>
      </div></div>}
      <br/>
        <div className="two-col mb6">
        <div className="card"><div className="ch"><h3>📊 By Department</h3></div><div className="cb" style={{padding:10}}>{deptBar?<BarChart categories={deptBar.categories} series={deptBar.series}/>:<div className="empty"><p>No data</p></div>}</div></div>
        <div className="card"><div className="ch"><h3>🥧 Active vs Inactive</h3></div><div className="cb" style={{padding:10}}>{actPie?<PieChart data={actPie}/>:<div className="empty"><p>No data</p></div>}</div></div>
      </div>
    </div>
  );
}



export function AdminAttendancePage({ initialTab }) {
  const [recs, setRecs] = useState([]);
  const [loading, setL] = useState(true);
  const [filter, setF]  = useState({ date: new Date().toISOString().split('T')[0] });
  const [barData, setBD] = useState(null);
  const [pieData, setPD] = useState(null);

  // ── Attendance correction requests ──
  const [tab, setTab]       = useState(initialTab || 'records');
  const [arList, setArList] = useState([]);
  const [arStatus, setArStatus] = useState('pending');
  const [arLoading, setArL] = useState(false);
  const [rm, setRm]         = useState(null);
  const [rd, setRd]         = useState({ status: '', reviewNote: '' });
  const [rsub, setRS]       = useState(false);

  const loadRequests = async (st = arStatus) => {
    setArL(true);
    try { const r = await allAttendanceRequests({ status: st || undefined }); setArList(r.data.data); }
    catch { setArList([]); }
    setArL(false);
  };

  const doReviewAr = async () => {
    setRS(true);
    try {
      await reviewAttendanceRequest(rm._id, rd);
      toast.success(`Request ${rd.status}`);
      setRm(null); loadRequests();
      if (rd.status === 'approved') load(filter);
    } catch (e) { toast.error(e.response?.data?.message || 'Failed'); }
    setRS(false);
  };

  const arSb = s => { const m = { pending: 'b-wa', approved: 'b-ok', rejected: 'b-no' }; return <span className={`badge ${m[s] || 'b-mu'}`}>{s}</span>; };

  const load = async (f) => {
    setL(true);
    try {
      const r = await allAttendance(f); const d = r.data.data;
      setRecs(d);
      const st = {present:0,late:0,absent:0,half_day:0,on_leave:0}; d.forEach(a=>{if(st[a.status]!==undefined)st[a.status]++;});
      setBD({ categories:['Present','Late','Absent','Half Day','On Leave'], series:[{name:'Count',data:Object.values(st)}] });
      setPD(Object.entries(st).filter(([,v])=>v>0).map(([k,v])=>({name:k.replace('_',' ').replace(/\b\w/g,l=>l.toUpperCase()),y:v})));
    } catch { setRecs([]); }
    setL(false);
  };
  useEffect(() => { load(filter); }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { loadRequests(arStatus); }, [arStatus]); // eslint-disable-line react-hooks/exhaustive-deps

  const fmt = d => d?new Date(d).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'—';
  const sb = s => {const m={present:'b-ok',absent:'b-no',late:'b-wa',half_day:'b-in',on_leave:'b-mu'};return<span className={`badge ${m[s]||'b-mu'}`}>{s?.replace('_',' ')}</span>;};
  const M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

  return (
    <div className="fade-in">
      <div className="jb mb6"><div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Attendance Records</h2><p className="tc tsm">Monitor employee check-ins</p></div><span className="badge b-in">{recs.length} records</span></div>

      <div style={{display:'flex',gap:8,marginBottom:12}}>
        <button className={`btn btn-sm ${tab==='records'?'btn-p':'btn-s'}`} onClick={()=>setTab('records')}>Attendance Records</button>
        <button className={`btn btn-sm ${tab==='requests'?'btn-p':'btn-s'}`} onClick={()=>setTab('requests')}>Attendance Requests</button>
      </div>

      {tab==='records' && <>
      
      <div className="card">
        <div className="ch" style={{flexWrap:'wrap',gap:10}}>
          <div className="iw"><Calendar className="ii"/><input className="fc" type="date" value={filter.date||''} onChange={e=>setF({date:e.target.value})} style={{paddingLeft:38,width:180}}/></div>
          <span className="tc tsm">or by month:</span>
          <select className="fc" style={{width:130}} value={filter.month||''} onChange={e=>setF(f=>({month:e.target.value,year:f.year||new Date().getFullYear(),date:undefined}))}>
            <option value="">Month</option>{M.map((m,i)=><option key={i} value={i+1}>{m}</option>)}
          </select>
          <select className="fc" style={{width:90}} value={filter.year||new Date().getFullYear()} onChange={e=>setF(f=>({...f,year:e.target.value,date:undefined}))}>
            {[2024,2025,2026].map(y=><option key={y}>{y}</option>)}
          </select>
          <button className="btn btn-s btn-sm" onClick={()=>setF({date:new Date().toISOString().split('T')[0]})}>Today</button>
        </div>
        <div className="tw">
          {loading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
          :recs.length===0?<div className="empty"><div className="empty-i">🕐</div><h4>No records</h4></div>
          :<table><thead><tr><th>Employee</th><th>Date</th><th>Check In</th><th>Check Out</th><th>Hours</th><th>Status</th></tr></thead>
            <tbody>{recs.map(r=>(
              <tr key={r._id}>
                <td><div className="fb tsm">{r.employee?.name}</div><div className="tc tsm">{r.employee?.employeeId}</div></td>
                <td className="tsm">{new Date(r.date).toLocaleDateString()}</td>
                <td style={{color:'var(--success)'}}>{fmt(r.checkIn)}</td>
                <td style={{color:'var(--danger)'}}>{fmt(r.checkOut)}</td>
                <td className="fb">{r.hoursWorked?`${r.hoursWorked}h`:'—'}</td>
                <td>{sb(r.status)}</td>
              </tr>
            ))}</tbody>
          </table>}
        </div>
      </div>
      </>}

      {tab==='requests' && (
        <div className="card">
          <div className="ch" style={{flexWrap:'wrap',gap:8}}>
            <h3>Attendance Requests</h3>
            <select className="fc" style={{width:140}} value={arStatus} onChange={e=>setArStatus(e.target.value)}>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="">All</option>
            </select>
            <span className="badge b-in">{arList.length} requests</span>
          </div>
          <div className="tw">
            {arLoading ? <div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
            : arList.length===0 ? <div className="empty"><div className="empty-i">🕓</div><h4>No requests</h4></div>
            : <table>
                <thead><tr><th>Employee</th><th>Date</th><th>Check In</th><th>Check Out</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>{arList.map(r=>(
                  <tr key={r._id}>
                    <td><div className="fb tsm">{r.employee?.name}</div><div className="tc tsm">{r.employee?.employeeId}</div></td>
                    <td className="tsm">{new Date(r.date).toLocaleDateString()}</td>
                    <td>{r.checkIn || '—'}</td>
                    <td>{r.checkOut || '—'}</td>
                    <td className="tc tsm" style={{maxWidth:160,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.reason}</td>
                    <td>{arSb(r.status)}</td>
                    <td>{r.status==='pending' && <button className="btn btn-s btn-sm" onClick={()=>{setRm(r);setRd({status:'',reviewNote:''});}}>Review</button>}</td>
                  </tr>
                ))}</tbody>
              </table>}
          </div>
        </div>
      )}

      {rm && (
        <div className="ov" onClick={()=>setRm(null)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <div className="mh"><h3>Review Attendance Request</h3><button className="mc" onClick={()=>setRm(null)}><X size={18}/></button></div>
            <div className="al al-i">
              <strong>{rm.employee?.name}</strong> ({rm.employee?.employeeId}) — {new Date(rm.date).toLocaleDateString()}<br/>
              Check In: <strong>{rm.checkIn || '—'}</strong> &nbsp; Check Out: <strong>{rm.checkOut || '—'}</strong><br/>
              Reason: {rm.reason}
            </div>
            <div className="fg">
              <label>Decision</label>
              <div style={{display:'flex',gap:8}}>
                <button className={`btn btn-sm ${rd.status==='approved'?'btn-ok':'btn-s'}`} onClick={()=>setRd(f=>({...f,status:'approved'}))}><CheckCircle size={14}/> Approve</button>
                <button className={`btn btn-sm ${rd.status==='rejected'?'btn-x':'btn-s'}`} onClick={()=>setRd(f=>({...f,status:'rejected'}))}><XCircle size={14}/> Reject</button>
              </div>
            </div>
            <div className="fg"><label>Note (optional)</label><textarea className="fc" rows={2} value={rd.reviewNote} onChange={e=>setRd(f=>({...f,reviewNote:e.target.value}))} style={{resize:'vertical'}}/></div>
            <div className="mf"><button className="btn btn-s" onClick={()=>setRm(null)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={doReviewAr} disabled={!rd.status||rsub}>{rsub?<span className="sp"/>:'Submit'}</button></div>
          </div>
        </div>
      )}
      <br/>
      <div className="two-col mb6">
        <div className="card"><div className="ch"><h3>📊 Attendance Status</h3></div><div className="cb" style={{padding:10}}>{barData?<BarChart categories={barData.categories} series={barData.series}/>:<div className="empty"><p>No data</p></div>}</div></div>
        <div className="card"><div className="ch"><h3>🥧 Distribution</h3></div><div className="cb" style={{padding:10}}>{pieData?<PieChart data={pieData}/>:<div className="empty"><p>No data</p></div>}</div></div>
      </div>
    </div>
  );
}




export function AdminLeavesPage() {
  const [leaves, setLeaves] = useState([]);
  const [loading, setL]     = useState(true);
  const [status, setStatus] = useState('pending');
  const [rm, setRm]         = useState(null);
  const [rd, setRd]         = useState({ status:'', reviewNote:'' });
  const [rsub, setRS]       = useState(false);
  const [barData, setBD]    = useState(null);
  const [pieData, setPD]    = useState(null);
  const fetched = useRef(false);

  const load = async (force=false, st=status) => {
    if(!force&&fetched.current) return;
    fetched.current=true; setL(true);
    try {
      const [fR,aR]=await Promise.allSettled([allLeaves({status:st||undefined}),allLeaves()]);
      if(fR.status==='fulfilled')setLeaves(fR.value.data.data);
      if(aR.status==='fulfilled'){
        const all=aR.value.data.data;
        const m=new Array(12).fill(0); all.forEach(l=>m[new Date(l.startDate).getMonth()]++);
        const M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        setBD({categories:M,series:[{name:'Requests',data:m}]});
        const tm={}; all.forEach(l=>{tm[l.leaveType]=(tm[l.leaveType]||0)+1;});
        setPD(Object.entries(tm).map(([n,y])=>({name:n.charAt(0).toUpperCase()+n.slice(1),y})));
      }
    } catch { setLeaves([]); }
    setL(false);
  };
  useEffect(()=>{ load(); },[]); // eslint-disable-line react-hooks/exhaustive-deps

  const doReview = async ()=>{
    setRS(true);
    try{await reviewLeave(rm._id,rd);toast.success(`Leave ${rd.status}`);setRm(null);fetched.current=false;load(true,status);}
    catch(e){toast.error(e.response?.data?.message||'Failed');}
    setRS(false);
  };
  const sb=s=>{const m={pending:'b-wa',approved:'b-ok',rejected:'b-no',cancelled:'b-mu'};return<span className={`badge ${m[s]||'b-mu'}`}>{s}</span>;};

  return (
    <div className="fade-in">
      <div className="jb mb6"><div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Leave Requests</h2><p className="tc tsm">Review and manage employee leaves</p></div><span className="badge b-in">{leaves.length} records</span></div>
      <div className="two-col mb6">
        <div className="card"><div className="ch"><h3>📊 Requests by Month</h3></div><div className="cb" style={{padding:10}}>{barData?<BarChart categories={barData.categories} series={barData.series}/>:<div className="empty"><p>No data</p></div>}</div></div>
        <div className="card"><div className="ch"><h3>🥧 Leave Types</h3></div><div className="cb" style={{padding:10}}>{pieData?<PieChart data={pieData}/>:<div className="empty"><p>No data</p></div>}</div></div>
      </div>
      <div className="card">
        <div className="ch" style={{flexWrap:'wrap',gap:8}}>
          {['','pending','approved','rejected','cancelled'].map(s=>(
            <button key={s} className={`btn btn-sm ${status===s?'btn-p':'btn-s'}`} onClick={()=>{setStatus(s);fetched.current=false;load(true,s);}}>{s===''?'All':s.charAt(0).toUpperCase()+s.slice(1)}</button>
          ))}
        </div>
        <div className="tw">
          {loading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
          :leaves.length===0?<div className="empty"><div className="empty-i">📋</div><h4>No requests</h4></div>
          :<table><thead><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{leaves.map(l=>(
              <tr key={l._id}>
                <td><div className="fb tsm">{l.employee?.name}</div><div className="tc tsm">{l.employee?.department}</div></td>
                <td style={{textTransform:'capitalize'}}>{l.leaveType}</td>
                <td className="tsm">{new Date(l.startDate).toLocaleDateString()}</td>
                <td className="tsm">{new Date(l.endDate).toLocaleDateString()}</td>
                <td className="fb">{l.totalDays}d</td>
                <td className="tc tsm" style={{maxWidth:140,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{l.reason}</td>
                <td>{sb(l.status)}</td>
                <td>{l.status==='pending'&&<div style={{display:'flex',gap:5}}>
                  <button className="btn btn-ok btn-sm btn-ic" title="Approve" onClick={()=>{setRm(l);setRd({status:'approved',reviewNote:''});}}><CheckCircle size={13}/></button>
                  <button className="btn btn-x btn-sm btn-ic" title="Reject"  onClick={()=>{setRm(l);setRd({status:'rejected',reviewNote:''}); }}><XCircle size={13}/></button>
                </div>}</td>
              </tr>
            ))}</tbody>
          </table>}
        </div>
      </div>
      {rm&&<div className="ov" onClick={()=>setRm(null)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3 style={{color:rd.status==='approved'?'var(--success)':'var(--danger)'}}>{rd.status==='approved'?'✅ Approve':'❌ Reject'} Leave</h3><button className="mc" onClick={()=>setRm(null)}><X size={18}/></button></div>
        <div className="al al-i"><strong>{rm.employee?.name}</strong> — {rm.leaveType} · {rm.totalDays} day(s)</div>
        <div className="fg"><label>Note (optional)</label><textarea className="fc" rows={3} value={rd.reviewNote} onChange={e=>setRd(d=>({...d,reviewNote:e.target.value}))} style={{resize:'none'}}/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setRm(null)}>Cancel</button><button className={`btn ${rd.status==='approved'?'btn-ok':'btn-x'}`} onClick={doReview} disabled={rsub}>{rsub?<span className="sp"/>:`Confirm ${rd.status}`}</button></div>
      </div></div>}
    </div>
  );
}




const MOS=['January','February','March','April','May','June','July','August','September','October','November','December'];
const MSHT=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export function AdminPayrollPage({ initialTab }) {
  const [pays, setPays] = useState([]);
  const [emps, setEmps] = useState([]);
  const [stats, setStats]= useState(null);
  const [loading, setL]  = useState(true);
  const [showM, setShowM]= useState(false);
  const [subbing, setSub]= useState(false);
  const [fm, setFm]      = useState(new Date().getMonth()+1);
  const [fy, setFy]      = useState(new Date().getFullYear());
  const [barD, setBD]    = useState(null);
  const [pieD, setPD]    = useState(null);
  const [form, setForm]  = useState({employeeId:'',month:new Date().getMonth()+1,year:new Date().getFullYear(),allowances:{housing:0,transport:0,medical:0,other:0},deductions:{tax:0,insurance:0,loan:0,other:0},notes:''});
  const fetched = useRef(false);

  // ── Tab ──
  const [tab, setTab] = useState(initialTab || 'payroll');

  // ── Advance Salary ──
  const [advList, setAdvList]     = useState([]);
  const [advStatus, setAdvStatus] = useState('pending');
  const [advLoading, setAdvL]     = useState(false);
  const [advRm, setAdvRm]         = useState(null);
  const [advRd, setAdvRd]         = useState({ status:'', reviewNote:'' });
  const [advRsub, setAdvRS]       = useState(false);

  // ── Leave Encashment Requests ──
  const [encList, setEncList]     = useState([]);
  const [encStatus, setEncStatus] = useState('pending');
  const [encLoading, setEncL]     = useState(false);
  const [encRm, setEncRm]         = useState(null);
  const [encRd, setEncRd]         = useState({ status:'', reviewNote:'' });
  const [encRsub, setEncRS]       = useState(false);

  // ── Overtime ──
  const [otList, setOtList]       = useState([]);
  const [otStatus, setOtStatus]   = useState('pending');
  const [otLoading, setOtL]       = useState(false);
  const [otRm, setOtRm]           = useState(null);
  const [otRd, setOtRd]           = useState({ status:'', reviewNote:'' });
  const [otRsub, setOtRS]         = useState(false);

  // ── Reimbursement ──
  const [rbList, setRbList]       = useState([]);
  const [rbStatus, setRbStatus]   = useState('pending');
  const [rbLoading, setRbL]       = useState(false);
  const [rbRm, setRbRm]           = useState(null);
  const [rbRd, setRbRd]           = useState({ status:'', reviewNote:'' });
  const [rbRsub, setRbRS]         = useState(false);

  // ── Loan ──
  const [lnList, setLnList]       = useState([]);
  const [lnStatus, setLnStatus]   = useState('pending');
  const [lnLoading, setLnL]       = useState(false);
  const [lnRm, setLnRm]           = useState(null);
  const [lnRd, setLnRd]           = useState({ status:'', reviewNote:'', monthlyInstallment:'' });
  const [lnRsub, setLnRS]         = useState(false);
  const [lnPayM, setLnPayM]       = useState(null);  // record-payment modal
  const [lnPayAmt, setLnPayAmt]   = useState('');
  const [lnPayNote, setLnPayNote] = useState('');
  const [lnPaySub, setLnPaySub]   = useState(false);
  // Loan Adjustments
  const [adjList, setAdjList]     = useState([]);
  const [adjLoading, _setAdjL]    = useState(false); // eslint-disable-line no-unused-vars
  const [adjRm, setAdjRm]         = useState(null);
  const [adjRd, setAdjRd]         = useState({ status:'', reviewNote:'' });
  const [adjRsub, setAdjRS]       = useState(false);

  // ── PF Withdrawal ──
  const [pfList, setPfList]       = useState([]);
  const [pfStatus, setPfStatus]   = useState('pending');
  const [pfLoading, setPfL]       = useState(false);
  const [pfRm, setPfRm]           = useState(null);
  const [pfRd, setPfRd]           = useState({ status:'', reviewNote:'' });
  const [pfRsub, setPfRS]         = useState(false);

  // ── Loaders ──
  const loadAdvances   = async (st=advStatus) => { setAdvL(true); try { const r=await allAdvanceSalary({status:st||undefined}); setAdvList(r.data.data); } catch { setAdvList([]); } setAdvL(false); };
  const loadEncashment = async (st=encStatus) => { setEncL(true); try { const r=await allEncashmentRequests({status:st||undefined}); setEncList(r.data.data); } catch { setEncList([]); } setEncL(false); };
  const loadOvertime   = async (st=otStatus)  => { setOtL(true);  try { const r=await allOvertime({status:st||undefined});  setOtList(r.data.data);  } catch { setOtList([]);  } setOtL(false); };
  const loadReimb      = async (st=rbStatus)  => { setRbL(true);  try { const r=await allReimbursements({status:st||undefined}); setRbList(r.data.data); } catch { setRbList([]); } setRbL(false); };
  const loadLoans      = async (st=lnStatus)  => { setLnL(true);  try { const [lr,ar]=await Promise.all([allLoans({status:st||undefined}),allLoanAdjustments()]); setLnList(lr.data.data); setAdjList(ar.data.data); } catch { setLnList([]); } setLnL(false); };
  const loadPF         = async (st=pfStatus)  => { setPfL(true);  try { const r=await allPFWithdrawals({status:st||undefined}); setPfList(r.data.data); } catch { setPfList([]); } setPfL(false); };

  // ── Review / Pay helpers ──
  const doReviewAdv = async () => { setAdvRS(true); try { await reviewAdvanceSalary(advRm._id,advRd); toast.success(`Advance ${advRd.status}`); setAdvRm(null); loadAdvances(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } setAdvRS(false); };
  const payAdv      = async id  => { try { await payAdvanceSalary(id); toast.success('Marked paid!'); loadAdvances(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } };

  const doReviewEnc = async () => { setEncRS(true); try { await reviewEncashmentRequest(encRm._id,encRd); toast.success(`Request ${encRd.status}`); setEncRm(null); loadEncashment(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } setEncRS(false); };

  const doReviewOt  = async () => { setOtRS(true);  try { await reviewOvertime(otRm._id,otRd); toast.success(`Overtime ${otRd.status}`); setOtRm(null); loadOvertime(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } setOtRS(false); };
  const payOt       = async id  => { try { await payOvertime(id); toast.success('Overtime paid!'); loadOvertime(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } };

  const doReviewRb  = async () => { setRbRS(true);  try { await reviewReimbursement(rbRm._id,rbRd); toast.success(`Reimbursement ${rbRd.status}`); setRbRm(null); loadReimb(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } setRbRS(false); };
  const payRb       = async id  => { try { await payReimbursement(id); toast.success('Reimbursement paid!'); loadReimb(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } };

  const doReviewLn  = async () => { setLnRS(true);  try { const body={...lnRd}; if(lnRd.monthlyInstallment) body.monthlyInstallment=Number(lnRd.monthlyInstallment); await reviewLoan(lnRm._id,body); toast.success(`Loan ${lnRd.status}`); setLnRm(null); loadLoans(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } setLnRS(false); };
  const doDisburse  = async id  => { try { await disburseLoan(id); toast.success('Loan disbursed!'); loadLoans(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } };
  const doPayLoan   = async () => { setLnPaySub(true); try { await recordLoanPayment(lnPayM._id,{amount:Number(lnPayAmt),note:lnPayNote}); toast.success('Payment recorded!'); setLnPayM(null); setLnPayAmt(''); setLnPayNote(''); loadLoans(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } setLnPaySub(false); };

  const doReviewAdj = async () => { setAdjRS(true); try { await reviewLoanAdjustment(adjRm._id,adjRd); toast.success(`Adjustment ${adjRd.status}`); setAdjRm(null); loadLoans(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } setAdjRS(false); };

  const doReviewPF  = async () => { setPfRS(true);  try { await reviewPFWithdrawal(pfRm._id,pfRd); toast.success(`PF withdrawal ${pfRd.status}`); setPfRm(null); loadPF(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } setPfRS(false); };
  const payPF       = async id  => { try { await payPFWithdrawal(id); toast.success('PF withdrawal paid!'); loadPF(); } catch(e){ toast.error(e.response?.data?.message||'Failed'); } };

  // ── Badge ──
  const rSb = s => { const m={pending:'b-wa',approved:'b-in',rejected:'b-no',paid:'b-ok',active:'b-ok',completed:'b-mu'}; return <span className={`badge ${m[s]||'b-mu'}`}>{s}</span>; };

  // ── Main payroll load ──
  const load = async (force=false) => {
    if(!force&&fetched.current)return; fetched.current=true; setL(true);
    try {
      const [pR,eR,sR,aR]=await Promise.allSettled([allPayroll({month:fm,year:fy}),getEmps(),payrollStats(),allPayroll({year:fy})]);
      if(pR.status==='fulfilled')setPays(pR.value.data.data);
      if(eR.status==='fulfilled')setEmps(eR.value.data.data);
      if(sR.status==='fulfilled')setStats(sR.value.data.data);
      if(aR.status==='fulfilled'){
        const all=aR.value.data.data;
        const mn=new Array(12).fill(0); all.forEach(p=>{if(p.month>=1&&p.month<=12)mn[p.month-1]+=p.netSalary||0;});
        setBD({categories:MSHT,series:[{name:'Net (PKR)',data:mn}]});
        const st={paid:0,processed:0,draft:0}; all.forEach(p=>{if(st[p.status]!==undefined)st[p.status]++;});
        setPD([{name:'Paid',y:st.paid},{name:'Pending',y:st.processed},{name:'Draft',y:st.draft}].filter(d=>d.y>0));
      }
    } catch(e){console.error(e);}
    setL(false);
  };

  useEffect(()=>{ load(); },[]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{fetched.current=false;load(true);},[fm,fy]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{ loadAdvances(advStatus); },[advStatus]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{ if(tab==='encashment')  loadEncashment(encStatus); },[tab,encStatus]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{ if(tab==='overtime')    loadOvertime(otStatus);    },[tab,otStatus]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{ if(tab==='reimbursement') loadReimb(rbStatus);     },[tab,rbStatus]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{ if(tab==='loan')        loadLoans(lnStatus);       },[tab,lnStatus]);  // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{ if(tab==='pf')          loadPF(pfStatus);          },[tab,pfStatus]);  // eslint-disable-line react-hooks/exhaustive-deps

  const gen=async()=>{
    if(!form.employeeId){toast.error('Select employee');return;}
    setSub(true);
    try{await generatePayroll(form);toast.success('Generated!');setShowM(false);fetched.current=false;load(true);}
    catch(e){toast.error(e.response?.data?.message||'Failed');}
    setSub(false);
  };
  const pay=async id=>{try{await markPaid(id);toast.success('Marked paid!');fetched.current=false;load(true);}catch{toast.error('Failed');}};
  const sb=s=>{const m={draft:'b-mu',processed:'b-wa',paid:'b-ok'};return<span className={`badge ${m[s]}`}>{s}</span>;};
  const selEmp=emps.find(e=>e._id===form.employeeId);

  // ── Review modal (generic pattern, reused for simple review+pay tabs) ──
  const ReviewModal = ({ item, rd, setRd, onClose, onSubmit, submitting, title, infoRows }) => (
    <div className="ov" onClick={onClose}><div className="modal" onClick={e=>e.stopPropagation()}>
      <div className="mh"><h3>{title}</h3><button className="mc" onClick={onClose}><X size={18}/></button></div>
      <div className="al al-i" style={{marginBottom:10}}>{infoRows}</div>
      <div className="fg"><label>Decision</label>
        <div style={{display:'flex',gap:8}}>
          <button className={`btn btn-sm ${rd.status==='approved'?'btn-ok':'btn-s'}`} onClick={()=>setRd(f=>({...f,status:'approved'}))}><CheckCircle size={14}/> Approve</button>
          <button className={`btn btn-sm ${rd.status==='rejected'?'btn-x':'btn-s'}`} onClick={()=>setRd(f=>({...f,status:'rejected'}))}><XCircle size={14}/> Reject</button>
        </div>
      </div>
      <div className="fg"><label>Note (optional)</label><textarea className="fc" rows={2} value={rd.reviewNote} onChange={e=>setRd(f=>({...f,reviewNote:e.target.value}))} style={{resize:'vertical'}}/></div>
      <div className="mf"><button className="btn btn-s" onClick={onClose}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={onSubmit} disabled={!rd.status||submitting}>{submitting?<span className="sp"/>:'Submit'}</button></div>
    </div></div>
  );

  const TABS = [
    ['payroll','Payroll'], ['advance','Advance Salary'], ['encashment','Leave Encashment',],
    ['overtime','Overtime'], ['reimbursement','Reimbursement'], ['loan','Loan'], ['pf','PF Withdrawal']
  ];

  // ── Status filter component ──
  const StatusFilter = ({ value, onChange, statuses }) => (
    <select className="fc" style={{width:140}} value={value} onChange={e=>onChange(e.target.value)}>
      {statuses.map(([v,l])=><option key={v} value={v}>{l}</option>)}
      <option value="">All</option>
    </select>
  );

  return(
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Payroll Management</h2><p className="tc tsm">Generate payslips and review employee requests</p></div>
        {tab==='payroll'&&<button className="btn btn-p" style={{width:'auto'}} onClick={()=>setShowM(true)}><Plus size={15}/> Generate</button>}
      </div>

      {/* ── Tab Bar ── */}
      <div style={{display:'flex',gap:6,flexWrap:'wrap',marginBottom:14}}>
        {TABS.map(([k,l])=><button key={k} className={`btn btn-sm ${tab===k?'btn-p':'btn-s'}`} onClick={()=>setTab(k)}>{l}</button>)}
      </div>

      {/* ══ PAYROLL TAB ══ */}
      {tab==='payroll' && <>
        {stats&&<div className="sg" style={{marginBottom:18}}>
          <div className="sc"><div className="si si-g"><Check size={20}/></div><div><div className="sv">{stats.paid}</div><div className="sl">Paid This Month</div></div></div>
          <div className="sc"><div className="si si-a"><DollarSign size={20}/></div><div><div className="sv">{stats.pending}</div><div className="sl">Pending</div></div></div>
          <div className="sc"><div className="si si-r"><DollarSign size={20}/></div><div><div className="sv">PKR {stats.totalPaid?.toLocaleString()}</div><div className="sl">Total Paid</div></div></div>
        </div>}
        <div className="card">
          <div className="ch" style={{flexWrap:'wrap',gap:8}}>
            <select className="fc" style={{width:145}} value={fm} onChange={e=>setFm(Number(e.target.value))}>{MOS.map((m,i)=><option key={i} value={i+1}>{m}</option>)}</select>
            <select className="fc" style={{width:90}} value={fy} onChange={e=>setFy(Number(e.target.value))}>{[2024,2025,2026].map(y=><option key={y}>{y}</option>)}</select>
            <span className="badge b-in">{pays.length} records</span>
          </div>
          <div className="tw">
            {loading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
            :pays.length===0?<div className="empty"><div className="empty-i">💰</div><h4>No payroll for this period</h4></div>
            :<table><thead><tr><th>Employee</th><th>Period</th><th>Basic</th><th>Allowances</th><th>Deductions</th><th>Net</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{pays.map(p=>(
                <tr key={p._id}>
                  <td><div className="fb tsm">{p.employee?.name}</div><div className="tc tsm">{p.employee?.employeeId}</div></td>
                  <td className="tsm">{MOS[p.month-1]} {p.year}</td>
                  <td>PKR {p.basicSalary?.toLocaleString()}</td>
                  <td style={{color:'var(--success)'}}>+PKR {p.totalAllowances?.toLocaleString()}</td>
                  <td style={{color:'var(--danger)'}}>-PKR {p.totalDeductions?.toLocaleString()}</td>
                  <td className="fb">PKR {p.netSalary?.toLocaleString()}</td>
                  <td>{sb(p.status)}</td>
                  <td>{p.status==='processed'&&<button className="btn btn-ok btn-sm" onClick={()=>pay(p._id)}><Check size={12}/> Pay</button>}{p.status==='paid'&&<span className="ts tsm fb">✓ Paid</span>}</td>
                </tr>
              ))}</tbody>
            </table>}
          </div>
        </div>
        <div className="two-col mb6" style={{marginTop:18}}>
          <div className="card"><div className="ch"><h3>📊 Monthly Net Salary</h3></div><div className="cb" style={{padding:10}}>{barD?<BarChart categories={barD.categories} series={barD.series}/>:<div className="empty"><p>No data</p></div>}</div></div>
          <div className="card"><div className="ch"><h3>🥧 Payment Status</h3></div><div className="cb" style={{padding:10}}>{pieD?<PieChart data={pieD}/>:<div className="empty"><p>No data</p></div>}</div></div>
        </div>
      </>}

      {/* ══ ADVANCE SALARY TAB ══ */}
      {tab==='advance' && (
        <div className="card">
          <div className="ch" style={{flexWrap:'wrap',gap:8}}>
            <h3>Advance Salary Requests</h3>
            <StatusFilter value={advStatus} onChange={setAdvStatus} statuses={[['pending','Pending'],['approved','Approved'],['paid','Paid'],['rejected','Rejected']]}/>
            <span className="badge b-in">{advList.length}</span>
          </div>
          <div className="tw">
            {advLoading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
            :advList.length===0?<div className="empty"><div className="empty-i">💸</div><h4>No requests</h4></div>
            :<table><thead><tr><th>Employee</th><th>Amount</th><th>Reason</th><th>Status</th><th>Requested</th><th>Action</th></tr></thead>
              <tbody>{advList.map(a=>(
                <tr key={a._id}>
                  <td><div className="fb tsm">{a.employee?.name}</div><div className="tc tsm">{a.employee?.employeeId}</div></td>
                  <td className="fb">PKR {a.amount?.toLocaleString()}</td>
                  <td className="tc tsm" style={{maxWidth:160,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{a.reason}</td>
                  <td>{rSb(a.status)}</td>
                  <td className="tsm">{new Date(a.createdAt).toLocaleDateString()}</td>
                  <td>
                    {a.status==='pending'&&<button className="btn btn-s btn-sm" onClick={()=>{setAdvRm(a);setAdvRd({status:'',reviewNote:''});}}>Review</button>}
                    {a.status==='approved'&&<button className="btn btn-ok btn-sm" onClick={()=>payAdv(a._id)}><Check size={12}/> Pay</button>}
                    {a.status==='paid'&&<span className="ts tsm fb">✓ Paid</span>}
                  </td>
                </tr>
              ))}</tbody>
            </table>}
          </div>
        </div>
      )}

      {/* ══ LEAVE ENCASHMENT REQUESTS TAB ══ */}
      {tab==='encashment' && (
        <div className="card">
          <div className="ch" style={{flexWrap:'wrap',gap:8}}>
            <h3>Leave Encashment Requests</h3>
            <StatusFilter value={encStatus} onChange={setEncStatus} statuses={[['pending','Pending'],['approved','Approved'],['rejected','Rejected']]}/>
            <span className="badge b-in">{encList.length}</span>
          </div>
          <div className="al al-i" style={{margin:'10px 14px',fontSize:'0.8rem'}}>On approval, leave balance is deducted and an Expense record is auto-created at daily rate = Salary / 30.</div>
          <div className="tw">
            {encLoading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
            :encList.length===0?<div className="empty"><div className="empty-i">💵</div><h4>No encashment requests</h4></div>
            :<table><thead><tr><th>Employee</th><th>Leave Categories</th><th>Reason</th><th>Status</th><th>Requested</th><th>Action</th></tr></thead>
              <tbody>{encList.map(r=>(
                <tr key={r._id}>
                  <td><div className="fb tsm">{r.employee?.name}</div><div className="tc tsm">{r.employee?.employeeId}</div></td>
                  <td className="tsm">{r.items?.map(i=>`${i.leaveDays}d ${i.leaveType}`).join(', ')}</td>
                  <td className="tc tsm" style={{maxWidth:150,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.reason}</td>
                  <td>{rSb(r.status)}</td>
                  <td className="tsm">{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td>{r.status==='pending'&&<button className="btn btn-s btn-sm" onClick={()=>{setEncRm(r);setEncRd({status:'',reviewNote:''});}}>Review</button>}{r.status==='approved'&&<span className="ts tsm fb">✓ Processed</span>}</td>
                </tr>
              ))}</tbody>
            </table>}
          </div>
        </div>
      )}

      {/* ══ OVERTIME TAB ══ */}
      {tab==='overtime' && (
        <div className="card">
          <div className="ch" style={{flexWrap:'wrap',gap:8}}>
            <h3>Overtime Requests</h3>
            <StatusFilter value={otStatus} onChange={setOtStatus} statuses={[['pending','Pending'],['approved','Approved'],['paid','Paid'],['rejected','Rejected']]}/>
            <span className="badge b-in">{otList.length}</span>
          </div>
          <div className="tw">
            {otLoading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
            :otList.length===0?<div className="empty"><div className="empty-i">⏰</div><h4>No overtime requests</h4></div>
            :<table><thead><tr><th>Employee</th><th>Date</th><th>Hours</th><th>Rate/hr</th><th>Amount</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{otList.map(r=>(
                <tr key={r._id}>
                  <td><div className="fb tsm">{r.employee?.name}</div><div className="tc tsm">{r.employee?.employeeId}</div></td>
                  <td className="tsm">{new Date(r.date).toLocaleDateString()}</td>
                  <td className="fb">{r.hours}h</td>
                  <td className="tsm">{r.ratePerHour?`PKR ${r.ratePerHour.toLocaleString()}`:'—'}</td>
                  <td className="ts fb">{r.amount?`PKR ${r.amount.toLocaleString()}`:'—'}</td>
                  <td className="tc tsm" style={{maxWidth:140,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.reason}</td>
                  <td>{rSb(r.status)}</td>
                  <td>
                    {r.status==='pending'&&<button className="btn btn-s btn-sm" onClick={()=>{setOtRm(r);setOtRd({status:'',reviewNote:''});}}>Review</button>}
                    {r.status==='approved'&&<button className="btn btn-ok btn-sm" onClick={()=>payOt(r._id)}><Check size={12}/> Pay</button>}
                    {r.status==='paid'&&<span className="ts tsm fb">✓ Paid</span>}
                  </td>
                </tr>
              ))}</tbody>
            </table>}
          </div>
        </div>
      )}

      {/* ══ REIMBURSEMENT TAB ══ */}
      {tab==='reimbursement' && (
        <div className="card">
          <div className="ch" style={{flexWrap:'wrap',gap:8}}>
            <h3>Reimbursement Requests</h3>
            <StatusFilter value={rbStatus} onChange={setRbStatus} statuses={[['pending','Pending'],['approved','Approved'],['paid','Paid'],['rejected','Rejected']]}/>
            <span className="badge b-in">{rbList.length}</span>
          </div>
          <div className="tw">
            {rbLoading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
            :rbList.length===0?<div className="empty"><div className="empty-i">🧾</div><h4>No reimbursement requests</h4></div>
            :<table><thead><tr><th>Employee</th><th>Category</th><th>Amount</th><th>Expense Date</th><th>Description</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{rbList.map(r=>(
                <tr key={r._id}>
                  <td><div className="fb tsm">{r.employee?.name}</div><div className="tc tsm">{r.employee?.employeeId}</div></td>
                  <td><span className="badge b-in" style={{textTransform:'capitalize'}}>{r.category}</span></td>
                  <td className="ts fb">PKR {r.amount?.toLocaleString()}</td>
                  <td className="tsm">{new Date(r.expenseDate).toLocaleDateString()}</td>
                  <td className="tc tsm" style={{maxWidth:150,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.description}</td>
                  <td>{rSb(r.status)}</td>
                  <td>
                    {r.status==='pending'&&<button className="btn btn-s btn-sm" onClick={()=>{setRbRm(r);setRbRd({status:'',reviewNote:''});}}>Review</button>}
                    {r.status==='approved'&&<button className="btn btn-ok btn-sm" onClick={()=>payRb(r._id)}><Check size={12}/> Pay</button>}
                    {r.status==='paid'&&<span className="ts tsm fb">✓ Paid</span>}
                  </td>
                </tr>
              ))}</tbody>
            </table>}
          </div>
        </div>
      )}

      {/* ══ LOAN TAB ══ */}
      {tab==='loan' && (<>
        <div className="card mb6">
          <div className="ch" style={{flexWrap:'wrap',gap:8}}>
            <h3>Loan Requests</h3>
            <StatusFilter value={lnStatus} onChange={setLnStatus} statuses={[['pending','Pending'],['approved','Approved'],['active','Active'],['completed','Completed'],['rejected','Rejected']]}/>
            <span className="badge b-in">{lnList.length}</span>
          </div>
          <div className="tw">
            {lnLoading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
            :lnList.length===0?<div className="empty"><div className="empty-i">🏦</div><h4>No loan requests</h4></div>
            :<table><thead><tr><th>Employee</th><th>Amount</th><th>Tenure</th><th>Instalment</th><th>Outstanding</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{lnList.map(r=>(
                <tr key={r._id}>
                  <td><div className="fb tsm">{r.employee?.name}</div><div className="tc tsm">{r.employee?.employeeId}</div></td>
                  <td className="fb">PKR {r.amount?.toLocaleString()}</td>
                  <td className="tsm">{r.tenureMonths} mo</td>
                  <td className="tsm">{r.monthlyInstallment?`PKR ${r.monthlyInstallment.toLocaleString()}`:'—'}</td>
                  <td className="tsm">{r.outstandingBalance!=null?`PKR ${r.outstandingBalance.toLocaleString()}`:'—'}</td>
                  <td>{rSb(r.status)}</td>
                  <td style={{display:'flex',gap:4,flexWrap:'wrap'}}>
                    {r.status==='pending'&&<button className="btn btn-s btn-sm" onClick={()=>{setLnRm(r);setLnRd({status:'',reviewNote:'',monthlyInstallment:''});}}>Review</button>}
                    {r.status==='approved'&&<button className="btn btn-ok btn-sm" onClick={()=>doDisburse(r._id)}><Check size={12}/> Disburse</button>}
                    {r.status==='active'&&<button className="btn btn-p btn-sm" style={{width:'auto'}} onClick={()=>{setLnPayM(r);setLnPayAmt('');setLnPayNote('');}}>Record Payment</button>}
                    {r.status==='completed'&&<span className="ts tsm fb">✓ Completed</span>}
                  </td>
                </tr>
              ))}</tbody>
            </table>}
          </div>
        </div>
        <div className="card">
          <div className="ch"><h3>Instalment Adjustment Requests</h3><span className="badge b-in">{adjList.length}</span></div>
          <div className="tw">
            {adjLoading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
            :adjList.length===0?<div className="empty"><div className="empty-i">🔄</div><h4>No adjustment requests</h4></div>
            :<table><thead><tr><th>Employee</th><th>Current</th><th>Requested</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>{adjList.map(r=>(
                <tr key={r._id}>
                  <td><div className="fb tsm">{r.employee?.name}</div><div className="tc tsm">{r.employee?.employeeId}</div></td>
                  <td className="tsm">PKR {r.currentInstallment?.toLocaleString()}</td>
                  <td className="fb ts">PKR {r.requestedInstallment?.toLocaleString()}</td>
                  <td className="tc tsm" style={{maxWidth:150,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.reason}</td>
                  <td>{rSb(r.status)}</td>
                  <td>{r.status==='pending'&&<button className="btn btn-s btn-sm" onClick={()=>{setAdjRm(r);setAdjRd({status:'',reviewNote:''});}}>Review</button>}{r.status==='approved'&&<span className="ts tsm fb">✓ Applied</span>}</td>
                </tr>
              ))}</tbody>
            </table>}
          </div>
        </div>
      </>)}

      {/* ══ PF WITHDRAWAL TAB ══ */}
      {tab==='pf' && (
        <div className="card">
          <div className="ch" style={{flexWrap:'wrap',gap:8}}>
            <h3>PF Withdrawal Requests</h3>
            <StatusFilter value={pfStatus} onChange={setPfStatus} statuses={[['pending','Pending'],['approved','Approved'],['paid','Paid'],['rejected','Rejected']]}/>
            <span className="badge b-in">{pfList.length}</span>
          </div>
          <div className="tw">
            {pfLoading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
            :pfList.length===0?<div className="empty"><div className="empty-i">🏧</div><h4>No PF withdrawal requests</h4></div>
            :<table><thead><tr><th>Employee</th><th>Amount</th><th>Reason</th><th>Status</th><th>Requested</th><th>Action</th></tr></thead>
              <tbody>{pfList.map(r=>(
                <tr key={r._id}>
                  <td><div className="fb tsm">{r.employee?.name}</div><div className="tc tsm">{r.employee?.employeeId}</div></td>
                  <td className="ts fb">PKR {r.amount?.toLocaleString()}</td>
                  <td className="tc tsm" style={{maxWidth:160,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{r.reason}</td>
                  <td>{rSb(r.status)}</td>
                  <td className="tsm">{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td>
                    {r.status==='pending'&&<button className="btn btn-s btn-sm" onClick={()=>{setPfRm(r);setPfRd({status:'',reviewNote:''});}}>Review</button>}
                    {r.status==='approved'&&<button className="btn btn-ok btn-sm" onClick={()=>payPF(r._id)}><Check size={12}/> Pay</button>}
                    {r.status==='paid'&&<span className="ts tsm fb">✓ Paid</span>}
                  </td>
                </tr>
              ))}</tbody>
            </table>}
          </div>
        </div>
      )}

      {/* ══ GENERATE PAYSLIP MODAL ══ */}
      {showM&&<div className="ov" onClick={()=>setShowM(false)}><div className="modal" style={{maxWidth:560}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Generate Payslip</h3><button className="mc" onClick={()=>setShowM(false)}><X size={18}/></button></div>
        <div className="fr">
          <div className="fg"><label>Employee *</label><select className="fc" value={form.employeeId} onChange={e=>setForm(f=>({...f,employeeId:e.target.value}))}><option value="">Select...</option>{emps.filter(e=>e.isActive).map(e=><option key={e._id} value={e._id}>{e.name} ({e.employeeId})</option>)}</select></div>
          <div className="fg"><label>Period</label><div style={{display:'flex',gap:6}}><select className="fc" value={form.month} onChange={e=>setForm(f=>({...f,month:Number(e.target.value)}))}>{MOS.map((m,i)=><option key={i} value={i+1}>{m}</option>)}</select><select className="fc" style={{width:80}} value={form.year} onChange={e=>setForm(f=>({...f,year:Number(e.target.value)}))}>{[2024,2025,2026].map(y=><option key={y}>{y}</option>)}</select></div></div>
        </div>
        {selEmp&&<div className="al al-i">Base Salary: <strong>PKR {selEmp.salary?.toLocaleString()||0}</strong></div>}
        <p style={{fontSize:'.75rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.5px',color:'var(--muted)',margin:'4px 0 8px'}}>Allowances (PKR)</p>
        <div className="fr">{['housing','transport','medical','other'].map(k=><div className="fg" key={k}><label>{k.charAt(0).toUpperCase()+k.slice(1)}</label><input className="fc" type="number" min="0" value={form.allowances[k]} onChange={e=>setForm(f=>({...f,allowances:{...f.allowances,[k]:Number(e.target.value)}}))}/></div>)}</div>
        <p style={{fontSize:'.75rem',fontWeight:700,textTransform:'uppercase',letterSpacing:'.5px',color:'var(--muted)',margin:'4px 0 8px'}}>Deductions (PKR)</p>
        <div className="fr">{['tax','insurance','loan','other'].map(k=><div className="fg" key={k}><label>{k.charAt(0).toUpperCase()+k.slice(1)}</label><input className="fc" type="number" min="0" value={form.deductions[k]} onChange={e=>setForm(f=>({...f,deductions:{...f.deductions,[k]:Number(e.target.value)}}))}/></div>)}</div>
        <div className="fg"><label>Notes</label><input className="fc" value={form.notes} onChange={e=>setForm(f=>({...f,notes:e.target.value}))} placeholder="Optional..."/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setShowM(false)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={gen} disabled={subbing}>{subbing?<span className="sp"/>:'Generate'}</button></div>
      </div></div>}

      {/* ══ REVIEW MODALS ══ */}
      {advRm&&<ReviewModal title="Review Advance Salary" item={advRm} rd={advRd} setRd={setAdvRd} onClose={()=>setAdvRm(null)} onSubmit={doReviewAdv} submitting={advRsub}
        infoRows={<><strong>{advRm.employee?.name}</strong> ({advRm.employee?.employeeId})<br/>Amount: <strong>PKR {advRm.amount?.toLocaleString()}</strong><br/>Reason: {advRm.reason}</>}/>}

      {encRm&&<ReviewModal title="Review Encashment Request" item={encRm} rd={encRd} setRd={setEncRd} onClose={()=>setEncRm(null)} onSubmit={doReviewEnc} submitting={encRsub}
        infoRows={<><strong>{encRm.employee?.name}</strong><br/>Categories: {encRm.items?.map(i=>`${i.leaveDays}d ${i.leaveType}`).join(', ')}<br/>Reason: {encRm.reason}<br/><span className="tsm tc">Amount auto-calculated on approval at Salary / 30 / day.</span></>}/>}

      {otRm&&<ReviewModal title="Review Overtime Request" item={otRm} rd={otRd} setRd={setOtRd} onClose={()=>setOtRm(null)} onSubmit={doReviewOt} submitting={otRsub}
        infoRows={<><strong>{otRm.employee?.name}</strong><br/>Date: {new Date(otRm.date).toLocaleDateString()} — Hours: <strong>{otRm.hours}h</strong><br/>Reason: {otRm.reason}<br/><span className="tsm tc">Rate: PKR {otRm.ratePerHour?.toLocaleString()||'calculated at Salary/26/8'}/hr → Est. PKR {otRm.amount?.toLocaleString()}</span></>}/>}

      {rbRm&&<ReviewModal title="Review Reimbursement" item={rbRm} rd={rbRd} setRd={setRbRd} onClose={()=>setRbRm(null)} onSubmit={doReviewRb} submitting={rbRsub}
        infoRows={<><strong>{rbRm.employee?.name}</strong><br/>Category: {rbRm.category} — Amount: <strong>PKR {rbRm.amount?.toLocaleString()}</strong><br/>Date: {new Date(rbRm.expenseDate).toLocaleDateString()}<br/>Description: {rbRm.description}</>}/>}

      {lnRm&&<div className="ov" onClick={()=>setLnRm(null)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Review Loan Request</h3><button className="mc" onClick={()=>setLnRm(null)}><X size={18}/></button></div>
        <div className="al al-i" style={{marginBottom:10}}><strong>{lnRm.employee?.name}</strong><br/>Amount: <strong>PKR {lnRm.amount?.toLocaleString()}</strong> — Tenure: {lnRm.tenureMonths} months<br/>Requested instalment: PKR {lnRm.monthlyInstallment?.toLocaleString()}<br/>Reason: {lnRm.reason}</div>
        <div className="fg"><label>Override Monthly Instalment (optional)</label><input className="fc" type="number" min="1" placeholder={`Default: PKR ${Math.ceil(lnRm.amount/lnRm.tenureMonths).toLocaleString()}`} value={lnRd.monthlyInstallment} onChange={e=>setLnRd(f=>({...f,monthlyInstallment:e.target.value}))}/></div>
        <div className="fg"><label>Decision</label>
          <div style={{display:'flex',gap:8}}>
            <button className={`btn btn-sm ${lnRd.status==='approved'?'btn-ok':'btn-s'}`} onClick={()=>setLnRd(f=>({...f,status:'approved'}))}><CheckCircle size={14}/> Approve</button>
            <button className={`btn btn-sm ${lnRd.status==='rejected'?'btn-x':'btn-s'}`} onClick={()=>setLnRd(f=>({...f,status:'rejected'}))}><XCircle size={14}/> Reject</button>
          </div>
        </div>
        <div className="fg"><label>Note (optional)</label><textarea className="fc" rows={2} value={lnRd.reviewNote} onChange={e=>setLnRd(f=>({...f,reviewNote:e.target.value}))} style={{resize:'vertical'}}/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setLnRm(null)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={doReviewLn} disabled={!lnRd.status||lnRsub}>{lnRsub?<span className="sp"/>:'Submit'}</button></div>
      </div></div>}

      {lnPayM&&<div className="ov" onClick={()=>setLnPayM(null)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Record Loan Payment</h3><button className="mc" onClick={()=>setLnPayM(null)}><X size={18}/></button></div>
        <div className="al al-i" style={{marginBottom:10}}><strong>{lnPayM.employee?.name}</strong><br/>Outstanding: <strong>PKR {lnPayM.outstandingBalance?.toLocaleString()}</strong> — Monthly instalment: PKR {lnPayM.monthlyInstallment?.toLocaleString()}</div>
        <div className="fg"><label>Payment Amount (PKR)</label><input className="fc" type="number" min="1" max={lnPayM.outstandingBalance} placeholder={`Default: PKR ${lnPayM.monthlyInstallment?.toLocaleString()}`} value={lnPayAmt} onChange={e=>setLnPayAmt(e.target.value)}/></div>
        <div className="fg"><label>Note (optional)</label><input className="fc" value={lnPayNote} onChange={e=>setLnPayNote(e.target.value)} placeholder="e.g. deducted from June payroll"/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setLnPayM(null)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={doPayLoan} disabled={!lnPayAmt||lnPaySub}>{lnPaySub?<span className="sp"/>:'Record'}</button></div>
      </div></div>}

      {adjRm&&<ReviewModal title="Review Instalment Adjustment" item={adjRm} rd={adjRd} setRd={setAdjRd} onClose={()=>setAdjRm(null)} onSubmit={doReviewAdj} submitting={adjRsub}
        infoRows={<><strong>{adjRm.employee?.name}</strong><br/>Current instalment: PKR {adjRm.currentInstallment?.toLocaleString()}<br/>Requested: <strong>PKR {adjRm.requestedInstallment?.toLocaleString()}</strong><br/>Reason: {adjRm.reason}</>}/>}

      {pfRm&&<ReviewModal title="Review PF Withdrawal" item={pfRm} rd={pfRd} setRd={setPfRd} onClose={()=>setPfRm(null)} onSubmit={doReviewPF} submitting={pfRsub}
        infoRows={<><strong>{pfRm.employee?.name}</strong><br/>Amount: <strong>PKR {pfRm.amount?.toLocaleString()}</strong><br/>Reason: {pfRm.reason}</>}/>}
    </div>
  );
}




export function ManageAdminsPage() {
  const { user } = useAuth();
  const [admins, setAdmins] = useState([]);
  const [loading, setL]     = useState(true);
  const [showM, setShowM]   = useState(false);
  const [showPw, setSPw]    = useState(false);
  const [sub, setSub]       = useState(false);
  const [err, setErr]       = useState('');
  const [form, setForm]     = useState({ name:'', email:'', password:'', role:'admin', phone:'' });
  const fetched = useRef(false);

  const load = async (force=false) => {
    if(!force&&fetched.current)return; fetched.current=true; setL(true);
    try { const r=await getAdmins(); setAdmins(r.data.data); } catch { toast.error('Failed'); }
    setL(false);
  };
  useEffect(()=>{ load(); },[]); // eslint-disable-line react-hooks/exhaustive-deps

  const create = async () => {
    if(!form.name||!form.email||!form.password){setErr('All fields required');return;} setErr(''); setSub(true);
    try { const r=await createAdmin(form); toast.success(r.data.message); setShowM(false); setForm({name:'',email:'',password:'',role:'admin',phone:''}); fetched.current=false; load(true); }
    catch(e){setErr(e.response?.data?.message||'Failed');}
    setSub(false);
  };
  const tog = async id => { try{const r=await toggleAdmin(id);toast.success(r.data.message);fetched.current=false;load(true);}catch(e){toast.error(e.response?.data?.message||'Failed');} };
  const rb=r=>{const m={super_admin:'b-wa',admin:'b-in',hr_head:'b-ok'};const l={super_admin:'Super Admin',admin:'Admin',hr_head:'HR Head'};return<span className={`badge ${m[r]||'b-mu'}`}>{l[r]||r}</span>;};

  return(
    <div className="fade-in">
      <div className="jb mb6"><div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Manage Admins</h2><p className="tc tsm">Privileged accounts</p></div><button className="btn btn-p" style={{width:'auto'}} onClick={()=>{setShowM(true);setErr('');}}><Plus size={15}/> Add Admin</button></div>
      <div className="card">
        <div className="tw">
          {loading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
          :<table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Last Login</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>{admins.map(a=>(
              <tr key={a._id}>
                <td className="fb tsm">{a.name}</td>
                <td className="tc tsm">{a.email}</td>
                <td>{rb(a.role)}</td>
                <td className="tc tsm">{a.lastLogin?new Date(a.lastLogin).toLocaleDateString():'Never'}</td>
                <td><span className={`badge ${a.isActive?'b-ok':'b-no'}`}>{a.isActive?'Active':'Inactive'}</span></td>
                <td>{a._id!==user?._id&&a.role!=='super_admin'?<button className={`btn btn-sm btn-ic ${a.isActive?'btn-x':'btn-ok'}`} onClick={()=>tog(a._id)}>{a.isActive?<UserX size={13}/>:<UserCheck size={13}/>}</button>:<span className="tc tsm">{a._id===user?._id?'You':'—'}</span>}</td>
              </tr>
            ))}</tbody>
          </table>}
        </div>
      </div>
      {showM&&<div className="ov" onClick={()=>setShowM(false)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Create Admin Account</h3><button className="mc" onClick={()=>setShowM(false)}><X size={18}/></button></div>
        {err&&<div className="al al-e">⚠ {err}</div>}
        <div className="fg"><label>Full Name *</label><input className="fc" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="John Smith"/></div>
        <div className="fg"><label>Email *</label><input className="fc" type="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} placeholder="admin@company.com"/></div>
        <div className="fg"><label>Role</label><div style={{display:'flex',gap:8}}>{[{v:'admin',l:'Admin'},{v:'hr_head',l:'HR Head'}].map(r=><button key={r.v} type="button" className={`btn btn-sm ${form.role===r.v?'btn-p':'btn-s'}`} style={{flex:1}} onClick={()=>setForm(f=>({...f,role:r.v}))}>{r.l}</button>)}</div></div>
        <div className="fg"><label>Password *</label><div style={{position:'relative'}}><input className="fc" type={showPw?'text':'password'} value={form.password} onChange={e=>setForm(f=>({...f,password:e.target.value}))} placeholder="Min 8 chars with symbols" style={{paddingRight:40}}/><button type="button" onClick={()=>setSPw(!showPw)} style={{position:'absolute',right:10,top:'50%',transform:'translateY(-50%)',background:'none',border:'none',color:'var(--muted)',cursor:'pointer'}}>{showPw?<EyeOff size={16}/>:<Eye size={16}/>}</button></div><p className="tc tsm mt4">8+ chars, uppercase, lowercase, number & symbol</p></div>
        <div className="fg"><label>Phone</label><input className="fc" value={form.phone} onChange={e=>setForm(f=>({...f,phone:e.target.value}))} placeholder="+92300..."/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setShowM(false)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={create} disabled={sub}>{sub?<span className="sp"/>:'Create'}</button></div>
      </div></div>}
    </div>
  );
}




const CATS=['holiday','policy','hr','general','training'];

export function AnnouncementsPage({ isAdmin }) {
  const [data, setData]   = useState([]);
  const [loading, setL]   = useState(true);
  const [showM, setShowM] = useState(false);
  const [sub, setSub]     = useState(false);
  const [form, setForm]   = useState({ title:'', message:'', category:'general', priority:'medium', target:'All' });
  const fetched = useRef(false);
  const { refresh: refreshCounts } = usePendingCounts();

  const load = async (force=false) => {
    if(!force&&fetched.current)return; fetched.current=true; setL(true);
    try { const r=await getAnnouncements(); setData(r.data.data); } catch { setData([]); }
    setL(false);
  };
  useEffect(()=>{
    load();
    // Employee viewing announcements clears the unread badge
    if (!isAdmin) { markAnnouncementsSeen(); refreshCounts(); }
  },[]); // eslint-disable-line react-hooks/exhaustive-deps

  const post = async () => {
    if(!form.title||!form.message){toast.error('Title and message required');return;} setSub(true);
    try{await postAnnouncement(form);toast.success('Posted!');setShowM(false);setForm({title:'',message:'',category:'general',priority:'medium',target:'All'});fetched.current=false;load(true);}
    catch(e){toast.error(e.response?.data?.message||'Failed');}
    setSub(false);
  };
  const del = async id => {
    if(!window.confirm('Delete announcement?'))return;
    try{await deleteAnnouncement(id);toast.success('Deleted');fetched.current=false;load(true);}catch{toast.error('Failed');}
  };
  const pb=p=>p==='high'?'b-no':p==='medium'?'b-wa':'b-mu';
  const catColors={'holiday':'b-ok','policy':'b-in','hr':'b-wa','general':'b-mu','training':'b-in'};

  return(
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Announcements</h2><p className="tc tsm">{isAdmin?'Post company-wide announcements':'Company announcements'}</p></div>
        {isAdmin&&<button className="btn btn-p" style={{width:'auto'}} onClick={()=>setShowM(true)}><Plus size={15}/> Post</button>}
      </div>
      <div className="card">
        {loading?<div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
        :data.length===0?<div className="empty"><div className="empty-i">📢</div><h4>No announcements yet</h4></div>
        :<div>{data.map(a=>(
          <div key={a._id} className="ann-item">
            <div className="ann-icon"><Bell size={17}/></div>
            <div style={{flex:1}}>
              <div className="ann-title">{a.title}</div>
              <div className="ann-msg">{a.message}</div>
              <div style={{display:'flex',gap:7,flexWrap:'wrap'}}>
                <span className={`badge ${catColors[a.category]||'b-mu'}`} style={{textTransform:'capitalize'}}>{a.category}</span>
                <span className="badge b-mu">{a.target}</span>
                <span className={`badge ${pb(a.priority)}`}>{a.priority}</span>
                <span className="tc tsm">by {a.createdBy?.name||'Admin'}</span>
              </div>
            </div>
            <div style={{display:'flex',flexDirection:'column',alignItems:'flex-end',gap:6,flexShrink:0}}>
              <span className="tc tsm">{new Date(a.createdAt).toLocaleDateString()}</span>
              {isAdmin&&<button className="btn btn-x btn-sm btn-ic" onClick={()=>del(a._id)}><Trash2 size={13}/></button>}
            </div>
          </div>
        ))}</div>}
      </div>
      {showM&&<div className="ov" onClick={()=>setShowM(false)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Post Announcement</h3><button className="mc" onClick={()=>setShowM(false)}><X size={18}/></button></div>
        <div className="fg"><label>Title *</label><input className="fc" value={form.title} onChange={e=>setForm(f=>({...f,title:e.target.value}))} placeholder="Announcement title"/></div>
        <div className="fg"><label>Message *</label><textarea className="fc" rows={3} value={form.message} onChange={e=>setForm(f=>({...f,message:e.target.value}))} style={{resize:'none'}}/></div>
        <div className="fr">
          <div className="fg"><label>Category</label><select className="fc" value={form.category} onChange={e=>setForm(f=>({...f,category:e.target.value}))}>{CATS.map(c=><option key={c} value={c}>{c.charAt(0).toUpperCase()+c.slice(1)}</option>)}</select></div>
          <div className="fg"><label>Priority</label><select className="fc" value={form.priority} onChange={e=>setForm(f=>({...f,priority:e.target.value}))}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></div>
        </div>
        <div className="fg"><label>Target</label><input className="fc" value={form.target} onChange={e=>setForm(f=>({...f,target:e.target.value}))} placeholder="All or department name"/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setShowM(false)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={post} disabled={sub}>{sub?<span className="sp"/>:'Post'}</button></div>
      </div></div>}
    </div>
  );
}





export function TimingsPage() {
  const [timings, setTimings]   = useState([]);
  const [overrides, setOver]    = useState([]);
  const [employees, setEmps]    = useState([]);
  const [tab, setTab]           = useState('timings');
  const [timingModal, setTM]    = useState(null);
  const [empModal, setEM]       = useState(null);
  const [form, setForm]         = useState({ name:'', startTime:'10:30', endTime:'18:00', halfDayAfter:'11:00', isDefault:false });
  const [empForm, setEF]        = useState({ timingId:'', customStart:'', customEnd:'', notes:'' });

  const load = async () => {
    try {
      const [t,o,e] = await Promise.all([getTimings(), getEmpOverrides(), getEmpsT()]);
      setTimings(t.data.data); setOver(o.data.data); setEmps(e.data.data);
    } catch { toast.error('Failed to load timings'); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const doSave = async () => {
    try {
      if (timingModal._id) await updateTiming(timingModal._id, form);
      else await createTiming(form);
      toast.success('Timing saved'); setTM(null); load();
    } catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doDel = async id => { try { await deleteTiming(id); toast.success('Deleted'); load(); } catch { toast.error('Failed'); } };

  const doSetEmp = async () => {
    try { await setEmpTiming(empModal._id, empForm); toast.success('Employee timing updated'); setEM(null); load(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Office Timings</h2><p className="tc tsm">Manage office hours and employee schedules</p></div>
        {tab==='timings' && <button className="btn btn-p" style={{width:'auto'}} onClick={()=>{setTM({});setForm({name:'',startTime:'10:30',endTime:'18:00',halfDayAfter:'11:00',isDefault:false});}}>Add Timing</button>}
      </div>
      <div style={{display:'flex',gap:8,marginBottom:16}}>
        <button className={`btn btn-sm ${tab==='timings'?'btn-p':'btn-s'}`} onClick={()=>setTab('timings')}>Office Timings</button>
        <button className={`btn btn-sm ${tab==='overrides'?'btn-p':'btn-s'}`} onClick={()=>setTab('overrides')}>Employee Schedule</button>
      </div>

      {tab==='timings' && <div className="card"><div className="tw">
        {timings.length===0 ? <div className="empty"><div className="empty-i">No timing slots defined yet</div></div>
        : <table><thead><tr><th>Name</th><th>Start</th><th>End</th><th>Half Day After</th><th>Default</th><th>Actions</th></tr></thead>
          <tbody>{timings.map(t=>(
            <tr key={t._id}>
              <td className="fb">{t.name}</td>
              <td>{t.startTime}</td><td>{t.endTime}</td><td>{t.halfDayAfter}</td>
              <td>{t.isDefault ? <span className="badge b-ok">Yes</span> : <span className="badge b-mu">No</span>}</td>
              <td><div style={{display:'flex',gap:5}}>
                <button className="btn btn-s btn-sm" onClick={()=>{setTM(t);setForm({name:t.name,startTime:t.startTime,endTime:t.endTime,halfDayAfter:t.halfDayAfter,isDefault:t.isDefault});}}>Edit</button>
                {!t.isDefault && <button className="btn btn-x btn-sm" onClick={()=>doDel(t._id)}>Delete</button>}
              </div></td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>}

      {tab==='overrides' && <div className="card"><div className="tw">
        <table><thead><tr><th>Employee</th><th>Dept</th><th>Assigned Timing</th><th>Custom Start</th><th>Custom End</th><th>Notes</th><th>Action</th></tr></thead>
          <tbody>{employees.map(e=>{
            const ov = overrides.find(o=>o.employee?._id===e._id||o.employee===e._id);
            return (<tr key={e._id}>
              <td><div className="fb tsm">{e.name}</div><div className="tc tsm">{e.employeeId}</div></td>
              <td>{e.department}</td>
              <td>{ov?.timing?.name || <span className="tc tsm">Default</span>}</td>
              <td>{ov?.customStart || 'N/A'}</td>
              <td>{ov?.customEnd || 'N/A'}</td>
              <td className="tsm">{ov?.notes || ''}</td>
              <td><button className="btn btn-s btn-sm" onClick={()=>{setEM(e);setEF({timingId:ov?.timing?._id||'',customStart:ov?.customStart||'',customEnd:ov?.customEnd||'',notes:ov?.notes||''});}}>Set Schedule</button></td>
            </tr>);
          })}</tbody>
        </table>
      </div></div>}

      {timingModal && <div className="ov" onClick={()=>setTM(null)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>{timingModal._id ? 'Edit Timing' : 'Add New Timing'}</h3><button className="mc" onClick={()=>setTM(null)}><X size={18}/></button></div>
        <div className="fg"><label>Timing Name</label><input className="fc" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="e.g. Standard Hours 9 to 6"/></div>
        <div className="fr">
          <div className="fg"><label>Start Time</label><input className="fc" type="time" value={form.startTime} onChange={e=>setForm(f=>({...f,startTime:e.target.value}))}/></div>
          <div className="fg"><label>End Time</label><input className="fc" type="time" value={form.endTime} onChange={e=>setForm(f=>({...f,endTime:e.target.value}))}/></div>
          <div className="fg"><label>Half Day After</label><input className="fc" type="time" value={form.halfDayAfter} onChange={e=>setForm(f=>({...f,halfDayAfter:e.target.value}))}/></div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:8,padding:'4px 0'}}>
          <input type="checkbox" id="isDefault" checked={form.isDefault} onChange={e=>setForm(f=>({...f,isDefault:e.target.checked}))}/>
          <label htmlFor="isDefault">Set as default timing for all employees</label>
        </div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setTM(null)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={doSave}>Save Timing</button></div>
      </div></div>}

      {empModal && <div className="ov" onClick={()=>setEM(null)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Set Schedule for {empModal.name}</h3><button className="mc" onClick={()=>setEM(null)}><X size={18}/></button></div>
        <div className="fg"><label>Assign Timing Template</label>
          <select className="fc" value={empForm.timingId} onChange={e=>setEF(f=>({...f,timingId:e.target.value}))}>
            <option value="">Use Default</option>{timings.map(t=><option key={t._id} value={t._id}>{t.name}</option>)}
          </select>
        </div>
        <div className="fr">
          <div className="fg"><label>Custom Start (optional override)</label><input className="fc" type="time" value={empForm.customStart} onChange={e=>setEF(f=>({...f,customStart:e.target.value}))}/></div>
          <div className="fg"><label>Custom End (optional override)</label><input className="fc" type="time" value={empForm.customEnd} onChange={e=>setEF(f=>({...f,customEnd:e.target.value}))}/></div>
        </div>
        <div className="fg"><label>Notes</label><input className="fc" value={empForm.notes} onChange={e=>setEF(f=>({...f,notes:e.target.value}))} placeholder="e.g. Afternoon shift employee"/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setEM(null)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={doSetEmp}>Save Schedule</button></div>
      </div></div>}
    </div>
  );
}






export function ReportsPage() {
  const [tab, setTab]         = useState('reports');
  const [reports, setReports] = useState([]);
  const [expenses, setExps]   = useState([]);
  const [employees, setEmps]  = useState([]);
  const [loading, setL]       = useState(true);
  const [genModal, setGM]       = useState(false);
  const [expModal, setXM]       = useState(false);
  const [viewModal, setVM]      = useState(null);
  const [editRptModal, setERM]    = useState(null);
  const [editRptForm, setERF]     = useState({ type:'combined', notes:'' });
  const [editExpModal, setEditExp] = useState(null);
  const [editExpForm, setEditExpF] = useState({});
  const [summaryModal, setSumM]    = useState(null);
  const [summaryLoading, setSumL]  = useState(false);
  const [genForm, setGF]      = useState({ employeeId:'', month:new Date().getMonth()+1, year:new Date().getFullYear(), type:'combined' });
  const [expForm, setEF]      = useState({ title:'', amount:'', category:'other', date:new Date().toISOString().split('T')[0], description:'' });
  const [expFilter, setExpF]  = useState({ month:new Date().getMonth()+1, year:new Date().getFullYear() });
  const [totalExp, setTotal]  = useState(0);
  const MOS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const YRS = [2024,2025,2026,2027];
  const fD  = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
  const pk  = n => `PKR ${(n||0).toLocaleString()}`;

  const loadReports  = async () => { try { const r=await getAllReports(); setReports(r.data.data); } catch {} };
  const loadExpenses = async () => { try { const r=await getAllExpenses(expFilter); setExps(r.data.data); setTotal(r.data.total); } catch {} };
  const load = async () => { setL(true); await Promise.all([loadReports(), loadExpenses(), getEmpsR().then(r=>setEmps(r.data.data)).catch(()=>{})]); setL(false); };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { loadExpenses(); }, [expFilter]); // eslint-disable-line react-hooks/exhaustive-deps

  const doGen = async () => {
    if (!genForm.employeeId) { toast.error('Select an employee'); return; }
    try { await generateReport(genForm); toast.success('Report generated!'); setGM(false); loadReports(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doSend = async id => {
    try {
      const r = await sendReport(id);
      toast.success(r.data.message || 'Report sent to employee');
      loadReports();
    } catch(e) { toast.error(e.response?.data?.message || 'Failed to send'); }
  };

  const doView = async id => {
    try { const r=await getReport(id); setVM(r.data.data); }
    catch { toast.error('Failed to load report'); }
  };

  const doDownload = async id => {
    try { const r=await getReport(id); downloadReportAsPDF(r.data.data); }
    catch { toast.error('Failed to download'); }
  };

  const doDel = async id => {
    try { await deleteReport(id); toast.success('Deleted'); loadReports(); }
    catch { toast.error('Failed'); }
  };

  const doEditReport = async () => {
    try { await editReport(editRptModal._id, editRptForm); toast.success('Report updated'); setERM(null); loadReports(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doAddExp = async () => {
    if (!expForm.title || !expForm.amount) { toast.error('Title and amount required'); return; }
    try { await addExpense(expForm); toast.success('Expense added!'); setXM(false); setEF({title:'',amount:'',category:'other',date:new Date().toISOString().split('T')[0],description:''}); loadExpenses(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doDelExp = async id => { try { await deleteExpense(id); toast.success('Deleted'); loadExpenses(); } catch { toast.error('Failed'); } };
  const doEditExp = async () => {
    try { await editExpense(editExpModal._id, editExpForm); toast.success('Expense updated'); setEditExp(null); loadExpenses(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doLoadSummary = async () => {
    setSumL(true);
    try { const r = await getExpenseSummary(expFilter); setSumM(r.data.data); }
    catch { toast.error('Failed to load summary'); }
    setSumL(false);
  };

  const doDownloadExpPDF = async () => {
    setSumL(true);
    try { const r = await getExpenseSummary(expFilter); await downloadExpenseReportAsPDF(r.data.data); }
    catch { toast.error('Failed to generate PDF'); }
    setSumL(false);
  };

  const catBadge = c => ({ salary:'b-ok', utilities:'b-wa', rent:'b-no', equipment:'b-in', travel:'b-mu', maintenance:'b-in', other:'b-mu' }[c] || 'b-mu');

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Reports and Expenses</h2><p className="tc tsm">Generate monthly reports and track company expenses</p></div>
        {tab==='reports'  && <button className="btn btn-p" style={{width:'auto'}} onClick={()=>setGM(true)}><Plus size={15}/> Generate Report</button>}
        {tab==='expenses' && <button className="btn btn-p" style={{width:'auto'}} onClick={()=>setXM(true)}><Plus size={15}/> Add Expense</button>}
      </div>
      <div style={{display:'flex',gap:8,marginBottom:16}}>
        <button className={`btn btn-sm ${tab==='reports'?'btn-p':'btn-s'}`} onClick={()=>setTab('reports')}>Employee Reports</button>
        <button className={`btn btn-sm ${tab==='expenses'?'btn-p':'btn-s'}`} onClick={()=>setTab('expenses')}>Company Expenses</button>
      </div>

      {tab==='reports' && <div className="card"><div className="tw">
        {loading ? <div className="empty"><span className="sp sp-d" style={{width:30,height:30,borderWidth:3}}/></div>
        : reports.length===0 ? <div className="empty"><div className="empty-i">No reports yet. Use Generate Report to create one.</div></div>
        : <table><thead><tr><th>Employee</th><th>Period</th><th>Type</th><th>Generated</th><th>Sent to Employee</th><th>Actions</th></tr></thead>
          <tbody>{reports.map(r=>(
            <tr key={r._id}>
              <td><div className="fb tsm">{r.employee?.name}</div><div className="tc tsm">{r.employee?.department}</div></td>
              <td>{MOS[(r.month||1)-1]} {r.year}</td>
              <td><span className="badge b-in">{r.type}</span></td>
              <td className="tsm">{fD(r.createdAt)}</td>
              <td>{r.sentAt ? <span className="badge b-ok">Sent on {fD(r.sentAt)}</span> : <span className="badge b-mu">Not sent yet</span>}</td>
              <td><div style={{display:'flex',gap:4,flexWrap:'wrap'}}>
                <button className="btn btn-s btn-sm" onClick={()=>doView(r._id)}>View</button>
                <button className="btn btn-s btn-sm" onClick={()=>doDownload(r._id)}>Download PDF</button>
                <button className="btn btn-s btn-sm" onClick={()=>{setERM(r);setERF({type:r.type||'combined',notes:r.data?.notes||''});}}>Edit</button>
                {!r.sentAt && <button className="btn btn-ok btn-sm" onClick={()=>doSend(r._id)}>Send to Employee</button>}
                <button className="btn btn-x btn-sm" onClick={()=>doDel(r._id)}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>}

      {tab==='expenses' && <>
        <div style={{display:'flex',gap:10,alignItems:'flex-end',marginBottom:12,flexWrap:'wrap'}}>
          <div className="fg" style={{margin:0}}><label className="tc tsm">Month</label><select className="fc" style={{width:130}} value={expFilter.month} onChange={e=>setExpF(f=>({...f,month:Number(e.target.value)}))}>{MOS.map((m,i)=><option key={i} value={i+1}>{m}</option>)}</select></div>
          <div className="fg" style={{margin:0}}><label className="tc tsm">Year</label><select className="fc" style={{width:90}} value={expFilter.year} onChange={e=>setExpF(f=>({...f,year:Number(e.target.value)}))}>{YRS.map(y=><option key={y}>{y}</option>)}</select></div>
          <div className="sk" style={{minWidth:160,cursor:'default'}}><div><div className="sv" style={{color:'var(--danger)'}}>{pk(totalExp)}</div><div className="skt">Total This Period</div></div></div>
          <button className="btn btn-s btn-sm" style={{alignSelf:'flex-end'}} onClick={doLoadSummary} disabled={summaryLoading}>{summaryLoading?'Loading...':'View Summary'}</button>
          <button className="btn btn-p btn-sm" style={{alignSelf:'flex-end'}} onClick={doDownloadExpPDF} disabled={summaryLoading}>{summaryLoading?'Generating...':'Download PDF Report'}</button>
        </div>

        {/* Category totals bar */}
        {expenses.length>0 && (()=>{
          const cats = {};
          expenses.forEach(e=>{ cats[e.category]=(cats[e.category]||0)+e.amount; });
          return <div style={{display:'flex',gap:8,flexWrap:'wrap',marginBottom:12}}>
            {Object.entries(cats).map(([cat,amt])=>(
              <div key={cat} className="card" style={{padding:'8px 14px',display:'flex',alignItems:'center',gap:8,minWidth:150}}>
                <div>
                  <div style={{fontWeight:700,fontSize:'0.9rem'}}>{pk(amt)}</div>
                  <span className={`badge ${catBadge(cat)}`}>{cat}</span>
                </div>
              </div>
            ))}
          </div>;
        })()}

        <div className="card"><div className="tw">
          {expenses.length===0 ? <div className="empty"><div className="empty-i">No expenses for this period. Salaries are added automatically when marked paid in Payroll.</div></div>
          : <table><thead><tr><th>Title</th><th>Amount</th><th>Category</th><th>Date</th><th>Description</th><th>Added By</th><th>Actions</th></tr></thead>
            <tbody>{expenses.map(e=>(
              <tr key={e._id}>
                <td>
                  <div className="fb tsm">{e.title}</div>
                  {e.isAutoSalary && <span></span>}
                </td>
                <td style={{color:'var(--danger)',fontWeight:700}}>{pk(e.amount)}</td>
                <td><span className={`badge ${catBadge(e.category)}`}>{e.category}</span></td>
                <td className="tsm">{fD(e.date)}</td>
                <td className="tsm">{e.description||'N/A'}</td>
                <td className="tsm">{e.addedBy?.name||'N/A'}</td>
                <td><div style={{display:'flex',gap:4}}>
                  {!e.isAutoSalary && <button className="btn btn-s btn-sm" onClick={()=>{setEditExp(e);setEditExpF({title:e.title,amount:e.amount,category:e.category,date:e.date?new Date(e.date).toISOString().split('T')[0]:'',description:e.description||''});}}>Edit</button>}
                  <button className="btn btn-x btn-sm" onClick={()=>doDelExp(e._id)}>Delete</button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>}
        </div></div>
      </>}

      {/* Generate Modal */}
      {genModal && <div className="ov" onClick={()=>setGM(false)}><div className="modal" style={{maxWidth:520}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Generate Monthly Report</h3><button className="mc" onClick={()=>setGM(false)}><X size={18}/></button></div>
        <div className="fg"><label>Employee</label><select className="fc" value={genForm.employeeId} onChange={e=>setGF(f=>({...f,employeeId:e.target.value}))}><option value="">Select employee...</option>{employees.map(e=><option key={e._id} value={e._id}>{e.name} ({e.employeeId})</option>)}</select></div>
        <div className="fr">
          <div className="fg"><label>Month</label><select className="fc" value={genForm.month} onChange={e=>setGF(f=>({...f,month:Number(e.target.value)}))}>{MOS.map((m,i)=><option key={i} value={i+1}>{m}</option>)}</select></div>
          <div className="fg"><label>Year</label><select className="fc" style={{width:90}} value={genForm.year} onChange={e=>setGF(f=>({...f,year:Number(e.target.value)}))}>{YRS.map(y=><option key={y}>{y}</option>)}</select></div>
          <div className="fg"><label>Report Type</label><select className="fc" value={genForm.type} onChange={e=>setGF(f=>({...f,type:e.target.value}))}><option value="combined">Combined All</option><option value="attendance">Attendance Only</option><option value="leave">Leave Only</option></select></div>
        </div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setGM(false)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={doGen}>Generate</button></div>
      </div></div>}

      {/* Add Expense Modal */}
      {expModal && <div className="ov" onClick={()=>setXM(false)}><div className="modal" style={{maxWidth:480}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Add Company Expense</h3><button className="mc" onClick={()=>setXM(false)}><X size={18}/></button></div>
        <div className="fg"><label>Expense Title</label><input className="fc" value={expForm.title} onChange={e=>setEF(f=>({...f,title:e.target.value}))} placeholder="e.g. Office Rent June"/></div>
        <div className="fr">
          <div className="fg"><label>Amount (PKR)</label><input className="fc" type="number" min="0" value={expForm.amount} onChange={e=>setEF(f=>({...f,amount:e.target.value}))}/></div>
          <div className="fg"><label>Category</label><select className="fc" value={expForm.category} onChange={e=>setEF(f=>({...f,category:e.target.value}))}><option value="salary">Salary</option><option value="utilities">Utilities</option><option value="rent">Rent</option><option value="equipment">Equipment</option><option value="travel">Travel</option><option value="maintenance">Maintenance</option><option value="other">Other</option></select></div>
        </div>
        <div className="fg"><label>Date</label><input className="fc" type="date" value={expForm.date} onChange={e=>setEF(f=>({...f,date:e.target.value}))}/></div>
        <div className="fg"><label>Description (optional)</label><textarea className="fc" rows={2} value={expForm.description} onChange={e=>setEF(f=>({...f,description:e.target.value}))}/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setXM(false)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={doAddExp}>Add Expense</button></div>
      </div></div>}

      {/* Edit Report Modal */}
      {editRptModal && <div className="ov" onClick={()=>setERM(null)}><div className="modal" style={{maxWidth:440}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Edit Report — {editRptModal.employee?.name}</h3><button className="mc" onClick={()=>setERM(null)}><X size={18}/></button></div>
        <div className="fg"><label>Report Type</label><select className="fc" value={editRptForm.type} onChange={e=>setERF(f=>({...f,type:e.target.value}))}>
          <option value="combined">Combined All</option><option value="attendance">Attendance Only</option><option value="leave">Leave Only</option>
        </select></div>
        <div className="fg"><label>Internal Notes (visible to admin only)</label><textarea className="fc" rows={4} value={editRptForm.notes} onChange={e=>setERF(f=>({...f,notes:e.target.value}))} placeholder="Add any notes about this report..."/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setERM(null)}>Cancel</button><button className="btn btn-ok" onClick={doEditReport}>Save Changes</button></div>
      </div></div>}

      {/* Edit Expense Modal */}
      {editExpModal && <div className="ov" onClick={()=>setEditExp(null)}><div className="modal" style={{maxWidth:480}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Edit Expense</h3><button className="mc" onClick={()=>setEditExp(null)}><X size={18}/></button></div>
        <div className="fg"><label>Expense Title</label><input className="fc" value={editExpForm.title||''} onChange={e=>setEditExpF(f=>({...f,title:e.target.value}))}/></div>
        <div className="fr">
          <div className="fg"><label>Amount (PKR)</label><input className="fc" type="number" min="0" value={editExpForm.amount||''} onChange={e=>setEditExpF(f=>({...f,amount:e.target.value}))}/></div>
          <div className="fg"><label>Category</label><select className="fc" value={editExpForm.category||'other'} onChange={e=>setEditExpF(f=>({...f,category:e.target.value}))}>
            <option value="utilities">Utilities</option><option value="rent">Rent</option><option value="equipment">Equipment</option><option value="travel">Travel</option><option value="maintenance">Maintenance</option><option value="other">Other</option>
          </select></div>
        </div>
        <div className="fg"><label>Date</label><input className="fc" type="date" value={editExpForm.date||''} onChange={e=>setEditExpF(f=>({...f,date:e.target.value}))}/></div>
        <div className="fg"><label>Description (optional)</label><textarea className="fc" rows={2} value={editExpForm.description||''} onChange={e=>setEditExpF(f=>({...f,description:e.target.value}))}/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setEditExp(null)}>Cancel</button><button className="btn btn-ok" onClick={doEditExp}>Save Changes</button></div>
      </div></div>}

      {/* Monthly Expense Summary Modal */}
      {summaryModal && <div className="ov" onClick={()=>setSumM(null)}><div className="modal" style={{maxWidth:680}} onClick={e=>e.stopPropagation()}>
        <div className="mh">
          <h3>Expense Summary — {MOS[(summaryModal.period?.month||1)-1]} {summaryModal.period?.year}</h3>
          <div style={{display:'flex',gap:6}}>
            <button className="btn btn-p btn-sm" onClick={()=>downloadExpenseReportAsPDF(summaryModal)}>Download PDF</button>
            <button className="mc" onClick={()=>setSumM(null)}><X size={18}/></button>
          </div>
        </div>
        <div style={{padding:'12px 20px',overflowY:'auto',maxHeight:'70vh'}}>
          {/* Grand total */}
          <div style={{background:'var(--surface)',borderRadius:8,padding:'12px 16px',marginBottom:12,display:'flex',justifyContent:'space-between',alignItems:'center'}}>
            <span style={{fontWeight:700,fontSize:'1rem'}}>Total Expenses</span>
            <span style={{fontWeight:800,fontSize:'1.2rem',color:'var(--danger)'}}>{pk(summaryModal.grandTotal)}</span>
          </div>
          {/* Category breakdown */}
          <p style={{fontWeight:700,marginBottom:8}}>By Category</p>
          <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8,marginBottom:16}}>
            {Object.entries(summaryModal.byCategory||{}).map(([cat,data])=>(
              <div key={cat} className="card" style={{padding:'10px 14px',textAlign:'center'}}>
                <div style={{fontWeight:800,fontSize:'1rem',color:'var(--danger)'}}>{pk(data.total)}</div>
                <span className={`badge ${catBadge(cat)}`}>{cat}</span>
                <div className="tc tsm">{data.items.length} items</div>
              </div>
            ))}
          </div>
          {/* Salary breakdown */}
          {summaryModal.payroll?.records?.length>0 && <>
            <p style={{fontWeight:700,marginBottom:6}}>Salaries Paid ({summaryModal.payroll.records.length} employees)</p>
            <div style={{marginBottom:12}}>
              {summaryModal.payroll.records.map(p=>(
                <div key={p._id} style={{display:'flex',justifyContent:'space-between',padding:'6px 0',borderBottom:'1px solid var(--border)'}}>
                  <div><span className="fb tsm">{p.employee?.name}</span><span className="tc tsm" style={{marginLeft:8}}>{p.employee?.department}</span></div>
                  <span style={{fontWeight:700,color:'var(--success)'}}>{pk(p.netSalary)}</span>
                </div>
              ))}
              <div style={{display:'flex',justifyContent:'space-between',padding:'8px 0',fontWeight:800}}>
                <span>Total Salaries</span><span style={{color:'var(--success)'}}>{pk(summaryModal.payroll.total)}</span>
              </div>
            </div>
          </>}
        </div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setSumM(null)}>Close</button><button className="btn btn-p" style={{width:'auto'}} onClick={()=>downloadExpenseReportAsPDF(summaryModal)}>Download PDF Report</button></div>
      </div></div>}

      {/* View Report Modal */}
      {viewModal && <div className="ov" onClick={()=>setVM(null)}><div className="modal" style={{maxWidth:680}} onClick={e=>e.stopPropagation()}>
        <div className="mh">
          <h3>Report: {viewModal.data?.employee?.name} - {MOS[(viewModal.month||1)-1]} {viewModal.year}</h3>
          <div style={{display:'flex',gap:6}}>
            <button className="btn btn-s btn-sm" onClick={()=>downloadReportAsPDF(viewModal)}>Download PDF</button>
            <button className="mc" onClick={()=>setVM(null)}><X size={18}/></button>
          </div>
        </div>
        {viewModal.data && <div style={{padding:'12px 20px',overflowY:'auto',maxHeight:'70vh'}}>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8,marginBottom:12}}>
            {[['Name',viewModal.data.employee?.name],['ID',viewModal.data.employee?.employeeId],['Department',viewModal.data.employee?.department],['Position',viewModal.data.employee?.position],['Email',viewModal.data.employee?.email]].map(([l,v])=>(
              <div key={l}><div className="tc tsm">{l}</div><div className="fb">{v||'N/A'}</div></div>
            ))}
          </div>
          <p style={{fontWeight:700,marginBottom:6}}>Attendance Summary</p>
          <div style={{display:'grid',gridTemplateColumns:'repeat(6,1fr)',gap:6,marginBottom:12}}>
            {[['Present',viewModal.data.attendance?.summary?.present||0,'b-ok'],['Late',viewModal.data.attendance?.summary?.late||0,'b-wa'],['Absent',viewModal.data.attendance?.summary?.absent||0,'b-no'],['Half Day',viewModal.data.attendance?.summary?.half_day||0,'b-in'],['On Leave',viewModal.data.attendance?.summary?.on_leave||0,'b-mu'],['Total Hrs',(viewModal.data.attendance?.summary?.totalHours||0).toFixed(1)+'h','b-mu']].map(([l,v,c])=>(
              <div key={l} style={{textAlign:'center'}}><div style={{fontSize:'1.2rem',fontWeight:800}}>{v}</div><span className={`badge ${c}`} style={{fontSize:'0.65rem'}}>{l}</span></div>
            ))}
          </div>
          {viewModal.data.leaves?.records?.length > 0 && <>
            <p style={{fontWeight:700,marginBottom:6}}>Leaves ({viewModal.data.leaves?.total} days total)</p>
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
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:8}}>
              {[['Basic',pk(viewModal.data.payroll.basicSalary)],['Gross',pk(viewModal.data.payroll.grossSalary)],['Net Pay',pk(viewModal.data.payroll.netSalary)]].map(([l,v])=>(
                <div key={l}><div className="tc tsm">{l}</div><div className="fb">{v}</div></div>
              ))}
            </div>
          </>}
        </div>}
        <div className="mf"><button className="btn btn-s" onClick={()=>setVM(null)}>Close</button><button className="btn btn-p" style={{width:'auto'}} onClick={()=>downloadReportAsPDF(viewModal)}>Download PDF</button></div>
      </div></div>}
    </div>
  );
}




export function HolidaysPanel() {
  const [holidays, setHols] = useState([]);
  const [modal, setModal]   = useState(false);
  const [form, setForm]     = useState({ name:'', date:'', type:'public', description:'' });
  const fD = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';

  const load = async () => { try { const r=await getHolidays({year:new Date().getFullYear()}); setHols(r.data.data); } catch {} };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const doAdd = async () => {
    if (!form.name || !form.date) { toast.error('Name and date required'); return; }
    try { await addHoliday(form); toast.success('Holiday added'); setModal(false); setForm({name:'',date:'',type:'public',description:''}); load(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doDel = async id => { try { await deleteHoliday(id); toast.success('Removed'); load(); } catch { toast.error('Failed'); } };

  return (
    <div className="fade-in">
      <div className="jb mb6"><div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Holidays</h2><p className="tc tsm">Manage Eid, public and company holidays</p></div><button className="btn btn-p" style={{width:'auto'}} onClick={()=>setModal(true)}><Plus size={15}/> Add Holiday</button></div>
      <div className="card"><div className="tw">
        {holidays.length===0 ? <div className="empty"><div className="empty-i">No holidays added yet</div></div>
        : <table><thead><tr><th>Holiday Name</th><th>Date</th><th>Type</th><th>Description</th><th>Action</th></tr></thead>
          <tbody>{holidays.map(h=>(
            <tr key={h._id}>
              <td className="fb">{h.name}</td><td>{fD(h.date)}</td>
              <td><span className="badge b-in">{h.type}</span></td>
              <td className="tsm">{h.description||'N/A'}</td>
              <td><button className="btn btn-x btn-sm" onClick={()=>doDel(h._id)}>Remove</button></td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>
      {modal && <div className="ov" onClick={()=>setModal(false)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Add Holiday</h3><button className="mc" onClick={()=>setModal(false)}><X size={18}/></button></div>
        <div className="fg"><label>Holiday Name</label><input className="fc" value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder="e.g. Eid ul Fitr"/></div>
        <div className="fg"><label>Date</label><input className="fc" type="date" value={form.date} onChange={e=>setForm(f=>({...f,date:e.target.value}))}/></div>
        <div className="fg"><label>Type</label><select className="fc" value={form.type} onChange={e=>setForm(f=>({...f,type:e.target.value}))}><option value="public">Public Holiday</option><option value="eid">Eid Holiday</option><option value="company">Company Holiday</option><option value="other">Other</option></select></div>
        <div className="fg"><label>Description (optional)</label><input className="fc" value={form.description} onChange={e=>setForm(f=>({...f,description:e.target.value}))}/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setModal(false)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={doAdd}>Add Holiday</button></div>
      </div></div>}
    </div>
  );
}


export function LeaveBalancesPanel() {
  const [balances, setBals] = useState([]);
  const [modal, setModal]   = useState(null);
  const [edit, setEdit]     = useState({ casual:2, sick:2, paid:1 });

  const load = async () => { try { const r=await allLeaveBalances(); setBals(r.data.data); } catch {} };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const doSave = async () => {
    try { await adjustLeaveBalance(modal.employee._id, edit); toast.success('Balance updated'); setModal(null); load(); }
    catch { toast.error('Failed'); }
  };

  return (
    <div className="fade-in">
      <div className="jb mb6"><div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Leave Balances</h2><p className="tc tsm">Adjust employee leave allowances</p></div></div>
      <div className="card"><div className="tw">
        {balances.length===0 ? <div className="empty">No leave balances found. Balances are created when employees apply for leave.</div>
        : <table><thead><tr><th>Employee</th><th>Dept</th><th>Casual (2 allowed)</th><th>Sick (2 allowed)</th><th>Paid (1 allowed)</th><th>Unpaid Used</th><th>Action</th></tr></thead>
          <tbody>{balances.map(b=>(
            <tr key={b._id}>
              <td><div className="fb tsm">{b.employee?.name}</div><div className="tc tsm">{b.employee?.employeeId}</div></td>
              <td>{b.employee?.department}</td>
              <td>{b.casual?.used||0} of {b.casual?.total||2} used</td>
              <td>{b.sick?.used||0} of {b.sick?.total||2} used</td>
              <td>{b.paid?.used||0} of {b.paid?.total||1} used</td>
              <td>{b.unpaid?.used||0} days</td>
              <td><button className="btn btn-s btn-sm" onClick={()=>{setModal(b);setEdit({casual:b.casual?.total||2,sick:b.sick?.total||2,paid:b.paid?.total||1});}}>Adjust</button></td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>
      {modal && <div className="ov" onClick={()=>setModal(null)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Adjust Balance: {modal.employee?.name}</h3><button className="mc" onClick={()=>setModal(null)}><X size={18}/></button></div>
        <div className="fr">
          <div className="fg"><label>Casual Leaves Total</label><input className="fc" type="number" min="0" max="30" value={edit.casual} onChange={e=>setEdit(v=>({...v,casual:Number(e.target.value)}))}/></div>
          <div className="fg"><label>Sick Leaves Total</label><input className="fc" type="number" min="0" max="30" value={edit.sick} onChange={e=>setEdit(v=>({...v,sick:Number(e.target.value)}))}/></div>
          <div className="fg"><label>Paid Leaves Total</label><input className="fc" type="number" min="0" max="30" value={edit.paid} onChange={e=>setEdit(v=>({...v,paid:Number(e.target.value)}))}/></div>
        </div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setModal(null)}>Cancel</button><button className="btn btn-p" style={{width:'auto'}} onClick={doSave}>Update Balance</button></div>
      </div></div>}
    </div>
  );
}




export function FinancePage() {
  const MF  = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const YF  = [2024,2025,2026,2027];
  const fDF = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
  const pkF = n => `PKR ${(n||0).toLocaleString()}`;
  const catBadgeF = c => ({ salary:'b-ok', utilities:'b-wa', rent:'b-no', equipment:'b-in', travel:'b-mu', maintenance:'b-in', reimbursement:'b-in', loan:'b-no', provident_fund:'b-mu', other:'b-mu', advance:'b-wa', overtime:'b-ok', pf:'b-mu' }[c] || 'b-mu');

  const [tab, setTab]         = useState('overview');
  const [filter, setFilter]   = useState({ month: new Date().getMonth()+1, year: new Date().getFullYear() });
  const [expenses, setExps]   = useState([]);
  const [payrolls, setPays]   = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setL]       = useState(true);
  const [addModal, setAM]     = useState(false);
  const [editModal, setEM]    = useState(null);
  const [editForm, setEF]     = useState({});
  const [addForm, setAF]      = useState({ title:'', amount:'', category:'other', date:new Date().toISOString().split('T')[0], description:'' });
  const [paid, setPaid]       = useState({ advances:[], overtimes:[], reimbursements:[], loans:[], pfWithdrawals:[], encashments:[] });

  const load = async () => {
    setL(true);
    try {
      const [er, pr, sumR, paidR] = await Promise.all([
        getFinExp(filter),
        getFinPayroll({ month: filter.month, year: filter.year }),
        getExpenseSummary(filter),
        getFinancePaid()
      ]);
      setExps(er.data.data);
      setPays(pr.data.data);
      setSummary(sumR.data.data);
      setPaid(paidR.data.data);
    } catch { toast.error('Failed to load finance data'); }
    setL(false);
  };

  useEffect(() => { load(); }, [filter]); // eslint-disable-line react-hooks/exhaustive-deps

  const doAdd = async () => {
    if (!addForm.title || !addForm.amount) { toast.error('Title and amount required'); return; }
    try { await addFinExp(addForm); toast.success('Expense added'); setAM(false); setAF({ title:'', amount:'', category:'other', date:new Date().toISOString().split('T')[0], description:'' }); load(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doEdit = async () => {
    try { await editFinExp(editModal._id, editForm); toast.success('Updated'); setEM(null); load(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doDel = async id => {
    try { await delFinExp(id); toast.success('Deleted'); load(); }
    catch { toast.error('Failed'); }
  };

  const doDownloadPDF = async () => {
    try { const r = await getExpenseSummary(filter); await downloadExpenseReportAsPDF(r.data.data); }
    catch { toast.error('Failed to generate PDF'); }
  };

  const totalSalaries     = payrolls.filter(p => p.status === 'paid').reduce((s, p) => s + (p.netSalary || 0), 0);
  const totalExpenses     = expenses.reduce((s, e) => s + e.amount, 0);
  const grandTotal        = summary ? summary.grandTotal : totalExpenses;
  const totalAdvances     = paid.advances.reduce((s,a) => s + (a.amount||0), 0);
  const totalOvertimes    = paid.overtimes.reduce((s,a) => s + (a.amount||0), 0);
  const totalReimburse    = paid.reimbursements.reduce((s,a) => s + (a.amount||0), 0);
  const totalLoans        = paid.loans.reduce((s,a) => s + (a.amount||0), 0);
  const totalPF           = paid.pfWithdrawals.reduce((s,a) => s + (a.amount||0), 0);
  const totalEncashments  = paid.encashments.reduce((s,a) => s + (a.totalAmount||0), 0);

  const TABS = [
    ['overview','Overview'],
    ['expenses','Expenses'],
    ['salaries','Salaries'],
    ['advances','Advances'],
    ['overtime','Overtime'],
    ['reimbursements','Reimbursements'],
    ['loans','Loans'],
    ['pf','PF Withdrawals'],
    ['encashments','Leave Encashments'],
  ];

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Finance</h2><p className="tc tsm">All company financial data — expenses, salaries, and all money-related transactions</p></div>
        <div style={{display:'flex',gap:8}}>
          {tab==='expenses' && <button className="btn btn-p" style={{width:'auto'}} onClick={()=>setAM(true)}><Plus size={15}/> Add Expense</button>}
          <button className="btn btn-s btn-sm" onClick={doDownloadPDF}>Download PDF Report</button>
        </div>
      </div>

      {/* Period filter */}
      <div style={{display:'flex',gap:10,alignItems:'flex-end',marginBottom:16,flexWrap:'wrap'}}>
        <div className="fg" style={{margin:0}}><label className="tc tsm">Month</label><select className="fc" style={{width:130}} value={filter.month} onChange={e=>setFilter(f=>({...f,month:Number(e.target.value)}))}>{MF.map((m,i)=><option key={i} value={i+1}>{m}</option>)}</select></div>
        <div className="fg" style={{margin:0}}><label className="tc tsm">Year</label><select className="fc" style={{width:90}} value={filter.year} onChange={e=>setFilter(f=>({...f,year:Number(e.target.value)}))}>{YF.map(y=><option key={y}>{y}</option>)}</select></div>
      </div>

      {/* Tabs */}
      <div style={{display:'flex',gap:6,marginBottom:16,flexWrap:'wrap'}}>
        {TABS.map(([k,l])=><button key={k} className={`btn btn-sm ${tab===k?'btn-p':'btn-s'}`} onClick={()=>setTab(k)}>{l}</button>)}
      </div>

      {/* ── Overview Tab ── */}
      {tab==='overview' && <>
        <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:12,marginBottom:16}}>
          {[
            ['Total Expenses',pkF(grandTotal),'var(--danger)','All costs this period'],
            ['Salaries Paid',pkF(totalSalaries),'var(--success)','Net salaries disbursed'],
            ['Advances Paid',pkF(totalAdvances),'var(--warning)','All time advance salary'],
            ['Overtime Paid',pkF(totalOvertimes),'var(--primary)','All time overtime payouts'],
          ].map(([l,v,c,sub])=>(
            <div key={l} className="card" style={{padding:'14px 18px'}}>
              <div style={{fontSize:'1.3rem',fontWeight:800,color:c}}>{v}</div>
              <div className="fb tsm">{l}</div>
              <div className="tc tsm">{sub}</div>
            </div>
          ))}
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:12,marginBottom:16}}>
          {[
            ['Reimbursements',pkF(totalReimburse),'var(--warning)','All time paid reimbursements'],
            ['Loans Disbursed',pkF(totalLoans),'var(--danger)','All time loan disbursements'],
            ['PF Withdrawals',pkF(totalPF),'var(--primary)','All time PF payouts'],
            ['Leave Encashments',pkF(totalEncashments),'var(--success)','All time encashments'],
          ].map(([l,v,c,sub])=>(
            <div key={l} className="card" style={{padding:'14px 18px'}}>
              <div style={{fontSize:'1.3rem',fontWeight:800,color:c}}>{v}</div>
              <div className="fb tsm">{l}</div>
              <div className="tc tsm">{sub}</div>
            </div>
          ))}
        </div>

        {summary && Object.keys(summary.byCategory||{}).length > 0 && <div className="card" style={{marginBottom:16}}>
          <div className="ch"><h3>Expense Breakdown</h3><span className="badge b-in">{MF[(filter.month||1)-1]} {filter.year}</span></div>
          <div style={{padding:'0 16px 16px',display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:10}}>
            {Object.entries(summary.byCategory).map(([cat,data])=>(
              <div key={cat} style={{background:'var(--surface)',borderRadius:8,padding:'12px 16px'}}>
                <div style={{fontWeight:800,fontSize:'1rem',color:'var(--danger)'}}>{pkF(data.total)}</div>
                <span className={`badge ${catBadgeF(cat)}`}>{cat}</span>
                <div className="tc tsm">{data.items.length} items</div>
              </div>
            ))}
          </div>
        </div>}

        {summary && <div className="card" style={{marginTop:8}}>
          <div className="ch"><h3>Overall Summary — {MF[(filter.month||1)-1]} {filter.year}</h3></div>
          <div style={{padding:'0 16px 16px'}}>
            {[
              ['Salaries Paid (Payroll)', summary.summary?.totalSalaries ?? totalSalaries, 'var(--success)'],
              ['Leave Encashments', totalEncashments, 'var(--primary)'],
              ['Advance Salaries Paid', totalAdvances, 'var(--warning)'],
              ['Overtime Paid', totalOvertimes, 'var(--primary)'],
              ['Reimbursements Paid', totalReimburse, 'var(--warning)'],
              ['Loans Disbursed', totalLoans, 'var(--danger)'],
              ['PF Withdrawals Paid', totalPF, 'var(--primary)'],
              ['Other Company Costs', summary.summary?.totalOtherCosts ?? Math.max(0,grandTotal-(summary?.byCategory?.salary?.total||0)), 'var(--warning)'],
            ].map(([l,v,c])=>(
              <div key={l} style={{display:'flex',justifyContent:'space-between',padding:'8px 0',borderBottom:'1px solid var(--border)'}}>
                <span className="fb tsm">{l}</span>
                <span style={{fontWeight:700,color:c}}>{pkF(v)}</span>
              </div>
            ))}
            <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginTop:12,background:'var(--primary)',borderRadius:8,padding:'12px 16px'}}>
              <span style={{fontWeight:800,color:'#fff'}}>GRAND TOTAL (All Company Expenses)</span>
              <span style={{fontWeight:800,fontSize:'1.2rem',color:'#fff'}}>{pkF(grandTotal)}</span>
            </div>
          </div>
        </div>}
      </>}

      {/* ── Expenses Tab ── */}
      {tab==='expenses' && <div className="card"><div className="tw">
        {loading ? <div className="empty"><span className="sp sp-d" style={{width:28,height:28,borderWidth:3}}/></div>
        : expenses.length===0 ? <div className="empty"><div className="empty-i">No expenses for this period. Salaries are added automatically when marked paid in Payroll.</div></div>
        : <table><thead><tr><th>Title</th><th>Amount</th><th>Category</th><th>Date</th><th>Description</th><th>Added By</th><th>Actions</th></tr></thead>
          <tbody>
            {expenses.map(e=>(
              <tr key={e._id}>
                <td>
                  <div className="fb tsm">{e.title}</div>
                  {e.isAutoSalary && <span className="badge b-ok" style={{fontSize:'0.65rem'}}>Auto</span>}
                </td>
                <td style={{color:'var(--danger)',fontWeight:700}}>{pkF(e.amount)}</td>
                <td><span className={`badge ${catBadgeF(e.category)}`}>{e.category}</span></td>
                <td className="tsm">{fDF(e.date)}</td>
                <td className="tsm" style={{maxWidth:160}}>{e.description||'N/A'}</td>
                <td className="tsm">{e.addedBy?.name||'N/A'}</td>
                <td><div style={{display:'flex',gap:4}}>
                  {!e.isAutoSalary && <button className="btn btn-s btn-sm" onClick={()=>{setEM(e);setEF({title:e.title,amount:e.amount,category:e.category,date:e.date?new Date(e.date).toISOString().split('T')[0]:'',description:e.description||''});}}>Edit</button>}
                  <button className="btn btn-x btn-sm" onClick={()=>doDel(e._id)}>Delete</button>
                </div></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{background:'var(--surface)'}}>
              <td className="fb">Total</td>
              <td style={{color:'var(--danger)',fontWeight:800}}>{pkF(totalExpenses)}</td>
              <td colSpan={5}></td>
            </tr>
          </tfoot>
        </table>}
      </div></div>}

      {/* ── Salaries Tab ── */}
      {tab==='salaries' && <div className="card"><div className="tw">
        {payrolls.length===0 ? <div className="empty">No payroll records for this period</div>
        : <table><thead><tr><th>Employee</th><th>Period</th><th>Basic</th><th>Allowances</th><th>Deductions</th><th>Net Pay</th><th>Status</th></tr></thead>
          <tbody>
            {payrolls.map(p=>(
              <tr key={p._id}>
                <td><div className="fb tsm">{p.employee?.name}</div><div className="tc tsm">{p.employee?.employeeId}</div></td>
                <td>{MF[(p.month||1)-1]} {p.year}</td>
                <td>{pkF(p.basicSalary)}</td>
                <td style={{color:'var(--success)'}}>{pkF(p.totalAllowances)}</td>
                <td style={{color:'var(--danger)'}}>{pkF(p.totalDeductions)}</td>
                <td style={{color:'var(--success)',fontWeight:700}}>{pkF(p.netSalary)}</td>
                <td><span className={`badge ${p.status==='paid'?'b-ok':p.status==='processed'?'b-in':'b-mu'}`}>{p.status}</span></td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{background:'var(--surface)'}}>
              <td className="fb" colSpan={5}>Total Net Salaries Paid</td>
              <td style={{color:'var(--success)',fontWeight:800}}>{pkF(totalSalaries)}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>}
      </div></div>}

      {/* ── Advances Tab ── */}
      {tab==='advances' && <div className="card"><div className="tw">
        {paid.advances.length===0
          ? <div className="empty"><div className="empty-i">No advance salaries paid yet. When you pay an approved advance in Payroll, it appears here and is auto-added to Expenses.</div></div>
          : <table><thead><tr><th>Employee</th><th>Amount</th><th>Reason</th><th>Paid On</th><th>Expense Report</th></tr></thead>
            <tbody>
              {paid.advances.map(a=>(
                <tr key={a._id}>
                  <td><div className="fb tsm">{a.employee?.name}</div><div className="tc tsm">{a.employee?.employeeId}</div></td>
                  <td style={{color:'var(--danger)',fontWeight:700}}>{pkF(a.amount)}</td>
                  <td className="tsm" style={{maxWidth:200}}>{a.reason}</td>
                  <td className="tsm">{fDF(a.paidAt)}</td>
                  <td><span className="badge b-ok" style={{fontSize:'0.65rem'}}>✓ In Expenses</span></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{background:'var(--surface)'}}>
                <td className="fb">Total</td>
                <td style={{color:'var(--danger)',fontWeight:800}}>{pkF(totalAdvances)}</td>
                <td colSpan={3}></td>
              </tr>
            </tfoot>
          </table>}
      </div></div>}

      {/* ── Overtime Tab ── */}
      {tab==='overtime' && <div className="card"><div className="tw">
        {paid.overtimes.length===0
          ? <div className="empty"><div className="empty-i">No overtime paid yet. When you pay an approved overtime request in Payroll, it appears here and is auto-added to Expenses.</div></div>
          : <table><thead><tr><th>Employee</th><th>Hours</th><th>Amount</th><th>Date Worked</th><th>Reason</th><th>Paid On</th><th>Expense Report</th></tr></thead>
            <tbody>
              {paid.overtimes.map(o=>(
                <tr key={o._id}>
                  <td><div className="fb tsm">{o.employee?.name}</div><div className="tc tsm">{o.employee?.employeeId}</div></td>
                  <td className="fb">{o.hours}h</td>
                  <td style={{color:'var(--danger)',fontWeight:700}}>{pkF(o.amount)}</td>
                  <td className="tsm">{fDF(o.date)}</td>
                  <td className="tsm" style={{maxWidth:180}}>{o.reason}</td>
                  <td className="tsm">{fDF(o.paidAt)}</td>
                  <td><span className="badge b-ok" style={{fontSize:'0.65rem'}}>✓ In Expenses</span></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{background:'var(--surface)'}}>
                <td className="fb" colSpan={2}>Total</td>
                <td style={{color:'var(--danger)',fontWeight:800}}>{pkF(totalOvertimes)}</td>
                <td colSpan={4}></td>
              </tr>
            </tfoot>
          </table>}
      </div></div>}

      {/* ── Reimbursements Tab ── */}
      {tab==='reimbursements' && <div className="card"><div className="tw">
        {paid.reimbursements.length===0
          ? <div className="empty"><div className="empty-i">No reimbursements paid yet. Approved & paid reimbursements from Payroll appear here and are auto-added to Expenses.</div></div>
          : <table><thead><tr><th>Employee</th><th>Category</th><th>Amount</th><th>Expense Date</th><th>Description</th><th>Paid On</th><th>Expense Report</th></tr></thead>
            <tbody>
              {paid.reimbursements.map(r=>(
                <tr key={r._id}>
                  <td><div className="fb tsm">{r.employee?.name}</div><div className="tc tsm">{r.employee?.employeeId}</div></td>
                  <td><span className={`badge ${catBadgeF(r.category)}`}>{r.category}</span></td>
                  <td style={{color:'var(--danger)',fontWeight:700}}>{pkF(r.amount)}</td>
                  <td className="tsm">{fDF(r.expenseDate)}</td>
                  <td className="tsm" style={{maxWidth:180}}>{r.description}</td>
                  <td className="tsm">{fDF(r.paidAt)}</td>
                  <td><span className="badge b-ok" style={{fontSize:'0.65rem'}}>✓ In Expenses</span></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{background:'var(--surface)'}}>
                <td className="fb" colSpan={2}>Total</td>
                <td style={{color:'var(--danger)',fontWeight:800}}>{pkF(totalReimburse)}</td>
                <td colSpan={4}></td>
              </tr>
            </tfoot>
          </table>}
      </div></div>}

      {/* ── Loans Tab ── */}
      {tab==='loans' && <div className="card"><div className="tw">
        {paid.loans.length===0
          ? <div className="empty"><div className="empty-i">No loans disbursed yet. When a loan is disbursed in Payroll, it appears here and is auto-added to Expenses.</div></div>
          : <table><thead><tr><th>Employee</th><th>Loan Amount</th><th>Monthly</th><th>Tenure</th><th>Outstanding</th><th>Total Repaid</th><th>Disbursed On</th><th>Expense Report</th></tr></thead>
            <tbody>
              {paid.loans.map(l=>(
                <tr key={l._id}>
                  <td><div className="fb tsm">{l.employee?.name}</div><div className="tc tsm">{l.employee?.employeeId}</div></td>
                  <td style={{color:'var(--danger)',fontWeight:700}}>{pkF(l.amount)}</td>
                  <td>{pkF(l.monthlyInstallment)}</td>
                  <td>{l.tenureMonths}mo</td>
                  <td style={{color:'var(--warning)',fontWeight:700}}>{pkF(l.outstandingBalance)}</td>
                  <td style={{color:'var(--success)'}}>{pkF(l.totalRepaid)}</td>
                  <td className="tsm">{fDF(l.disbursedAt)}</td>
                  <td><span className="badge b-ok" style={{fontSize:'0.65rem'}}>✓ In Expenses</span></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{background:'var(--surface)'}}>
                <td className="fb">Total Disbursed</td>
                <td style={{color:'var(--danger)',fontWeight:800}}>{pkF(totalLoans)}</td>
                <td colSpan={6}></td>
              </tr>
            </tfoot>
          </table>}
      </div></div>}

      {/* ── PF Withdrawals Tab ── */}
      {tab==='pf' && <div className="card"><div className="tw">
        {paid.pfWithdrawals.length===0
          ? <div className="empty"><div className="empty-i">No PF withdrawals paid yet. Paid PF withdrawals from Payroll appear here and are auto-added to Expenses.</div></div>
          : <table><thead><tr><th>Employee</th><th>Amount</th><th>Reason</th><th>Paid On</th><th>Expense Report</th></tr></thead>
            <tbody>
              {paid.pfWithdrawals.map(p=>(
                <tr key={p._id}>
                  <td><div className="fb tsm">{p.employee?.name}</div><div className="tc tsm">{p.employee?.employeeId}</div></td>
                  <td style={{color:'var(--danger)',fontWeight:700}}>{pkF(p.amount)}</td>
                  <td className="tsm" style={{maxWidth:200}}>{p.reason}</td>
                  <td className="tsm">{fDF(p.paidAt)}</td>
                  <td><span className="badge b-ok" style={{fontSize:'0.65rem'}}>✓ In Expenses</span></td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{background:'var(--surface)'}}>
                <td className="fb">Total</td>
                <td style={{color:'var(--danger)',fontWeight:800}}>{pkF(totalPF)}</td>
                <td colSpan={3}></td>
              </tr>
            </tfoot>
          </table>}
      </div></div>}

      {/* ── Encashments Tab ── */}
      {tab==='encashments' && <div className="card"><div className="tw">
        {paid.encashments.length===0 ? <div className="empty">No leave encashments recorded yet</div>
        : <table><thead><tr><th>Employee</th><th>Items</th><th>Total Days</th><th>Daily Rate</th><th>Amount Paid</th><th>Year</th><th>Processed On</th><th>Expense Report</th></tr></thead>
          <tbody>
            {paid.encashments.map(e=>(
              <tr key={e._id}>
                <td><div className="fb tsm">{e.employee?.name}</div><div className="tc tsm">{e.employee?.employeeId}</div></td>
                <td className="tsm">{(e.items||[]).map(i=>`${i.leaveType}(${i.leaveDays}d)`).join(', ')}</td>
                <td className="fb">{(e.items||[]).reduce((s,i)=>s+(i.leaveDays||0),0)}</td>
                <td>{pkF(e.dailyRate)}</td>
                <td style={{color:'var(--success)',fontWeight:700}}>{pkF(e.totalAmount)}</td>
                <td>{e.year}</td>
                <td className="tsm">{fDF(e.createdAt)}</td>
                <td>{e.expenseRef ? <span className="badge b-ok" style={{fontSize:'0.65rem'}}>✓ In Expenses</span> : <span className="badge b-mu" style={{fontSize:'0.65rem'}}>Legacy</span>}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr style={{background:'var(--surface)'}}>
              <td className="fb" colSpan={4}>Total Encashments</td>
              <td style={{color:'var(--success)',fontWeight:800}}>{pkF(totalEncashments)}</td>
              <td colSpan={3}></td>
            </tr>
          </tfoot>
        </table>}
      </div></div>}

      {/* Add Expense Modal */}
      {addModal && <div className="ov" onClick={()=>setAM(false)}><div className="modal" style={{maxWidth:480}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Add Expense</h3><button className="mc" onClick={()=>setAM(false)}><X size={18}/></button></div>
        <div className="fg"><label>Title</label><input className="fc" value={addForm.title} onChange={e=>setAF(f=>({...f,title:e.target.value}))} placeholder="e.g. Office Rent June"/></div>
        <div className="fr">
          <div className="fg"><label>Amount (PKR)</label><input className="fc" type="number" min="0" value={addForm.amount} onChange={e=>setAF(f=>({...f,amount:e.target.value}))}/></div>
          <div className="fg"><label>Category</label><select className="fc" value={addForm.category} onChange={e=>setAF(f=>({...f,category:e.target.value}))}>
            <option value="utilities">Utilities</option><option value="rent">Rent</option><option value="equipment">Equipment</option><option value="travel">Travel</option><option value="maintenance">Maintenance</option><option value="other">Other</option>
          </select></div>
        </div>
        <div className="fg"><label>Date</label><input className="fc" type="date" value={addForm.date} onChange={e=>setAF(f=>({...f,date:e.target.value}))}/></div>
        <div className="fg"><label>Description (optional)</label><textarea className="fc" rows={2} value={addForm.description} onChange={e=>setAF(f=>({...f,description:e.target.value}))}/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setAM(false)}>Cancel</button><button className="btn btn-ok" onClick={doAdd}>Add Expense</button></div>
      </div></div>}

      {/* Edit Expense Modal */}
      {editModal && <div className="ov" onClick={()=>setEM(null)}><div className="modal" style={{maxWidth:480}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Edit Expense</h3><button className="mc" onClick={()=>setEM(null)}><X size={18}/></button></div>
        <div className="fg"><label>Title</label><input className="fc" value={editForm.title||''} onChange={e=>setEF(f=>({...f,title:e.target.value}))}/></div>
        <div className="fr">
          <div className="fg"><label>Amount (PKR)</label><input className="fc" type="number" min="0" value={editForm.amount||''} onChange={e=>setEF(f=>({...f,amount:e.target.value}))}/></div>
          <div className="fg"><label>Category</label><select className="fc" value={editForm.category||'other'} onChange={e=>setEF(f=>({...f,category:e.target.value}))}>
            <option value="utilities">Utilities</option><option value="rent">Rent</option><option value="equipment">Equipment</option><option value="travel">Travel</option><option value="maintenance">Maintenance</option><option value="other">Other</option>
          </select></div>
        </div>
        <div className="fg"><label>Date</label><input className="fc" type="date" value={editForm.date||''} onChange={e=>setEF(f=>({...f,date:e.target.value}))}/></div>
        <div className="fg"><label>Description</label><textarea className="fc" rows={2} value={editForm.description||''} onChange={e=>setEF(f=>({...f,description:e.target.value}))}/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setEM(null)}>Cancel</button><button className="btn btn-ok" onClick={doEdit}>Save Changes</button></div>
      </div></div>}
    </div>
  );
}



const LTYPES   = ['annual','sick','casual','paid','unpaid','other'];
const LLIMITS  = { annual: 10, sick: 3, casual: 2, paid: 2, unpaid: 1, other: 2 };

export function LeaveManagementPage() {
  const fDL = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
  const pkL = n => `PKR ${(n||0).toLocaleString()}`;

  const [tab, setTab]             = useState('requests');
  const [leaves, setLeaves]       = useState([]);
  const [balances, setBals]       = useState([]);
  const [employees, setEmps]      = useState([]);
  const [encashments, setEncL]    = useState([]);
  const [holidays, setHols]       = useState([]);
  const [loading, setL]           = useState(true);
  const [statusFil, setSFil]      = useState('pending');

  const [assignModal, setAssign]  = useState(false);
  const [editModal, setEditM]     = useState(null);
  const [balModal, setBalM]       = useState(null);
  const [encashModal, setEncM]    = useState(null);
  const [encEditModal, setEncEditM] = useState(null);
  const [renewModal, setRenewM]   = useState(null);
  const [holModal, setHolM]       = useState(false);
  const [reviewModal, setRevM]    = useState(null);

  const [assignForm, setAF] = useState({ employeeId:'', leaveType:'casual', startDate:'', endDate:'', reason:'', status:'approved' });
  const [editForm, setEF]   = useState({});
  const [balEdit, setBE]    = useState({ annual:10, sick:3, casual:2, paid:2, unpaid:1, other:2 });
  const [encForm, setEnF]   = useState({ employeeId:'', items: LTYPES.map(t=>({ leaveType:t, leaveDays:'', selected:false })), notes:'' });
  const [encEditForm, setEnEF] = useState({ items: [], notes:'' });
  const [newHol, setNH]     = useState({ name:'', date:'', type:'public', description:'' });
  const [revNote, setRN]    = useState('');

  const load = async () => {
    setL(true);
    try {
      const [lr, br, er, encR, emR] = await Promise.all([
        allLeaves({ status: statusFil || undefined }),
        allLeaveBalances(),
        getHolidays({ year: new Date().getFullYear() }),
        getEnc(),
        getEmployees()
      ]);
      setLeaves(lr.data.data);
      setBals(br.data.data);
      setHols(er.data.data);
      setEncL(encR.data.data);
      setEmps(emR.data.data);
    } catch { toast.error('Failed to load'); }
    setL(false);
  };
  useEffect(() => { load(); }, [statusFil]); // eslint-disable-line react-hooks/exhaustive-deps

  const doReview = async status => {
    try { await reviewLeave(reviewModal._id, { status, reviewNote: revNote }); toast.success(`Leave ${status}`); setRevM(null); setRN(''); load(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doAssign = async () => {
    if (!assignForm.employeeId || !assignForm.startDate || !assignForm.endDate) { toast.error('All fields required'); return; }
    try { await assignLeave(assignForm); toast.success('Leave assigned!'); setAssign(false); setAF({ employeeId:'', leaveType:'casual', startDate:'', endDate:'', reason:'', status:'approved' }); load(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doEdit = async () => {
    try { await editLeave(editModal._id, editForm); toast.success('Leave updated'); setEditM(null); load(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doDel = async id => {
    try { await delLeave(id); toast.success('Leave deleted'); load(); }
    catch { toast.error('Failed'); }
  };

  const doBalance = async () => {
    try { await adjustLeaveBalance(balModal.employee._id, balEdit); toast.success('Balance updated'); setBalM(null); load(); }
    catch { toast.error('Failed'); }
  };

  const doEncash = async () => {
    if (!encForm.employeeId) { toast.error('Select an employee'); return; }
    const items = encForm.items.filter(i => i.selected && i.leaveDays && Number(i.leaveDays) > 0)
      .map(i => ({ leaveType: i.leaveType, leaveDays: Number(i.leaveDays) }));
    if (items.length === 0) { toast.error('Select at least one leave category with days'); return; }
    try {
      const r = await encashLeave({ employeeId: encForm.employeeId, items, notes: encForm.notes });
      toast.success(r.data.message);
      setEncM(null);
      setEnF({ employeeId:'', items: LTYPES.map(t=>({ leaveType:t, leaveDays:'', selected:false })), notes:'' });
      load();
    } catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const openEncEdit = enc => {
    setEncEditM(enc);
    setEnEF({
      items: LTYPES.map(t => {
        const existing = enc.items.find(i => i.leaveType === t);
        return { leaveType: t, leaveDays: existing ? existing.leaveDays : '', selected: !!existing };
      }),
      notes: enc.notes || ''
    });
  };

  const doEditEncash = async () => {
    const items = encEditForm.items.filter(i => i.selected && i.leaveDays && Number(i.leaveDays) > 0)
      .map(i => ({ leaveType: i.leaveType, leaveDays: Number(i.leaveDays) }));
    try {
      await editEncashment(encEditModal._id, { items, notes: encEditForm.notes });
      toast.success('Encashment updated');
      setEncEditM(null);
      load();
    } catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doDelEncash = async id => {
    try { await deleteEncashment(id); toast.success('Encashment deleted and balances reverted'); load(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doRenew = async () => {
    try { const r = await renewLeave({ employeeId: renewModal.employee._id }); toast.success(r.data.message); setRenewM(null); load(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const doAddHol = async () => {
    if (!newHol.name || !newHol.date) { toast.error('Name and date required'); return; }
    try { await addHoliday(newHol); toast.success('Holiday added'); setHolM(false); setNH({ name:'', date:'', type:'public', description:'' }); load(); }
    catch(e) { toast.error(e.response?.data?.message || 'Failed'); }
  };

  const sb = s => { const m = { pending:'b-wa', approved:'b-ok', rejected:'b-no', cancelled:'b-mu' }; return <span className={`badge ${m[s]||'b-mu'}`}>{s}</span>; };

  const TABS = [
    ['requests','Leave Requests'],['balances','Leave Balances'],
    ['encashments','Encashments'],['holidays','Holidays']
  ];

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{fontSize:'1.3rem',fontWeight:800}}>Leave Management</h2><p className="tc tsm">Requests, balances, encashments and holidays</p></div>
        <div style={{display:'flex',gap:8}}>
          {tab==='requests'    && <button className="btn btn-p" style={{width:'auto'}} onClick={()=>setAssign(true)}><Plus size={15}/> Assign Leave</button>}
          {tab==='holidays'    && <button className="btn btn-p" style={{width:'auto'}} onClick={()=>setHolM(true)}><Plus size={15}/> Add Holiday</button>}
          {tab==='encashments' && <button className="btn btn-p" style={{width:'auto'}} onClick={()=>setEncM(true)}><Plus size={15}/> Process Encashment</button>}
        </div>
      </div>

      <div style={{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap'}}>
        {TABS.map(([k,l])=><button key={k} className={`btn btn-sm ${tab===k?'btn-p':'btn-s'}`} onClick={()=>setTab(k)}>{l}</button>)}
      </div>

      {/* ── Requests Tab ── */}
      {tab==='requests' && <>
        <div style={{display:'flex',gap:8,marginBottom:12,flexWrap:'wrap'}}>
          {['pending','approved','rejected','cancelled',''].map(s=>(
            <button key={s||'all'} className={`btn btn-sm ${statusFil===(s||undefined)?'btn-p':'btn-s'}`} onClick={()=>setSFil(s||undefined)}>
              {s ? s.charAt(0).toUpperCase()+s.slice(1) : 'All'}
            </button>
          ))}
        </div>
        <div className="card"><div className="tw">
          {loading ? <div className="empty"><span className="sp sp-d" style={{width:28,height:28,borderWidth:3}}/></div>
          : leaves.length===0 ? <div className="empty">No leave requests</div>
          : <table><thead><tr><th>Employee</th><th>Type</th><th>From</th><th>To</th><th>Days</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>{leaves.map(l=>(
              <tr key={l._id}>
                <td><div className="fb tsm">{l.employee?.name}</div><div className="tc tsm">{l.employee?.department}</div></td>
                <td><span className="badge b-in">{l.leaveType}</span></td>
                <td className="tsm">{fDL(l.startDate)}</td>
                <td className="tsm">{fDL(l.endDate)}</td>
                <td className="fb">{l.totalDays}</td>
                <td className="tsm" style={{maxWidth:140}}>{l.reason}</td>
                <td>{sb(l.status)}</td>
                <td><div style={{display:'flex',gap:4,flexWrap:'wrap'}}>
                  {l.status==='pending' && <>
                    <button className="btn btn-ok btn-sm" onClick={()=>{setRevM(l);setRN('');}}>Approve</button>
                    <button className="btn btn-x btn-sm" onClick={()=>{setRevM(l);setRN('');}}>Reject</button>
                  </>}
                  <button className="btn btn-s btn-sm" onClick={()=>{setEditM(l);setEF({leaveType:l.leaveType,startDate:l.startDate?new Date(l.startDate).toISOString().split('T')[0]:'',endDate:l.endDate?new Date(l.endDate).toISOString().split('T')[0]:'',reason:l.reason,status:l.status});}}>Edit</button>
                  <button className="btn btn-x btn-sm" onClick={()=>doDel(l._id)}>Delete</button>
                </div></td>
              </tr>
            ))}</tbody>
          </table>}
        </div></div>
      </>}

      {/* ── Balances Tab ── */}
      {tab==='balances' && <div className="card"><div className="tw">
        <table><thead><tr><th>Employee</th><th>Annual (10)</th><th>Sick (3)</th><th>Casual (2)</th><th>Paid (2)</th><th>Unpaid (1)</th><th>Other (2)</th><th>History</th><th>Actions</th></tr></thead>
          <tbody>{balances.map(b=>{
            const rem = t => (t?.total||0) - (t?.used||0);
            const cell = key => (
              <td>
                <span style={{color: rem(b[key])===0?'var(--danger)':'var(--success)',fontWeight:700}}>{rem(b[key])} left</span>
                <div className="tc tsm">{b[key]?.used||0} / {b[key]?.total||LLIMITS[key]}</div>
              </td>
            );
            return (
              <tr key={b._id}>
                <td><div className="fb tsm">{b.employee?.name}</div><div className="tc tsm">{b.employee?.employeeId}</div></td>
                {cell('annual')}
                {cell('sick')}
                {cell('casual')}
                {cell('paid')}
                {cell('unpaid')}
                {cell('other')}
                <td><span className="badge b-mu">{(b.history||[]).length} yr(s)</span></td>
                <td><div style={{display:'flex',gap:4,flexWrap:'wrap'}}>
                  <button className="btn btn-s btn-sm" onClick={()=>{setBalM(b);setBE({
                    annual: b.annual?.total ?? LLIMITS.annual,
                    sick:   b.sick?.total   ?? LLIMITS.sick,
                    casual: b.casual?.total ?? LLIMITS.casual,
                    paid:   b.paid?.total   ?? LLIMITS.paid,
                    unpaid: b.unpaid?.total ?? LLIMITS.unpaid,
                    other:  b.other?.total  ?? LLIMITS.other,
                  });}}>Adjust</button>
                  <button className="btn btn-ok btn-sm" onClick={()=>setRenewM(b)}>Renew Year</button>
                </div></td>
              </tr>
            );
          })}</tbody>
        </table>
        {balances.length===0 && <div className="empty">No leave balances yet. Created when employees apply.</div>}
      </div></div>}

      {/* ── Encashments Tab ── */}
      {tab==='encashments' && <div className="card"><div className="tw">
        {encashments.length===0 ? <div className="empty">No encashments processed yet</div>
        : <table><thead><tr><th>Employee</th><th>Categories</th><th>Total Days</th><th>Amount</th><th>Year</th><th>Date</th><th>Notes</th><th>Actions</th></tr></thead>
          <tbody>{encashments.map(e=>(
            <tr key={e._id}>
              <td><div className="fb tsm">{e.employee?.name}</div><div className="tc tsm">{e.employee?.employeeId}</div></td>
              <td><div style={{display:'flex',gap:4,flexWrap:'wrap'}}>{(e.items||[]).map((it,i)=>(
                <span key={i} className="badge b-in">{it.leaveType}: {it.leaveDays}d</span>
              ))}</div></td>
              <td className="fb">{(e.items||[]).reduce((s,i)=>s+i.leaveDays,0)}</td>
              <td style={{color:'var(--success)',fontWeight:700}}>{pkL(e.totalAmount)}</td>
              <td>{e.year}</td>
              <td className="tsm">{fDL(e.createdAt)}</td>
              <td className="tsm">{e.notes||'N/A'}</td>
              <td><div style={{display:'flex',gap:4}}>
                <button className="btn btn-s btn-sm" onClick={()=>openEncEdit(e)}>Edit</button>
                <button className="btn btn-x btn-sm" onClick={()=>doDelEncash(e._id)}>Delete</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>}

      {/* ── Holidays Tab ── */}
      {tab==='holidays' && <div className="card"><div className="tw">
        {holidays.length===0 ? <div className="empty">No holidays added yet</div>
        : <table><thead><tr><th>Holiday</th><th>Date</th><th>Type</th><th>Description</th><th>Action</th></tr></thead>
          <tbody>{holidays.map(h=>(
            <tr key={h._id}>
              <td className="fb">{h.name}</td>
              <td>{fDL(h.date)}</td>
              <td><span className="badge b-in">{h.type}</span></td>
              <td className="tsm">{h.description||'N/A'}</td>
              <td><button className="btn btn-x btn-sm" onClick={async()=>{ try{await deleteHoliday(h._id);toast.success('Removed');load();}catch{toast.error('Failed');} }}>Remove</button></td>
            </tr>
          ))}</tbody>
        </table>}
      </div></div>}

      {/* ── Review Modal ── */}
      {reviewModal && <div className="ov" onClick={()=>setRevM(null)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Review Leave — {reviewModal.employee?.name}</h3><button className="mc" onClick={()=>setRevM(null)}><X size={18}/></button></div>
        <div className="al al-i" style={{marginBottom:10}}><span className="badge b-in">{reviewModal.leaveType}</span> {fDL(reviewModal.startDate)} to {fDL(reviewModal.endDate)} ({reviewModal.totalDays} days)</div>
        <div className="fg"><label>Review Note (optional)</label><textarea className="fc" rows={3} value={revNote} onChange={e=>setRN(e.target.value)}/></div>
        <div className="mf">
          <button className="btn btn-s" onClick={()=>setRevM(null)}>Cancel</button>
          <button className="btn btn-ok" onClick={()=>doReview('approved')}>Approve</button>
          <button className="btn btn-x" onClick={()=>doReview('rejected')}>Reject</button>
        </div>
      </div></div>}

      {/* ── Assign Modal ── */}
      {assignModal && <div className="ov" onClick={()=>setAssign(false)}><div className="modal" style={{maxWidth:520}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Assign Leave to Employee</h3><button className="mc" onClick={()=>setAssign(false)}><X size={18}/></button></div>
        <div className="fg"><label>Employee</label><select className="fc" value={assignForm.employeeId} onChange={e=>setAF(f=>({...f,employeeId:e.target.value}))}>
          <option value="">Select employee...</option>{employees.map(e=><option key={e._id} value={e._id}>{e.name} ({e.employeeId})</option>)}
        </select></div>
        <div className="fr">
          <div className="fg"><label>Leave Type</label><select className="fc" value={assignForm.leaveType} onChange={e=>setAF(f=>({...f,leaveType:e.target.value}))}>{LTYPES.map(t=><option key={t} value={t}>{t}</option>)}</select></div>
          <div className="fg"><label>Status</label><select className="fc" value={assignForm.status} onChange={e=>setAF(f=>({...f,status:e.target.value}))}><option value="approved">Approved</option><option value="pending">Pending</option></select></div>
        </div>
        <div className="fr">
          <div className="fg"><label>Start Date</label><input className="fc" type="date" value={assignForm.startDate} onChange={e=>setAF(f=>({...f,startDate:e.target.value}))}/></div>
          <div className="fg"><label>End Date</label><input className="fc" type="date" value={assignForm.endDate} onChange={e=>setAF(f=>({...f,endDate:e.target.value}))}/></div>
        </div>
        <div className="fg"><label>Reason</label><input className="fc" value={assignForm.reason} onChange={e=>setAF(f=>({...f,reason:e.target.value}))} placeholder="Reason for this leave..."/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setAssign(false)}>Cancel</button><button className="btn btn-ok" onClick={doAssign}>Assign Leave</button></div>
      </div></div>}

      {/* ── Edit Leave Modal ── */}
      {editModal && <div className="ov" onClick={()=>setEditM(null)}><div className="modal" style={{maxWidth:500}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Edit Leave — {editModal.employee?.name}</h3><button className="mc" onClick={()=>setEditM(null)}><X size={18}/></button></div>
        <div className="fr">
          <div className="fg"><label>Leave Type</label><select className="fc" value={editForm.leaveType||''} onChange={e=>setEF(f=>({...f,leaveType:e.target.value}))}>{LTYPES.map(t=><option key={t} value={t}>{t}</option>)}</select></div>
          <div className="fg"><label>Status</label><select className="fc" value={editForm.status||''} onChange={e=>setEF(f=>({...f,status:e.target.value}))}>
            <option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="cancelled">Cancelled</option>
          </select></div>
        </div>
        <div className="fr">
          <div className="fg"><label>Start Date</label><input className="fc" type="date" value={editForm.startDate||''} onChange={e=>setEF(f=>({...f,startDate:e.target.value}))}/></div>
          <div className="fg"><label>End Date</label><input className="fc" type="date" value={editForm.endDate||''} onChange={e=>setEF(f=>({...f,endDate:e.target.value}))}/></div>
        </div>
        <div className="fg"><label>Reason</label><input className="fc" value={editForm.reason||''} onChange={e=>setEF(f=>({...f,reason:e.target.value}))}/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setEditM(null)}>Cancel</button><button className="btn btn-ok" onClick={doEdit}>Save Changes</button></div>
      </div></div>}

      {/* ── Balance Adjust Modal ── */}
      {balModal && <div className="ov" onClick={()=>setBalM(null)}><div className="modal" style={{maxWidth:560}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Adjust Balance — {balModal.employee?.name}</h3><button className="mc" onClick={()=>setBalM(null)}><X size={18}/></button></div>
        <div className="fr">
          <div className="fg"><label>Annual Total</label><input className="fc" type="number" min="0" max="60" value={balEdit.annual} onChange={e=>setBE(v=>({...v,annual:Number(e.target.value)}))}/></div>
          <div className="fg"><label>Sick Total</label><input className="fc" type="number" min="0" max="60" value={balEdit.sick} onChange={e=>setBE(v=>({...v,sick:Number(e.target.value)}))}/></div>
          <div className="fg"><label>Casual Total</label><input className="fc" type="number" min="0" max="60" value={balEdit.casual} onChange={e=>setBE(v=>({...v,casual:Number(e.target.value)}))}/></div>
        </div>
        <div className="fr">
          <div className="fg"><label>Paid Total</label><input className="fc" type="number" min="0" max="60" value={balEdit.paid} onChange={e=>setBE(v=>({...v,paid:Number(e.target.value)}))}/></div>
          <div className="fg"><label>Unpaid Total</label><input className="fc" type="number" min="0" max="60" value={balEdit.unpaid} onChange={e=>setBE(v=>({...v,unpaid:Number(e.target.value)}))}/></div>
          <div className="fg"><label>Other Total</label><input className="fc" type="number" min="0" max="60" value={balEdit.other} onChange={e=>setBE(v=>({...v,other:Number(e.target.value)}))}/></div>
        </div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setBalM(null)}>Cancel</button><button className="btn btn-ok" onClick={doBalance}>Update Balance</button></div>
      </div></div>}

      {/* ── Renew Modal ── */}
      {renewModal && <div className="ov" onClick={()=>setRenewM(null)}><div className="modal" style={{maxWidth:560}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Annual Leave Renewal — {renewModal.employee?.name}</h3><button className="mc" onClick={()=>setRenewM(null)}><X size={18}/></button></div>
        <div className="al al-w" style={{marginBottom:10}}>
          This will save the current year leave data to history and reset all balances to default limits (Annual 10, Sick 3, Casual 2, Paid 2, Unpaid 1, Other 2) for the new year.
        </div>
        <div style={{marginBottom:10,fontSize:'0.8rem',display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:6}}>
          {LTYPES.map(t=>(
            <div key={t}><span className="fb" style={{textTransform:'capitalize'}}>{t}</span>: {renewModal[t]?.used||0}/{renewModal[t]?.total||LLIMITS[t]}</div>
          ))}
        </div>
        {(renewModal.history||[]).length>0 && <div style={{marginBottom:10}}>
          <div className="fb tsm" style={{marginBottom:4}}>Previous Years</div>
          {renewModal.history.map((h,i)=>(
            <div key={i} style={{display:'flex',gap:10,padding:'4px 0',borderBottom:'1px solid var(--border)',fontSize:'0.78rem',flexWrap:'wrap'}}>
              <span className="fb">{h.year}</span>
              {LTYPES.map(t=>(
                <span key={t} style={{textTransform:'capitalize'}}>{t} {h[t]?.used||0}/{h[t]?.total||0}</span>
              ))}
            </div>
          ))}
        </div>}
        <div className="mf"><button className="btn btn-s" onClick={()=>setRenewM(null)}>Cancel</button><button className="btn btn-ok" onClick={doRenew}>Confirm Renewal</button></div>
      </div></div>}

      {/* ── Encash Modal (multi-category) ── */}
      {encashModal && <div className="ov" onClick={()=>setEncM(null)}><div className="modal" style={{maxWidth:560}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Process Leave Encashment</h3><button className="mc" onClick={()=>setEncM(null)}><X size={18}/></button></div>
        <div className="al al-i" style={{marginBottom:10}}>Amount is auto-calculated as (Monthly Salary / 30) x Days for each selected category. Added to Finance automatically.</div>
        <div className="fg"><label>Employee</label><select className="fc" value={encForm.employeeId} onChange={e=>setEnF(f=>({...f,employeeId:e.target.value}))}>
          <option value="">Select employee...</option>{employees.map(e=><option key={e._id} value={e._id}>{e.name} ({e.employeeId})</option>)}
        </select></div>
        <div className="fb tsm" style={{margin:'8px 0 4px'}}>Select leave categories to encash</div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:10}}>
          {encForm.items.map((item,idx)=>(
            <div key={item.leaveType} style={{display:'flex',alignItems:'center',gap:8,background:'var(--surface)',borderRadius:8,padding:'8px 10px'}}>
              <input type="checkbox" checked={item.selected} onChange={e=>{
                const items=[...encForm.items]; items[idx]={...items[idx],selected:e.target.checked}; setEnF(f=>({...f,items}));
              }}/>
              <span style={{textTransform:'capitalize',minWidth:60}}>{item.leaveType}</span>
              <input className="fc" type="number" min="0" placeholder="Days" disabled={!item.selected} value={item.leaveDays} onChange={e=>{
                const items=[...encForm.items]; items[idx]={...items[idx],leaveDays:e.target.value}; setEnF(f=>({...f,items}));
              }} style={{flex:1}}/>
            </div>
          ))}
        </div>
        <div className="fg"><label>Notes (optional)</label><input className="fc" value={encForm.notes} onChange={e=>setEnF(f=>({...f,notes:e.target.value}))}/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setEncM(null)}>Cancel</button><button className="btn btn-ok" onClick={doEncash}>Process Encashment</button></div>
      </div></div>}

      {/* ── Edit Encashment Modal ── */}
      {encEditModal && <div className="ov" onClick={()=>setEncEditM(null)}><div className="modal" style={{maxWidth:560}} onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Edit Encashment — {encEditModal.employee?.name}</h3><button className="mc" onClick={()=>setEncEditM(null)}><X size={18}/></button></div>
        <div className="al al-i" style={{marginBottom:10}}>Editing will revert old balances and re-apply the new selection.</div>
        <div className="fb tsm" style={{margin:'8px 0 4px'}}>Leave categories</div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8,marginBottom:10}}>
          {encEditForm.items.map((item,idx)=>(
            <div key={item.leaveType} style={{display:'flex',alignItems:'center',gap:8,background:'var(--surface)',borderRadius:8,padding:'8px 10px'}}>
              <input type="checkbox" checked={item.selected} onChange={e=>{
                const items=[...encEditForm.items]; items[idx]={...items[idx],selected:e.target.checked}; setEnEF(f=>({...f,items}));
              }}/>
              <span style={{textTransform:'capitalize',minWidth:60}}>{item.leaveType}</span>
              <input className="fc" type="number" min="0" placeholder="Days" disabled={!item.selected} value={item.leaveDays} onChange={e=>{
                const items=[...encEditForm.items]; items[idx]={...items[idx],leaveDays:e.target.value}; setEnEF(f=>({...f,items}));
              }} style={{flex:1}}/>
            </div>
          ))}
        </div>
        <div className="fg"><label>Notes (optional)</label><input className="fc" value={encEditForm.notes} onChange={e=>setEnEF(f=>({...f,notes:e.target.value}))}/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setEncEditM(null)}>Cancel</button><button className="btn btn-ok" onClick={doEditEncash}>Save Changes</button></div>
      </div></div>}

      {/* ── Add Holiday Modal ── */}
      {holModal && <div className="ov" onClick={()=>setHolM(false)}><div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="mh"><h3>Add Holiday</h3><button className="mc" onClick={()=>setHolM(false)}><X size={18}/></button></div>
        <div className="fg"><label>Holiday Name</label><input className="fc" value={newHol.name} onChange={e=>setNH(h=>({...h,name:e.target.value}))} placeholder="e.g. Eid ul Fitr"/></div>
        <div className="fg"><label>Date</label><input className="fc" type="date" value={newHol.date} onChange={e=>setNH(h=>({...h,date:e.target.value}))}/></div>
        <div className="fg"><label>Type</label><select className="fc" value={newHol.type} onChange={e=>setNH(h=>({...h,type:e.target.value}))}><option value="public">Public Holiday</option><option value="eid">Eid Holiday</option><option value="company">Company Holiday</option><option value="other">Other</option></select></div>
        <div className="fg"><label>Description (optional)</label><input className="fc" value={newHol.description} onChange={e=>setNH(h=>({...h,description:e.target.value}))}/></div>
        <div className="mf"><button className="btn btn-s" onClick={()=>setHolM(false)}>Cancel</button><button className="btn btn-ok" onClick={doAddHol}>Add Holiday</button></div>
      </div></div>}
    </div>
  );
}




