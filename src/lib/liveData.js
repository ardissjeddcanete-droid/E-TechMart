// Read a stable, complete result even when PostgREST caps a page below the requested size.
export async function readPages(query, signal) {
  const rows = [],
    seen = new Set();
  let expected;
  do {
    if (signal?.aborted) throw new Error('Read cancelled');
    const request = query()
      .order('id')
      .range(rows.length, rows.length + 499);
    const { data, error, count } = await (signal ? request.abortSignal(signal) : request);
    if (error) throw error;
    expected ??= count;
    if (
      !Number.isInteger(count) ||
      count !== expected ||
      !Array.isArray(data) ||
      (!data.length && rows.length < expected)
    )
      throw new Error('Incomplete or changing result. Refresh and try again.');
    for (const row of data) {
      if (row.id == null || seen.has(row.id)) throw new Error('Unstable pagination');
      seen.add(row.id);
      rows.push(row);
    }
  } while (rows.length < expected);
  if (rows.length !== expected) throw new Error('Unexpected row count');
  return { data: rows };
}

export async function loadStore(client, user, signal) {
  const read = (table, columns = '*', filter = (q) => q) =>
    readPages(() => filter(client.from(table).select(columns, { count: 'exact' })), signal);
  const owner = ['admin', 'super_admin'].includes(user.role);
  const customer = user.role === 'customer';
  const field = customer ? 'customer_id' : 'organization_id';
  const value = customer ? user.id : user.organizationId;
  if (!owner && (!value || (!customer && user.role !== 'org_admin')))
    throw new Error('Unknown account scope');
  const [orgs, products, variants, orders, items] = await Promise.all([
    read('organizations'),
    read('products'),
    read('product_variants'),
    read('orders', '*', (q) => (owner ? q : q.eq(field, value))),
    read('order_items', owner ? '*' : '*,orders!inner(' + field + ')', (q) =>
      owner ? q : q.eq('orders.' + field, value),
    ),
  ]);
  orders.data.sort((a, b) => b.created_at.localeCompare(a.created_at));
  const orderIds = new Set(orders.data.map((o) => o.id));
  const orgIds = new Set(orgs.data.map((o) => o.id));
  if (
    items.data.some((i) => !orderIds.has(i.order_id)) ||
    orders.data.some((o) => !orgIds.has(o.organization_id)) ||
    products.data.some((p) => !orgIds.has(p.organization_id))
  )
    throw new Error('Incomplete relationships');
  return [orgs, products, variants, orders, items];
}

const localTime = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Manila',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});
export function orderHour(order) {
  if (!order.created_at) return null;
  const [date, hour] = localTime.format(new Date(order.created_at)).split(' ');
  return date === order.order_date ? Number(hour) : null;
}
