import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, Check } from 'lucide-react';
import categoriesData from '../data/categories.json';

export function CategoryDropdown({
  value,
  onChange,
  selectedOrg = 'all',
  products = [],
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const counts = useMemo(() => {
    const map = {};
    products.forEach((p) => {
      if (selectedOrg === 'all' || p.organizationId === selectedOrg) {
        map[p.category] = (map[p.category] || 0) + 1;
      }
    });
    return map;
  }, [products, selectedOrg]);

  const groups = useMemo(() => {
    return categoriesData
      .filter((g) => selectedOrg === 'all' || g.organizationId === selectedOrg)
      .map((g) => ({
        ...g,
        categories: g.categories.filter((c) =>
          c.toLowerCase().includes(query.toLowerCase())
        ),
      }))
      .filter((g) => g.categories.length > 0);
  }, [selectedOrg, query]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-3.5 py-2 rounded-xl bg-slate-900/60 border border-slate-700/70 hover:border-cyan-400/60 text-sm text-left flex items-center justify-between gap-2 transition"
      >
        <span className="truncate">
          {value === 'All' ? 'All Categories' : value}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-cyan-400 shrink-0 transition-transform ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <div className="absolute z-50 mt-2 w-72 md:w-80 rounded-2xl glass-card border border-cyan-400/30 shadow-2xl overflow-hidden">
          <div className="p-2.5 border-b border-slate-700/60">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Find a category..."
                className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-700/70 text-xs outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div className="max-h-72 overflow-y-auto p-1.5 space-y-1">
            <button
              type="button"
              onClick={() => {
                onChange('All');
                setOpen(false);
              }}
              className={`w-full px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
                value === 'All'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'hover:bg-cyan-500/10 text-slate-200'
              }`}
            >
              <span>All Categories</span>
              {value === 'All' && <Check className="w-3.5 h-3.5 text-cyan-400" />}
            </button>

            {groups.map((group) => (
              <div key={group.organizationId} className="pt-2">
                <div
                  className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider select-none"
                  style={{ color: group.accentHex }}
                >
                  {group.organizationName}
                </div>
                <div className="space-y-0.5 mt-0.5">
                  {group.categories.map((cat) => {
                    const count = counts[cat] || 0;
                    const active = value === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          onChange(cat);
                          setOpen(false);
                        }}
                        className={`w-full pl-5 pr-3 py-1.5 rounded-xl text-xs flex items-center justify-between transition ${
                          active
                            ? 'bg-cyan-500/20 text-cyan-300 font-semibold'
                            : 'text-slate-300 hover:bg-cyan-500/15 hover:text-cyan-200'
                        }`}
                      >
                        <span className="truncate">{cat}</span>
                        <span className="text-[11px] text-slate-400 ml-2 shrink-0">
                          ({count})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
