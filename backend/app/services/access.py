"""Server-side paywall: scoring needs a signed-in account on trial or paid."""

from fastapi import Header, HTTPException

from app.services.auth import get_account_by_id, get_trial_status
from app.services.revocation import is_revoked
from app.services.session import verify_session_token


# Bump when the privacy policy or the consent text changes materially: every
# account is then asked to agree again.
CONSENT_VERSION = "2026-12-17"


def has_consent(account: dict) -> bool:
    return bool(account.get("consent_at")) and account.get("consent_version") == CONSENT_VERSION


def require_access(authorization: str = Header(default=None)):
    scheme, _, token = (authorization or "").partition(" ")
    account_id = verify_session_token(token) if scheme.lower() == "bearer" and token else None
    account = get_account_by_id(account_id) if account_id and not is_revoked(token) else None
    if not account:
        raise HTTPException(status_code=401, detail="Please sign in again.")
    if get_trial_status(account)["status"] == "expired":
        raise HTTPException(status_code=402, detail="Your trial or plan has ended.")
    if not has_consent(account):
        raise HTTPException(status_code=403, detail="consent_required")
