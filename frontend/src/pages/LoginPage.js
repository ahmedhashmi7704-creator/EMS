import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { login, register } from '../api';
import { Mail, Lock, User,  Briefcase } from 'lucide-react';
import toast from 'react-hot-toast';
import navlogo from '../assets/Bitech.png';
// import { color } from 'highcharts';
const DEPTS = ['Engineering', 'Marketing', 'Finance', 'HR', 'Sales', 'Operations', 'Design', 'Legal'];

export default function LoginPage() {
  const { login: authLogin } = useAuth();
  const [tab, setTab]     = useState('login');   // 'login' | 'register'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm]   = useState({ name: '', email: '', password: '', confirmPassword: '', department: '', position: '' });

  const set = (k, v) => { setForm(f => ({ ...f, [k]: v })); setError(''); };

  const handleLogin = async e => {
    e.preventDefault();
    if (!form.email || !form.password) { setError('Please enter email and password.'); return; }
    setLoading(true); setError('');
    try {
      const res = await login({ email: form.email, password: form.password });
      authLogin(res.data.token, res.data.user, res.data.userType);
      toast.success(`Welcome back, ${res.data.user.name}!`);
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed.');
    } finally { setLoading(false); }
  };

  const handleRegister = async e => {
    e.preventDefault();
    if (!form.name || !form.email || !form.password || !form.department || !form.position) { setError('All fields required.'); return; }
    if (form.password !== form.confirmPassword) { setError('Passwords do not match.'); return; }
    setLoading(true); setError('');
    try {
      const res = await register({ name: form.name, email: form.email, password: form.password, department: form.department, position: form.position });
      authLogin(res.data.token, res.data.user, 'employee');
      toast.success('Account created!');
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed.');
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-head">
          <div className="auth-logo">
            <img src={navlogo} alt="Company Logo" style={{width:"180px", height:"75px"}}/>
          </div>
        
          <p  style={{color:"#15c53c"}}>Employees <span style={{color:"#2f6fed"}}> Management System </span></p>
          <div className="auth-tabs">
            <button className={`auth-tab ${tab === 'login' ? 'active' : ''}`} onClick={() => { setTab('login'); setError(''); }} >Sign In</button>
            <button className={`auth-tab ${tab === 'register' ? 'active' : ''}`} onClick={() => { setTab('register'); setError(''); }}>Register</button>
          </div>
        </div>

        <div className="auth-body">
          {tab === 'login' ? (
            <>
              <h2>Welcome Back</h2>
              <p className="sub">Sign in with your email.</p>
              {error && <div className="al al-e">⚠ {error}</div>}
              <form onSubmit={handleLogin}>
                <div className="fg">
                  <label>Email Address</label>
                  <div className="iw">
                    <Mail className="ii" />
                    <input className="fc" type="email" placeholder="you@company.com" value={form.email} onChange={e => set('email', e.target.value)} autoComplete="email" />
                  </div>
                </div>
                <div className="fg">
                  <label>Password</label>
                  <div className="iw">
                    <Lock className="ii" />
                    <input className="fc" type="password" placeholder="••••••••" value={form.password} onChange={e => set('password', e.target.value)} autoComplete="current-password" />
                  </div>
                </div>
                <button type="submit" className="btn btn-p" disabled={loading} >
                  {loading ? <span className="sp" /> : 'Sign In'}
                </button>
              </form>
            
            </>
          ) : (
            <>
              <h2>Create Employee Account</h2>
              <p className="sub">Register as an employee to access your Office portal.</p>
              {error && <div className="al al-e">⚠ {error}</div>}
              <form onSubmit={handleRegister}>
                <div className="fg">
                  <label>Full Name</label>
                  <div className="iw">
                    <User className="ii" />
                    <input className="fc" placeholder="John Doe" value={form.name} onChange={e => set('name', e.target.value)} />
                  </div>
                </div>
                <div className="fg">
                  <label>Email</label>
                  <div className="iw">
                    <Mail className="ii" />
                    <input className="fc" type="email" placeholder="you@company.com" value={form.email} onChange={e => set('email', e.target.value)} />
                  </div>
                </div>
                <div className="fr">
                  <div className="fg">
                    <label>Department</label>
                    <select className="fc" value={form.department} onChange={e => set('department', e.target.value)}>
                      <option value="">Select...</option>
                      {DEPTS.map(d => <option key={d}>{d}</option>)}
                    </select>
                  </div>
                  <div className="fg">
                    <label>Position</label>
                    <div className="iw">
                      <Briefcase className="ii" />
                      <input className="fc" placeholder="Developer" value={form.position} onChange={e => set('position', e.target.value)} style={{ paddingLeft: 38 }} />
                    </div>
                  </div>
                </div>
                <div className="fg">
                  <label>Password <span className="tc tsm">(8+ chars, upper, lower, number, symbol)</span></label>
                  <div className="iw">
                    <Lock className="ii" />
                    <input className="fc" type="password" placeholder="••••••••" value={form.password} onChange={e => set('password', e.target.value)} />
                  </div>
                </div>
                <div className="fg">
                  <label>Confirm Password</label>
                  <div className="iw">
                    <Lock className="ii" />
                    <input className="fc" type="password" placeholder="••••••••" value={form.confirmPassword} onChange={e => set('confirmPassword', e.target.value)} />
                  </div>
                </div>
                <button type="submit" className="btn btn-p" disabled={loading}>
                  {loading ? <span className="sp" /> : 'Create Account'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
