import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import Avatar, { fileToCompressedDataUrl } from '../components/Avatar';
import { uploadMyPicture, removeMyPicture, changeMyPassword, updateMyProfile } from '../api';
import toast from 'react-hot-toast';
import { Camera, KeyRound, User, Phone, MapPin, CreditCard, CalendarDays, Users, Building, Briefcase, Save, Trash2 } from 'lucide-react';

const ROLE_LABEL = { super_admin: 'Super Admin', admin: 'Admin', hr_head: 'HR Head', employee: 'Employee' };

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const fileRef  = useRef(null);

  const [picUploading, setPicU] = useState(false);
  const [tab, setTab]           = useState('info');

  // ── Info form ──────────────────────────────────────────────────────────────
  const [info, setInfo] = useState({
    name:            user?.name || '',
    phone:           user?.phone || '',
    address:         user?.address || '',
    gender:          user?.gender || '',
    dateOfBirth:     user?.dateOfBirth ? new Date(user.dateOfBirth).toISOString().split('T')[0] : '',
    cnic:            user?.cnic || '',
    bankName:        user?.bankDetails?.bankName || '',
    accountNumber:   user?.bankDetails?.accountNumber || '',
    emergencyName:   user?.emergencyContact?.name || '',
    emergencyPhone:  user?.emergencyContact?.phone || '',
    emergencyRel:    user?.emergencyContact?.relation || '',
  });
  const [infoL, setInfoL] = useState(false);

  // ── Password form ──────────────────────────────────────────────────────────
  const [pw, setPw]     = useState({ current: '', newPw: '', confirm: '' });
  const [pwL, setPwL]   = useState(false);
  const [pwShow, setPwShow] = useState({ current: false, newPw: false, confirm: false });

  // Re-sync info when user updates (e.g. after refreshUser)
  useEffect(() => {
    if (user) {
      setInfo({
        name:           user.name || '',
        phone:          user.phone || '',
        address:        user.address || '',
        gender:         user.gender || '',
        dateOfBirth:    user.dateOfBirth ? new Date(user.dateOfBirth).toISOString().split('T')[0] : '',
        cnic:           user.cnic || '',
        bankName:       user.bankDetails?.bankName || '',
        accountNumber:  user.bankDetails?.accountNumber || '',
        emergencyName:  user.emergencyContact?.name || '',
        emergencyPhone: user.emergencyContact?.phone || '',
        emergencyRel:   user.emergencyContact?.relation || '',
      });
    }
  }, [user]);

  // ── Profile picture ────────────────────────────────────────────────────────
  const pickPic = () => fileRef.current?.click();

  const handlePic = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPicU(true);
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 400, 0.85);
      const r = await uploadMyPicture(dataUrl);
      toast.success(r.data.message || 'Profile picture updated!');
      if (refreshUser) await refreshUser();
    } catch (err) {
      toast.error(err.response?.data?.message || err.message || 'Upload failed');
    }
    setPicU(false);
    e.target.value = '';
  };

  const removePic = async () => {
    if (!user?.profilePicture) return;
    setPicU(true);
    try {
      await removeMyPicture();
      toast.success('Profile picture removed');
      if (refreshUser) await refreshUser();
    } catch { toast.error('Failed to remove picture'); }
    setPicU(false);
  };

  // ── Save info ──────────────────────────────────────────────────────────────
  const saveInfo = async () => {
    setInfoL(true);
    try {
      await updateMyProfile({
        name:    info.name,
        phone:   info.phone,
        address: info.address,
        gender:  info.gender,
        dateOfBirth:      info.dateOfBirth || undefined,
        cnic:             info.cnic,
        bankDetails:      { bankName: info.bankName, accountNumber: info.accountNumber },
        emergencyContact: { name: info.emergencyName, phone: info.emergencyPhone, relation: info.emergencyRel },
      });
      toast.success('Profile updated!');
      if (refreshUser) await refreshUser();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update');
    }
    setInfoL(false);
  };

  // ── Change password ────────────────────────────────────────────────────────
  const changePw = async () => {
    if (!pw.current || !pw.newPw || !pw.confirm) { toast.error('All fields required'); return; }
    if (pw.newPw !== pw.confirm) { toast.error('New passwords do not match'); return; }
    if (pw.newPw.length < 6) { toast.error('New password must be at least 6 characters'); return; }
    setPwL(true);
    try {
      const r = await changeMyPassword({ currentPassword: pw.current, newPassword: pw.newPw });
      toast.success(r.data.message || 'Password changed!');
      setPw({ current: '', newPw: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to change password');
    }
    setPwL(false);
  };

  const fi = (k) => (e) => setInfo(p => ({ ...p, [k]: e.target.value }));

  return (
    <div className="fade-in" style={{ maxWidth: 700, margin: '0 auto' }}>

      {/* ── Header card with avatar ── */}
      <div className="card" style={{ marginBottom: 16, padding: '24px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          {/* Avatar with overlay */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <Avatar src={user?.profilePicture} name={user?.name} size={90}
              style={{ border: '3px solid var(--primary)', boxShadow: '0 4px 16px rgba(47,111,237,.2)' }} />
            <button
              onClick={pickPic}
              disabled={picUploading}
              title="Change profile picture"
              style={{
                position: 'absolute', bottom: 2, right: 2,
                width: 28, height: 28, borderRadius: '50%',
                background: 'var(--primary)', border: '2px solid #fff', color: '#fff',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                cursor: 'pointer', padding: 0,
              }}
            >
              {picUploading ? <span className="sp" style={{ width: 10, height: 10, borderWidth: 2 }} /> : <Camera size={13} />}
            </button>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePic} disabled={picUploading} />
          </div>

          {/* Name/role info */}
          <div style={{ flex: 1, minWidth: 180 }}>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 800, marginBottom: 2 }}>{user?.name}</h2>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              <span className="badge b-in">{ROLE_LABEL[user?.role] || 'Employee'}</span>
              {user?.employeeId && <span className="badge b-mu">{user.employeeId}</span>}
              {user?.department && <span className="badge b-wa">{user.department}</span>}
            </div>
            <p className="tc tsm" style={{ marginBottom: 6 }}>{user?.email}</p>
            {user?.position && <p className="tc tsm">{user.position}</p>}
          </div>

          {/* Pic actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignSelf: 'center' }}>
            <button className="btn btn-s btn-sm" onClick={pickPic} disabled={picUploading} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Camera size={13} /> {picUploading ? 'Uploading…' : 'Change Photo'}
            </button>
            {user?.profilePicture && (
              <button className="btn btn-x btn-sm" onClick={removePic} disabled={picUploading} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Trash2 size={13} /> Remove Photo
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Tabs ── */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {[['info', <User size={14} />, 'Personal Info'], ['security', <KeyRound size={14} />, 'Change Password']].map(([k, ic, lbl]) => (
          <button key={k} className={`btn btn-sm ${tab === k ? 'btn-p' : 'btn-s'}`}
            onClick={() => setTab(k)} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            {ic} {lbl}
          </button>
        ))}
      </div>

      {/* ── Personal Info tab ── */}
      {tab === 'info' && (
        <div className="card">
          <div className="ch"><h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><User size={16} /> Personal Information</h3></div>
          <div style={{ padding: '16px 16px 4px' }}>

            {/* Basic */}
            <p className="tc tsm" style={{ marginBottom: 10, fontWeight: 600 }}>Basic Details</p>
            <div className="fr">
              <div className="fg">
                <label><User size={12} style={{ marginRight: 4 }} />Full Name</label>
                <input className="fc" value={info.name} onChange={fi('name')} placeholder="Your full name" />
              </div>
              <div className="fg">
                <label><Phone size={12} style={{ marginRight: 4 }} />Phone</label>
                <input className="fc" value={info.phone} onChange={fi('phone')} placeholder="+92 3xx xxxxxxx" />
              </div>
            </div>
            <div className="fr">
              <div className="fg">
                <label><CreditCard size={12} style={{ marginRight: 4 }} />CNIC</label>
                <input className="fc" value={info.cnic} onChange={fi('cnic')} placeholder="xxxxx-xxxxxxx-x" />
              </div>
              <div className="fg">
                <label><CalendarDays size={12} style={{ marginRight: 4 }} />Date of Birth</label>
                <input className="fc" type="date" value={info.dateOfBirth} onChange={fi('dateOfBirth')} />
              </div>
            </div>
            <div className="fr">
              <div className="fg">
                <label>Gender</label>
                <select className="fc" value={info.gender} onChange={fi('gender')}>
                  <option value="">Not specified</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div className="fg">
                <label><MapPin size={12} style={{ marginRight: 4 }} />Address</label>
                <input className="fc" value={info.address} onChange={fi('address')} placeholder="Your address" />
              </div>
            </div>

            {/* Work info (read-only) */}
            {(user?.department || user?.position || user?.joinDate) && (
              <>
                <div style={{ height: 1, background: 'var(--border)', margin: '14px 0 12px' }} />
                <p className="tc tsm" style={{ marginBottom: 10, fontWeight: 600 }}>Work Information <span style={{ opacity: 0.6 }}>(read-only)</span></p>
                <div className="fr">
                  {user?.department && <div className="fg"><label><Building size={12} style={{ marginRight: 4 }} />Department</label>
                    <input className="fc" value={user.department} disabled style={{ opacity: 0.65 }} /></div>}
                  {user?.position && <div className="fg"><label><Briefcase size={12} style={{ marginRight: 4 }} />Position</label>
                    <input className="fc" value={user.position} disabled style={{ opacity: 0.65 }} /></div>}
                </div>
                {user?.joinDate && (
                  <div className="fg" style={{ maxWidth: 240 }}>
                    <label><CalendarDays size={12} style={{ marginRight: 4 }} />Joining Date</label>
                    <input className="fc" value={new Date(user.joinDate).toLocaleDateString('en-PK')} disabled style={{ opacity: 0.65 }} />
                  </div>
                )}
              </>
            )}

            {/* Bank details */}
            <div style={{ height: 1, background: 'var(--border)', margin: '14px 0 12px' }} />
            <p className="tc tsm" style={{ marginBottom: 10, fontWeight: 600 }}>Bank Details</p>
            <div className="fr">
              <div className="fg"><label>Bank Name</label>
                <input className="fc" value={info.bankName} onChange={fi('bankName')} placeholder="e.g. HBL, MCB, UBL" /></div>
              <div className="fg"><label>Account Number</label>
                <input className="fc" value={info.accountNumber} onChange={fi('accountNumber')} placeholder="Account / IBAN" /></div>
            </div>

            {/* Emergency contact */}
            <div style={{ height: 1, background: 'var(--border)', margin: '14px 0 12px' }} />
            <p className="tc tsm" style={{ marginBottom: 10, fontWeight: 600 }}><Users size={13} style={{ marginRight: 4 }} />Emergency Contact</p>
            <div className="fr">
              <div className="fg"><label>Contact Name</label>
                <input className="fc" value={info.emergencyName} onChange={fi('emergencyName')} placeholder="Full name" /></div>
              <div className="fg"><label>Phone</label>
                <input className="fc" value={info.emergencyPhone} onChange={fi('emergencyPhone')} placeholder="+92 3xx xxxxxxx" /></div>
            </div>
            <div className="fg" style={{ maxWidth: 280 }}>
              <label>Relation</label>
              <input className="fc" value={info.emergencyRel} onChange={fi('emergencyRel')} placeholder="e.g. Spouse, Parent, Sibling" />
            </div>

            {/* Save */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '14px 0 10px' }}>
              <button className="btn btn-ok" onClick={saveInfo} disabled={infoL} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                {infoL ? <span className="sp" /> : <><Save size={14} /> Save Changes</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Change Password tab ── */}
      {tab === 'security' && (
        <div className="card">
          <div className="ch"><h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}><KeyRound size={16} /> Change Password</h3></div>
          <div style={{ padding: '20px 16px' }}>
            <div className="al al-s" style={{ marginBottom: 16 }}>
              Use a strong password. Minimum 6 characters.
            </div>

            {[
              ['current', 'Current Password', 'Your current password'],
              ['newPw',   'New Password',      'At least 6 characters'],
              ['confirm', 'Confirm New Password', 'Re-enter new password'],
            ].map(([k, label, ph]) => (
              <div className="fg" key={k} style={{ position: 'relative' }}>
                <label>{label}</label>
                <div style={{ position: 'relative' }}>
                  <input
                    className="fc"
                    type={pwShow[k] ? 'text' : 'password'}
                    value={pw[k]}
                    onChange={e => setPw(p => ({ ...p, [k]: e.target.value }))}
                    placeholder={ph}
                    style={{ paddingRight: 44 }}
                  />
                  <button
                    type="button"
                    onClick={() => setPwShow(s => ({ ...s, [k]: !s[k] }))}
                    style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted)', fontSize: '0.75rem', padding: '0 4px' }}
                  >
                    {pwShow[k] ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>
            ))}

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
              <button className="btn btn-ok" onClick={changePw} disabled={pwL} style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                {pwL ? <span className="sp" /> : <><KeyRound size={14} /> Change Password</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
