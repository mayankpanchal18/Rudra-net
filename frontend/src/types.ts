export type ActionType = 'SILENT' | 'ASK_10S' | 'HOLD_15M' | 'QUARANTINE_BLOCK' | 'RELEASED' | 'CANCELLED';

export interface TxRecord {
  tx_id: string;
  timestamp: number;
  from_id: string;
  to_id: string;
  amount: number;
  edge_score: number;
  graph_score: number;
  final_score: number;
  action: ActionType;
  blocked: boolean;
  lock_1_passed: boolean;
  lock_2_passed: boolean;
  reason_en: string;
  reason_hi: string;
  scenario_tag: string;
  latency_ms: number;
  signals: string[];
  held_release_by?: string | null;
  dismissed?: boolean;
}

export interface GraphNodeData {
  id: string;
  state: 'SAFE' | 'WATCH' | 'ASKED' | 'HELD' | 'QUARANTINED';
  role: string;
  blast_radius: string[];
}

export interface GraphEdgeData {
  source: string;
  target: string;
  amount: number;
  status: 'OK' | 'WARN' | 'BLOCKED';
}

export interface SyncedPattern {
  pattern_id: string;
  source_tx: string;
  synced_banks: string[];
  eta_hours: string;
  pii_shared: boolean;
}

export interface EngineSnapshot {
  kpis: {
    total_tx: number;
    silent_pct: number;
    inr_saved: number;
    quarantined_nodes: number;
    avg_latency_ms: number;
  };
  nodes: GraphNodeData[];
  edges: GraphEdgeData[];
  tx_log: TxRecord[];
  synced_patterns: SyncedPattern[];
}

export interface ScenarioItem {
  id: string;
  title: string;
  badge: string;
  category: string;
  description: string;
}

export interface ToastItem {
  id: string;
  title: string;
  subtitle: string;
  tone: 'info' | 'warn' | 'danger' | 'success';
}
