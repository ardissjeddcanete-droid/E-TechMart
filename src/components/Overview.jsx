import { useState, useEffect, useMemo, useRef } from 'react';
import { animate, motion, useReducedMotion } from 'framer-motion';
import {
  ArrowUpRight,
  Wallet,
  ShoppingBag,
  Users,
  PackageCheck,
  Receipt,
  Boxes,
  TriangleAlert,
  Ban,
  X,
} from 'lucide-react';
import { growth } from '../utils/olap';
import { unique } from '../utils/cube';
import { breakdown, defaultScope, inventoryKey, lowStock, report } from '../utils/executive';

const cards = {
  revenue: ['Total revenue', Wallet, '#10b981'],
  orders: ['Total orders', ShoppingBag, '#4f8df7'],
  customers: ['Active customers', Users, '#a78bfa'],
  units: ['Units sold', PackageCheck, '#06b6d4'],
  average: ['Average order value', Receipt, '#f59e0b'],
  products: ['Total products', Boxes, '#818cf8'],
  stock: ['Low stock products', TriangleAlert, '#eab308'],
  cancelled: ['Cancelled orders', Ban, '#f87171'],
};
const field =
  'rounded-lg px-3 py-2 text-sm border border-[var(--admin-border)] bg-[var(--admin-surface-raised)] max-w-full';
const panel = 'admin-panel rounded-xl p-4 min-w-0';
const muted = 'text-xs text-slate-400';
const levels = ['All time', 'Year', 'Month', 'Week', 'Day', 'Custom range'];
function Pick({ label, value, values, change }) {
  return (
    <select aria-label={label} className={field} value={value} onChange={(e) => change(e.target.value)}>
      {values.map((v) => (
        <option key={v}>{v}</option>
      ))}
    </select>
  );
}
function Filters({ scope, update, data, snapshot = false }) {
  const { level, date, org, start, end } = scope;
  const patch = (fields) => update({ ...scope, ...fields });
  const [draft, setDraft] = useState({ start, end });
  const valid =
    draft.start &&
    draft.end &&
    draft.start <= draft.end &&
    draft.start >= '1000-01-01' &&
    draft.end <= '9998-12-31';
  return (
    <div className="flex flex-wrap gap-2 items-center">
      <select
        aria-label="Filter organization"
        className={field}
        value={org}
        onChange={(e) => patch({ org: e.target.value })}
      >
        <option value="all">All organizations</option>
        {data.organizations.map((o) => (
          <option key={o.id} value={o.id}>
            {o.shortName}
          </option>
        ))}
      </select>
      {!snapshot && (
        <>
          <Pick
            label="Time period"
            values={levels}
            value={level}
            change={(level) => {
              setDraft({ start, end });
              patch({ level });
            }}
          />
          {level === 'Year' && (
            <Pick
              label="Select year"
              values={unique([...data.years, date.slice(0, 4)])}
              value={date.slice(0, 4)}
              change={(year) => patch({ date: year + '-01-01' })}
            />
          )}
          {['Month', 'Week', 'Day'].includes(level) && (
            <label className="text-sm">
              {level === 'Week' ? 'Week containing' : level}{' '}
              <input
                className={field}
                type={level === 'Month' ? 'month' : 'date'}
                min={level === 'Month' ? '1000-01' : '1000-01-01'}
                max={level === 'Month' ? '9998-12' : '9998-12-31'}
                value={level === 'Month' ? date.slice(0, 7) : date}
                onChange={(e) => {
                  if (e.target.value && e.target.validity.valid)
                    patch({ date: e.target.value + (level === 'Month' ? '-01' : '') });
                }}
              />
            </label>
          )}
          {level === 'Custom range' && (
            <>
              {['start', 'end'].map((k) => (
                <label className="text-xs capitalize" key={k}>
                  {k}{' '}
                  <input
                    className={field}
                    aria-label={k + ' date'}
                    type="date"
                    value={draft[k]}
                    onChange={(e) => setDraft({ ...draft, [k]: e.target.value })}
                  />
                </label>
              ))}
              <button
                disabled={!valid}
                className="admin-primary-button px-3 py-2 text-sm rounded-lg disabled:opacity-40"
                onClick={() => patch(draft)}
              >
                Apply range
              </button>
              {!valid && <span className={muted}>Enter a valid start and end in order.</span>}
            </>
          )}
        </>
      )}
      <button className={field} onClick={() => update(defaultScope(data.latest))}>
        Reset filters
      </button>
    </div>
  );
}
function Counter({ amount, format }) {
  const ref = useRef(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const node = ref.current;
    if (reduced) return;
    const animation = animate(0, amount, {
      duration: 0.45,
      onUpdate: (n) => {
        node.textContent = format(Number.isInteger(amount) ? Math.round(n) : n);
      },
      onComplete: () => {
        node.textContent = format(amount);
      },
    });
    return () => animation.stop();
  }, [amount, format, reduced]);
  return <span ref={ref}>{format(amount)}</span>;
}
function Spark({ values, color }) {
  const max = Math.max(...values, 1);
  return (
    <svg aria-hidden="true" className="w-full h-7 mt-2" viewBox="0 0 160 30" preserveAspectRatio="none">
      {values.length > 1 && (
        <polyline
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          points={values
            .map((v, i) => [(160 * i) / (values.length - 1), 28 - (25 * v) / max].join(','))
            .join(' ')}
        />
      )}
      {values.length === 1 && <circle cx="80" cy="15" r="3" fill={color} />}
    </svg>
  );
}
function Card({ id, result, display, Change, open }) {
  const [label, Icon, color] = cards[id];
  const snapshot = inventoryKey(id);
  const cancelled = id === 'cancelled';
  const key = cancelled ? 'orders' : id;
  const { summary, series, previous } = cancelled ? result.losses : result.sales;
  const amount = snapshot
    ? id === 'stock'
      ? result.inventory.filter(lowStock).length
      : result.inventory.length
    : summary[key];
  const format = useMemo(() => (v) => display(key, v), [display, key]);
  return (
    <motion.button
      type="button"
      aria-label={label}
      aria-haspopup="dialog"
      onClick={open}
      whileHover={{ y: -3, borderColor: color }}
      className={panel + ' admin-kpi text-left flex flex-col gap-2'}
    >
      <div className="flex gap-2 items-center w-full text-sm font-semibold">
        <Icon size={18} color={color} className="shrink-0" />
        {label}
        <ArrowUpRight className="ml-auto shrink-0 text-slate-400" size={15} />
      </div>
      <div className="font-display font-bold text-lg xl:text-xl break-words w-full">
        <Counter amount={amount} format={format} />
      </div>
      {id === 'customers' && result.current.some((r) => !r.customerId) && (
        <span className={muted}>
          {result.current.filter((r) => !r.customerId).length.toLocaleString()} orders without a customer ID
        </span>
      )}
      <div className={muted}>
        {snapshot ? (
          'Current inventory'
        ) : previous ? (
          <>
            <Change inverse={cancelled} value={growth(amount, summary.past[key])} /> vs prior period
          </>
        ) : (
          'All time'
        )}
      </div>
      {snapshot ? (
        <div className="text-xs font-semibold mt-auto" style={{ color }}>
          {id === 'stock' ? 'Review stock levels' : 'Explore catalog'} →
        </div>
      ) : (
        <Spark color={color} values={series.map((s) => s[key])} />
      )}
    </motion.button>
  );
}
function Ranking({ title, values }) {
  const peak = Math.max(1, ...values.map((v) => v[1]));
  return (
    <div className="space-y-2 min-w-0">
      <h4 className="font-semibold">{title}</h4>
      <div className="max-h-64 overflow-auto space-y-2">
        {!values.length && <p className={muted}>No matching records</p>}
        {values.map(([label, n, text]) => (
          <div key={label} className="text-sm">
            <div className="flex justify-between gap-3">
              <span>{label}</span>
              <b>{text ?? n.toLocaleString()}</b>
            </div>
            <div className="h-1 rounded bg-blue-500/10 mt-1">
              <div className="h-full rounded bg-blue-500" style={{ width: (100 * n) / peak + '%' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
function Inventory({ id, result }) {
  const [category, setCategory] = useState('All categories');
  const [status, setStatus] = useState('All statuses');
  const [out, setOut] = useState(false);
  const base = id === 'stock' ? result.inventory.filter(lowStock) : result.inventory;
  const filtered = base.filter(
    (p) =>
      (category === 'All categories' || p.category === category) &&
      (status === 'All statuses' || p.status === status) &&
      (!out || !p.stock),
  );
  return (
    <>
      <div className="flex flex-wrap gap-2 items-center">
        <Pick
          label="Category"
          values={['All categories', ...unique(base.map((p) => p.category))]}
          value={category}
          change={setCategory}
        />
        <Pick
          label="Product status"
          values={['All statuses', ...unique(base.map((p) => p.status))]}
          value={status}
          change={setStatus}
        />
        {id === 'stock' && (
          <label className="text-sm">
            <input type="checkbox" checked={out} onChange={(e) => setOut(e.target.checked)} /> Out of stock
            only
          </label>
        )}
      </div>
      <p className="font-bold">
        {filtered.length} products · {filtered.filter((p) => !p.stock).length} out of stock
      </p>
      <div className="grid sm:grid-cols-2 gap-5">
        <Ranking
          title="By organization"
          values={breakdown(
            filtered,
            (p) => result.sales.groups.find((o) => o.id === p.organizationId)?.shortName,
          )}
        />
        <Ranking title="By category" values={breakdown(filtered, (p) => p.category)} />
      </div>
      <div className="overflow-auto max-h-72">
        <table className="w-full text-sm text-left whitespace-nowrap">
          <thead>
            <tr>
              {['Product', 'Status', 'Remaining', 'Restock at'].map((h) => (
                <th className="p-2" key={h}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p.id}>
                {[p.name, p.status, p.stock, p.restockLevel].map((v, i) => (
                  <td key={i} className="p-2">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
function SalesDetail({ id, result, display, Chart, Change }) {
  const cancelled = id === 'cancelled';
  const key = cancelled ? 'orders' : id;
  const { summary, previous, series, groups } = cancelled ? result.losses : result.sales;
  const { current, sales } = result;
  const best = series.reduce((a, b) => (!a || a[key] < b[key] ? b : a), null);
  const items = id === 'units' ? current.flatMap((r) => r.items || []) : [];
  const allOrders = sales.summary.orders + result.losses.summary.orders;
  return (
    <>
      <div className="grid sm:grid-cols-3 gap-2 text-sm">
        <div className={panel}>
          Selected period<b className="block text-lg">{display(key, summary[key])}</b>
        </div>
        <div className={panel}>
          Previous period<b className="block text-lg">{previous ? display(key, summary.past[key]) : 'N/A'}</b>
          <span className={muted}>{previous?.title}</span>
        </div>
        <div className={panel}>
          Growth
          <div className="font-bold text-lg">
            <Change value={growth(summary[key], summary.past[key])} inverse={cancelled} />
          </div>
        </div>
      </div>
      {cancelled && (
        <p>
          Cancellation rate · {allOrders ? ((100 * summary.orders) / allOrders).toFixed(1) + '%' : 'N/A'} ·
          Cancelled value {display('revenue', summary.revenue)}
        </p>
      )}
      {!summary.orders ? (
        <p role="status">No matching orders for this period.</p>
      ) : (
        <>
          {id === 'customers' && (
            <p>
              Only linked IDs are counted. {current.filter((r) => !r.customerId).length.toLocaleString()}{' '}
              orders have no customer ID.
            </p>
          )}
          {id === 'customers' && (
            <p>
              Repeat customers ·{' '}
              {
                breakdown(
                  current.filter((r) => r.customerId),
                  (r) => r.customerId,
                ).filter(([, count]) => count > 1).length
              }{' '}
              with two or more orders in this period
            </p>
          )}
          {id === 'average' && (
            <p>
              {display('revenue', summary.revenue)} across {summary.orders.toLocaleString()} qualifying orders
            </p>
          )}
          {id === 'revenue' && best && (
            <p>
              Highest revenue · {best.name} · {display(key, best[key])}
            </p>
          )}
          <Chart metric={id} data={cancelled ? series.map((s) => ({ ...s, cancelled: s.orders })) : series} />
          <Ranking
            title={cards[id][0] + ' by organization'}
            values={groups
              .map((o) => [o.shortName, o[key], display(key, o[key])])
              .sort((a, b) => b[1] - a[1])}
          />
          {id === 'orders' && <Ranking title="Order status" values={breakdown(current, (r) => r.status)} />}
          {id === 'units' && (
            <>
              <Ranking
                title="Best-selling categories"
                values={breakdown(
                  current.flatMap((r) => r.lines),
                  (l) => l.category,
                  (l) => l.units,
                )}
              />
              {items.some((i) => i.name) && (
                <Ranking
                  title="Units by product"
                  values={breakdown(
                    items,
                    (i) => i.name,
                    (i) => i.qty,
                  )}
                />
              )}
            </>
          )}
        </>
      )}
    </>
  );
}
function Details({ id, data, scope: initial, close, ...props }) {
  const ref = useRef(null);
  const [scope, update] = useState(initial);
  const [revision, bump] = useState(0);
  const result = useMemo(() => report(data, scope), [data, scope]);
  const snapshot = inventoryKey(id);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="detail-title"
      onCancel={close}
      className="m-auto w-[min(900px,95vw)] max-h-[90dvh] overflow-y-auto rounded-2xl backdrop:bg-slate-950/65 bg-[var(--admin-surface)] text-[var(--admin-text)]"
    >
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-5 p-4 sm:p-6"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-xl font-display font-bold" id="detail-title">
            {cards[id][0]}
          </h3>
          <button className={field} onClick={close} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <Filters
          {...{
            data,
            scope,
            update: (v) => {
              if (v.level === 'All time' && v.org === 'all') bump((x) => x + 1);
              update(v);
            },
            snapshot,
          }}
        />
        <p className={muted}>
          {snapshot
            ? 'Current app catalog · Historical stock levels are unavailable.'
            : (result.sales.range?.title || 'All available dates') +
              (id === 'cancelled' ? ' · By original order date' : ' · Cancelled orders excluded')}
        </p>
        {snapshot ? (
          <Inventory key={scope.org + revision} {...{ id, result }} />
        ) : (
          <SalesDetail {...props} id={id} result={result} />
        )}
      </motion.div>
    </dialog>
  );
}
export function Overview(props) {
  const { data, scope, update, result } = props;
  const [id, setId] = useState(null);
  return (
    <section className="space-y-4" aria-label="Business overview">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <h2 className="font-display font-bold text-xl">01 · Business overview</h2>
        <Filters {...{ scope, update, data }} />
      </div>
      <p className={muted}>
        {result.sales.range?.title || 'All available dates'} · Sales exclude cancelled orders. Inventory
        reflects the current app catalog.
      </p>
      <div className="grid grid-cols-1 min-[370px]:grid-cols-2 xl:grid-cols-4 gap-3">
        {Object.keys(cards).map((key) => (
          <Card key={key} {...props} id={key} open={() => setId(key)} />
        ))}
      </div>
      {id && <Details {...props} id={id} close={() => setId(null)} />}
    </section>
  );
}
