import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { ToastItem } from '../types';
import { AlertTriangle, CheckCircle2, ShieldAlert, X } from 'lucide-react';

/* 1. NUMBER ODOMETER */
export function NumberOdometer({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
}) {
  const formatted = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toLocaleString('en-IN');
  const chars = `${prefix}${formatted}${suffix}`.split('');

  return (
    <span className="inline-flex items-baseline font-mono tabular-nums overflow-hidden">
      {chars.map((ch, idx) => (
        <AnimatePresence mode="popLayout" initial={false} key={`${idx}-${ch}`}>
          <motion.span
            key={`${idx}-${ch}`}
            initial={{ y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: -14, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="inline-block"
          >
            {ch}
          </motion.span>
        </AnimatePresence>
      ))}
    </span>
  );
}

/* 2. TEXT DECODE */
const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#$%&*';

export function TextDecode({ text, className = '' }: { text: string; className?: string }) {
  const [display, setDisplay] = useState(text);

  useEffect(() => {
    let frame = 0;
    const totalFrames = Math.min(18, Math.max(10, text.length));
    const timer = setInterval(() => {
      frame += 1;
      const progress = frame / totalFrames;
      const revealed = Math.floor(progress * text.length);
      const next = text
        .split('')
        .map((c, i) => {
          if (c === ' ') return ' ';
          if (i < revealed) return c;
          return GLYPHS[(i + frame * 3) % GLYPHS.length];
        })
        .join('');
      setDisplay(next);
      if (frame >= totalFrames) {
        setDisplay(text);
        clearInterval(timer);
      }
    }, 24);

    return () => clearInterval(timer);
  }, [text]);

  return <span className={className}>{display}</span>;
}

/* 3. CHECKMARK DRAW */
export function CheckmarkDraw({ size = 44 }: { size?: number }) {
  return (
    <div
      style={{ width: size, height: size }}
      className="relative flex items-center justify-center rounded-full bg-[#789575]/20 border border-[#789575]/50"
    >
      <svg viewBox="0 0 36 36" className="w-3/5 h-3/5 text-[#4D684A] dark:text-[#9BB898]">
        <motion.path
          d="M7 19 L14.5 26.5 L29 10"
          fill="none"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray="40"
          initial={{ strokeDashoffset: 40, opacity: 0 }}
          animate={{ strokeDashoffset: 0, opacity: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
    </div>
  );
}

/* 4. AVATAR FAN OUT (Partner Banks / DPIP Nodes) */
const BANKS = [
  { name: 'State Bank (DPIP)', initials: 'SB', color: 'bg-[#1C241D] dark:bg-[#E5E8CE] dark:text-[#1C241D]' },
  { name: 'HDFC Node', initials: 'HD', color: 'bg-[#789575]' },
  { name: 'ICICI Node', initials: 'IC', color: 'bg-[#5A7358]' },
  { name: 'I4C Registry', initials: 'I4', color: 'bg-[#465945]' },
];

export function AvatarFanOut() {
  const [fanned, setFanned] = useState(false);

  return (
    <div
      onMouseEnter={() => setFanned(true)}
      onMouseLeave={() => setFanned(false)}
      onClick={() => setFanned((v) => !v)}
      className="relative flex items-center cursor-pointer select-none py-1 px-2.5 rounded-full border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C]"
      title="Connected DPIP Nodes"
    >
      <div className="flex items-center">
        {BANKS.map((m, i) => (
          <motion.div
            key={m.name}
            animate={{
              marginLeft: i === 0 ? 0 : fanned ? 8 : -10,
              scale: fanned ? 1.05 : 1,
            }}
            transition={{ type: 'spring', stiffness: 360, damping: 24 }}
            className={`relative group flex items-center justify-center w-7 h-7 rounded-full ${m.color} text-white text-[10px] font-bold ring-2 ring-[#E5E8CE] dark:ring-[#131814] shadow-sm`}
          >
            {m.initials}
            {fanned && (
              <motion.span
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="pointer-events-none absolute -bottom-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 text-white text-[10px] px-1.5 py-0.5 shadow-lg z-50"
              >
                {m.name}
              </motion.span>
            )}
          </motion.div>
        ))}
      </div>
      <span className="ml-2 text-[11px] font-semibold text-[#4A594B] dark:text-[#9BB898] hidden sm:inline">
        DPIP Nodes
      </span>
    </div>
  );
}

/* 5. TOAST STACK */
export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      className="fixed bottom-4 right-4 z-50 w-80 flex flex-col-reverse gap-2 pointer-events-auto"
    >
      <AnimatePresence>
        {toasts.slice(0, 4).map((t, index) => {
          const offset = expanded ? 0 : index * -50;
          const scale = expanded ? 1 : 1 - index * 0.04;
          const toneStyle =
            t.tone === 'danger'
              ? 'border-red-600/40 bg-[#2A1515]/95 text-red-100'
              : t.tone === 'warn'
              ? 'border-amber-600/40 bg-[#282012]/95 text-amber-100'
              : t.tone === 'success'
              ? 'border-[#789575]/60 bg-[#1B251C]/95 text-[#E5E8CE]'
              : 'border-[#789575]/40 bg-[#182019]/95 text-[#E5E8CE]';

          return (
            <motion.div
              key={t.id}
              layout
              initial={{ opacity: 0, y: 24, scale: 0.94 }}
              animate={{ opacity: 1, y: offset, scale }}
              exit={{ opacity: 0, x: 40, scale: 0.92 }}
              transition={{ type: 'spring', stiffness: 380, damping: 28 }}
              style={{ zIndex: 40 - index }}
              className={`rounded-xl border backdrop-blur-md p-3 shadow-xl flex items-start gap-2.5 ${toneStyle}`}
            >
              {t.tone === 'danger' ? (
                <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              ) : t.tone === 'warn' ? (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold truncate">{t.title}</div>
                <div className="text-[11px] opacity-80 leading-snug mt-0.5">{t.subtitle}</div>
              </div>
              <button
                onClick={() => onDismiss(t.id)}
                className="opacity-60 hover:opacity-100 transition"
                aria-label="Dismiss toast"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
