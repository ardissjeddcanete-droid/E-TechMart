import { lazy, Suspense, Component, useState } from 'react';
import { Layers, GitFork, PanelsTopLeft, Boxes, RefreshCw } from 'lucide-react';
import { motion } from 'framer-motion';
import { cube, matrix, rollup, unique, emptyFilters, inRange } from '../utils/cube';
const Scene = lazy(() => import('./CubeScene'));
const operations = {
  'Roll-up': [Layers, 'Group sales by period', '#508ef7'],
  'Drill-down': [GitFork, 'Explore finer detail', '#9983f5'],
  Slice: [PanelsTopLeft, 'Extract one layer', '#0cb7d4'],
  Dice: [Boxes, 'Combine filters', '#10b981'],
  Pivot: [RefreshCw, 'Rotate the axes', '#f59e0b'],
};
const box = 'admin-panel rounded-xl p-4 min-w-0';
const input =
  'bg-[var(--admin-surface-raised)] border border-[var(--admin-border)] rounded-lg px-3 py-2 max-w-full text-sm';
const action = 'admin-primary-button rounded-lg px-4 py-2 text-sm disabled:opacity-40';
export function OperationCards({ mode, change }) {
  return (
    <section>
      <h2 className="font-display font-bold mb-3">OLAP operations</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        {Object.entries(operations).map(([name, [Icon, caption, color]]) => (
          <motion.button
            key={name}
            whileHover={{ y: -3 }}
            aria-pressed={mode === name}
            onClick={() => change(name)}
            className={box + ' text-left'}
            style={mode === name ? { borderColor: color, background: color + '18' } : {}}
          >
            <Icon color={color} size={22} />
            <div className="font-bold mt-2">{name}</div>
            <div className="text-xs text-slate-400 mt-1">{caption}</div>
          </motion.button>
        ))}
      </div>
    </section>
  );
}

class Boundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
function Graphic({ model, mode, color, display, metric, rotated, orgName, animation, labels }) {
  const [supported] = useState(() => {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return Boolean(gl);
    } catch {
      return false;
    }
  });
  const [flat, setFlat] = useState(!supported);
  const [focus, setFocus] = useState(null);
  const { axes, cells } = model;
  const describe = (c) =>
    c.coords.map((x, i) => axes[i][x].map((v) => orgName(v)).join(', ')).join(' · ') +
    ' · ' +
    display(metric, c.value);
  const active = cells.find((c) => c.key === focus) || cells.find((c) => c.selected);
  const fallback = (
    <div className="flex flex-wrap gap-3 justify-center p-3">
      {axes[2].map((bin, z) => (
        <motion.div
          key={animation + z}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <span className="text-xs" title={bin.join(', ')}>
            Layer {z + 1}
          </span>
          <div className="grid gap-1" style={{ gridTemplateColumns: 'repeat(' + axes[0].length + ', 25px)' }}>
            {cells
              .filter((c) => c.coords[2] === z)
              .map((c) => (
                <button
                  key={c.key}
                  title={describe(c)}
                  aria-label={'Inspect ' + describe(c)}
                  onClick={() => setFocus(c.key)}
                  className="h-6 rounded"
                  style={{
                    gridColumn: c.coords[0] + 1,
                    gridRow: c.coords[1] + 1,
                    background: c.selected ? color : '#8492a5',
                    opacity: c.selected ? 1 : 0.22,
                  }}
                />
              ))}
          </div>
        </motion.div>
      ))}
    </div>
  );
  return (
    <div className="min-w-0 space-y-2">
      <div className="flex justify-between items-center gap-2 text-xs">
        <span>{labels}</span>
        <button disabled={!supported} className={input} onClick={() => setFlat(!flat)}>
          {!supported ? '2D view' : flat ? 'Show 3D' : 'Show 2D'}
        </button>
      </div>
      {!cells.length ? (
        <p className="py-8 text-center">No cells in this period</p>
      ) : flat ? (
        fallback
      ) : (
        <Boundary fallback={fallback}>
          <Suspense fallback={<p>Loading cube…</p>}>
            <Scene {...{ cells, axes, mode, color, rotated, setFocus, animation }} />
          </Suspense>
        </Boundary>
      )}
      <p className="text-xs text-slate-400">
        Select a cell to inspect its members. Dim cells are outside the selection. Large dimensions are
        grouped.
      </p>
      {active && (
        <div className="text-xs rounded-lg p-3 bg-[var(--admin-surface-raised)] max-h-24 overflow-auto">
          <strong>
            {active.selected ? 'Selected' : 'Outside selection'} · {display(metric, active.value)}
          </strong>
          <div className="mt-1">{describe(active).split(' · ').slice(0, -1).join(' · ')}</div>
        </div>
      )}
    </div>
  );
}
function Options({ values, label, value, change, name = (v) => v }) {
  return (
    <label className="block text-xs space-y-1">
      <span className="block text-slate-400">{label}</span>
      <select className={input + ' w-full'} value={value} onChange={(e) => change(e.target.value)}>
        {values.map((v) => (
          <option key={v} value={v}>
            {name(v)}
          </option>
        ))}
      </select>
    </label>
  );
}
function Filter({ mode, rows, organizations, setFilters, setOrg, setLevel, setDate, filters }) {
  const categories = unique(rows.flatMap((r) => r.lines.map((l) => l.category)));
  const years = unique(rows.map((r) => r.date.slice(0, 4)));
  const orgs = organizations.map((o) => o.id);
  const name = (v) => organizations.find((o) => o.id === v)?.shortName || v;
  const [dimension, setDimension] = useState('Organization');
  const [value, setValue] = useState('');
  const choices = { Organization: orgs, Category: categories, Year: years }[dimension];
  const selected = value || choices[0];
  const [draft, setDraft] = useState(emptyFilters);
  const update = (changes) => setDraft({ ...draft, ...changes });
  if (mode === 'Slice')
    return (
      <>
        <Options
          label="Slice dimension"
          values={['Organization', 'Category', 'Year']}
          value={dimension}
          change={(v) => {
            setDimension(v);
            setValue('');
          }}
        />
        <Options label="Layer" values={choices} value={selected} change={setValue} name={name} />
        <button
          className={action}
          disabled={!selected}
          onClick={() => {
            setOrg(dimension === 'Organization' ? selected : 'all');
            setFilters({ ...emptyFilters, categories: dimension === 'Category' ? [selected] : [] });
            if (dimension === 'Year') {
              setDate(selected + '-01-01');
              setLevel('Year');
            }
          }}
        >
          Apply Slice
        </button>
      </>
    );
  function checks(key, values) {
    return (
      <fieldset className="max-h-32 overflow-auto text-sm">
        <legend className="text-xs text-slate-400 mb-1">
          {key === 'orgs' ? 'Organizations' : 'Categories'} · {draft[key].length || 'All'}
        </legend>
        {values.map((v) => (
          <label key={v} className="flex gap-2 py-1">
            <input
              type="checkbox"
              checked={draft[key].includes(v)}
              onChange={(e) =>
                update({ [key]: e.target.checked ? [...draft[key], v] : draft[key].filter((x) => x !== v) })
              }
            />
            {name(v)}
          </label>
        ))}
      </fieldset>
    );
  }
  const invalid = !!draft.start !== !!draft.end || draft.start > draft.end || draft.end > '9998-12-31';
  return (
    <>
      {checks('orgs', orgs)}
      {checks('categories', categories)}
      <div className="flex flex-wrap gap-2">
        {['start', 'end'].map((k) => (
          <label key={k} className="text-xs capitalize">
            {k}
            <input
              type="date"
              min="1000-01-01"
              max="9998-12-31"
              className={input + ' block'}
              value={draft[k]}
              onChange={(e) => update({ [k]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {invalid && <p className="text-xs">Choose both dates in chronological order.</p>}
      <button
        disabled={invalid}
        className={action}
        onClick={() => {
          setOrg('all');
          setFilters(draft);
        }}
      >
        Apply Dice
      </button>
      {(filters.orgs.length > 0 || filters.categories.length > 0) && (
        <p className="text-xs">{filters.orgs.map(name).join(', ')}</p>
      )}
    </>
  );
}
function PivotTable({ current, level, axes, format, name, metric }) {
  const { vertical, horizontal, cell } = matrix(current, level, axes);
  return (
    <div className="overflow-auto max-h-72">
      <table className="text-right text-sm w-full whitespace-nowrap">
        <thead>
          <tr>
            <th className="p-2 text-left">{axes.join(' / ')}</th>
            {horizontal.map((b) => (
              <th key={b} className="p-2">
                {name(b)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {vertical.map((a) => (
            <tr key={a}>
              <th className="p-2 text-left">{name(a)}</th>
              {horizontal.map((b) => (
                <td key={b} className="p-2">
                  {format(cell(a, b)[metric])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Workbench(props) {
  const {
    mode,
    rows,
    current,
    organizations,
    filters,
    range,
    level,
    metric,
    metrics,
    setMetric,
    display,
    summary,
    series,
    select,
    setLevel,
    org,
  } = props;
  const [grain, setGrain] = useState('Year');
  const [axes, setAxes] = useState(['Organization', 'Time']);
  const [orientation, setRotated] = useState(false);
  const rotated = mode === 'Pivot' && orientation;
  const color = operations[mode][2];
  const name = (v) => organizations.find((o) => o.id === v)?.shortName || v;
  const format = (v) => display(metric, v);
  const yearSlice = mode === 'Slice' && level === 'Year';
  const base = yearSlice ? rows : rows.filter((r) => inRange(r, range));
  const model = cube(
    base,
    current,
    yearSlice ? 'All time' : level,
    metric,
    mode === 'Roll-up' ? grain : null,
  );
  if (mode === 'Pivot') {
    const names = ['Time', 'Organization', 'Category'];
    const order = [axes[1], axes[0], names.find((n) => !axes.includes(n))].map((n) => names.indexOf(n));
    const old = model.axes;
    model.axes = order.map((i) => old[i]);
    model.cells = model.cells.map((c) => ({ ...c, coords: order.map((i) => c.coords[i]) }));
  }
  const animation = JSON.stringify([mode, filters, range, grain, org, axes]);
  const swap = () => {
    setAxes([...axes].reverse());
    setRotated(!rotated);
  };
  const groups = mode === 'Roll-up' ? rollup(current, grain) : [];
  const maximum = Math.max(1, ...groups.map((x) => x[metric]));
  return (
    <section className={box + ' space-y-4'}>
      <div className="flex flex-wrap justify-between gap-3 items-center">
        <div>
          <h2 className="font-display font-bold">
            {mode} · {metrics[metric]}
          </h2>
          <div className="text-xl font-bold" aria-live="polite">
            {format(summary[metric])}
          </div>
          <p className="text-xs text-slate-400">
            {filters.categories.join(', ') || 'All categories'} · {current.length.toLocaleString()} orders
          </p>
        </div>
        <Options
          label="Measure"
          values={Object.keys(metrics)}
          name={(v) => metrics[v]}
          value={metric}
          change={setMetric}
        />
      </div>
      <div className="grid lg:grid-cols-2 gap-5">
        <Graphic
          labels={
            mode === 'Pivot'
              ? [axes[1], axes[0], ['Time', 'Organization', 'Category'].find((n) => !axes.includes(n))].join(
                  ' × ',
                )
              : 'Time × Organization × Category'
          }
          {...{ model, mode, color, metric, display, rotated, animation }}
          orgName={name}
        />
        <div className="min-w-0 space-y-3">
          {['Slice', 'Dice'].includes(mode) && <Filter key={mode} {...props} />}
          {mode === 'Roll-up' && (
            <>
              <Options
                label="Aggregate selected dates by"
                values={['Week', 'Month', 'Year', 'All time']}
                value={grain}
                change={setGrain}
              />
              <div className="text-sm">
                {unique(current.map((r) => r.date)).length} days with sales → {groups.length} groups
                {grain === 'Week' ? ' · Week starting Monday' : ''}
              </div>
              <div className="max-h-64 overflow-auto">
                {groups.map((g) => (
                  <div key={g.key} className="relative flex justify-between p-2 text-sm">
                    <motion.div
                      className="absolute inset-y-1 left-0 rounded opacity-20"
                      style={{ background: color }}
                      initial={{ width: 0 }}
                      animate={{ width: (100 * g[metric]) / maximum + '%' }}
                    />
                    <span>{g.key.slice(0, grain === 'Year' ? 4 : grain === 'Month' ? 7 : 10)}</span>
                    <b>{format(g[metric])}</b>
                  </div>
                ))}
              </div>
            </>
          )}
          {mode === 'Drill-down' && (
            <>
              <div className="flex flex-wrap gap-2 text-sm">
                {['All time', 'Year', ...(level === 'Week' ? ['Week'] : ['Month']), 'Day']
                  .slice(0, level === 'All time' ? 1 : level === 'Year' ? 2 : level === 'Day' ? 4 : 3)
                  .map((l) => (
                    <button key={l} className={input} onClick={() => setLevel(l)}>
                      {l === 'All time'
                        ? l
                        : l === 'Week'
                          ? 'Week'
                          : props.date.slice(0, l === 'Year' ? 4 : l === 'Month' ? 7 : 10)}
                    </button>
                  ))}
              </div>
              <div className="max-h-72 overflow-auto space-y-1">
                {level === 'Day'
                  ? current.map((r) => (
                      <div key={r.id} className="p-2 text-xs border-b border-slate-500/20">
                        {r.id} · {name(r.organizationId)} · {display('revenue', r.total)}
                        <br />
                        {r.lines.map((l) => l.units + ' × ' + l.category).join(', ')}
                      </div>
                    ))
                  : series.map((r) => (
                      <button
                        key={r.date}
                        className={input + ' flex w-full justify-between hover:border-blue-500'}
                        onClick={() => select(r)}
                      >
                        <span>{r.name} ›</span>
                        <b>{format(r[metric])}</b>
                      </button>
                    ))}
              </div>
            </>
          )}
          {mode === 'Pivot' && (
            <>
              {axes.map((a, i) => (
                <Options
                  key={i}
                  label={i ? 'Columns' : 'Rows'}
                  values={['Organization', 'Time', 'Category']}
                  value={a}
                  change={(v) =>
                    v === axes[1 - i] ? swap() : setAxes(axes.map((x, j) => (i === j ? v : x)))
                  }
                />
              ))}
              <button className={action} onClick={swap}>
                Rotate axes
              </button>
              <p className="text-xs text-slate-400">
                Time follows the selected period. Distinct customers and orders may appear in multiple
                categories.
              </p>
            </>
          )}
        </div>
      </div>
      {mode === 'Pivot' && <PivotTable {...{ current, level, axes, format, name, metric }} />}
    </section>
  );
}
