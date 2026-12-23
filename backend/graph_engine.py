"""
Rudra-Net Layer 2: Sliding-Window NetworkX Mule-Cascade Graph & IsolationForest Engine.
Detects uneven-split laundering clusters via Flow-Through Ratio, Hop Latency,
New-Peer Ratio, and IsolationForest anomaly scoring; triggers automated node
quarantine, blocks downstream hops, and computes Blast Radius + INR Saved.
"""

from collections import deque
from dataclasses import dataclass, asdict
from typing import Dict, List, Optional, Set, Tuple
import time
import uuid

import networkx as nx
import numpy as np
from sklearn.ensemble import IsolationForest

from scorer import EdgeCheckInput, EdgeCheckResult, evaluate_edge


@dataclass
class TxRecord:
    tx_id: str
    timestamp: float
    from_id: str
    to_id: str
    amount: float
    edge_score: int
    graph_score: int
    final_score: int
    action: str
    blocked: bool
    lock_1_passed: bool
    lock_2_passed: bool
    reason_en: str
    reason_hi: str
    scenario_tag: str
    latency_ms: float
    signals: List[str]
    held_release_by: Optional[str] = None
    dismissed: bool = False

    def to_dict(self) -> dict:
        return asdict(self)


class MuleGraphEngine:
    def __init__(self, window_seconds: int = 900):
        self.window_seconds = window_seconds
        self.graph = nx.DiGraph()
        self.tx_log: List[TxRecord] = []
        self.node_states: Dict[str, str] = {}  # SAFE, WATCH, ASKED, HELD, QUARANTINED
        self.node_roles: Dict[str, str] = {}   # victim, mule, merchant, friend, cashout, user
        self.node_inflows: Dict[str, deque] = {}
        self.node_outflows: Dict[str, deque] = {}
        self.known_peers: Dict[str, Set[str]] = {}
        self.user_avg: Dict[str, float] = {}
        self.inr_saved: float = 0.0
        self.synced_patterns: List[dict] = []
        self.iso_forest = self._train_isolation_forest()
        self._seed_baseline_peers()

    def _train_isolation_forest(self) -> IsolationForest:
        """Fit IsolationForest on clean synthetic normal UPI behavior."""
        rng = np.random.default_rng(42)
        n = 400
        # Features: [amount_ratio, flow_through_ratio, inv_hop_latency, new_peer_ratio, out_degree]
        normal = np.column_stack([
            rng.uniform(0.2, 2.5, n),     # normal amount ratio
            rng.uniform(0.0, 0.35, n),    # low immediate flow-through
            rng.uniform(0.0, 0.05, n),    # slow hop latency (>20s+)
            rng.uniform(0.0, 0.25, n),    # mostly known peers
            rng.integers(0, 3, n),        # low immediate out-degree
        ])
        clf = IsolationForest(contamination=0.05, random_state=42)
        clf.fit(normal)
        return clf

    def _seed_baseline_peers(self) -> None:
        """Pre-populate realistic historical friendships/landlord relationships."""
        pairs = [
            ("Meera", "Landlord_Sharma", 18000.0),
            ("Arjun", "Rohan", 1200.0),
            ("Arjun", "Kavya", 1200.0),
            ("Rohan", "Kavya", 1200.0),
            ("Chaiwala_Raju", "Wholesale_Tea", 4500.0),
        ]
        for a, b, avg in pairs:
            self.known_peers.setdefault(a, set()).add(b)
            self.known_peers.setdefault(b, set()).add(a)
            self.user_avg.setdefault(a, avg)
            self.user_avg.setdefault(b, avg)

        self.node_roles.update({
            "Meera": "user",
            "Landlord_Sharma": "merchant",
            "Chaiwala_Raju": "merchant",
            "Wholesale_Tea": "merchant",
            "Arjun": "friend",
            "Rohan": "friend",
            "Kavya": "friend",
        })

    def reset(self) -> None:
        self.__init__(window_seconds=self.window_seconds)

    def _ensure_node(self, node_id: str, role: str = "user") -> None:
        if not self.graph.has_node(node_id):
            self.graph.add_node(node_id)
        self.node_states.setdefault(node_id, "SAFE")
        self.node_roles.setdefault(node_id, role)
        self.node_inflows.setdefault(node_id, deque())
        self.node_outflows.setdefault(node_id, deque())
        self.known_peers.setdefault(node_id, set())
        self.user_avg.setdefault(node_id, 800.0)

    def _prune_window(self, now: float) -> None:
        cutoff = now - self.window_seconds
        for nid in list(self.node_inflows.keys()):
            while self.node_inflows[nid] and self.node_inflows[nid][0][0] < cutoff:
                self.node_inflows[nid].popleft()
            while self.node_outflows[nid] and self.node_outflows[nid][0][0] < cutoff:
                self.node_outflows[nid].popleft()

    def _compute_graph_anomaly(self, from_id: str, to_id: str, amount: float, now: float) -> Tuple[int, List[str]]:
        """Score uneven-split mule cascades using mass balance, hop speed & IsolationForest."""
        reasons: List[str] = []
        recent_cutoff = now - 300  # 5-minute burst window

        inflows = [amt for ts, amt in self.node_inflows[from_id] if ts >= recent_cutoff]
        inflow_sum = sum(inflows)
        outflows = [amt for ts, amt, _ in self.node_outflows[from_id] if ts >= recent_cutoff]
        outflow_sum = sum(outflows) + amount

        flow_through = (outflow_sum / inflow_sum) if inflow_sum > 0 else 0.0

        # Hop latency from last inflow
        hop_latency = 999.0
        if self.node_inflows[from_id]:
            last_in_ts = self.node_inflows[from_id][-1][0]
            hop_latency = max(1.0, now - last_in_ts)

        # Out-degree to brand-new peers in 5m
        out_peers = {p for ts, _, p in self.node_outflows[from_id] if ts >= recent_cutoff}
        out_peers.add(to_id)
        new_peers = [p for p in out_peers if p not in self.known_peers[from_id]]
        new_peer_ratio = len(new_peers) / max(len(out_peers), 1)

        avg_amt = self.user_avg.get(from_id, 800.0)
        amount_ratio = amount / max(avg_amt, 1.0)

        # IsolationForest anomaly contribution (0..25 pts)
        vec = np.array([[
            min(amount_ratio, 50.0),
            min(flow_through, 1.5),
            1.0 / max(hop_latency, 1.0),
            new_peer_ratio,
            len(out_peers),
        ]])
        iso_raw = self.iso_forest.decision_function(vec)[0]  # negative = more anomalous
        iso_pts = int(max(0, min(25, (-iso_raw) * 90)))

        graph_pts = 0
        # Mass-balance rule: catches uneven splits emptying >70% of sudden inflow
        if inflow_sum >= 10000 and 0.65 <= flow_through <= 1.15 and new_peer_ratio >= 0.5:
            graph_pts += 38
            reasons.append(f"Uneven split mass-balance: {flow_through*100:.0f}% of ₹{inflow_sum:,.0f} inflow forwarded (+38)")

        # Rapid hop velocity
        if inflow_sum >= 10000 and hop_latency <= 60 and new_peer_ratio >= 0.5:
            graph_pts += 28
            reasons.append(f"Rapid hop latency ({hop_latency:.0f}s) to new peers (+28)")

        # Fan-out burst
        if len(new_peers) >= 2 and inflow_sum >= 10000:
            graph_pts += 16
            reasons.append(f"Multi-mule fan-out ({len(new_peers)} new peers in 5m) (+16)")

        # Dampen for known repeat peers / merchants
        if to_id in self.known_peers[from_id]:
            graph_pts = max(0, graph_pts - 25)
            iso_pts = max(0, iso_pts - 15)
            reasons.append("Known repeat peer (-25)")

        total_graph = min(100, graph_pts + iso_pts)
        if iso_pts >= 10 and total_graph >= 35:
            reasons.append(f"IsolationForest behavioral drift (+{iso_pts})")

        return total_graph, reasons

    def process_transaction(
        self,
        edge_input: EdgeCheckInput,
        from_role: str = "user",
        to_role: str = "user",
        scenario_tag: str = "custom",
        sim_timestamp: Optional[float] = None,
    ) -> TxRecord:
        now = sim_timestamp if sim_timestamp is not None else time.time()
        self._prune_window(now)
        self._ensure_node(edge_input.sender_id, from_role)
        self._ensure_node(edge_input.payee_id, to_role)

        # If sender is already QUARANTINED or HELD (tainted 1st-hop funds), block mid-flight immediately
        if self.node_states.get(edge_input.sender_id) in ("QUARANTINED", "HELD"):
            self.inr_saved += edge_input.amount
            tx = TxRecord(
                tx_id=f"TX-{uuid.uuid4().hex[:6].upper()}",
                timestamp=now,
                from_id=edge_input.sender_id,
                to_id=edge_input.payee_id,
                amount=edge_input.amount,
                edge_score=95,
                graph_score=95,
                final_score=95,
                action="QUARANTINE_BLOCK",
                blocked=True,
                lock_1_passed=edge_input.call_active,
                lock_2_passed=True,
                reason_en=f"BLOCKED MID-FLIGHT: {edge_input.sender_id} is quarantined/held. Saved ₹{edge_input.amount:,.0f}.",
                reason_hi=f"लेन-देन रोका गया: {edge_input.sender_id} पर रोक लगी है। ₹{edge_input.amount:,.0f} सुरक्षित।",
                scenario_tag=scenario_tag,
                latency_ms=0.8,
                signals=["Upstream node quarantined/held — adaptive reroute blocked"],
            )
            self.graph.add_edge(edge_input.sender_id, edge_input.payee_id, amount=edge_input.amount, status="BLOCKED", tx_id=tx.tx_id)
            self.tx_log.insert(0, tx)
            return tx

        # Layer 1 Edge Check
        edge_res: EdgeCheckResult = evaluate_edge(edge_input)

        # Layer 2 Graph Anomaly Check
        graph_score, graph_reasons = self._compute_graph_anomaly(
            edge_input.sender_id, edge_input.payee_id, edge_input.amount, now
        )

        # Combine Layer 1 & Layer 2
        final_score = max(edge_res.score, graph_score)
        action = edge_res.action
        blocked = False
        reason_en = edge_res.reason_en
        reason_hi = edge_res.reason_hi
        all_signals = list(edge_res.signals_triggered) + graph_reasons

        # Network quarantine overrides if graph detects a mule cascade (>= 75)
        if graph_score >= 75:
            action = "QUARANTINE_BLOCK"
            blocked = True
            self.node_states[edge_input.sender_id] = "QUARANTINED"
            self.node_states[edge_input.payee_id] = "HELD"
            # Freeze all 1st-hop downstream nodes that already received tainted funds from this sender
            for nbr in self.graph.successors(edge_input.sender_id):
                if self.node_states.get(nbr) != "QUARANTINED":
                    self.node_states[nbr] = "HELD"
            self.inr_saved += edge_input.amount
            reason_en = f"Mule cascade quarantined ({graph_score}/100): uneven split & rapid hop detected. Held ₹{edge_input.amount:,.0f}."
            reason_hi = f"म्यूल नेटवर्क पकड़ा गया ({graph_score}/100): संदिग्ध विभाजन रोका गया।"
        elif action == "HOLD_15M":
            blocked = True
            self.node_states[edge_input.payee_id] = "HELD"
            self.inr_saved += edge_input.amount
        elif action == "ASK_10S":
            if self.node_states[edge_input.payee_id] == "SAFE":
                self.node_states[edge_input.payee_id] = "WATCH"

        # Record flows in sliding window if not blocked prior to settlement
        self.node_inflows[edge_input.payee_id].append((now, edge_input.amount))
        self.node_outflows[edge_input.sender_id].append((now, edge_input.amount, edge_input.payee_id))

        edge_status = "BLOCKED" if blocked else ("WARN" if action == "ASK_10S" else "OK")
        self.graph.add_edge(
            edge_input.sender_id,
            edge_input.payee_id,
            amount=edge_input.amount,
            status=edge_status,
            tx_id=f"TX-{uuid.uuid4().hex[:6].upper()}",
        )

        tx = TxRecord(
            tx_id=f"TX-{uuid.uuid4().hex[:6].upper()}",
            timestamp=now,
            from_id=edge_input.sender_id,
            to_id=edge_input.payee_id,
            amount=edge_input.amount,
            edge_score=edge_res.score,
            graph_score=graph_score,
            final_score=final_score,
            action=action,
            blocked=blocked,
            lock_1_passed=edge_res.lock_1_passed,
            lock_2_passed=edge_res.lock_2_passed,
            reason_en=reason_en,
            reason_hi=reason_hi,
            scenario_tag=scenario_tag,
            latency_ms=edge_res.latency_ms,
            signals=all_signals,
        )
        self.tx_log.insert(0, tx)
        return tx

    def compute_blast_radius(self, root_node: str) -> List[str]:
        """BFS downstream from a compromised node to show protected/at-risk nodes."""
        if not self.graph.has_node(root_node):
            return []
        visited = set()
        queue = deque([root_node])
        while queue:
            curr = queue.popleft()
            for nbr in self.graph.successors(curr):
                if nbr not in visited and nbr != root_node:
                    visited.add(nbr)
                    queue.append(nbr)
        return list(visited)

    def release_hold(self, tx_id: str, verified_by: str = "Trusted Contact + Bank") -> Optional[TxRecord]:
        for tx in self.tx_log:
            if tx.tx_id == tx_id and (tx.blocked or tx.action == "ASK_10S"):
                was_blocked = tx.blocked
                tx.blocked = False
                tx.action = "RELEASED"
                tx.held_release_by = (
                    "User Confirmed Payee (after 10s)" if not was_blocked else verified_by
                )
                if was_blocked:
                    self.inr_saved = max(0.0, self.inr_saved - tx.amount)
                if self.node_states.get(tx.to_id) in ("HELD", "QUARANTINED", "WATCH"):
                    self.node_states[tx.to_id] = "SAFE"
                if self.graph.has_edge(tx.from_id, tx.to_id):
                    self.graph[tx.from_id][tx.to_id]["status"] = "OK"
                return tx
        return None

    def cancel_tx(self, tx_id: str) -> Optional[TxRecord]:
        for tx in self.tx_log:
            if tx.tx_id == tx_id:
                if not tx.blocked:
                    self.inr_saved += tx.amount
                tx.blocked = True
                tx.action = "CANCELLED"
                tx.reason_en = f"Payment cancelled by user. ₹{tx.amount:,.0f} kept safe. Bank / 1930 alerted."
                tx.reason_hi = f"भुगतान रद्द किया गया। आपके ₹{tx.amount:,.0f} सुरक्षित हैं।"
                if self.node_states.get(tx.to_id) != "QUARANTINED":
                    self.node_states[tx.to_id] = "HELD"
                if self.graph.has_edge(tx.from_id, tx.to_id):
                    self.graph[tx.from_id][tx.to_id]["status"] = "BLOCKED"
                return tx
        return None

    def dismiss_tx(self, tx_id: str) -> bool:
        for tx in self.tx_log:
            if tx.tx_id == tx_id:
                tx.dismissed = True
                return True
        return False

    def sync_pattern_to_dpip(self, tx_id: str) -> dict:
        pattern = {
            "pattern_id": f"DPIP-{uuid.uuid4().hex[:6].upper()}",
            "source_tx": tx_id,
            "synced_banks": ["SBI", "HDFC", "ICICI", "Axis"],
            "eta_hours": "< 4h (Simulated: 1.2s)",
            "pii_shared": False,
        }
        self.synced_patterns.insert(0, pattern)
        return pattern

    def get_snapshot(self) -> dict:
        nodes = []
        for nid in self.graph.nodes():
            nodes.append({
                "id": nid,
                "state": self.node_states.get(nid, "SAFE"),
                "role": self.node_roles.get(nid, "user"),
                "blast_radius": self.compute_blast_radius(nid) if self.node_states.get(nid) == "QUARANTINED" else [],
            })
        edges = []
        for u, v, data in self.graph.edges(data=True):
            edges.append({
                "source": u,
                "target": v,
                "amount": data.get("amount", 0),
                "status": data.get("status", "OK"),
            })

        total = len(self.tx_log)
        silent_count = sum(1 for t in self.tx_log if t.action == "SILENT")
        quarantined_count = sum(1 for s in self.node_states.values() if s == "QUARANTINED")
        avg_latency = round(sum(t.latency_ms for t in self.tx_log) / total, 2) if total else 0.04

        return {
            "kpis": {
                "total_tx": total,
                "silent_pct": round((silent_count / total) * 100, 1) if total else 100.0,
                "inr_saved": round(self.inr_saved, 0),
                "quarantined_nodes": quarantined_count,
                "avg_latency_ms": avg_latency,
            },
            "nodes": nodes,
            "edges": edges,
            "tx_log": [t.to_dict() for t in self.tx_log if not t.dismissed][:40],
            "synced_patterns": self.synced_patterns[:10],
        }
