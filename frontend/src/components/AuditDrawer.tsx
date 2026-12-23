import { AnimatePresence, motion } from 'framer-motion';
import type { SyncedPattern, TxRecord } from '../types';
import { TextDecode } from './MicroInteractions';
import { Share2, Trash2, UserCheck } from 'lucide-react';

export function AuditDrawer({
  txLog,
  syncedPatterns,
  onDismiss,
  onRelease,
  onSyncDpip,
}: {
  txLog: TxRecord[];
  syncedPatterns: SyncedPattern[];
  onDismiss: (txId: string) => void;
  onRelease: (txId: string) => void;
  onSyncDpip: (txId: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
      {/* Live Audit Log with Delete Collapse */}
      <div className="lg:col-span-2 rounded-2xl border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C] p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold uppercase tracking-wider text-[#5A7358] dark:text-[#9BB898] font-mono">
            Evidence &amp; Audit Log
          </span>
          <span className="text-[11px] font-mono text-[#6E7D6F] dark:text-[#8A9B8B]">{txLog.length} active entries</span>
        </div>

        <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {txLog.length === 0 ? (
              <div className="text-xs text-slate-400 py-6 text-center">
                No transactions logged yet.
              </div>
            ) : (
              txLog.map((tx) => (
                <motion.div
                  key={tx.tx_id}
                  layout
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, height: 0, marginBottom: 0, paddingTop: 0, paddingBottom: 0 }}
                  transition={{ duration: 0.25 }}
                  className="rounded-xl border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#E5E8CE]/55 dark:bg-[#131814] p-3 flex items-start justify-between gap-3 overflow-hidden"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-mono text-[#6E7D6F]">{tx.tx_id}</span>
                      <span className="text-xs font-bold">
                        {tx.from_id} → {tx.to_id}
                      </span>
                      <span className="text-xs font-mono text-[#4D684A] dark:text-[#9BB898] font-semibold">
                        ₹{tx.amount.toLocaleString('en-IN')}
                      </span>
                      <span
                        className={`text-[9px] font-mono px-1.5 py-0.5 rounded ${
                          tx.final_score >= 75
                            ? 'bg-red-500/20 text-red-400'
                            : tx.final_score >= 40
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-emerald-500/20 text-emerald-400'
                        }`}
                      >
                        SCORE {tx.final_score} · {tx.action}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-300 mt-1">
                      <TextDecode text={tx.reason_en} />
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {tx.blocked && (
                      <>
                        <button
                          onClick={() => onRelease(tx.tx_id)}
                          className="p-1.5 rounded-lg border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/15 transition"
                          title="Trusted Contact Release (<30s)"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => onSyncDpip(tx.tx_id)}
                          className="p-1.5 rounded-lg border border-sky-500/30 text-sky-400 hover:bg-sky-500/15 transition"
                          title="Share Anonymized Shape via RBI DPIP (<4h)"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => onDismiss(tx.tx_id)}
                      className="p-1.5 rounded-lg border border-slate-300 dark:border-white/10 text-slate-400 hover:text-red-400 hover:border-red-500/40 transition"
                      title="Dismiss / Collapse"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </motion.div>
              ))
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Fraud Officer DPIP Sync Panel */}
      <div className="rounded-2xl border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C] p-4">
        <div className="text-xs font-bold uppercase tracking-wider text-[#5A7358] dark:text-[#9BB898] font-mono mb-2">
          RBI DPIP &amp; I4C Sync (&lt;4h)
        </div>
        <p className="text-[11px] text-[#4A594B] dark:text-[#9BB898] mb-3">
          Human-in-the-loop: Officers approve new IsolationForest clusters before sharing anonymized scam shapes (zero PII) across partner banks.
        </p>
        <div className="space-y-2 max-h-[200px] overflow-y-auto">
          {syncedPatterns.length === 0 ? (
            <div className="text-[11px] text-[#6E7D6F] italic">
              Click the Share icon on any blocked transaction to simulate DPIP network sync.
            </div>
          ) : (
            syncedPatterns.map((p) => (
              <div
                key={p.pattern_id}
                className="rounded-lg border border-[#789575]/40 bg-[#E5E8CE]/60 dark:bg-[#131814] p-2.5 text-[11px]"
              >
                <div className="font-mono font-bold text-[#1C241D] dark:text-[#E5E8CE]">{p.pattern_id}</div>
                <div className="text-[#4A594B] dark:text-[#9BB898] mt-0.5">
                  Banks: {p.synced_banks.join(', ')}
                </div>
                <div className="text-[10px] text-[#4D684A] dark:text-[#789575] font-mono mt-0.5">
                  ETA: {p.eta_hours} · PII Shared: {String(p.pii_shared)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
