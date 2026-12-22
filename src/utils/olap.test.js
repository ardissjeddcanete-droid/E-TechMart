import test from 'node:test';
import assert from 'node:assert/strict';
import { analyze, growth, period } from './olap.js';
import { historicalOrders } from '../data/analyticsDemo.js';

const orgs = [{ id: 'a' }, { id: 'b' }];
const order = {
  date: '2026-01-01',
  organizationId: 'a',
  customerId: '1',
  total: 120,
  items: [{ qty: 1 }, { qty: 3 }],
};
const rows = [
  order,
  { ...order, organizationId: 'b', hour: 7, total: 80 },
  { ...order, status: 'Cancelled' },
  { ...order, date: '2025-12-31', total: 100 },
];
const run = (level, org = 'all', date = order.date) =>
  analyze(rows, orgs, org, level, date, ['2025', '2026']);

test('weeks wrap years and align to Monday', () => {
  const { range, summary, series } = run('Week');
  assert.equal(range.start, '2025-12-29');
  assert.equal(range.end, '2026-01-05');
  assert.equal(series.length, 7);
  assert.equal(summary.revenue, 300);
});
test('month boundaries and leap years', () => {
  assert.equal(period('Month', '2024-03-31', -1).start, '2024-02-01');
  assert.equal(run('Month', 'all', '2024-02-29').series.length, 29);
  assert.equal(run('Year').series.length, 12);
  assert.equal(run('Year').previous.start, '2025-01-01');
});
test('day totals exclude cancellations, deduplicate customers and retain unknown hours', () => {
  const { summary, series } = run('Day');
  assert.equal(summary.customers, 1);
  assert.equal(summary.orders, 2);
  assert.equal(summary.units, 8);
  assert.equal(summary.average, 100);
  assert.equal(summary.growth, 100);
  assert.equal(series[7].revenue, 80);
  assert.equal(series.at(-1).revenue, 120);
  assert.equal(run('Day', 'a').summary.revenue, 120);
});
test('zero baselines and empty selections', () => {
  assert.equal(growth(10, 0), null);
  assert.equal(run('Day', 'b', '2025-01-01').summary.average, 0);
  assert.equal(run('All time').summary.growth, null);
});
test('database facts preserve counts and handle missing IDs', () => {
  const { summary } = analyze(
    [{ ...order, customerId: null, units: 9, count: 3 }],
    orgs,
    'all',
    'Day',
    order.date,
    [],
  );
  assert.equal(summary.customers, 0);
  assert.equal(summary.units, 9);
  assert.equal(summary.average, 40);
});
test('historical data covers three years and reconciles across dimensions', () => {
  const facts = historicalOrders(orgs);
  const { summary, series, groups } = analyze(facts, orgs, 'all', 'All time', order.date, [
    '2024',
    '2025',
    '2026',
  ]);
  assert.ok(series.every((r) => r.revenue > 0));
  assert.equal(
    series.reduce((s, r) => s + r.revenue, 0),
    summary.revenue,
  );
  assert.equal(
    groups.reduce((s, r) => s + r.units, 0),
    summary.units,
  );
});
