import { useState } from 'react';
import { motion, useMotionValue, useTransform } from 'framer-motion';
import type { TxRecord } from '../types';
import { CheckmarkDraw, NumberOdometer, TextDecode } from './MicroInteractions';
import { PhoneCall, ShieldAlert, Smartphone, UserCheck, XCircle } from 'lucide-react';

export function PhoneSimulator({
  latestTx,
  callActive,
  setCallActive,
  screenShared,
  setScreenShared,
  newPayee,
  setNewPayee,
  under18,
  setUnder18,
  simulateLag,
  setSimulateLag,
  amount,
  setAmount,
  onFireCustom,
  onReleaseHold,
  onDismissHold,
}: {
  latestTx: TxRecord | null;
  callActive: boolean;
  setCallActive: (v: boolean) => void;
  screenShared: boolean;
  setScreenShared: (v: boolean) => void;
  newPayee: boolean;
  setNewPayee: (v: boolean) => void;
  under18: boolean;
  setUnder18: (v: boolean) => void;
  simulateLag: boolean;
  setSimulateLag: (v: boolean) => void;
  amount: number;
  setAmount: (v: number) => void;
  onFireCustom: () => void;
  onReleaseHold: (txId: string) => void;
  onDismissHold: (txId: string) => void;
}) {
  const [swipeHint, setSwipeHint] = useState<'left' | 'right' | null>(null);
  const dragX = useMotionValue(0);
  const cardRotate = useTransform(dragX, [-120, 0, 120], [-4, 0, 4]);

  const handleDragEnd = (_: unknown, info: { offset: { x: number } }) => {
    if (!latestTx) return;
    if (info.offset.x > 80) {
      setSwipeHint('right');
      onReleaseHold(latestTx.tx_id);
      setTimeout(() => setSwipeHint(null), 600);
    } else if (info.offset.x < -80) {
      setSwipeHint('left');
      onDismissHold(latestTx.tx_id);
      setTimeout(() => setSwipeHint(null), 600);
    }
  };

  return (
    <div className="rounded-2xl border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C] p-4 flex flex-col gap-3 shadow-sm">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-[#5A7358] dark:text-[#9BB898]" />
          <span className="text-xs font-bold tracking-wide uppercase">Pre-PIN Phone SDK</span>
        </div>
        {callActive && (
          <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-full bg-red-600/15 text-red-700 dark:text-red-400 border border-red-600/30 animate-pulse">
            <PhoneCall className="w-3 h-3" /> On a call
          </span>
        )}
      </div>

      {/* Live Context Toggles */}
      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
        {[
          { label: 'Live Call (Lock 1)', val: callActive, set: setCallActive },
          { label: 'Screen Shared', val: screenShared, set: setScreenShared },
          { label: 'New Payee (0d)', val: newPayee, set: setNewPayee },
          { label: 'Under-18 (DPDP)', val: under18, set: setUnder18 },
          { label: 'Lag >250ms', val: simulateLag, set: setSimulateLag },
        ].map((t) => (
          <button
            key={t.label}
            onClick={() => t.set(!t.val)}
            className={`px-2 py-1.5 rounded-lg border text-left font-medium transition flex items-center justify-between ${
              t.val
                ? 'border-[#5F7A5C] bg-[#789575] text-white'
                : 'border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#E5E8CE]/60 dark:bg-[#131814] text-[#4A594B] dark:text-[#9BB898]'
            }`}
          >
            <span className="truncate">{t.label}</span>
            <span className={`w-2 h-2 rounded-full ${t.val ? 'bg-[#E5E8CE]' : 'bg-[#9CA694]'}`} />
          </button>
        ))}
      </div>

      {/* Custom Amount Input + Fire */}
      <div className="flex items-center gap-2">
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value) || 0)}
          className="w-full rounded-lg border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#E5E8CE]/50 dark:bg-[#131814] px-2.5 py-1.5 text-xs font-mono"
          placeholder="Amount (₹)"
        />
        <button
          onClick={onFireCustom}
          className="shrink-0 px-3 py-1.5 rounded-lg bg-[#1C241D] dark:bg-[#789575] hover:opacity-90 text-[#E5E8CE] dark:text-white font-semibold text-xs transition"
        >
          Tap Pay
        </button>
      </div>

      {/* Clerk-style Phone Card Result with Swipe Actions */}
      <div className="rounded-xl border border-[#2E3A2F] bg-[#171E18] p-3.5 text-[#E5E8CE] min-h-[215px] flex flex-col justify-between relative overflow-hidden">
        {!latestTx ? (
          <div className="my-auto text-center text-xs text-slate-400">
            Tap <strong>Pay</strong> or trigger a scenario to see the pre-PIN card.
          </div>
        ) : (
          <motion.div
            drag={latestTx.action !== 'SILENT' ? 'x' : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.35}
            style={{ x: dragX, rotate: cardRotate }}
            onDragEnd={handleDragEnd}
            className="flex flex-col gap-2.5 cursor-grab active:cursor-grabbing"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-mono text-slate-400">
                  <TextDecode text={`${latestTx.from_id} → ${latestTx.to_id}`} />
                </div>
                <div className="text-xl font-extrabold text-white mt-0.5">
                  <NumberOdometer value={latestTx.amount} prefix="₹" />
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-mono text-slate-400">RISK SCORE</div>
                <div
                  className={`text-xl font-extrabold ${
                    latestTx.final_score >= 75
                      ? 'text-red-400'
                      : latestTx.final_score >= 40
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  <NumberOdometer value={latestTx.final_score} suffix="/100" />
                </div>
              </div>
            </div>

            {latestTx.action === 'SILENT' || latestTx.action === 'RELEASED' ? (
              <div className="flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-950/40 p-2.5">
                <CheckmarkDraw size={38} />
                <div className="text-xs">
                  <div className="font-bold text-emerald-300">
                    {latestTx.action === 'RELEASED' ? 'Released by Trusted Contact' : 'Silent Pass (<40)'}
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">{latestTx.reason_en}</div>
                </div>
              </div>
            ) : (
              <div
                className={`rounded-lg border p-2.5 ${
                  latestTx.blocked
                    ? 'border-red-500/40 bg-red-950/40'
                    : 'border-amber-500/40 bg-amber-950/40'
                }`}
              >
                <div className="flex items-center gap-1.5 text-xs font-bold">
                  <ShieldAlert
                    className={`w-4 h-4 ${latestTx.blocked ? 'text-red-400' : 'text-amber-400'}`}
                  />
                  <TextDecode
                    text={
                      latestTx.action === 'QUARANTINE_BLOCK'
                        ? 'QUARANTINED MID-CASCADE'
                        : latestTx.action === 'HOLD_15M'
                        ? 'PAUSED FOR 15 MINUTES'
                        : '10-SECOND SAFETY CHECK'
                    }
                  />
                </div>
                <p className="text-[11px] text-slate-200 mt-1 leading-snug">{latestTx.reason_en}</p>
                <p className="text-[11px] text-amber-200/90 mt-1 leading-snug">{latestTx.reason_hi}</p>

                <div className="mt-2.5 flex items-center gap-2">
                  {latestTx.blocked && (
                    <button
                      onClick={() => onReleaseHold(latestTx.tx_id)}
                      className="flex-1 inline-flex items-center justify-center gap-1 text-[10px] font-semibold px-2 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 transition"
                    >
                      <UserCheck className="w-3 h-3" /> Release (&lt;30s)
                    </button>
                  )}
                  <button
                    onClick={() => onDismissHold(latestTx.tx_id)}
                    className="flex-1 inline-flex items-center justify-center gap-1 text-[10px] font-semibold px-2 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-300 transition"
                  >
                    <XCircle className="w-3 h-3" /> Cancel / Dismiss
                  </button>
                </div>
                <div className="text-[9px] font-mono text-slate-400 text-center mt-1.5">
                  Tip: Swipe card ← Cancel · Swipe → Trusted Release
                </div>
              </div>
            )}

            {swipeHint && (
              <div className="text-center text-[10px] font-mono text-sky-400">
                {swipeHint === 'right' ? 'Swiped → Trusted Release' : 'Swiped ← Dismissed'}
              </div>
            )}
          </motion.div>
        )}
      </div>
    </div>
  );
}
