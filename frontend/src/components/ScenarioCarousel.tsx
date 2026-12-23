import { motion } from 'framer-motion';
import type { ScenarioItem } from '../types';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';

export function ScenarioCarousel({
  scenarios,
  activeIdx,
  onSelectIdx,
  onRun,
  loading,
}: {
  scenarios: ScenarioItem[];
  activeIdx: number;
  onSelectIdx: (idx: number) => void;
  onRun: (id: string) => void;
  loading: boolean;
}) {
  if (!scenarios.length) return null;

  const prev = () => onSelectIdx((activeIdx - 1 + scenarios.length) % scenarios.length);
  const next = () => onSelectIdx((activeIdx + 1) % scenarios.length);

  return (
    <div className="relative rounded-2xl border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C] p-3.5 overflow-hidden">
      <div className="flex items-center justify-between mb-2">
        <span className="text-[11px] font-mono uppercase tracking-wider text-[#5A7358] dark:text-[#9BB898] font-semibold">
          Scenario Deck · Select &amp; Trigger
        </span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={prev}
            className="p-1 rounded-lg border border-[#C3C9AB] dark:border-[#2E3A2F] hover:bg-[#E5E8CE] dark:hover:bg-[#263027] transition"
            aria-label="Previous scenario"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={next}
            className="p-1 rounded-lg border border-[#C3C9AB] dark:border-[#2E3A2F] hover:bg-[#E5E8CE] dark:hover:bg-[#263027] transition"
            aria-label="Next scenario"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 3D Depth Stack */}
      <div className="relative h-28 flex items-center justify-center perspective-[900px]">
        {scenarios.map((sc, idx) => {
          const rawDiff = idx - activeIdx;
          // wrap around
          const diff =
            rawDiff > scenarios.length / 2
              ? rawDiff - scenarios.length
              : rawDiff < -scenarios.length / 2
              ? rawDiff + scenarios.length
              : rawDiff;

          const abs = Math.abs(diff);
          if (abs > 2) return null;

          const isCenter = diff === 0;
          const badgeTone =
            sc.category === 'Normal'
              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
              : sc.category === 'Scam'
              ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
              : 'bg-red-500/15 text-red-400 border-red-500/30';

          return (
            <motion.div
              key={sc.id}
              onClick={() => (isCenter ? onRun(sc.id) : onSelectIdx(idx))}
              animate={{
                x: diff * 165,
                scale: isCenter ? 1 : 1 - abs * 0.12,
                opacity: isCenter ? 1 : 0.55 - abs * 0.15,
                rotateY: diff * -10,
                zIndex: 20 - abs,
              }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              className={`absolute w-[280px] sm:w-[320px] rounded-xl border p-3 cursor-pointer shadow-md ${
                isCenter
                  ? 'border-[#5F7A5C] bg-[#1C241D] text-[#E5E8CE]'
                  : 'border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#E5E8CE] dark:bg-[#151B16] text-[#4A594B] dark:text-[#9BB898]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold truncate">{sc.title}</span>
                <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${badgeTone}`}>
                  {sc.badge}
                </span>
              </div>
              <p className="text-[11px] opacity-80 mt-1 line-clamp-2 leading-snug">
                {sc.description}
              </p>
              {isCenter && (
                <button
                  disabled={loading}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRun(sc.id);
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-[#789575] hover:bg-[#668263] text-white transition disabled:opacity-50"
                >
                  <Play className="w-3 h-3 fill-current" />
                  {loading ? 'Running...' : 'Trigger Live'}
                </button>
              )}
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}
