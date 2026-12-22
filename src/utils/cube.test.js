import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prepare, filterOrders, rollup, matrix, cube, emptyFilters } from './cube.js';
import { analyze, totals } from './olap.js';
const rows = prepare(
  [
    {
      date: '2025-12-31',
      organizationId: 'a',
      customerId: '1',
      total: 10,
      items: [
        { category: 'X', price: 4, qty: 1 },
        { category: 'Y', price: 4, qty: 2 },
      ],
    },
    {
      date: '2026-01-01',
      organizationId: 'b',
      customerId: '1',
      total: 5,
      items: [{ category: 'X', price: 5, qty: 1 }],
    },
    { date: '2026-01-03', organizationId: 'a', status: 'Cancelled', total: 99, items: [] },
  ],
  [],
);
test('roll-up respects cross-year weeks and distinct customers', () => {
  assert.equal(rollup(rows, 'Week').length, 1);
  assert.equal(rollup(rows, 'Year').length, 2);
  assert.equal(rollup(rows, 'Week')[0].customers, 1);
  assert.equal(rollup(rows, 'Month')[0].units, 3);
});
test('slice allocates discounts in cents and excludes cancelled records', () => {
  const slice = filterOrders(rows, { ...emptyFilters, categories: ['X'] });
  assert.equal(totals(slice).revenue, 8.33);
  assert.equal(totals(rows).revenue, 15);
  assert.equal(totals(slice).units, 2);
});
test('dice combines dimensions, date range and empty results', () => {
  const choices = { orgs: ['a'], categories: ['Y'] };
  const selected = filterOrders(rows, choices);
  const view = analyze(selected, [{ id: 'a' }], 'all', 'All time', '2026-01-01', [], {
    start: '2025-12-01',
    end: '2026-01-01',
  });
  assert.equal(view.series[0].revenue, 6.67);
  assert.equal(view.summary.units, 2);
  assert.equal(filterOrders(rows, { ...choices, orgs: ['b'] }).length, 0);
  const cells = cube(rows, selected, 'All time', 'revenue').cells.filter((c) => c.selected);
  assert.equal(cells.length, 1);
  assert.equal(cells[0].value, 6.67);
});
test('pivot transposes without duplicating orders with multiple lines', () => {
  const a = matrix(rows, 'All time', ['Organization', 'Time']);
  const b = matrix(rows, 'All time', ['Time', 'Organization']);
  assert.deepEqual(a.cell('a', '2025'), b.cell('2025', 'a'));
  assert.equal(a.cell('a', '2025').orders, 1);
  assert.equal(a.cell('a', '2025').revenue, 10);
});
