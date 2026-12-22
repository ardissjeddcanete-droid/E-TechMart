import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readPages, orderHour } from './liveData.js';
function page(rows, count = rows.length) {
  return () => ({
    order: () => ({
      range: (start, end) => ({ data: rows.slice(start, Math.min(end + 1, start + 213)), count }),
    }),
  });
}
test('retrieve all pages even when the server caps the page size', async () => {
  const rows = Array.from({ length: 1566 }, (_, id) => ({ id }));
  assert.deepEqual((await readPages(page(rows))).data, rows);
  assert.deepEqual((await readPages(page([]))).data, []);
});
test('reject short, duplicate and failed responses', async () => {
  await assert.rejects(readPages(page([{ id: 1 }], 5)));
  await assert.rejects(readPages(page([{ id: 1 }, { id: 1 }])));
  await assert.rejects(
    readPages(() => ({ order: () => ({ range: () => ({ error: new Error('denied') }) }) })),
  );
});
test('preserve historical order dates without inventing hours', () => {
  const row = { created_at: '2026-12-10T17:00:00Z', order_date: '2026-12-11' };
  assert.equal(orderHour(row), 1);
  assert.equal(orderHour({ ...row, order_date: '2024-12-11' }), null);
});
