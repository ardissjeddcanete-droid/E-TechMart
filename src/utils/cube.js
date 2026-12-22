import { totals } from './olap.js';

export const unique = (values) => [...new Set(values)].sort();
export const emptyFilters = { orgs: [], categories: [], start: '', end: '' };

// Allocate the recorded net amount to lines using cumulative cents, preserving discounts.
export function prepare(rows, products) {
  const catalog = new Map(products.map((p) => [p.id, p.category]));
  return rows
    .filter((r) => r.status !== 'Cancelled')
    .map((r, index) => {
      const items = r.items?.length ? r.items : [{ qty: r.units || 0 }];
      const weights = items.map((i) => i.qty * (i.price ?? 1));
      const gross = weights.reduce((s, x) => s + x, 0);
      let spent = 0,
        weight = 0;
      const lines = items.map((item, i) => {
        weight += weights[i];
        const end = Math.round(r.total * 100 * (gross ? weight / gross : (i + 1) / items.length));
        const cents = end - spent;
        spent = end;
        return {
          category: item.category || catalog.get(item.productId) || 'Uncategorized',
          units: item.qty,
          cents,
        };
      });
      return { ...r, id: r.id ?? 'Demo-' + (index + 1), lines };
    });
}

export function filterOrders(rows, f) {
  const result = [];
  for (const row of rows) {
    if (f.orgs.length && !f.orgs.includes(row.organizationId)) continue;
    if (!f.categories.length) {
      result.push(row);
      continue;
    }
    const lines = row.lines.filter((l) => f.categories.includes(l.category));
    if (lines.length)
      result.push({
        ...row,
        lines,
        total: lines.reduce((s, l) => s + l.cents, 0) / 100,
        units: lines.reduce((s, l) => s + l.units, 0),
      });
  }
  return result;
}
export const inRange = (r, range) => !range || (r.date >= range.start && r.date < range.end);
export function dateKey(row, level) {
  if (level === 'Day') return row.hour == null ? 'Unknown' : String(row.hour).padStart(2, '0') + ':00';
  return row.date.slice(0, level === 'All time' ? 4 : ['Year', 'Range'].includes(level) ? 7 : 10);
}

export function matrix(rows, level, axes) {
  const cells = new Map(),
    labels = [new Set(), new Set()];
  for (const row of rows) {
    for (const line of row.lines) {
      const fields = { Organization: row.organizationId, Category: line.category, Time: dateKey(row, level) };
      const keys = axes.map((a, i) => {
        labels[i].add(fields[a]);
        return fields[a];
      });
      const key = JSON.stringify(keys);
      if (!cells.has(key)) cells.set(key, new Map());
      const orders = cells.get(key);
      if (!orders.has(row.id)) orders.set(row.id, { customerId: row.customerId, total: 0, units: 0 });
      const entry = orders.get(row.id);
      entry.total += line.cents / 100;
      entry.units += line.units;
    }
  }
  const [vertical, horizontal] = labels.map((s) => unique(s));
  return {
    vertical,
    horizontal,
    cell: (a, b) => totals([...(cells.get(JSON.stringify([a, b]))?.values() || [])]),
  };
}

// Keep the render bounded while retaining exact member names for inspection.
function bins(values, selection) {
  const inside = values.filter((v) => selection.has(v)),
    outside = values.filter((v) => !selection.has(v));
  const split = (list, n) => {
    const size = Math.max(1, Math.ceil(list.length / n));
    return list.filter((_, i) => i % size === 0).map((_, i) => list.slice(i * size, i * size + size));
  };
  return [...split(inside, outside.length ? 2 : 4), ...split(outside, inside.length ? 2 : 4)].sort((a, b) =>
    a[0].localeCompare(b[0]),
  );
}
export function cube(rows, chosen, level, metric, grain) {
  const members = (r) => [grain ? bucket(r, grain) : dateKey(r, level), r.organizationId];
  const dimensions = (list) => [
    ...[0, 1].map((i) => unique(list.map((r) => members(r)[i]))),
    unique(list.flatMap((r) => r.lines.map((l) => l.category))),
  ];
  const active = dimensions(chosen).map((list) => new Set(list));
  const axes = dimensions(rows).map((list, i) => bins(list, active[i]));
  const maps = axes.map((axis) => new Map(axis.flatMap((bin, i) => bin.map((v) => [v, i]))));
  const cells = new Map();
  for (const row of rows) {
    const [time, org] = members(row);
    for (const line of row.lines) {
      const coords = [time, org, line.category].map((v, i) => maps[i].get(v));
      const key = coords.join('-');
      if (!cells.has(key))
        cells.set(key, {
          key,
          coords,
          orders: new Map(),
          selected: active[0].has(time) && active[1].has(org) && active[2].has(line.category),
        });
      const orders = cells.get(key).orders;
      if (!orders.has(row.id)) orders.set(row.id, { customerId: row.customerId, total: 0, units: 0 });
      const item = orders.get(row.id);
      item.total += line.cents / 100;
      item.units += line.units;
    }
  }
  return {
    axes,
    cells: [...cells.values()].map(({ orders, ...cell }) => ({
      ...cell,
      value: totals([...orders.values()])[metric],
    })),
  };
}

function bucket(r, grain) {
  let key = 'All time';
  if (grain === 'Year') key = r.date.slice(0, 4);
  if (grain === 'Month') key = r.date.slice(0, 7);
  if (grain === 'Week') {
    const d = new Date(r.date);
    d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
    key = d.toISOString().slice(0, 10);
  }
  return key;
}
export function rollup(rows, grain) {
  const groups = new Map();
  for (const r of rows) {
    const key = bucket(r, grain);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  return [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([key, list]) => ({ key, ...totals(list) }));
}
