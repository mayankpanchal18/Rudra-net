"""
Rudra-Net Layer 1: Pre-PIN Two-Lock Edge Scoring Engine
Evaluates opt-in phone context flags + bank/payee history in <150ms.
Privacy-first (DPDP Act 2023): never reads call audio, numbers, contacts, or UPI PIN.
"""

from dataclasses import dataclass, asdict
import hashlib
import time
from typing import List, Literal, Optional

ActionType = Literal["SILENT", "ASK_10S", "HOLD_15M", "QUARANTINE_BLOCK"]

SINGLE_CLUE_CAP = 20


@dataclass
class EdgeCheckInput:
    sender_id: str
    payee_id: str
    payee_name: str
    amount: float
    user_avg_amount: float = 800.0
    payee_age_days: int = 180
    is_known_payee: bool = False
    standing_instruction: bool = False
    call_active: bool = False
    screen_shared: bool = False
    remote_app_active: bool = False
    rushed_typing: bool = False
    link_or_qr_start: bool = False
    is_under_18: bool = False
    simulate_server_lag_ms: int = 12


@dataclass
class EdgeCheckResult:
    score: int
    action: ActionType
    lock_1_passed: bool
    lock_2_passed: bool
    fail_open_triggered: bool
    latency_ms: float
    scrambled_payee_id: str
    reason_en: str
    reason_hi: str
    signals_triggered: List[str]

    def to_dict(self) -> dict:
        return asdict(self)


def scramble_payee_id(payee_id: str) -> str:
    """One-way scrambled ID for bank evidence log (no raw PII stored)."""
    digest = hashlib.sha256(payee_id.encode("utf-8")).hexdigest()[:8].upper()
    return f"PAYEE_{digest}"


def evaluate_edge(inp: EdgeCheckInput) -> EdgeCheckResult:
    start = time.perf_counter()

    signals: List[str] = []
    raw_points = 0

    # --- 1. Screen control (deduplicated: screen_shared OR remote_app_active counts once) ---
    screen_control = inp.screen_shared or inp.remote_app_active
    if screen_control:
        pts = min(SINGLE_CLUE_CAP, 20)
        raw_points += pts
        signals.append("Screen shared / remote-access active (+20)")

    # --- 2. Call-gated clues (LOCK 1: call clues count ONLY while a call is live) ---
    lock_1_passed = inp.call_active
    if lock_1_passed:
        pts = min(SINGLE_CLUE_CAP, 18)
        raw_points += pts
        signals.append("Live call active during payment (+18)")

        # DPDP Act s.9: disable typing/habit profiling for under-18 accounts
        if inp.rushed_typing and not inp.is_under_18:
            r_pts = min(SINGLE_CLUE_CAP, 10)
            raw_points += r_pts
            signals.append("Rushed typing rhythm on call (+10)")

    # --- 3. Payment & Payee clues ---
    amount_ratio = inp.amount / max(inp.user_avg_amount, 1.0)
    abnormal_amount = amount_ratio >= 5.0 and inp.amount >= 5000
    if abnormal_amount:
        a_pts = min(SINGLE_CLUE_CAP, 18 if amount_ratio >= 15 else 13)
        raw_points += a_pts
        signals.append(f"Amount {amount_ratio:.1f}x above usual (+{a_pts})")

    new_payee = inp.payee_age_days <= 7 or not inp.is_known_payee
    if inp.payee_age_days <= 2:
        p_pts = min(SINGLE_CLUE_CAP, 15)
        raw_points += p_pts
        signals.append(f"Payee account created {inp.payee_age_days}d ago (+{p_pts})")
    elif not inp.is_known_payee:
        p_pts = min(SINGLE_CLUE_CAP, 11)
        raw_points += p_pts
        signals.append("First-time / unfamiliar payee (+11)")

    if inp.link_or_qr_start:
        q_pts = min(SINGLE_CLUE_CAP, 18)
        raw_points += q_pts
        signals.append("Started from chat link or saved QR (+18)")

    # --- 4. Trust Dampeners (Subtract) ---
    if inp.is_known_payee:
        raw_points -= 25
        signals.append("Familiar payee history (-25)")
    if inp.standing_instruction:
        raw_points -= 20
        signals.append("Recurring standing instruction (-20)")

    # Clamp score 0..100
    score = max(0, min(100, raw_points))

    # --- 5. Lock 2 Check ---
    # Holding money requires: Live Call AND Screen Control AND Abnormal Payment
    abnormal_payment = abnormal_amount or (inp.payee_age_days <= 2 and inp.amount >= 3000) or not inp.is_known_payee
    lock_2_passed = bool(inp.call_active and screen_control and abnormal_payment)

    # --- 6. 250ms Fail-Open Check ---
    fail_open = inp.simulate_server_lag_ms > 250
    if fail_open:
        # Bank half steps aside; phone half still asks if score >= 40, never holds
        action: ActionType = "ASK_10S" if score >= 40 else "SILENT"
        reason_en = "Server latency >250ms (fail-open): bank stepped aside; phone safety prompt active."
        reason_hi = "सर्वर धीमा है (>250ms): बैंक ने भुगतान नहीं रोका, केवल फ़ोन चेतावनी दिखाई गई।"
    else:
        if score < 40:
            action = "SILENT"
            reason_en = "Normal payment pattern. Passed silently with zero interruption."
            reason_hi = "सामान्य भुगतान। बिना किसी रुकावट के आगे बढ़ा।"
        elif score < 75:
            action = "ASK_10S"
            if inp.link_or_qr_start:
                reason_en = f"Scanning a QR or link always sends money. Did you mean to send ₹{inp.amount:,.0f}?"
                reason_hi = f"QR स्कैन करने से हमेशा पैसे जाते हैं, आते नहीं। क्या आप ₹{inp.amount:,.0f} भेजना चाहते थे?"
            else:
                reason_en = f"This is much more than you usually send to a new payee. Did you mean to send ₹{inp.amount:,.0f}?"
                reason_hi = f"यह आपके सामान्य भुगतान से काफ़ी ज़्यादा है। क्या आप ₹{inp.amount:,.0f} भेजना चाहते थे?"
        else:
            if lock_2_passed:
                action = "HOLD_15M"
                reason_en = "Paused 15 mins: live call + screen sharing + abnormal new-payee transfer detected."
                reason_hi = "भुगतान 15 मिनट के लिए रोका गया है: लाइव कॉल, स्क्रीन शेयरिंग और नया खाता संदिग्ध हैं।"
            else:
                # High score alone never stops anyone's money
                action = "ASK_10S"
                reason_en = f"High risk score ({score}), but Lock 2 not met (no live call + screen share). Asking 10s check."
                reason_hi = f"जोखिम स्कोर अधिक ({score}) है, पर सुरक्षा लॉक 2 पूरा नहीं हुआ। कृपया 10 सेकंड में पुष्टि करें।"

    elapsed_ms = round((time.perf_counter() - start) * 1000, 3)

    return EdgeCheckResult(
        score=score,
        action=action,
        lock_1_passed=lock_1_passed,
        lock_2_passed=lock_2_passed,
        fail_open_triggered=fail_open,
        latency_ms=elapsed_ms if not fail_open else float(inp.simulate_server_lag_ms),
        scrambled_payee_id=scramble_payee_id(inp.payee_id),
        reason_en=reason_en,
        reason_hi=reason_hi,
        signals_triggered=signals,
    )
