import React from 'react';
import Highcharts from 'highcharts';
import HighchartsReact from 'highcharts-react-official';

const COLORS = ['#2f6fed','#159a6c','#c2780a','#dc3a4e','#5b5bd6','#0891b2','#d6336c','#65a30d'];

const base = {
  chart: { backgroundColor: 'transparent', style: { fontFamily: "'Inter', sans-serif" }, height: 220, animation: false },
  credits: { enabled: false },
  legend: { itemStyle: { color: '#5b6477', fontWeight: '500', fontSize: '11px' } },
  tooltip: { backgroundColor: '#101728', style: { color: '#f4f6fb' }, borderRadius: 8, animation: false },
  plotOptions: { series: { animation: false } },
};

export function BarChart({ title, categories, series }) {
  return (
    <HighchartsReact highcharts={Highcharts} options={{
      ...base,
      chart: { ...base.chart, type: 'column' },
      title: { text: title || '', style: { color: '#0f172a', fontSize: '13px', fontWeight: '700', fontFamily: "'Lexend','Inter',sans-serif" } },
      xAxis: { categories, labels: { style: { color: '#5b6477', fontSize: '11px' } }, lineColor: '#e3e7f0' },
      yAxis: { title: { text: '' }, labels: { style: { color: '#5b6477' } }, gridLineColor: '#eef1f8' },
      plotOptions: { column: { borderRadius: 4, colorByPoint: series.length === 1, animation: false } },
      colors: COLORS,
      series,
    }} />
  );
}

export function PieChart({ title, data }) {
  return (
    <HighchartsReact highcharts={Highcharts} options={{
      ...base,
      chart: { ...base.chart, type: 'pie' },
      title: { text: title || '', style: { color: '#0f172a', fontSize: '13px', fontWeight: '700', fontFamily: "'Lexend','Inter',sans-serif" } },
      plotOptions: { pie: { animation: false, innerSize: '55%', dataLabels: { enabled: true, format: '{point.name}: {point.y}', style: { color: '#5b6477', fontSize: '11px', textOutline: 'none', fontWeight: '500' } } } },
      colors: COLORS,
      series: [{ name: 'Total', data }],
    }} />
  );
}
