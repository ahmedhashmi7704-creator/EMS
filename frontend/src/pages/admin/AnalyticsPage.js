import React, { useEffect, useState, useRef } from 'react';
import { getEmployees, allAttendance, allLeaves, allPayroll } from '../../api';
import { BarChart, PieChart } from '../../components/Charts';
import { RefreshCw } from 'lucide-react';

const M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

export default function AnalyticsPage() {
  const [charts, setCharts] = useState({});
  const [loading, setLoading] = useState(true);
  const fetched = useRef(false);
  const year = new Date().getFullYear();

  const load = async (force = false) => {
    if (!force && fetched.current) return;
    fetched.current = true;
    setLoading(true);
    try {
      const [eR, aR, lR, pR] = await Promise.allSettled([getEmployees(), allAttendance({ year }), allLeaves(), allPayroll({ year })]);
      const emps   = eR.status === 'fulfilled' ? eR.value.data.data   : [];
      const atts   = aR.status === 'fulfilled' ? aR.value.data.data   : [];
      const leaves = lR.status === 'fulfilled' ? lR.value.data.data   : [];
      const pays   = pR.status === 'fulfilled' ? pR.value.data.data   : [];

      const dm = {}; emps.forEach(e => { dm[e.department] = (dm[e.department]||0)+1; });
      const deptBar  = { categories: Object.keys(dm), series: [{ name: 'Count', data: Object.values(dm) }] };
      const empPie   = [{ name: 'Active', y: emps.filter(e=>e.isActive).length }, { name: 'Inactive', y: emps.filter(e=>!e.isActive).length }].filter(d=>d.y>0);

      const attM = new Array(12).fill(0); atts.forEach(a => attM[new Date(a.date).getMonth()]++);
      const attBar = { categories: M, series: [{ name: 'Check-ins', data: attM }] };
      const st = { present:0, late:0, absent:0 }; atts.forEach(a => { if(st[a.status]!==undefined) st[a.status]++; });
      const attPie = [{ name:'Present', y:st.present },{ name:'Late', y:st.late },{ name:'Absent', y:st.absent }].filter(d=>d.y>0);

      const lm = new Array(12).fill(0); leaves.forEach(l => lm[new Date(l.startDate).getMonth()]++);
      const leaveBar = { categories: M, series: [{ name: 'Requests', data: lm }] };
      const ls = { pending:0, approved:0, rejected:0 }; leaves.forEach(l => { if(ls[l.status]!==undefined) ls[l.status]++; });
      const leavePie = [{ name:'Pending',y:ls.pending },{ name:'Approved',y:ls.approved },{ name:'Rejected',y:ls.rejected }].filter(d=>d.y>0);

      const pm = new Array(12).fill(0); pays.forEach(p => { if(p.month>=1&&p.month<=12) pm[p.month-1]+=p.netSalary||0; });
      const payBar = { categories: M, series: [{ name: 'Net Salary (PKR)', data: pm }] };
      const ps = { paid:0, processed:0, draft:0 }; pays.forEach(p => { if(ps[p.status]!==undefined) ps[p.status]++; });
      const payPie = [{ name:'Paid',y:ps.paid },{ name:'Pending',y:ps.processed },{ name:'Draft',y:ps.draft }].filter(d=>d.y>0);

      setCharts({ deptBar, empPie, attBar, attPie, leaveBar, leavePie, payBar, payPie });
    } catch(e) { console.error(e); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <div className="empty" style={{ marginTop: 80 }}><span className="sp sp-d" style={{ width: 36, height: 36, borderWidth: 3 }} /></div>;

  const Sec = ({ title, bar, pie }) => (
    <div className="mb6">
      <h3 style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--muted)', marginBottom: 12 }}>{title}</h3>
      <div className="two-col">
        <div className="card"><div className="ch"><h3>📊 Bar Chart</h3></div><div className="cb" style={{ padding: 10 }}>{bar?.categories?.length ? <BarChart categories={bar.categories} series={bar.series} /> : <div className="empty"><p>No data</p></div>}</div></div>
        <div className="card"><div className="ch"><h3>🥧 Pie Chart</h3></div><div className="cb" style={{ padding: 10 }}>{pie?.length ? <PieChart data={pie} /> : <div className="empty"><p>No data</p></div>}</div></div>
      </div>
    </div>
  );

  return (
    <div className="fade-in">
      <div className="jb mb6">
        <div><h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Analytics — {year}</h2><p className="tc tsm">Complete visual overview</p></div>
        <button className="btn btn-s btn-sm" onClick={() => { fetched.current = false; load(true); }}><RefreshCw size={13} /> Refresh</button>
      </div>
      <Sec title="👥 Employees"  bar={charts.deptBar}  pie={charts.empPie} />
      <Sec title="🕐 Attendance" bar={charts.attBar}   pie={charts.attPie} />
      <Sec title="📋 Leaves"     bar={charts.leaveBar} pie={charts.leavePie} />
      <Sec title="💰 Payroll"    bar={charts.payBar}   pie={charts.payPie} />
    </div>
  );
}
