import { Overview } from './Overview';
import { buildData, defaultScope, report } from '../utils/executive';
import { OperationCards, Workbench } from './Workbench';
import { prepare, filterOrders, emptyFilters, inRange } from '../utils/cube';
import { useMemo, useState, useEffect } from 'react';
import { BarChart, Bar, Cell, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { historicalOrders } from '../data/analyticsDemo';
import { analyze, period } from '../utils/olap';

const metrics = {
  revenue: 'Revenue',
  orders: 'Orders',
  customers: 'Active customers',
  units: 'Units sold',
  average: 'Average order value',
};
const levels = ['All time', 'Year', 'Month', 'Week', 'Day'];
const next = { 'All time': 'Year', Year: 'Month', Month: 'Day', Week: 'Day' };
const control =
  'rounded-lg px-3 py-2 text-sm border border-[var(--admin-border)] bg-[var(--admin-surface-raised)]';
const panel = 'admin-panel rounded-xl p-4 md:p-5 min-w-0';
const money = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
const compact = new Intl.NumberFormat('en', { notation: 'compact' });
const display = (key, n) => (['revenue', 'average'].includes(key) ? money.format(n) : n.toLocaleString());
const palette = ['#4f8df7', '#22b8cf', '#8b83ec', '#16b88e'];

function Change({ value, inverse = false }) {
  if (value == null) return <span className="text-slate-400">N/A</span>;
  return (
    <span
      className={!value ? 'text-slate-400' : value > 0 !== inverse ? 'text-emerald-500' : 'text-rose-500'}
    >
      {value > 0 ? '+' : ''}
      {value.toFixed(1)}%
    </span>
  );
}

function Chart({ data, metric, byOrg, onSelect }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ right: 12, top: 12 }}>
        <CartesianGrid vertical={false} stroke="var(--admin-border)" />
        <XAxis
          dataKey={byOrg ? 'shortName' : 'name'}
          fontSize={11}
          stroke="var(--admin-muted)"
          minTickGap={12}
        />
        <YAxis
          tickFormatter={(v) => compact.format(v)}
          fontSize={11}
          stroke="var(--admin-muted)"
          width={55}
        />
        <Tooltip
          cursor={{ fill: 'var(--admin-border)' }}
          contentStyle={{
            background: 'var(--admin-surface)',
            borderRadius: 10,
            border: '1px solid var(--admin-border)',
          }}
          formatter={(v) => [display(metric, v), metrics[metric] ?? 'Cancelled orders']}
        />
        <Bar
          dataKey={metric}
          fill={palette[0]}
          radius={[5, 5, 0, 0]}
          maxBarSize={65}
          cursor={onSelect ? 'pointer' : 'default'}
          onClick={onSelect ? (_, i) => onSelect(data[i]) : undefined}
        >
          {byOrg && data.map((o, i) => <Cell key={o.id} fill={o.hex || palette[i % 4]} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SalesAnalytics() {
  const { organizations, orders, products } = useApp();
  const [source, setSource] = useState('session');
  const [live, setLive] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (source !== 'database') return;
    let active = true;
    async function load() {
      try {
        const { data, error } = await supabase.rpc('dashboard_cube_sales');
        if (active) setLive(error || !Array.isArray(data) || data.some((r) => !r.status) ? false : data);
      } catch {
        if (active) setLive(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [source, retry]);
  const demo = useMemo(
    () => (source === 'demo' ? historicalOrders(organizations) : []),
    [source, organizations],
  );
  const raw = source === 'demo' ? demo : source === 'session' ? orders : live;
  const rows = useMemo(() => (Array.isArray(raw) ? prepare(raw, products) : raw), [raw, products]);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        <label className="min-w-0">
          Data source{' '}
          <select
            className={control + ' max-w-full'}
            value={source}
            onChange={(e) => {
              setLive(null);
              setSource(e.target.value);
            }}
          >
            {isSupabaseConfigured && <option value="database">Supabase</option>}
            <option value="session">App session (may include demo orders)</option>
            <option value="demo">Historical demo · 2024–2026</option>
          </select>
        </label>
        {source === 'database' && (
          <button
            className={control}
            onClick={() => {
              setLive(null);
              setRetry((n) => n + 1);
            }}
          >
            Refresh sales
          </button>
        )}
        {source === 'demo' && (
          <span className="text-amber-500">Simulated orders only · No database writes</span>
        )}
      </div>
      {rows === false ? (
        <div role="alert" className={panel}>
          Sales unavailable. Check the Supabase connection, dashboard_cube_sales function and authorized admin
          session. Choose Historical demo to explore sample data.
        </div>
      ) : rows == null ? (
        <p role="status">Loading sales…</p>
      ) : (
        <Dashboard key={source} {...{ rows, raw, organizations, products }} />
      )}
    </div>
  );
}
function Explorer({ rows, organizations }) {
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const latest = useMemo(() => rows.reduce((d, r) => (r.date > d ? r.date : d), '') || today, [rows, today]);
  const [date, setDate] = useState(latest);
  const [org, setOrg] = useState('all');
  const [level, setLevel] = useState('All time');
  const [metric, setMetric] = useState('revenue');
  const [version, bump] = useState(0);
  const [mode, setMode] = useState('Drill-down');
  const [filters, setFilters] = useState(emptyFilters);
  const custom = useMemo(
    () =>
      filters.start && filters.end
        ? {
            start: filters.start,
            end: new Date(Date.parse(filters.end) + 86400000).toISOString().slice(0, 10),
            title: filters.start + ' – ' + filters.end,
          }
        : null,
    [filters],
  );
  const narrowed = useMemo(() => filterOrders(rows, filters), [rows, filters]);
  const scope = useMemo(
    () => (filters.orgs.length ? organizations.filter((o) => filters.orgs.includes(o.id)) : organizations),
    [filters, organizations],
  );
  const years = useMemo(() => [...new Set(rows.map((r) => r.date.slice(0, 4)))].sort(), [rows]);
  const { range, previous, summary, series } = useMemo(
    () => analyze(narrowed, scope, org, level, date, years, custom),
    [narrowed, scope, org, level, date, years, custom],
  );

  const select = (r) => {
    if (custom) {
      setFilters({ ...filters, start: '', end: '' });
      setDate(r.date);
      setLevel('Month');
      return;
    }
    setDate(r.date);
    setLevel(next[level]);
  };
  function reset() {
    bump((v) => v + 1);
    setFilters(emptyFilters);
    setDate(latest);
    setOrg('all');
    setLevel('All time');
    setMetric('revenue');
  }
  return (
    <>
      <OperationCards
        mode={mode}
        change={(m) => {
          if (m === mode) return;
          setMode(m);
          setFilters(emptyFilters);
          setOrg('all');
        }}
      />
      <section className={panel + ' space-y-4'}>
        <div className="flex flex-wrap items-center gap-2">
          {levels.map((l) => (
            <button
              key={l}
              aria-pressed={!custom && level === l}
              onClick={() => {
                setFilters({ ...filters, start: '', end: '' });
                setLevel(l);
              }}
              className={
                !custom && level === l ? 'admin-primary-button rounded-lg text-sm px-3 py-2' : control
              }
            >
              {l}
            </button>
          ))}
          <select
            aria-label="Organization"
            disabled={filters.orgs.length > 0}
            className={control + ' max-w-full md:ml-auto'}
            value={org}
            onChange={(e) => setOrg(e.target.value)}
          >
            <option value="all">All organizations</option>
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
          <button className={control + ' flex items-center gap-2'} onClick={reset}>
            <RotateCcw size={14} />
            Reset
          </button>
        </div>
        {range && !custom && (
          <div className="flex flex-wrap gap-2 items-center">
            <button
              className={control}
              disabled={date < '1001'}
              aria-label="Previous period"
              onClick={() => setDate(previous.start)}
            >
              <ChevronLeft size={17} />
            </button>
            {level === 'Year' ? (
              <select
                aria-label="Year"
                className={control}
                value={date.slice(0, 4)}
                onChange={(e) => setDate(e.target.value + '-01-01')}
              >
                {[...new Set([...years, date.slice(0, 4)])].sort().map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            ) : (
              <label className="text-sm">
                {level === 'Week' ? 'Week containing' : level}{' '}
                <input
                  className={control}
                  min={level === 'Month' ? '1000-01' : '1000-01-01'}
                  max={level === 'Month' ? '9998-12' : '9998-12-31'}
                  type={level === 'Month' ? 'month' : 'date'}
                  value={level === 'Month' ? date.slice(0, 7) : date}
                  onChange={(e) => {
                    if (e.target.value && e.target.validity.valid)
                      setDate(e.target.value + (level === 'Month' ? '-01' : ''));
                  }}
                />
              </label>
            )}
            <button
              className={control}
              disabled={date >= '9998'}
              aria-label="Next period"
              onClick={() => setDate(period(level, date, 1).start)}
            >
              <ChevronRight size={17} />
            </button>
          </div>
        )}
        <div className="text-sm" aria-live="polite">
          {range?.title || 'All available dates'}{' '}
          <span className="text-slate-400">
            {previous && ' · Compared with ' + previous.title} · Cancelled orders excluded
          </span>
        </div>
      </section>
      <Workbench
        key={version}
        {...{
          mode,
          rows,
          organizations,
          level: custom ? 'Range' : level,
          range,
          filters,
          metric,
          setMetric,
          metrics,
          display,
          summary,
          series,
          select,
          org,
          setOrg,
          date,
          setDate,
          setLevel,
          setFilters,
          reset,
        }}
        current={narrowed.filter((r) => inRange(r, range) && (org === 'all' || org === r.organizationId))}
      />

      {!summary.orders && <p className={panel}>No qualifying orders for this OLAP selection.</p>}
    </>
  );
}
function Dashboard({ rows, raw, organizations, products }) {
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const data = useMemo(
    () => buildData(rows, raw, organizations, products, today),
    [rows, raw, organizations, products, today],
  );
  const [scope, update] = useState(() => defaultScope(data.latest));
  const [metric, setMetric] = useState('revenue');
  const result = useMemo(() => report(data, scope), [data, scope]);
  const { level, org } = scope;
  const { summary, groups, series, range } = result.sales;
  const top = groups[0];
  const custom = level === 'Custom range';
  const select = (r) => update({ ...scope, level: custom ? 'Month' : next[level], date: r.date });
  const setOrg = (org) => update({ ...scope, org });
  return (
    <>
      <Overview {...{ data, scope, update, result, Chart, display, Change }} />
      <div className="pt-3 border-t border-[var(--admin-border)]">
        <h2 className="font-display font-bold text-xl">02 · Interactive OLAP analytics</h2>
        <p className="text-sm text-slate-400 mt-1">
          Explore independently. These selections only affect the cube and its operation results.
        </p>
      </div>
      <Explorer rows={rows} organizations={organizations} />
      <div className="pt-3 border-t border-[var(--admin-border)]">
        <h2 className="font-display font-bold text-xl">03 · Sales performance</h2>
        <p className="text-sm text-slate-400 mt-1">
          Business overview filters · {range?.title || 'All time'} ·{' '}
          {organizations.find((o) => o.id === org)?.shortName || 'All organizations'}
        </p>
      </div>
      <section className={panel}>
        <div className="flex flex-wrap gap-3 items-center justify-between mb-3">
          <h2 className="font-display font-bold">Sales trend</h2>
          <select
            aria-label="Chart metric"
            className={control}
            value={metric}
            onChange={(e) => setMetric(e.target.value)}
          >
            {Object.entries(metrics).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <Chart data={series} metric={metric} onSelect={custom || next[level] ? select : null} />
        {custom || next[level] ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            Drill down
            <select
              className={control}
              aria-label="Drill down"
              value=""
              onChange={(e) => select(series[Number(e.target.value)])}
            >
              <option disabled value="">
                Select a period
              </option>
              {series.map((r, i) => (
                <option key={r.date} value={i}>
                  {r.name}
                </option>
              ))}
            </select>{' '}
            or select a bar. Use the time filters to roll up.
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            Philippine time · Orders without a matching timestamp are grouped under Unknown time.
          </p>
        )}
      </section>
      <h2 className="font-display font-bold text-xl">04 · Organization performance</h2>
      <div className="grid lg:grid-cols-3 gap-4">
        <section className={panel + ' lg:col-span-2'}>
          <h2 className="font-display font-bold mb-3">Organization comparison · {metrics[metric]}</h2>
          <Chart data={groups} metric={metric} byOrg onSelect={(o) => setOrg(o.id)} />
        </section>
        <section className={panel}>
          <h2 className="font-display font-bold mb-4">
            {org === 'all' ? 'Top-performing organization' : 'Selected organization'}
          </h2>
          {summary.revenue && top ? (
            <div className="admin-highlight rounded-lg p-4 space-y-2">
              <div className="text-blue-500 font-semibold">{top.name}</div>
              <div className="font-display font-bold text-xl break-words">{money.format(top.revenue)}</div>
              <p className="text-sm">
                {((100 * top.revenue) / summary.revenue).toFixed(1)}% of selected revenue
              </p>
              <p className="text-xs text-slate-400">Manager · {top.manager}</p>
            </div>
          ) : (
            <span>No revenue</span>
          )}
        </section>
      </div>
      <section className={panel}>
        <h2 className="font-display font-bold mb-4">05 · Analytical summary</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-right whitespace-nowrap">
            <thead>
              <tr>
                {['Organization', ...Object.values(metrics), 'Revenue growth'].map((h) => (
                  <th key={h} className="p-3 first:text-left">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...groups, summary].map((r) => (
                <tr className={r.id ? '' : 'font-bold'} key={r.id || 'total'}>
                  <th className="text-left p-3">{r.shortName || 'Total'}</th>
                  {Object.keys(metrics).map((k) => (
                    <td className="p-3" key={k}>
                      {display(k, r[k])}
                    </td>
                  ))}
                  <td className="p-3">
                    <Change value={r.growth} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-400 mt-3">
          Active customers count distinct customer IDs across qualifying orders. Growth is unavailable without
          a nonzero prior period.
        </p>
      </section>
    </>
  );
}
