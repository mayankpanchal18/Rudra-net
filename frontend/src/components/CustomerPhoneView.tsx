import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import type { TxRecord } from '../types';
import { CheckmarkDraw, NumberOdometer, TextDecode } from './MicroInteractions';
import { Lock, PhoneCall, ShieldAlert, Smartphone, UserCheck, Wifi } from 'lucide-react';

export function CustomerPhoneView({
  latestTx,
  callActive,
  screenShared,
  onReleaseHold,
  onCancelTx,
}: {
  latestTx: TxRecord | null;
  callActive: boolean;
  screenShared: boolean;
  onReleaseHold: (txId: string) => void;
  onCancelTx: (txId: string) => void;
}) {
  const [countdown, setCountdown] = useState(10);

  useEffect(() => {
    if (latestTx?.action === 'ASK_10S') {
      setCountdown(10);
      const t = setInterval(() => {
        setCountdown((c) => (c > 0 ? c - 1 : 0));
      }, 1000);
      return () => clearInterval(t);
    }
  }, [latestTx?.tx_id, latestTx?.action]);

  return (
    <div className="flex flex-col lg:flex-row items-center justify-center gap-8 py-4">
      {/* Realistic Smartphone Frame */}
      <div className="w-[330px] rounded-[36px] border-[6px] border-[#1C241D] bg-[#F8F9F2] text-[#1C241D] shadow-2xl overflow-hidden relative">
        {/* Phone Status Bar */}
        <div className="bg-[#1C241D] text-[#E5E8CE] px-5 py-2.5 flex items-center justify-between text-[11px] font-mono">
          <span>BANK UPI APP</span>
          <div className="flex items-center gap-2">
            {callActive && (
              <span className="inline-flex items-center gap-1 text-red-400 animate-pulse font-semibold">
                <PhoneCall className="w-3 h-3" /> On call · 04:12
              </span>
            )}
            <Wifi className="w-3.5 h-3.5 opacity-80" />
          </div>
        </div>

        {/* Phone Body */}
        <div className="p-5 min-h-[470px] flex flex-col justify-between">
          {!latestTx ? (
            <div className="my-auto text-center space-y-2 text-[#4A594B]">
              <Smartphone className="w-10 h-10 mx-auto opacity-50" />
              <div className="text-sm font-bold text-[#1C241D]">User Screen Ready</div>
              <p className="text-xs leading-relaxed">
                Trigger any scenario or tap Pay to see what the customer actually sees on their phone before entering the UPI PIN.
              </p>
            </div>
          ) : (
            <motion.div
              key={latestTx.tx_id + latestTx.action}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col justify-between flex-1 gap-4"
            >
              {/* Payee Header */}
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#5A7358] font-semibold">
                  Paying
                </div>
                <div className="text-lg font-extrabold text-[#1C241D] mt-0.5">
                  {latestTx.to_id.replace(/_/g, ' ')}
                </div>
                <div className="text-xs text-[#4A594B]">
                  From: {latestTx.from_id} · Score: {latestTx.final_score}/100
                </div>
                <div className="text-3xl font-extrabold text-[#1C241D] mt-3">
                  <NumberOdometer value={latestTx.amount} prefix="₹" />
                </div>
              </div>

              {/* Screen State based on Action */}
              {latestTx.action === 'CANCELLED' ? (
                <div className="rounded-2xl border border-red-700/40 bg-red-50 p-4 flex flex-col items-center text-center gap-2.5">
                  <ShieldAlert className="w-10 h-10 text-red-700" />
                  <div className="text-sm font-extrabold text-red-900">
                    Payment Cancelled · Money Safe
                  </div>
                  <p className="text-xs text-red-900 leading-snug">{latestTx.reason_en}</p>
                  <p className="text-xs text-red-800 font-medium">{latestTx.reason_hi}</p>
                  <div className="w-full mt-2 rounded-xl bg-red-900 text-white py-2.5 text-xs font-mono">
                    No Money Debited · 1930 Report Ready
                  </div>
                </div>
              ) : latestTx.action === 'SILENT' || latestTx.action === 'RELEASED' ? (
                <div className="rounded-2xl border border-[#789575]/40 bg-[#E5E8CE]/60 p-4 flex flex-col items-center text-center gap-2.5">
                  <CheckmarkDraw size={48} />
                  <div className="text-sm font-bold text-[#1C241D]">
                    {latestTx.action === 'RELEASED'
                      ? latestTx.held_release_by?.includes('User Confirmed')
                        ? 'Payment Successful (User Confirmed)'
                        : 'Hold Cleared · Payment Successful'
                      : 'Proceeding to NPCI UPI PIN'}
                  </div>
                  <p className="text-xs text-[#4A594B]">
                    {latestTx.action === 'RELEASED'
                      ? `₹${latestTx.amount.toLocaleString('en-IN')} sent to ${latestTx.to_id.replace(/_/g, ' ')}.`
                      : latestTx.reason_en}
                  </p>
                  <div className="w-full mt-2 rounded-xl bg-[#1C241D] text-[#E5E8CE] py-2.5 text-xs font-mono flex items-center justify-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    {latestTx.action === 'RELEASED' ? 'UPI Transaction Complete' : 'Enter 6-Digit UPI PIN'}
                  </div>
                </div>
              ) : latestTx.action === 'ASK_10S' ? (
                <div className="rounded-2xl border border-amber-600/40 bg-amber-50 p-4 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                    <ShieldAlert className="w-4 h-4 text-amber-700" />
                    <TextDecode text="WAIT · CHECK BEFORE PIN" />
                  </div>
                  <p className="text-xs text-amber-950 font-medium leading-snug">
                    {latestTx.reason_en}
                  </p>
                  <p className="text-xs text-amber-900 leading-snug border-t border-amber-200 pt-2">
                    {latestTx.reason_hi}
                  </p>
                  <div className="pt-2 flex flex-col gap-2">
                    <button
                      onClick={() => onCancelTx(latestTx.tx_id)}
                      className="w-full py-2.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-xs font-bold transition"
                    >
                      Cancel payment
                    </button>
                    <button
                      disabled={countdown > 0}
                      onClick={() => onReleaseHold(latestTx.tx_id)}
                      className={`w-full py-2.5 rounded-xl text-xs font-bold transition ${
                        countdown > 0
                          ? 'border border-amber-700/30 text-amber-900/50 cursor-not-allowed'
                          : 'bg-[#789575] hover:bg-[#5F7A5C] text-white cursor-pointer shadow-sm'
                      }`}
                    >
                      {countdown > 0
                        ? `Continue after ${countdown}s — I know this payee`
                        : 'Continue — I know this payee'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-red-700/40 bg-red-50 p-4 space-y-2.5">
                  <div className="text-sm font-extrabold text-red-900">
                    <TextDecode text="Paused for 15 minutes" />
                  </div>
                  <p className="text-xs text-red-800 font-semibold">
                    {latestTx.reason_hi}
                  </p>
                  <p className="text-xs text-red-900/90 leading-snug">
                    {screenShared
                      ? 'Your screen is being shared right now. '
                      : ''}
                    {latestTx.reason_en}
                  </p>
                  <div className="pt-2 flex flex-col gap-2">
                    <button
                      onClick={() => onReleaseHold(latestTx.tx_id)}
                      className="w-full py-2.5 rounded-xl bg-[#789575] hover:bg-[#5F7A5C] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition"
                    >
                      <UserCheck className="w-3.5 h-3.5" /> Ask my trusted contact (&lt;30s)
                    </button>
                    <button
                      onClick={() => onCancelTx(latestTx.tx_id)}
                      className="w-full py-2 rounded-xl border border-red-700/30 text-red-900 text-xs font-semibold hover:bg-red-100 transition"
                    >
                      Cancel &amp; Call my bank (1930)
                    </button>
                  </div>
                </div>
              )}

              <div className="text-[10px] text-center text-[#5A7358] font-mono">
                Zero call audio · Zero contacts read · DPDP 2023
              </div>
            </motion.div>
          )}
        </div>
      </div>

      {/* Judge Explanation Card beside the phone */}
      <div className="max-w-sm rounded-2xl border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C] p-5 space-y-3">
        <div className="text-xs font-mono uppercase tracking-wider text-[#5A7358] dark:text-[#9BB898] font-bold">
          What the User Sees vs. What the Bank Sees
        </div>
        <p className="text-xs leading-relaxed text-[#1C241D] dark:text-[#E5E8CE]">
          The customer never sees complex network graphs. They only see a calm, bilingual safety pause right before the NPCI PIN pad—while Rudra-Net silently quarantines any downstream mule cascade in the background.
        </p>
        <ul className="text-xs space-y-1.5 text-[#4A594B] dark:text-[#9BB898] list-disc pl-4">
          <li><strong>Silent (&lt;40):</strong> Straight to UPI PIN pad.</li>
          <li><strong>Ask (40–74):</strong> 10-second cooldown card in Hindi + English.</li>
          <li><strong>Hold (75+ &amp; Lock 2):</strong> 15-min hold, releasable in &lt;30s by a pre-chosen trusted contact.</li>
        </ul>
      </div>
    </div>
  );
}
