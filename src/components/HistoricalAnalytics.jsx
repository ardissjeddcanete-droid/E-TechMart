import React, { useMemo, useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from 'recharts';
import { useApp, formatPeso } from '../context/AppContext';

export default function HistoricalAnalytics({ organizationId }) {
  const { orders, organizations, dbStatus } = useApp();
  const [year, setYear] = useState('all');
  const [org, setOrg] = useState('all');
  const [source, setSource] = useState('all');
  const scope = organizationId || org;
  const rows = useMemo(() => orders.filter(o => /^(2024|2025|2026)-/.test(o.date || '') && (scope === 'all' || o.organizationId === scope) && (source === 'all' || (o.id.startsWith('HIST-') ? 'generated' : 'existing') === source)), [orders,scope,source]);
  const annual = [2024,2025,2026].map(y => ({year:String(y), generated:rows.filter(o=>o.date.startsWith(String(y))&&o.id.startsWith('HIST-')).length, existing:rows.filter(o=>o.date.startsWith(String(y))&&!o.id.startsWith('HIST-')).length}));
  const selected = rows.filter(o=>year==='all'||o.date.startsWith(year));
  const months = Array.from({length:12},(_,i)=>{const m=String(i+1).padStart(2,'0');const r=selected.filter(o=>o.date.slice(5,7)===m);return {month:m, transactions:r.length, value:r.reduce((s,o)=>s+Number(o.total||0),0)}});
  const total = selected.reduce((s,o)=>s+Number(o.total||0),0);
  return <section className="rounded-2xl border border-cyan-500/20 bg-slate-900/60 p-4 my-4 space-y-4 text-slate-100">
    <h2 className="text-lg font-bold">Historical Sales Analytics · 2024–2026</h2>
    <p className="text-xs text-slate-400">Generated historical records are illustrative, not verified actual sales. 2026 is year-to-date. Values are gross order values, not collected revenue.</p>
    {dbStatus !== 'live' && <p role="status" className="text-amber-300">Live database not confirmed; figures may be incomplete.</p>}
    <div className="flex flex-wrap gap-2">
      <select aria-label="Year" className="bg-slate-800 p-2 rounded" value={year} onChange={e=>setYear(e.target.value)}>{['all','2024','2025','2026'].map(y=><option key={y} value={y}>{y==='all'?'All years':y}</option>)}</select>
      {!organizationId && <select aria-label="Organization" className="bg-slate-800 p-2 rounded" value={org} onChange={e=>setOrg(e.target.value)}><option value="all">All organizations</option>{organizations.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>}
      <select aria-label="Data source" className="bg-slate-800 p-2 rounded" value={source} onChange={e=>setSource(e.target.value)}><option value="all">All records</option><option value="generated">Generated history</option><option value="existing">Other orders</option></select>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
      <div>Transactions <strong className="block text-2xl text-cyan-300">{selected.length.toLocaleString()}</strong></div>
      <div>Gross order value <strong className="block text-2xl">{formatPeso(total)}</strong></div>
      <div>Average order value <strong className="block text-2xl">{formatPeso(selected.length?total/selected.length:0)}</strong></div>
    </div>
    <h3 className="font-semibold">Annual comparison (all years)</h3>
    <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={annual}><CartesianGrid strokeDasharray="3 3" stroke="#334155"/><XAxis dataKey="year" stroke="#94a3b8"/><YAxis allowDecimals={false} stroke="#94a3b8"/><Tooltip contentStyle={{background:'#0f172a',borderColor:'#334155',color:'#fff'}}/><Legend/><Bar dataKey="generated" stackId="a" fill="#22d3ee"/><Bar dataKey="existing" stackId="a" fill="#818cf8"/></BarChart></ResponsiveContainer></div>
    <h3 className="font-semibold">Monthly transaction volume · {year==='all'?'combined years':year}</h3>
    <div className="h-64"><ResponsiveContainer width="100%" height="100%"><LineChart data={months}><CartesianGrid strokeDasharray="3 3" stroke="#334155"/><XAxis dataKey="month" stroke="#94a3b8"/><YAxis allowDecimals={false} stroke="#94a3b8"/><Tooltip contentStyle={{background:'#0f172a',borderColor:'#334155',color:'#fff'}}/><Line dataKey="transactions" stroke="#22d3ee" strokeWidth={2}/></LineChart></ResponsiveContainer></div>
    <h3 className="font-semibold">Monthly gross order value</h3>
    <div className="h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={months}><XAxis dataKey="month" stroke="#94a3b8"/><YAxis stroke="#94a3b8" tickFormatter={v=>formatPeso(v)}/><Tooltip formatter={v=>formatPeso(v)} contentStyle={{background:'#0f172a',borderColor:'#334155',color:'#fff'}}/><Bar dataKey="value" fill="#14b8a6"/></BarChart></ResponsiveContainer></div>
  </section>;
}
