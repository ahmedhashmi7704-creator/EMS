import React, { useEffect, useState, useRef } from 'react';
import toast from 'react-hot-toast';
import { getOrganization, updateOrganization } from '../../api';
import Avatar, { fileToCompressedDataUrl } from '../../components/Avatar';
import { Building2, Upload } from 'lucide-react';

export default function OrganizationPage() {
  const [form, setForm] = useState(null);
  const [loading, setL] = useState(true);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  const load = async () => {
    setL(true);
    try { const r = await getOrganization(); setForm(r.data.data); }
    catch { toast.error('Failed to load organization profile'); }
    setL(false);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const doSave = async () => {
    setSaving(true);
    try {
      const r = await updateOrganization(form);
      setForm(r.data.data);
      toast.success(r.data.message || 'Organization profile updated.');
    } catch (e) { toast.error(e.response?.data?.message || 'Failed to update.'); }
    setSaving(false);
  };

  const handleLogo = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 240, 0.9);
      setForm(f => ({ ...f, logo: dataUrl }));
    } catch (err) { toast.error(err.message || 'Could not process image'); }
    e.target.value = '';
  };

  if (loading || !form) return <div className="empty"><span className="sp sp-d" style={{ width: 30, height: 30, borderWidth: 3 }} /></div>;

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Organization Profile</h2><p className="tc tsm">Company identity, address, contact and tax information</p></div>
      </div>

      <div className="card" style={{ padding: 20, maxWidth: 720 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
          {form.logo
            ? <Avatar src={form.logo} name={form.name || 'Company'} size={84} style={{ borderRadius: 12 }} />
            : <div style={{ width: 84, height: 84, borderRadius: 12, background: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--muted)' }}><Building2 size={32} /></div>}
          <div>
            <button className="btn btn-s btn-sm" onClick={() => fileRef.current?.click()}><Upload size={14} /> Upload Logo</button>
            <input ref={fileRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLogo} />
            {form.logo && <button className="btn btn-x btn-sm" style={{ marginLeft: 8 }} onClick={() => setForm(f => ({ ...f, logo: '' }))}>Remove</button>}
          </div>
        </div>

        <div className="fg"><label>Company Name</label><input className="fc" value={form.name || ''} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. HRMS Pvt Ltd" /></div>

        <div className="fg"><label>Address</label><textarea className="fc" rows={2} value={form.address || ''} onChange={e => setForm(f => ({ ...f, address: e.target.value }))} placeholder="Street, City, Country" /></div>

        <div className="fr">
          <div className="fg"><label>Phone</label><input className="fc" value={form.phone || ''} onChange={e => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="+92 ..." /></div>
          <div className="fg"><label>Email</label><input className="fc" type="email" value={form.email || ''} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="info@company.com" /></div>
        </div>

        <div className="fg"><label>Website</label><input className="fc" value={form.website || ''} onChange={e => setForm(f => ({ ...f, website: e.target.value }))} placeholder="https://company.com" /></div>

        <div className="fr">
          <div className="fg"><label>Tax / NTN Number</label><input className="fc" value={form.taxId || ''} onChange={e => setForm(f => ({ ...f, taxId: e.target.value }))} placeholder="e.g. 1234567-8" /></div>
          <div className="fg"><label>Registration Number</label><input className="fc" value={form.registrationNumber || ''} onChange={e => setForm(f => ({ ...f, registrationNumber: e.target.value }))} placeholder="Company registration no." /></div>
        </div>

        <div className="mf"><button className="btn btn-ok" style={{ width: 'auto' }} onClick={doSave} disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button></div>
      </div>
    </div>
  );
}
