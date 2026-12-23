import { useEffect, useState } from 'react';
import {
  cancelTxApi,
  dismissTxApi,
  evaluateCustomTx,
  fetchBenchmarkApi,
  fetchScenarios,
  fetchSnapshot,
  releaseHoldApi,
  resetEngineApi,
  runScenarioApi,
  syncDpipApi,
} from './api';
import type { EngineSnapshot, ScenarioItem, ToastItem } from './types';
import { AvatarFanOut, NumberOdometer, ToastStack } from './components/MicroInteractions';
import { NetworkGraph } from './components/NetworkGraph';
import { ScenarioCarousel } from './components/ScenarioCarousel';
import { PhoneSimulator } from './components/PhoneSimulator';
import { CustomerPhoneView } from './components/CustomerPhoneView';
import { AuditDrawer } from './components/AuditDrawer';
import { Activity, BarChart3, Moon, RotateCcw, Shield, Smartphone, Sun } from 'lucide-react';

export default function App() {
  const [dark, setDark] = useState(false);
  const [viewMode, setViewMode] = useState<'officer' | 'user'>('officer');
  const [liveStream, setLiveStream] = useState(false);
  const [benchmark, setBenchmark] = useState<{
    total_eval: number;
    precision_pct: number;
    recall_pct: number;
    false_hold_pct: number;
    p95_latency_ms: number;
  } | null>(null);
  const [snapshot, setSnapshot] = useState<EngineSnapshot | null>(null);
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [activeIdx, setActiveIdx] = useState(4); // Electricity Cutoff default
  const [loading, setLoading] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Phone SDK live toggles
  const [callActive, setCallActive] = useState(true);
  const [screenShared, setScreenShared] = useState(true);
  const [newPayee, setNewPayee] = useState(true);
  const [under18, setUnder18] = useState(false);
  const [simulateLag, setSimulateLag] = useState(false);
  const [amount, setAmount] = useState(46000);

  const pushToast = (title: string, subtitle: string, tone: ToastItem['tone']) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [{ id, title, subtitle, tone }, ...prev].slice(0, 6));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5500);
  };

  useEffect(() => {
    fetchSnapshot().then(setSnapshot).catch(() => {});
    fetchScenarios().then(setScenarios).catch(() => {});
    fetchBenchmarkApi().then(setBenchmark).catch(() => {});
  }, []);

  /* Continuous background live stream */
  useEffect(() => {
    if (!liveStream) return;
    const pool = ['rent_landlord', 'chaiwala_rush', 'friends_split', 'fake_refund_qr', 'mule_cascade'];
    let step = 0;
    const id = setInterval(() => {
      const nextId = pool[step % pool.length];
      step += 1;
      runScenarioApi(nextId, callActive)
        .then((res) => setSnapshot(res.snapshot))
        .catch(() => {});
    }, 3500);
    return () => clearInterval(id);
  }, [liveStream, callActive]);

  /* Dark Mode Wipe */
  const toggleTheme = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = `${rect.left + rect.width / 2}px`;
    const y = `${rect.top + rect.height / 2}px`;
    document.documentElement.style.setProperty('--wipe-x', x);
    document.documentElement.style.setProperty('--wipe-y', y);

    const apply = () => {
      const next = !dark;
      setDark(next);
      document.documentElement.classList.toggle('dark', next);
    };

    const doc = document as Document & { startViewTransition?: (cb: () => void) => void };
    if (doc.startViewTransition) {
      doc.startViewTransition(apply);
    } else {
      apply();
    }
  };

  const handleRunScenario = async (scenarioId: string) => {
    setLoading(true);
    try {
      const res = await runScenarioApi(scenarioId, callActive);
      setSnapshot(res.snapshot);
      const last = res.transactions[res.transactions.length - 1];
      if (last.action === 'QUARANTINE_BLOCK') {
        pushToast('Mule Cascade Quarantined', last.reason_en, 'danger');
      } else if (last.action === 'HOLD_15M') {
        pushToast('15-Min Hold Triggered', last.reason_en, 'danger');
      } else if (last.action === 'ASK_10S') {
        pushToast('10s Safety Prompt', last.reason_en, 'warn');
      } else {
        pushToast('Silent Pass', last.reason_en, 'success');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleFireCustom = async () => {
    setLoading(true);
    try {
      const res = await evaluateCustomTx({
        sender_id: 'Meera',
        payee_id: newPayee ? 'New_Payee_X' : 'Landlord_Sharma',
        payee_name: newPayee ? 'Unknown Desk' : 'Sharma Properties',
        amount,
        user_avg_amount: 1200,
        payee_age_days: newPayee ? 1 : 400,
        is_known_payee: !newPayee,
        call_active: callActive,
        screen_shared: screenShared,
        rushed_typing: callActive,
        is_under_18: under18,
        simulate_server_lag_ms: simulateLag ? 310 : 12,
      });
      setSnapshot(res.snapshot);
      const tx = res.transaction;
      pushToast(
        `${tx.action} · Score ${tx.final_score}`,
        tx.reason_en,
        tx.blocked ? 'danger' : tx.action === 'ASK_10S' ? 'warn' : 'success'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRelease = async (txId: string) => {
    const res = await releaseHoldApi(txId);
    setSnapshot(res.snapshot);
    pushToast('Hold Released (<30s)', `Cleared by ${res.transaction.held_release_by}`, 'success');
  };

  const handleCancelTx = async (txId: string) => {
    const res = await cancelTxApi(txId);
    setSnapshot(res.snapshot);
    pushToast('Payment Cancelled', `₹${res.transaction.amount.toLocaleString('en-IN')} kept safe. Bank / 1930 alerted.`, 'danger');
  };

  const handleDismiss = async (txId: string) => {
    const res = await dismissTxApi(txId);
    setSnapshot(res.snapshot);
    pushToast('Case Dismissed', `${txId} removed from active queue.`, 'info');
  };

  const handleSyncDpip = async (txId: string) => {
    const res = await syncDpipApi(txId);
    setSnapshot(res.snapshot);
    pushToast('DPIP Pattern Synced (<4h)', 'Anonymized scam shape shared with 4 partner banks.', 'info');
  };

  const handleReset = async () => {
    const res = await resetEngineApi();
    setSnapshot(res.snapshot);
    pushToast('Graph Reset', 'Sliding-window ledger cleared.', 'info');
  };

  const kpis = snapshot?.kpis ?? {
    total_tx: 0,
    silent_pct: 100,
    inr_saved: 0,
    quarantined_nodes: 0,
    avg_latency_ms: 0.04,
  };

  const latestTx = snapshot?.tx_log?.[0] ?? null;

  return (
    <div className="min-h-screen px-4 sm:px-6 py-4 max-w-[1440px] mx-auto">
      {/* TOP BAR */}
      <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#C3C9AB] dark:border-[#2E3A2F]">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#789575] flex items-center justify-center shadow-sm">
            <Shield className="w-5 h-5 text-[#E5E8CE]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight">
                RUDRA<span className="text-[#5A7358] dark:text-[#789575]">-NET</span>
              </h1>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-[#789575]/40 bg-[#789575]/15 text-[#3F543D] dark:text-[#E5E8CE]">
                DUNESDAY · TRACK 1
              </span>
            </div>
            <p className="text-[11px] text-[#4A594B] dark:text-[#9BB898]">
              Pre-PIN Coercion Gate + Sliding-Window Mule-Cascade Defense
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* View Mode Toggle: Bank Fraud Center vs User Screen */}
          <div className="inline-flex rounded-lg border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C] p-0.5">
            <button
              onClick={() => setViewMode('officer')}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md transition ${
                viewMode === 'officer'
                  ? 'bg-[#789575] text-white'
                  : 'text-[#4A594B] dark:text-[#9BB898]'
              }`}
            >
              <Shield className="w-3.5 h-3.5" /> Bank Center
            </button>
            <button
              onClick={() => setViewMode('user')}
              className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-md transition ${
                viewMode === 'user'
                  ? 'bg-[#789575] text-white'
                  : 'text-[#4A594B] dark:text-[#9BB898]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" /> User Screen
            </button>
          </div>

          <button
            onClick={() => setLiveStream((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition ${
              liveStream
                ? 'border-[#5F7A5C] bg-[#789575] text-white animate-pulse'
                : 'border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C]'
            }`}
          >
            <Activity className="w-3.5 h-3.5" /> {liveStream ? 'Streaming Live' : 'Live Stream'}
          </button>

          <AvatarFanOut />
          <button
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C] hover:bg-[#DFE3C5] dark:hover:bg-[#263027] transition"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            onClick={toggleTheme}
            className="p-2 rounded-lg border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C] hover:bg-[#DFE3C5] dark:hover:bg-[#263027] transition"
            aria-label="Toggle theme with wipe"
            title="Dark Mode Wipe"
          >
            {dark ? <Sun className="w-4 h-4 text-[#E5E8CE]" /> : <Moon className="w-4 h-4 text-[#4A594B]" />}
          </button>
        </div>
      </header>

      {/* KPI ODOMETER STRIP */}
      <section className="grid grid-cols-2 lg:grid-cols-5 gap-3 my-4">
        {[
          { label: 'Total Transactions', val: kpis.total_tx, prefix: '', suffix: '', dec: 0, tone: 'text-[#1C241D] dark:text-[#E5E8CE]' },
          { label: 'Silent Pass Rate', val: kpis.silent_pct, prefix: '', suffix: '%', dec: 1, tone: 'text-[#4D684A] dark:text-[#789575]' },
          { label: '₹ Saved (Blocked/Held)', val: kpis.inr_saved, prefix: '₹', suffix: '', dec: 0, tone: 'text-amber-700 dark:text-amber-400' },
          { label: 'Quarantined Nodes', val: kpis.quarantined_nodes, prefix: '', suffix: '', dec: 0, tone: 'text-red-700 dark:text-red-400' },
          { label: 'Avg Scoring Latency', val: kpis.avg_latency_ms, prefix: '', suffix: ' ms', dec: 2, tone: 'text-[#4A594B] dark:text-[#9BB898]' },
        ].map((k) => (
          <div
            key={k.label}
            className="rounded-xl border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C] px-3.5 py-2.5"
          >
            <div className="text-[10px] font-mono uppercase tracking-wider text-[#5A6B5B] dark:text-[#8A9B8B]">
              {k.label}
            </div>
            <div className={`text-xl font-extrabold mt-0.5 ${k.tone}`}>
              <NumberOdometer value={k.val} prefix={k.prefix} suffix={k.suffix} decimals={k.dec} />
            </div>
          </div>
        ))}
      </section>

      {/* MAIN WORKSPACE: Bank Fraud Center vs Dedicated User Screen */}
      {viewMode === 'user' ? (
        <section className="space-y-4">
          <ScenarioCarousel
            scenarios={scenarios}
            activeIdx={activeIdx}
            onSelectIdx={setActiveIdx}
            onRun={handleRunScenario}
            loading={loading}
          />
          <CustomerPhoneView
            latestTx={latestTx}
            callActive={callActive}
            screenShared={screenShared}
            onReleaseHold={handleRelease}
            onCancelTx={handleCancelTx}
          />
        </section>
      ) : (
        <>
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-8 flex flex-col gap-4">
              <ScenarioCarousel
                scenarios={scenarios}
                activeIdx={activeIdx}
                onSelectIdx={setActiveIdx}
                onRun={handleRunScenario}
                loading={loading}
              />
              <NetworkGraph rawNodes={snapshot?.nodes ?? []} rawEdges={snapshot?.edges ?? []} />
            </div>

            <div className="lg:col-span-4">
              <PhoneSimulator
                latestTx={latestTx}
                callActive={callActive}
                setCallActive={setCallActive}
                screenShared={screenShared}
                setScreenShared={setScreenShared}
                newPayee={newPayee}
                setNewPayee={setNewPayee}
                under18={under18}
                setUnder18={setUnder18}
                simulateLag={simulateLag}
                setSimulateLag={setSimulateLag}
                amount={amount}
                setAmount={setAmount}
                onFireCustom={handleFireCustom}
                onReleaseHold={handleRelease}
                onDismissHold={handleDismiss}
              />
            </div>
          </section>

          {/* BENCHMARK METRICS BAR */}
          {benchmark && (
            <section className="mt-4 rounded-xl border border-[#C3C9AB] dark:border-[#2E3A2F] bg-[#F3F5E4] dark:bg-[#1B221C] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="inline-flex items-center gap-2 font-mono font-bold text-[#5A7358] dark:text-[#9BB898]">
                <BarChart3 className="w-4 h-4" /> SYNTHETIC BENCHMARK ({benchmark.total_eval} TX)
              </div>
              <div className="flex flex-wrap items-center gap-5 font-mono">
                <span>Precision: <strong>{benchmark.precision_pct}%</strong></span>
                <span>Recall: <strong>{benchmark.recall_pct}%</strong></span>
                <span>False Hold Rate: <strong>{benchmark.false_hold_pct}%</strong></span>
                <span>P95 Latency: <strong>{benchmark.p95_latency_ms} ms</strong></span>
              </div>
            </section>
          )}

          {/* AUDIT DRAWER & OFFICER DPIP VIEW */}
          <AuditDrawer
            txLog={snapshot?.tx_log ?? []}
            syncedPatterns={snapshot?.synced_patterns ?? []}
            onDismiss={handleDismiss}
            onRelease={handleRelease}
            onSyncDpip={handleSyncDpip}
          />
        </>
      )}

      {/* TOAST STACK */}
      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
