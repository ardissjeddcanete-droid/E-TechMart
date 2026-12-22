import catalog from './categories.json' with { type: 'json' };
// Deterministic, dashboard-only facts. Never passed to the checkout or database.
export function historicalOrders(organizations) {
  let seed = 125;
  const random = (n) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 4294967296) * n);
  };
  const rows = [];
  for (let t = Date.UTC(2024, 0, 1); t < Date.UTC(2027, 0, 1); t += 86400000) {
    const date = new Date(t).toISOString().slice(0, 10);
    organizations.forEach(({ id }, i) => {
      const volume = 1 + random(4) + Number(date.slice(0, 4)) - 2024 + (date.slice(5, 7) === '12' ? 3 : 0);
      for (let j = 0; j < volume; j++) {
        const units = 1 + random(3);
        const categories = catalog.find((g) => g.organizationId === id)?.categories || ['Uncategorized'];
        const category = categories[(Math.floor(t / 86400000) + j) % categories.length];
        rows.push({
          items: [{ category, qty: units }],
          organizationId: id,
          date,
          hour: random(24),
          customerId: 'demo-' + random(2400),
          units,
          total: units * (500 + random([28000, 42000, 3200, 14000][i] ?? 9000)),
          status: random(16) ? 'Delivered' : 'Cancelled',
          paymentMethod: ['GCash', 'COD', 'Card', 'Bank Transfer'][random(4)],
        });
      }
    });
  }
  return rows;
}
