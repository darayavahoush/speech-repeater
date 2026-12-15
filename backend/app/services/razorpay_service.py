"""Razorpay Orders + signature verification helpers for Vaakify."""

import hashlib
import hmac
import time
import requests

from app.core.config import settings

RAZORPAY_API_BASE = "https://api.razorpay.com/v1"

PLANS = {
    "monthly": {"amount_paise": 6900, "days": 30, "label": "Vaakify Monthly"},
    "annual": {"amount_paise": 59900, "days": 365, "label": "Vaakify Annual"},
}


def is_configured() -> bool:
    return bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)


def _auth() -> tuple[str, str]:
    if not is_configured():
        raise RuntimeError("Razorpay credentials are not configured.")
    return (settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)


def create_order(plan_id: str, account: dict) -> dict:
    """Create a Razorpay Order for one of PLANS and return Razorpay's order JSON."""
    plan = PLANS.get(plan_id)
    if not plan:
        raise ValueError(f"Unknown plan: {plan_id}")

    account_id = str(account["id"])
    receipt = f"vaakify_{account_id.replace('-', '')[:12]}_{int(time.time())}"[:40]
    payload = {
        "amount": plan["amount_paise"],
        "currency": "INR",
        "receipt": receipt,
        "notes": {
            "app": "vaakify",
            "account_id": account_id,
            "plan_id": plan_id,
        },
    }
    resp = requests.post(
        f"{RAZORPAY_API_BASE}/orders",
        json=payload,
        auth=_auth(),
        timeout=15,
    )
    resp.raise_for_status()
    return resp.json()


def fetch_order(order_id: str) -> dict:
    """Fetch a Razorpay Order by id to verify amount and metadata server-side."""
    resp = requests.get(
        f"{RAZORPAY_API_BASE}/orders/{order_id}",
        auth=_auth(),
        timeout=15,
    )
    resp.raise_for_status()
    return resp.json()


def verify_payment_signature(order_id: str, payment_id: str, signature: str) -> bool:
    """Verify Razorpay Checkout callback signature: HMAC-SHA256(order_id|payment_id)."""
    secret = settings.RAZORPAY_KEY_SECRET
    if not secret or not order_id or not payment_id or not signature:
        return False
    expected = hmac.new(
        secret.encode("utf-8"),
        f"{order_id}|{payment_id}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)


def verify_webhook_signature(raw_body: bytes, signature: str) -> bool:
    """Verify X-Razorpay-Signature against the raw webhook request body."""
    secret = settings.RAZORPAY_WEBHOOK_SECRET
    if not secret or not signature:
        return False
    expected = hmac.new(
        secret.encode("utf-8"),
        raw_body,
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, signature)
