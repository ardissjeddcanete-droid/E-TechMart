import test from 'node:test';
import assert from 'node:assert/strict';
import { prepare } from './cube.js';
import { buildData, defaultScope, report, lowStock } from './executive.js';
const order = {
  organizationId: 'a',
  customerId: 'x',
  date: '2026-01-02',
  total: 125,
  items: [{ qty: 3 }],
  status: 'Delivered',
};
const raw = [
  order,
  { ...order, date: '2026-01-01', total: 75 },
  { ...order, organizationId: 'b', total: 10 },
  { ...order, status: 'Cancelled', total: 40 },
  { ...order, date: '2025-12-31', total: 50 },
];
const data = buildData(
  prepare(raw, []),
  raw,
  [{ id: 'a' }, { id: 'b' }],
  [
    { organizationId: 'a', stock: 4, restockLevel: 4 },
    { organizationId: 'b', stock: 5, restockLevel: 2 },
  ],
  '2026-01-02',
);
const scope = { ...defaultScope(data.latest), org: 'a' };
test('calendar filters separate cancelled records from active purchases', () => {
  const { sales, losses } = report(data, { ...scope, level: 'Year' });
  assert.equal(sales.summary.revenue, 200);
  assert.equal(sales.summary.customers, 1);
  assert.equal(sales.summary.average, 100);
  assert.equal(sales.summary.units, 6);
  assert.equal(sales.summary.orders, 2);
  assert.equal(losses.summary.orders, 1);
  assert.equal(losses.summary.revenue, 40);
  assert.equal(losses.series[0].orders, 1);
});
test('custom calendar range includes both endpoints and compares equal days', () => {
  const { sales } = report(data, { ...scope, level: 'Custom range', start: '2026-01-01', end: '2026-01-02' });
  assert.equal(sales.summary.revenue, 200);
  assert.equal(sales.previous.start, '2025-12-30');
  assert.equal(sales.summary.past.revenue, 50);
  assert.equal(sales.groups[0].growth, 300);
});
test('stock snapshot ignores historical date but respects organization and threshold', () => {
  const { inventory, sales } = report(data, { ...scope, level: 'Day', date: '2024-02-29' });
  assert.equal(inventory.length, 1);
  assert.ok(lowStock(inventory[0]));
  assert.equal(sales.summary.orders, 0);
});
test('a cancelled-only day has no active sales', () => {
  const items = [{ ...order, status: 'Cancelled' }];
  const r = report(buildData([], items, data.organizations, [], data.latest), { ...scope, level: 'Day' });
  assert.equal(r.sales.summary.orders, 0);
  assert.equal(r.losses.summary.orders, 1);
  assert.equal(r.losses.series.at(-1).orders, 1);
});
