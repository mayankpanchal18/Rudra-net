"""
Rudra-Net Synthetic Simulator & Deterministic Demo Presets.
Matches the exact scenarios from the Rudra-Net deck + Uneven Mule Cascade.
"""

import time
from typing import List

from graph_engine import MuleGraphEngine, TxRecord
from scorer import EdgeCheckInput


SCENARIOS = [
    {
        "id": "rent_landlord",
        "title": "Rent to Landlord",
        "badge": "SAFE · 0",
        "category": "Normal",
        "description": "Meera pays monthly rent of ₹18,000 to familiar landlord (14 months history).",
    },
    {
        "id": "chaiwala_rush",
        "title": "Chaiwala Morning Rush",
        "badge": "SAFE · <15",
        "category": "Normal",
        "description": "12 customers pay Chaiwala Raju small amounts. High fan-in, zero rapid fan-out.",
    },
    {
        "id": "friends_split",
        "title": "Friends Dinner Split",
        "badge": "SAFE · <15",
        "category": "Normal",
        "description": "Arjun, Rohan & Kavya split uneven dinner shares among repeat historical peers.",
    },
    {
        "id": "fake_refund_qr",
        "title": "Fake Refund QR",
        "badge": "ASK · ~48",
        "category": "Scam",
        "description": "Rushed ₹9,999 payment via chat QR to a brand-new payee. Triggers 10s bilingual card.",
    },
    {
        "id": "electricity_cutoff",
        "title": "Electricity Cutoff Scam",
        "badge": "HOLD · ~81",
        "category": "Coercion",
        "description": "Live call + screen-sharing + ₹46,000 to 1-day-old Power Bill Desk. Triggers 15m hold.",
    },
    {
        "id": "mule_cascade",
        "title": "Uneven Mule Cascade",
        "badge": "QUARANTINE · 89+",
        "category": "Network Attack",
        "description": "Victim -> Mule A (₹50k) -> uneven splits ₹21.3k, ₹17.9k, ₹9.8k -> Cashout. Quarantines mid-flight.",
    },
    {
        "id": "adaptive_reroute",
        "title": "Adaptive Attacker Reroute",
        "badge": "COUNTERMEASURE · 95",
        "category": "Network Attack",
        "description": "After Mule A is quarantined, attacker attempts backup route via Mule_Backup -> Cashout_E. Dynamically blocked.",
    },
]


def run_scenario(engine: MuleGraphEngine, scenario_id: str, call_override: bool = True) -> List[TxRecord]:
    now = time.time()
    results: List[TxRecord] = []

    if scenario_id == "rent_landlord":
        tx = engine.process_transaction(
            EdgeCheckInput(
                sender_id="Meera",
                payee_id="Landlord_Sharma",
                payee_name="Sharma Properties",
                amount=18000,
                user_avg_amount=18000,
                payee_age_days=540,
                is_known_payee=True,
                standing_instruction=True,
            ),
            from_role="user",
            to_role="merchant",
            scenario_tag="Rent to Landlord",
            sim_timestamp=now,
        )
        results.append(tx)

    elif scenario_id == "chaiwala_rush":
        amounts = [20, 40, 30, 50, 25, 60, 35, 20, 45, 30]
        for idx, amt in enumerate(amounts):
            cust = f"Customer_{idx+1}"
            tx = engine.process_transaction(
                EdgeCheckInput(
                    sender_id=cust,
                    payee_id="Chaiwala_Raju",
                    payee_name="Raju Tea Stall",
                    amount=amt,
                    user_avg_amount=150,
                    payee_age_days=720,
                    is_known_payee=True,
                ),
                from_role="user",
                to_role="merchant",
                scenario_tag="Chaiwala Rush",
                sim_timestamp=now + idx * 0.5,
            )
            results.append(tx)

    elif scenario_id == "friends_split":
        splits = [
            ("Arjun", "Kavya", 1450),
            ("Rohan", "Kavya", 980),
        ]
        for idx, (s, r, amt) in enumerate(splits):
            tx = engine.process_transaction(
                EdgeCheckInput(
                    sender_id=s,
                    payee_id=r,
                    payee_name=r,
                    amount=amt,
                    user_avg_amount=1200,
                    payee_age_days=400,
                    is_known_payee=True,
                ),
                from_role="friend",
                to_role="friend",
                scenario_tag="Friends Dinner Split",
                sim_timestamp=now + idx * 2,
            )
            results.append(tx)

    elif scenario_id == "fake_refund_qr":
        tx = engine.process_transaction(
            EdgeCheckInput(
                sender_id="Meera",
                payee_id="Refund_Helpdesk_99",
                payee_name="Instant Refund Desk",
                amount=9999,
                user_avg_amount=1200,
                payee_age_days=1,
                is_known_payee=False,
                call_active=False,
                link_or_qr_start=True,
            ),
            from_role="user",
            to_role="mule",
            scenario_tag="Fake Refund QR",
            sim_timestamp=now,
        )
        results.append(tx)

    elif scenario_id == "electricity_cutoff":
        tx = engine.process_transaction(
            EdgeCheckInput(
                sender_id="Meera",
                payee_id="Power_Bill_Desk",
                payee_name="Power Bill Desk",
                amount=46000,
                user_avg_amount=1200,
                payee_age_days=0,
                is_known_payee=False,
                call_active=call_override,
                screen_shared=True,
                rushed_typing=True,
            ),
            from_role="victim",
            to_role="mule",
            scenario_tag="Electricity Cutoff Scam",
            sim_timestamp=now,
        )
        results.append(tx)

    elif scenario_id == "mule_cascade":
        # Step 1: Victim -> Mule A (₹50,000)
        t0 = now - 40
        results.append(engine.process_transaction(
            EdgeCheckInput(
                sender_id="Victim_Vikram",
                payee_id="Mule_A",
                payee_name="A. Verma",
                amount=50000,
                user_avg_amount=1500,
                payee_age_days=2,
                is_known_payee=False,
                call_active=True,
            ),
            from_role="victim",
            to_role="mule",
            scenario_tag="Mule Cascade (Entry)",
            sim_timestamp=t0,
        ))
        # Step 2: Mule A -> Mule B (₹21,300) at t+15s
        results.append(engine.process_transaction(
            EdgeCheckInput(
                sender_id="Mule_A",
                payee_id="Mule_B",
                payee_name="B. Kumar",
                amount=21300,
                user_avg_amount=500,
                payee_age_days=3,
                is_known_payee=False,
            ),
            from_role="mule",
            to_role="mule",
            scenario_tag="Mule Cascade (Split 1)",
            sim_timestamp=t0 + 15,
        ))
        # Step 3: Mule A -> Mule C (₹17,900) at t+26s -> triggers quarantine!
        results.append(engine.process_transaction(
            EdgeCheckInput(
                sender_id="Mule_A",
                payee_id="Mule_C",
                payee_name="C. Patel",
                amount=17900,
                user_avg_amount=500,
                payee_age_days=2,
                is_known_payee=False,
            ),
            from_role="mule",
            to_role="mule",
            scenario_tag="Mule Cascade (Split 2)",
            sim_timestamp=t0 + 26,
        ))
        # Step 4: Mule A -> Mule D (₹9,800) at t+32s -> blocked mid-flight!
        results.append(engine.process_transaction(
            EdgeCheckInput(
                sender_id="Mule_A",
                payee_id="Mule_D",
                payee_name="D. Sheikh",
                amount=9800,
                user_avg_amount=500,
                payee_age_days=1,
                is_known_payee=False,
            ),
            from_role="mule",
            to_role="cashout",
            scenario_tag="Mule Cascade (Blocked Hop)",
            sim_timestamp=t0 + 32,
        ))

    elif scenario_id == "adaptive_reroute":
        # Simulate attacker trying an alternate route from quarantined Mule_A or tainted Mule_B -> Cashout_E
        t0 = now
        if engine.node_states.get("Mule_A") != "QUARANTINED":
            # Ensure Mule_A is in cascade state first
            results.extend(run_scenario(engine, "mule_cascade", call_override=call_override))
        # Attacker tries tainted Mule_B -> Mule_Backup -> Cashout_E rapidly
        results.append(engine.process_transaction(
            EdgeCheckInput(
                sender_id="Mule_B",
                payee_id="Mule_Backup",
                payee_name="Backup Relay",
                amount=20500,
                user_avg_amount=500,
                payee_age_days=1,
                is_known_payee=False,
            ),
            from_role="mule",
            to_role="mule",
            scenario_tag="Adaptive Reroute (Blocked)",
            sim_timestamp=t0 + 5,
        ))
        results.append(engine.process_transaction(
            EdgeCheckInput(
                sender_id="Mule_Backup",
                payee_id="Cashout_E",
                payee_name="Cashout Wallet",
                amount=19800,
                user_avg_amount=500,
                payee_age_days=1,
                is_known_payee=False,
            ),
            from_role="mule",
            to_role="cashout",
            scenario_tag="Adaptive Reroute (Cashout Blocked)",
            sim_timestamp=t0 + 12,
        ))

    return results
