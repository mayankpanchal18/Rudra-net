import type { EngineSnapshot, ScenarioItem, TxRecord } from './types';

const BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, '') || '/api';

export async function fetchSnapshot(): Promise<EngineSnapshot> {
  const res = await fetch(`${BASE}/snapshot`);
  if (!res.ok) throw new Error('Failed to fetch snapshot');
  return res.json();
}

export async function fetchScenarios(): Promise<ScenarioItem[]> {
  const res = await fetch(`${BASE}/scenarios`);
  if (!res.ok) throw new Error('Failed to fetch scenarios');
  const data = await res.json();
  return data.scenarios;
}

export async function runScenarioApi(
  scenarioId: string,
  callOverride = true
): Promise<{ transactions: TxRecord[]; snapshot: EngineSnapshot }> {
  const res = await fetch(`${BASE}/scenario`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ scenario_id: scenarioId, call_override: callOverride }),
  });
  if (!res.ok) throw new Error('Failed to trigger scenario');
  return res.json();
}

export async function evaluateCustomTx(payload: Record<string, unknown>): Promise<{
  transaction: TxRecord;
  snapshot: EngineSnapshot;
}> {
  const res = await fetch(`${BASE}/evaluate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error('Failed to evaluate transaction');
  return res.json();
}

export async function releaseHoldApi(txId: string): Promise<{
  transaction: TxRecord;
  snapshot: EngineSnapshot;
}> {
  const res = await fetch(`${BASE}/release`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tx_id: txId, verified_by: 'Trusted Contact (Priya) + Bank' }),
  });
  if (!res.ok) throw new Error('Failed to release hold');
  return res.json();
}

export async function cancelTxApi(txId: string): Promise<{ transaction: TxRecord; snapshot: EngineSnapshot }> {
  const res = await fetch(`${BASE}/cancel/${txId}`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to cancel transaction');
  return res.json();
}

export async function dismissTxApi(txId: string): Promise<{ snapshot: EngineSnapshot }> {
  const res = await fetch(`${BASE}/dismiss/${txId}`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to dismiss transaction');
  return res.json();
}

export async function syncDpipApi(txId: string): Promise<{ snapshot: EngineSnapshot }> {
  const res = await fetch(`${BASE}/sync/${txId}`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to sync DPIP');
  return res.json();
}

export async function resetEngineApi(): Promise<{ snapshot: EngineSnapshot }> {
  const res = await fetch(`${BASE}/reset`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to reset engine');
  return res.json();
}

export async function fetchBenchmarkApi(): Promise<{
  total_eval: number;
  precision_pct: number;
  recall_pct: number;
  false_hold_pct: number;
  p95_latency_ms: number;
}> {
  const res = await fetch(`${BASE}/benchmark`);
  if (!res.ok) throw new Error('Failed to run benchmark');
  return res.json();
}
