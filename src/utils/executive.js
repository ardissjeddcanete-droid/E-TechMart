import { analyze, totals } from './olap.js';
import { inRange, unique } from './cube.js';

export const defaultScope = (date) => ({ level: 'All time', org: 'all', date, start: date, end: date });
export const lowStock = (p) => p.stock <= p.restockLevel;
export const inventoryKey = (key) => key === 'products' || key === 'stock';
const day = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

export function report(data, scope) {
  const { rows, cancelled, organizations, products, years } = data;
  const { level, org, date, start, end } = scope;
  const custom =
    level === 'Custom range' ? { start, end: iso(Date.parse(end) + day), title: start + ' – ' + end } : null;
  const eligible = (r) => org === 'all' || r.organizationId === org;
  function run(list) {
    const result = analyze(list, organizations, org, level, date, years, custom);
    if (custom) {
      const from = Date.parse(start);
      const prior = { start: iso(from - (Date.parse(custom.end) - from)), end: start };
      result.previous = { ...prior, title: prior.start + ' – ' + iso(from - day) };
      const before = list.filter((r) => eligible(r) && inRange(r, prior));
      result.summary.past = totals(before);
      for (const group of result.groups) {
        group.past = totals(before.filter((r) => r.organizationId === group.id));
        group.growth = group.past.revenue ? (group.revenue / group.past.revenue - 1) * 100 : null;
      }
      result.summary.growth = result.summary.past.revenue
        ? (result.summary.revenue / result.summary.past.revenue - 1) * 100
        : null;
    }
    return result;
  }
  const sales = run(rows),
    losses = run(cancelled);
  const current = rows.filter((r) => eligible(r) && inRange(r, sales.range));
  return { sales, losses, current, inventory: products.filter(eligible) };
}
export function buildData(rows, raw, organizations, products, today) {
  // Use a separate count series so cancellations never enter sales or cube measures.
  const cancelled = raw
    .filter((r) => r.status === 'Cancelled')
    .map((r) => ({ date: r.date, hour: r.hour, total: r.total, organizationId: r.organizationId, units: 0 }));
  return {
    rows,
    cancelled,
    organizations,
    products,
    years: unique(raw.map((r) => r.date.slice(0, 4))),
    latest: raw.reduce((d, r) => (r.date > d ? r.date : d), '') || today,
  };
}
export function breakdown(list, key, amount = () => 1) {
  const counts = new Map();
  for (const item of list) {
    const label = key(item) || 'Unknown';
    counts.set(label, (counts.get(label) || 0) + amount(item));
  }
  return [...counts].sort((a, b) => b[1] - a[1]);
}
