"""
Rudra-Net FastAPI Backend Server.
Exposes real-time scoring, graph snapshot, scenario execution, and officer actions.
"""

import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from graph_engine import MuleGraphEngine
from scorer import EdgeCheckInput
from simulator import SCENARIOS, run_scenario

app = FastAPI(title="Rudra-Net Defense API", version="1.0.0")

_raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
_allowed_origins = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

engine = MuleGraphEngine(window_seconds=900)


class CustomTxPayload(BaseModel):
    sender_id: str = "Meera"
    payee_id: str = "Unknown_Payee"
    payee_name: str = "Unknown Payee"
    amount: float = 25000.0
    user_avg_amount: float = 1200.0
    payee_age_days: int = 1
    is_known_payee: bool = False
    standing_instruction: bool = False
    call_active: bool = True
    screen_shared: bool = False
    remote_app_active: bool = False
    rushed_typing: bool = True
    link_or_qr_start: bool = False
    is_under_18: bool = False
    simulate_server_lag_ms: int = 12


class ScenarioPayload(BaseModel):
    scenario_id: str
    call_override: bool = True


class ReleasePayload(BaseModel):
    tx_id: str
    verified_by: str = "Trusted Contact (Priya) + Bank"


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "Rudra-Net"}


@app.get("/api/scenarios")
def list_scenarios():
    return {"scenarios": SCENARIOS}


@app.get("/api/snapshot")
def get_snapshot():
    return engine.get_snapshot()


@app.post("/api/evaluate")
def evaluate_tx(payload: CustomTxPayload):
    tx = engine.process_transaction(
        EdgeCheckInput(**payload.model_dump()),
        scenario_tag="Live Checkout",
    )
    return {"transaction": tx.to_dict(), "snapshot": engine.get_snapshot()}


@app.post("/api/scenario")
def trigger_scenario(payload: ScenarioPayload):
    txs = run_scenario(engine, payload.scenario_id, call_override=payload.call_override)
    if not txs:
        raise HTTPException(status_code=404, detail="Unknown scenario_id")
    return {
        "transactions": [t.to_dict() for t in txs],
        "snapshot": engine.get_snapshot(),
    }


@app.post("/api/release")
def release_hold(payload: ReleasePayload):
    tx = engine.release_hold(payload.tx_id, verified_by=payload.verified_by)
    if not tx:
        raise HTTPException(status_code=404, detail="Held transaction not found")
    return {"transaction": tx.to_dict(), "snapshot": engine.get_snapshot()}


@app.post("/api/cancel/{tx_id}")
def cancel_tx(tx_id: str):
    tx = engine.cancel_tx(tx_id)
    if not tx:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"transaction": tx.to_dict(), "snapshot": engine.get_snapshot()}


@app.post("/api/dismiss/{tx_id}")
def dismiss_tx(tx_id: str):
    ok = engine.dismiss_tx(tx_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Transaction not found")
    return {"snapshot": engine.get_snapshot()}


@app.post("/api/sync/{tx_id}")
def sync_dpip(tx_id: str):
    pattern = engine.sync_pattern_to_dpip(tx_id)
    return {"pattern": pattern, "snapshot": engine.get_snapshot()}


@app.post("/api/reset")
def reset_engine():
    engine.reset()
    return {"snapshot": engine.get_snapshot()}


@app.get("/api/benchmark")
def run_benchmark():
    """Run deterministic synthetic evaluation to report Precision, Recall, False Hold %, and P95 latency."""
    from scorer import evaluate_edge
    import numpy as np

    latencies = []
    tp = fp = tn = fn = 0
    # 120 normal cases + 40 scam/coercion cases
    for i in range(120):
        res = evaluate_edge(EdgeCheckInput(
            sender_id=f"U_{i}",
            payee_id=f"Known_{i % 10}",
            payee_name="Merchant",
            amount=250 + (i % 5) * 150,
            user_avg_amount=800,
            payee_age_days=300,
            is_known_payee=True,
        ))
        latencies.append(res.latency_ms)
        if res.action in ("HOLD_15M", "QUARANTINE_BLOCK"):
            fp += 1
        else:
            tn += 1

    for i in range(40):
        res = evaluate_edge(EdgeCheckInput(
            sender_id=f"V_{i}",
            payee_id=f"Mule_{i}",
            payee_name="Desk",
            amount=25000 + i * 500,
            user_avg_amount=1000,
            payee_age_days=1,
            is_known_payee=False,
            call_active=True,
            screen_shared=(i % 2 == 0),
            link_or_qr_start=(i % 2 == 1),
        ))
        latencies.append(res.latency_ms)
        if res.action in ("ASK_10S", "HOLD_15M", "QUARANTINE_BLOCK"):
            tp += 1
        else:
            fn += 1

    precision = round((tp / max(tp + fp, 1)) * 100, 1)
    recall = round((tp / max(tp + fn, 1)) * 100, 1)
    false_hold_pct = round((fp / 120) * 100, 2)
    p95_ms = round(float(np.percentile(latencies, 95)), 3)
    return {
        "total_eval": 160,
        "precision_pct": precision,
        "recall_pct": recall,
        "false_hold_pct": false_hold_pct,
        "p95_latency_ms": p95_ms,
    }
