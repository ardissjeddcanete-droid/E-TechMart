import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Smartphone,
  Laptop,
  Headphones,
  Tv,
  Droplets,
} from 'lucide-react';

export function ETechMartLogo({ size = 'md', animated = true }) {
  const sizes = {
    sm: 'w-8 h-8 text-lg',
    md: 'w-10 h-10 text-xl',
    lg: 'w-14 h-14 text-2xl',
  };

  return (
    <div className="flex items-center gap-3 select-none">
      <motion.div
        animate={animated ? { y: [0, -3, 0] } : undefined}
        transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
        className={`${sizes[size]} rounded-xl overflow-hidden shadow-lg shadow-cyan-500/25 border border-cyan-400/30 bg-white shrink-0`}
      >
        <img src="/logo.jpg" alt="E-TechMart Logo" className="w-full h-full object-cover" />
      </motion.div>
      <div>
        <span className="font-display font-bold tracking-tight text-xl bg-gradient-to-r from-cyan-300 via-sky-300 to-indigo-400 bg-clip-text text-transparent">
          E-TechMart
        </span>
      </div>
    </div>
  );
}

export function WaterfallBackground({ className = '' }) {
  const streams = [
    { left: '8%', delay: 0, duration: 5.5, width: 'w-24' },
    { left: '24%', delay: 1.2, duration: 6.5, width: 'w-32' },
    { left: '46%', delay: 0.6, duration: 5.0, width: 'w-20' },
    { left: '68%', delay: 1.8, duration: 6.2, width: 'w-36' },
    { left: '86%', delay: 0.9, duration: 5.8, width: 'w-24' },
  ];

  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {streams.map((s, idx) => (
        <motion.div
          key={idx}
          style={{ left: s.left }}
          initial={{ y: '-40%', opacity: 0.15 }}
          animate={{ y: '110%', opacity: [0.15, 0.45, 0.15] }}
          transition={{
            duration: s.duration,
            delay: s.delay,
            repeat: Infinity,
            ease: 'linear',
          }}
          className={`absolute top-0 ${s.width} h-72 rounded-full bg-gradient-to-b from-cyan-400/0 via-cyan-400/25 to-sky-500/0 blur-2xl`}
        />
      ))}
      <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-cyan-500/10 via-sky-500/5 to-transparent blur-xl" />
    </div>
  );
}

export const cascadeContainer = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.065,
    },
  },
};

export const cascadeItem = {
  hidden: { opacity: 0, y: -14 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
  },
};

export function RippleButton({ children, onClick, className = '', type = 'button', disabled = false }) {
  const [ripples, setRipples] = useState([]);

  const handleClick = (e) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const id = Date.now();
    setRipples((prev) => [...prev, { id, x, y }]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 550);
    onClick?.(e);
  };

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={handleClick}
      className={`relative overflow-hidden transition-transform active:scale-[0.98] ${className}`}
    >
      {ripples.map((r) => (
        <motion.span
          key={r.id}
          initial={{ scale: 0, opacity: 0.55 }}
          animate={{ scale: 4, opacity: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          style={{ left: r.x - 16, top: r.y - 16 }}
          className="pointer-events-none absolute w-8 h-8 rounded-full bg-white/40"
        />
      ))}
      <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
    </button>
  );
}

export function CountUpNumber({ value, prefix = '', suffix = '' }) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    const target = Number(value) || 0;
    let start = 0;
    const duration = 500;
    const stepTime = 20;
    const steps = duration / stepTime;
    const increment = target / steps;

    const timer = setInterval(() => {
      start += increment;
      if (start >= target) {
        setDisplay(target);
        clearInterval(timer);
      } else {
        setDisplay(Math.floor(start));
      }
    }, stepTime);

    return () => clearInterval(timer);
  }, [value]);

  return (
    <span>
      {prefix}
      {display.toLocaleString('en-PH')}
      {suffix}
    </span>
  );
}

export function WaterLevelGauge({ stock, restockLevel = 10 }) {
  const maxRef = Math.max(restockLevel * 3, stock, 30);
  const pct = Math.min(100, Math.max(4, Math.round((stock / maxRef) * 100)));
  const isCritical = stock <= Math.floor(restockLevel * 0.6);
  const isLow = stock <= restockLevel && !isCritical;

  const colorClass = isCritical
    ? 'from-rose-500 to-red-400'
    : isLow
    ? 'from-amber-500 to-yellow-400'
    : 'from-cyan-500 to-sky-400';

  const textClass = isCritical
    ? 'text-rose-400'
    : isLow
    ? 'text-amber-400'
    : 'text-cyan-400';

  return (
    <div className="flex items-center gap-2.5">
      <div className="w-20 h-2.5 rounded-full bg-slate-800/80 border border-slate-700/60 overflow-hidden">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.7, ease: 'easeOut' }}
          className={`h-full rounded-full bg-gradient-to-r ${colorClass} ${
            isCritical || isLow ? 'animate-pulse' : ''
          }`}
        />
      </div>
      <span className={`text-xs font-semibold ${textClass}`}>{stock}</span>
    </div>
  );
}

const CATEGORY_IMAGES = {
  'Budget smartphones': 'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=600&q=80',
  'Mid-range smartphones': 'https://images.unsplash.com/photo-1598327105666-5b89351aff97?auto=format&fit=crop&w=600&q=80',
  'Flagship smartphones': 'https://images.unsplash.com/photo-1695048133142-1a20484d2569?auto=format&fit=crop&w=600&q=80',
  'Gaming phones': 'https://images.unsplash.com/photo-1592899677977-9c10ca588bbd?auto=format&fit=crop&w=600&q=80',
  'Foldable phones': 'https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?auto=format&fit=crop&w=600&q=80',
  'Android tablets': 'https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?auto=format&fit=crop&w=600&q=80',
  'iPads': 'https://images.unsplash.com/photo-1585790050230-5dd28404ccb9?auto=format&fit=crop&w=600&q=80',
  'Student laptops': 'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=600&q=80',
  'Business laptops': 'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=600&q=80',
  'Ultrabooks': 'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=600&q=80',
  'Gaming laptops': 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?auto=format&fit=crop&w=600&q=80',
  'Monitors': 'https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?auto=format&fit=crop&w=600&q=80',
  'Headphones': 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80',
  'Earphones': 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=600&q=80',
  'Keyboards': 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
  'Mice': 'https://images.unsplash.com/photo-1527864550417-7fd91fc51a46?auto=format&fit=crop&w=600&q=80',
  'Power banks': 'https://images.unsplash.com/photo-1609091839311-d5365f9ff1c5?auto=format&fit=crop&w=600&q=80',
  'Smart TV/television': 'https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?auto=format&fit=crop&w=600&q=80',
  'Bluetooth speaker': 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=600&q=80',
  'Air purifier': 'https://images.unsplash.com/photo-1585771724684-38269d6639fd?auto=format&fit=crop&w=600&q=80',
  'Vacuum cleaner': 'https://images.unsplash.com/photo-1558317374-067fb5f30001?auto=format&fit=crop&w=600&q=80',
};

export function ProductVisual({ organizationId, category = '', name = '', variant = null, className = 'h-40' }) {
  const [imageFailed, setImageFailed] = useState(false);
  const hex = variant?.hex || '#22D3EE';
  const colorName = variant?.colorName || '';
  const catLower = String(category || '').toLowerCase();
  const productImage = typeof variant?.image === 'string' && (variant.image.startsWith('https://') || variant.image.startsWith('http://'))
    ? variant.image
    : null;

  useEffect(() => {
    setImageFailed(false);
  }, [productImage]);

  const renderDeviceSVG = () => {
    // Tablet / iPad
    if (catLower.includes('tablet') || catLower.includes('ipad')) {
      return (
        <svg viewBox="0 0 120 90" className="w-28 h-24 drop-shadow-xl">
          <rect x="18" y="8" width="84" height="74" rx="8" fill={hex} stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
          <rect x="24" y="14" width="72" height="62" rx="4" fill="#0f172a" />
          <rect x="24" y="14" width="72" height="62" rx="4" fill="url(#screenGlow)" opacity="0.55" />
          <circle cx="60" cy="11" r="1.5" fill="rgba(255,255,255,0.5)" />
        </svg>
      );
    }
    // Laptop / Ultrabook
    if (organizationId === 'computers-laptops' && !catLower.includes('monitor')) {
      return (
        <svg viewBox="0 0 140 90" className="w-32 h-24 drop-shadow-xl">
          <rect x="24" y="10" width="92" height="56" rx="5" fill={hex} stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
          <rect x="29" y="15" width="82" height="46" rx="2" fill="#0f172a" />
          <rect x="29" y="15" width="82" height="46" rx="2" fill="url(#screenGlow)" opacity="0.55" />
          <path d="M12 68 L128 68 L120 78 L20 78 Z" fill={hex} stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
          <rect x="58" y="70" width="24" height="3" rx="1.5" fill="rgba(255,255,255,0.35)" />
        </svg>
      );
    }
    // Monitor / Smart TV
    if (catLower.includes('tv') || catLower.includes('monitor')) {
      return (
        <svg viewBox="0 0 140 90" className="w-32 h-24 drop-shadow-xl">
          <rect x="14" y="10" width="112" height="60" rx="4" fill={hex} stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
          <rect x="19" y="15" width="102" height="50" rx="2" fill="#0f172a" />
          <rect x="19" y="15" width="102" height="50" rx="2" fill="url(#screenGlow)" opacity="0.6" />
          <rect x="64" y="70" width="12" height="8" fill={hex} />
          <rect x="48" y="78" width="44" height="4" rx="2" fill={hex} />
        </svg>
      );
    }
    // Refrigerator
    if (catLower.includes('refrigerator')) {
      return (
        <svg viewBox="0 0 100 100" className="w-24 h-24 drop-shadow-xl">
          <rect x="28" y="8" width="44" height="84" rx="6" fill={hex} stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
          <line x1="28" y1="42" x2="72" y2="42" stroke="rgba(255,255,255,0.3)" strokeWidth="2" />
          <rect x="62" y="20" width="3" height="14" rx="1.5" fill="rgba(255,255,255,0.65)" />
          <rect x="62" y="50" width="3" height="22" rx="1.5" fill="rgba(255,255,255,0.65)" />
        </svg>
      );
    }
    // Headphones / Earphones
    if (catLower.includes('headphone') || catLower.includes('earphone')) {
      return (
        <svg viewBox="0 0 100 100" className="w-24 h-24 drop-shadow-xl">
          <path d="M22 54 C22 28, 78 28, 78 54" fill="none" stroke={hex} strokeWidth="7" strokeLinecap="round" />
          <rect x="16" y="48" width="14" height="28" rx="7" fill={hex} stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
          <rect x="70" y="48" width="14" height="28" rx="7" fill={hex} stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
        </svg>
      );
    }
    // Default Smartphone / Gadget
    return (
      <svg viewBox="0 0 90 110" className="w-20 h-24 drop-shadow-xl">
        <rect x="22" y="8" width="46" height="94" rx="9" fill={hex} stroke="rgba(255,255,255,0.4)" strokeWidth="2" />
        <rect x="26" y="13" width="38" height="84" rx="6" fill="#0f172a" />
        <rect x="26" y="13" width="38" height="84" rx="6" fill="url(#screenGlow)" opacity="0.6" />
        <rect x="38" y="16" width="14" height="3.5" rx="1.75" fill="#020617" />
      </svg>
    );
  };

  return (
    <motion.div
      whileHover={{ rotateX: 4, rotateY: -4, scale: 1.02 }}
      transition={{ duration: 0.25 }}
      className={`w-full ${className} rounded-xl bg-gradient-to-br from-slate-900/90 via-slate-800/70 to-slate-950/90 border border-white/10 flex flex-col items-center justify-center relative overflow-hidden p-3`}
    >
      <svg width="0" height="0" className="absolute">
        <defs>
          <linearGradient id="screenGlow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={hex} stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.1" />
          </linearGradient>
        </defs>
      </svg>

      <AnimatePresence mode="wait">
        <motion.div
          key={productImage || colorName || hex}
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.22 }}
          className="flex flex-col items-center justify-center w-full h-full"
        >
          {productImage && !imageFailed ? (
            <img
              src={productImage}
              alt={name || category || 'Product photo'}
              loading="lazy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-contain drop-shadow-xl"
              onError={() => setImageFailed(true)}
            />
          ) : renderDeviceSVG()}
        </motion.div>
      </AnimatePresence>

      {colorName && (
        <span className="mt-1 text-[10px] font-medium text-slate-300 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full border border-white/40" style={{ backgroundColor: hex }} />
          {colorName}
        </span>
      )}
    </motion.div>
  );
}
