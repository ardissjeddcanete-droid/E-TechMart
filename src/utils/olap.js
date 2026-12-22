const day = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
const label = (date) =>
  new Date(date).toLocaleDateString('en-GB', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

// Calendar dates are stored as YYYY-MM-DD. All ranges have an exclusive end.
export function period(level, date, shift = 0) {
  if (level === 'All time') return null;
  const d = new Date(date);
  const y = d.getUTCFullYear(),
    m = d.getUTCMonth();
  function boundary(n) {
    if (level === 'Year') return Date.UTC(y + n, 0, 1);
    if (level === 'Month') return Date.UTC(y, m + n, 1);
    if (level === 'Week') return +d + (7 * n - ((d.getUTCDay() + 6) % 7)) * day;
    return +d + n * day;
  }
  const start = iso(boundary(shift)),
    end = iso(boundary(shift + 1));
  return {
    start,
    end,
    title: level === 'Day' ? label(start) : label(start) + ' – ' + label(iso(boundary(shift + 1) - day)),
  };
}

export function growth(current, previous) {
  return previous ? ((current - previous) / previous) * 100 : null;
}

export function totals(rows) {
  const revenue = rows.reduce((sum, r) => sum + Math.round(r.total * 100), 0) / 100;
  const orders = rows.reduce((sum, r) => sum + (r.count ?? 1), 0);
  const units = rows.reduce((sum, r) => sum + (r.units ?? r.items.reduce((n, i) => n + i.qty, 0)), 0);
  const customers = new Set(rows.map((r) => r.customerId).filter(Boolean)).size;
  return { revenue, orders, units, customers, average: orders ? revenue / orders : 0 };
}

function trend(rows, level, range, years) {
  const buckets = new Map();
  function add(key, name, date) {
    buckets.set(key, { name, date, rows: [] });
  }
  if (!range) years.forEach((y) => add(y, y, y + '-01-01'));
  else if (level === 'Day') {
    for (let h = 0; h < 24; h++) add(h, String(h).padStart(2, '0') + ':00');
    if (rows.some((r) => r.hour == null)) add(null, 'Unknown time');
  } else {
    for (let date = range.start; date < range.end; date = iso(Date.parse(date) + day)) {
      if (level === 'Year') {
        if (date.endsWith('-01')) add(date.slice(0, 7), label(date).split(' ')[1], date);
      } else add(date, label(date).slice(0, 6), date);
    }
  }
  for (const r of rows) {
    const key = !range
      ? r.date.slice(0, 4)
      : level === 'Year'
        ? r.date.slice(0, 7)
        : level === 'Day'
          ? (r.hour ?? null)
          : r.date;
    buckets.get(key).rows.push(r);
  }
  return Array.from(buckets.values(), (b) => ({ name: b.name, date: b.date, ...totals(b.rows) }));
}

export function analyze(data, organizations, org, level, date, years, custom) {
  const range = custom || period(level, date);
  const previous = custom ? null : period(level, date, -1);
  const valid = data.filter((r) => r.status !== 'Cancelled' && (org === 'all' || r.organizationId === org));
  const within = (p) => valid.filter((r) => r.date >= p.start && r.date < p.end);
  const current = range ? within(range) : valid;
  const before = previous ? within(previous) : [];
  function compare(rows, prior) {
    const values = totals(rows),
      past = totals(prior);
    return { ...values, past, growth: growth(values.revenue, past.revenue) };
  }
  const groups = organizations
    .filter((o) => org === 'all' || o.id === org)
    .map((o) => {
      const matches = (r) => r.organizationId === o.id;
      return { ...o, ...compare(current.filter(matches), before.filter(matches)) };
    })
    .sort((a, b) => b.revenue - a.revenue);
  return {
    range,
    previous,
    groups,
    summary: compare(current, before),
    series: custom
      ? uniqueMonths(current).map((name) => ({
          name,
          date: name + '-01',
          ...totals(current.filter((r) => r.date.startsWith(name))),
        }))
      : trend(current, level, range, years),
  };
}

function uniqueMonths(rows) {
  return [...new Set(rows.map((r) => r.date.slice(0, 7)))].sort();
}
