import { jsPDF } from 'jspdf';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const fD = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
const fT = d => d ? new Date(d).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}) : 'N/A';
const pk = n => `PKR ${(n||0).toLocaleString()}`;

export async function downloadReportAsPDF(report) {
  const d   = report.data || {};
  const emp = d.employee || {};
  const att = d.attendance?.summary || {};
  const period = `${MONTHS[(report.month||1)-1]} ${report.year}`;

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = pdf.internal.pageSize.getWidth();
  let y = 0;

  const addPage = () => { pdf.addPage(); y = 15; };
  const checkY = (needed = 10) => { if (y + needed > 275) addPage(); };

  // Header
  pdf.setFillColor(30, 64, 175);
  pdf.rect(0, 0, W, 28, 'F');
  pdf.setTextColor(255, 255, 255);
  pdf.setFontSize(16); pdf.setFont('helvetica','bold');
  pdf.text('HRMS  -  Monthly Employee Report', 14, 12);
  pdf.setFontSize(10); pdf.setFont('helvetica','normal');
  pdf.text(period, 14, 20);
  pdf.text(`Generated: ${new Date().toLocaleDateString('en-PK')}`, W - 14, 20, { align: 'right' });
  y = 36;

  // Employee Info
  pdf.setTextColor(30, 41, 59);
  pdf.setFontSize(11); pdf.setFont('helvetica','bold');
  pdf.text('Employee Information', 14, y); y += 6;
  pdf.setDrawColor(191, 219, 254); pdf.setLineWidth(0.4);
  pdf.line(14, y, W - 14, y); y += 5;
  pdf.setFontSize(9);
  const empFields = [
    ['Name', emp.name||'N/A'],['Employee ID', emp.employeeId||'N/A'],
    ['Department', emp.department||'N/A'],['Position', emp.position||'N/A'],
    ['Email', emp.email||'N/A'],['Report Type', report.type||'combined']
  ];
  const col = (W - 28) / 2;
  empFields.forEach(([label, val], i) => {
    const x = i % 2 === 0 ? 14 : 14 + col + 7;
    if (i % 2 === 0 && i > 0) y += 8;
    pdf.setFont('helvetica','bold'); pdf.setTextColor(100,116,139);
    pdf.text(label + ':', x, y);
    pdf.setFont('helvetica','normal'); pdf.setTextColor(30,41,59);
    pdf.text(String(val), x + 30, y);
  });
  y += 14;

  // Attendance Summary
  checkY(35);
  pdf.setFontSize(11); pdf.setFont('helvetica','bold'); pdf.setTextColor(30,41,59);
  pdf.text('Attendance Summary', 14, y); y += 6;
  pdf.setDrawColor(191,219,254); pdf.line(14, y, W-14, y); y += 5;
  const attStats = [
    ['Present', att.present||0, [16,185,129]],
    ['Late', att.late||0, [245,158,11]],
    ['Absent', att.absent||0, [239,68,68]],
    ['Half Day', att.half_day||0, [99,102,241]],
    ['On Leave', att.on_leave||0, [100,116,139]],
    ['Hrs', (att.totalHours||0).toFixed(1)+'h', [59,130,246]],
  ];
  const bw = (W - 28) / attStats.length;
  attStats.forEach(([label, val, rgb], i) => {
    const bx = 14 + i * bw;
    pdf.setFillColor(rgb[0], rgb[1], rgb[2]);
    pdf.roundedRect(bx, y, bw - 2, 18, 2, 2, 'F');
    pdf.setTextColor(255,255,255);
    pdf.setFontSize(13); pdf.setFont('helvetica','bold');
    pdf.text(String(val), bx + (bw-2)/2, y + 9, { align: 'center' });
    pdf.setFontSize(7); pdf.setFont('helvetica','normal');
    pdf.text(label, bx + (bw-2)/2, y + 15, { align: 'center' });
  });
  y += 26;

  // Attendance Records
  const attRecs = (d.attendance?.records||[]).slice(0, 25);
  if (attRecs.length > 0) {
    checkY(20);
    pdf.setFontSize(11); pdf.setFont('helvetica','bold'); pdf.setTextColor(30,41,59);
    pdf.text('Attendance Records', 14, y); y += 6;
    pdf.setDrawColor(191,219,254); pdf.line(14,y,W-14,y); y += 4;
    pdf.setFillColor(30,64,175);
    pdf.rect(14,y,W-28,7,'F');
    pdf.setTextColor(255,255,255); pdf.setFontSize(8); pdf.setFont('helvetica','bold');
    const aHdr = ['Date','Check In','Check Out','Hours','Status'];
    const aW   = [(W-28)*0.25,(W-28)*0.2,(W-28)*0.2,(W-28)*0.15,(W-28)*0.2];
    let ax = 15;
    aHdr.forEach((h,i) => { pdf.text(h, ax, y+5); ax += aW[i]; });
    y += 7;
    pdf.setFont('helvetica','normal'); pdf.setFontSize(8);
    attRecs.forEach((rec, idx) => {
      checkY(7);
      if (idx%2===0){pdf.setFillColor(248,250,252);pdf.rect(14,y,W-28,6,'F');}
      pdf.setTextColor(30,41,59);
      const row = [fD(rec.date), fT(rec.checkIn), fT(rec.checkOut), (rec.hoursWorked||0)+'h', (rec.status||'').replace(/_/g,' ')];
      ax = 15; row.forEach((c,i)=>{pdf.text(String(c),ax,y+4);ax+=aW[i];}); y+=6;
    });
    y += 4;
  }

  // Leaves
  const leaveRecs = d.leaves?.records || [];
  if (leaveRecs.length > 0) {
    checkY(20);
    pdf.setFontSize(11); pdf.setFont('helvetica','bold'); pdf.setTextColor(30,41,59);
    pdf.text(`Leaves Taken  (${d.leaves?.total||0} days total)`, 14, y); y += 6;
    pdf.setDrawColor(191,219,254); pdf.line(14,y,W-14,y); y += 4;
    pdf.setFillColor(30,64,175); pdf.rect(14,y,W-28,7,'F');
    pdf.setTextColor(255,255,255); pdf.setFontSize(8); pdf.setFont('helvetica','bold');
    const lHdr = ['Type','From','To','Days','Status'];
    const lW   = [(W-28)*0.25,(W-28)*0.2,(W-28)*0.2,(W-28)*0.1,(W-28)*0.25];
    let lx = 15;
    lHdr.forEach((h,i)=>{pdf.text(h,lx,y+5);lx+=lW[i];}); y+=7;
    pdf.setFont('helvetica','normal'); pdf.setFontSize(8);
    leaveRecs.forEach((l,idx)=>{
      checkY(7);
      if(idx%2===0){pdf.setFillColor(248,250,252);pdf.rect(14,y,W-28,6,'F');}
      pdf.setTextColor(30,41,59);
      const row=[l.leaveType,fD(l.startDate),fD(l.endDate),String(l.totalDays||0),l.status||''];
      lx=15;row.forEach((c,i)=>{pdf.text(c,lx,y+4);lx+=lW[i];});y+=6;
    });
    y+=4;
  }

  // Payroll
  if (d.payroll) {
    checkY(40);
    pdf.setFontSize(11); pdf.setFont('helvetica','bold'); pdf.setTextColor(30,41,59);
    pdf.text('Payroll', 14, y); y+=6;
    pdf.setDrawColor(191,219,254); pdf.line(14,y,W-14,y); y+=5;
    const payFields=[
      ['Basic Salary',pk(d.payroll.basicSalary)],['Allowances',pk(d.payroll.totalAllowances)],
      ['Deductions',pk(d.payroll.totalDeductions)],['Gross Salary',pk(d.payroll.grossSalary)],
      ['Net Pay',pk(d.payroll.netSalary)],['Status',d.payroll.status||'N/A'],
    ];
    const pcol=(W-28)/3;
    pdf.setFontSize(9);
    payFields.forEach(([label,val],i)=>{
      const px=14+(i%3)*pcol;
      if(i%3===0&&i>0)y+=12;
      pdf.setFont('helvetica','bold');pdf.setTextColor(100,116,139);pdf.text(label,px,y);
      pdf.setFont('helvetica','normal');pdf.setTextColor(30,41,59);pdf.text(val,px,y+5);
    });
    y+=16;
    checkY(14);
    pdf.setFillColor(239,246,255);
    pdf.roundedRect(14,y,W-28,12,2,2,'F');
    pdf.setTextColor(30,64,175);pdf.setFontSize(11);pdf.setFont('helvetica','bold');
    pdf.text('Net Pay:', 20, y+8);
    pdf.setFontSize(13);
    pdf.text(pk(d.payroll.netSalary), W-20, y+8, {align:'right'});
    y+=18;
  }

  // Footer on every page
  const pageCount = pdf.internal.getNumberOfPages();
  for (let i=1; i<=pageCount; i++) {
    pdf.setPage(i);
    pdf.setFillColor(248,250,252);
    pdf.rect(0,287,W,10,'F');
    pdf.setFontSize(7);pdf.setFont('helvetica','normal');pdf.setTextColor(148,163,184);
    pdf.text('HRMS  |  Confidential  |  Do not share without authorization', 14, 293);
    pdf.text(`Page ${i} of ${pageCount}`, W-14, 293, {align:'right'});
  }

  const empName = (emp.name||'Employee').replace(/\s+/g,'_');
  pdf.save(`Report_${empName}_${period.replace(/\s+/g,'_')}.pdf`);
}

export async function downloadExpenseReportAsPDF(summary) {
  const { period, byCategory, grandTotal, payroll } = summary;
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const periodStr = `${MONTHS[(period.month||1)-1]} ${period.year}`;
  const fD = d => d ? new Date(d).toLocaleDateString('en-PK') : 'N/A';
  const pk = n => `PKR ${(n||0).toLocaleString()}`;
  const CAT_COLORS = { salary:[16,185,129], utilities:[245,158,11], rent:[239,68,68], equipment:[99,102,241], travel:[59,130,246], maintenance:[234,88,12], other:[100,116,139] };

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W = pdf.internal.pageSize.getWidth();
  let y = 0;
  const addPage = () => { pdf.addPage(); y = 15; };
  const checkY = (n = 10) => { if (y + n > 275) addPage(); };

  // Header
  pdf.setFillColor(30,64,175); pdf.rect(0,0,W,28,'F');
  pdf.setTextColor(255,255,255);
  pdf.setFontSize(16); pdf.setFont('helvetica','bold');
  pdf.text('HRMS  -  Monthly Expense Report', 14, 12);
  pdf.setFontSize(10); pdf.setFont('helvetica','normal');
  pdf.text(periodStr, 14, 20);
  pdf.text(`Generated: ${new Date().toLocaleDateString('en-PK')}`, W-14, 20, { align:'right' });
  y = 36;

  // Grand total box
  pdf.setFillColor(239,246,255); pdf.roundedRect(14, y, W-28, 16, 2, 2, 'F');
  pdf.setTextColor(30,64,175); pdf.setFontSize(11); pdf.setFont('helvetica','bold');
  pdf.text('Total Company Expenses:', 20, y+10);
  pdf.setFontSize(14);
  pdf.text(pk(grandTotal), W-20, y+10, { align:'right' });
  y += 24;

  // Category summary boxes
  const categories = Object.keys(byCategory);
  checkY(30);
  pdf.setFontSize(11); pdf.setFont('helvetica','bold'); pdf.setTextColor(30,41,59);
  pdf.text('Expense Breakdown by Category', 14, y); y += 6;
  pdf.setDrawColor(191,219,254); pdf.line(14,y,W-14,y); y += 5;

  const cols = 3;
  const bw = (W-28)/cols;
  categories.forEach((cat, i) => {
    const bx = 14 + (i % cols) * bw;
    if (i > 0 && i % cols === 0) y += 22;
    checkY(22);
    const rgb = CAT_COLORS[cat] || [100,116,139];
    pdf.setFillColor(rgb[0], rgb[1], rgb[2]);
    pdf.roundedRect(bx, y, bw-3, 18, 2, 2, 'F');
    pdf.setTextColor(255,255,255);
    pdf.setFontSize(9); pdf.setFont('helvetica','bold');
    pdf.text(pk(byCategory[cat].total), bx+(bw-3)/2, y+7, { align:'center' });
    pdf.setFontSize(7); pdf.setFont('helvetica','normal');
    pdf.text(cat.charAt(0).toUpperCase()+cat.slice(1), bx+(bw-3)/2, y+13, { align:'center' });
    pdf.setFontSize(7);
    pdf.text(`${byCategory[cat].items.length} item(s)`, bx+(bw-3)/2, y+17, { align:'center' });
  });
  y += 28;

  // Payroll summary
  if (payroll?.records?.length > 0) {
    checkY(20);
    pdf.setFontSize(11); pdf.setFont('helvetica','bold'); pdf.setTextColor(30,41,59);
    pdf.text(`Salaries Paid This Month  (${payroll.records.length} employees)`, 14, y); y += 6;
    pdf.setDrawColor(191,219,254); pdf.line(14,y,W-14,y); y += 4;
    pdf.setFillColor(30,64,175); pdf.rect(14,y,W-28,7,'F');
    pdf.setTextColor(255,255,255); pdf.setFontSize(8); pdf.setFont('helvetica','bold');
    const ph = ['Employee','ID','Department','Net Salary','Paid On'];
    const pw = [(W-28)*0.28,(W-28)*0.15,(W-28)*0.22,(W-28)*0.2,(W-28)*0.15];
    let px2 = 15;
    ph.forEach((h,i)=>{pdf.text(h,px2,y+5);px2+=pw[i];}); y+=7;
    pdf.setFont('helvetica','normal'); pdf.setFontSize(8);
    payroll.records.forEach((p2,idx)=>{
      checkY(7);
      if(idx%2===0){pdf.setFillColor(248,250,252);pdf.rect(14,y,W-28,6,'F');}
      pdf.setTextColor(30,41,59);
      const row=[p2.employee?.name||'N/A', p2.employee?.employeeId||'N/A', p2.employee?.department||'N/A', pk(p2.netSalary), fD(p2.paidAt)];
      px2=15; row.forEach((c,i)=>{pdf.text(String(c),px2,y+4);px2+=pw[i];}); y+=6;
    });
    // Total row
    checkY(8);
    pdf.setFillColor(16,185,129); pdf.rect(14,y,W-28,8,'F');
    pdf.setTextColor(255,255,255); pdf.setFontSize(9); pdf.setFont('helvetica','bold');
    pdf.text('Total Salaries Paid:', 16, y+5.5);
    pdf.text(pk(payroll.total), W-16, y+5.5, {align:'right'}); y+=14;
  }

  // Detailed expense list per category
  Object.entries(byCategory).forEach(([cat, data]) => {
    if (data.items.length === 0) return;
    checkY(20);
    const rgb = CAT_COLORS[cat] || [100,116,139];
    pdf.setFillColor(rgb[0],rgb[1],rgb[2]); pdf.roundedRect(14,y,W-28,8,2,2,'F');
    pdf.setTextColor(255,255,255); pdf.setFontSize(9); pdf.setFont('helvetica','bold');
    pdf.text(`${cat.charAt(0).toUpperCase()+cat.slice(1)}  —  ${pk(data.total)}  (${data.items.length} items)`, 18, y+5.5);
    y+=10;
    pdf.setFillColor(240,245,255); pdf.rect(14,y,W-28,6,'F');
    pdf.setTextColor(30,64,175); pdf.setFontSize(7.5); pdf.setFont('helvetica','bold');
    const ch=['Title','Amount','Date','Description'];
    const cw=[(W-28)*0.35,(W-28)*0.2,(W-28)*0.15,(W-28)*0.3];
    let cx=15; ch.forEach((h,i)=>{pdf.text(h,cx,y+4);cx+=cw[i];}); y+=6;
    pdf.setFont('helvetica','normal'); pdf.setFontSize(7.5);
    data.items.forEach((item,idx)=>{
      checkY(6);
      if(idx%2===0){pdf.setFillColor(248,250,252);pdf.rect(14,y,W-28,5.5,'F');}
      pdf.setTextColor(30,41,59);
      const row=[item.title, pk(item.amount), fD(item.date), item.description||''];
      cx=15; row.forEach((c,i)=>{
        const maxW=cw[i]-2;
        const txt=pdf.splitTextToSize(String(c),maxW)[0]||'';
        pdf.text(txt,cx,y+4);cx+=cw[i];
      }); y+=5.5;
    });
    y+=6;
  });

  // ── Final Grand Summary (sum of salaries + encashments + other costs) ──
  const totalSalaries    = summary.summary?.totalSalaries    ?? (payroll?.total || 0);
  const totalEncash      = summary.summary?.totalEncashments ?? (summary.encashments?.total || 0);
  const totalOtherCosts  = summary.summary?.totalOtherCosts  ?? Math.max(0, grandTotal - (byCategory.salary?.total || 0));

  checkY(46);
  pdf.setFontSize(12); pdf.setFont('helvetica','bold'); pdf.setTextColor(30,41,59);
  pdf.text('Overall Summary', 14, y); y += 6;
  pdf.setDrawColor(191,219,254); pdf.line(14,y,W-14,y); y += 5;

  const summaryRows = [
    ['Total Salaries Paid (Payroll)', totalSalaries, [16,185,129]],
    ['Total Leave Encashments', totalEncash, [99,102,241]],
    ['Total Other Company Costs', totalOtherCosts, [245,158,11]],
  ];
  summaryRows.forEach(([label, val, rgb]) => {
    checkY(8);
    pdf.setFillColor(rgb[0],rgb[1],rgb[2]); pdf.roundedRect(14, y, 4, 7, 1, 1, 'F');
    pdf.setTextColor(30,41,59); pdf.setFontSize(9.5); pdf.setFont('helvetica','normal');
    pdf.text(label, 22, y+5);
    pdf.setFont('helvetica','bold');
    pdf.text(pk(val), W-14, y+5, { align:'right' });
    y += 9;
  });

  y += 2;
  checkY(16);
  pdf.setFillColor(30,64,175); pdf.roundedRect(14, y, W-28, 14, 2, 2, 'F');
  pdf.setTextColor(255,255,255); pdf.setFontSize(12); pdf.setFont('helvetica','bold');
  pdf.text('GRAND TOTAL (All Company Expenses)', 20, y+9);
  pdf.setFontSize(14);
  pdf.text(pk(grandTotal), W-20, y+9, { align:'right' });
  y += 22;

  const pageCount = pdf.internal.getNumberOfPages();
  for(let i=1;i<=pageCount;i++){
    pdf.setPage(i);
    pdf.setFillColor(248,250,252); pdf.rect(0,287,W,10,'F');
    pdf.setFontSize(7); pdf.setFont('helvetica','normal'); pdf.setTextColor(148,163,184);
    pdf.text('HRMS  |  Expense Report  |  Confidential', 14, 293);
    pdf.text(`Page ${i} of ${pageCount}`, W-14, 293, {align:'right'});
  }

  pdf.save(`Expense_Report_${periodStr.replace(/\s+/g,'_')}.pdf`);
}
