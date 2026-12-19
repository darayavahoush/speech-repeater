"""Small request guards: who owns a child id, and how big an upload may be.

Kept free of heavy imports so they can be unit-tested without loading the speech models.
"""

from fastapi import HTTPException

# A few seconds of speech is well under 1 MB; this leaves room for long recordings.
MAX_UPLOAD_BYTES = 8 * 1024 * 1024
# Requests with a larger declared body are refused before they are read at all.
MAX_BODY_BYTES = 12 * 1024 * 1024


def owns_child(account: dict, child_id) -> bool:
    """A child id is the account's own id. Missing or 'anonymous' is not a match."""
    return bool(account) and bool(child_id) and str(child_id) == str(account.get("id"))


def require_owner(account: dict, child_id) -> None:
    if not owns_child(account, child_id):
        raise HTTPException(status_code=403, detail="This is not your account.")


def resolve_child_id(account: dict, child_id) -> str:
    """Scoring requests may name a child id, but only their own. Left out, it is the account's."""
    if child_id and not owns_child(account, child_id):
        raise HTTPException(status_code=403, detail="This is not your account.")
    return str(account["id"])


def check_upload_size(upload, max_bytes: int = MAX_UPLOAD_BYTES) -> None:
    """Refuse an uploaded file larger than max_bytes (413). Leaves the file rewound."""
    f = upload.file
    f.seek(0, 2)
    size = f.tell()
    f.seek(0)
    if size > max_bytes:
        raise HTTPException(status_code=413, detail="That recording is too large.")


def parse_origins(raw) -> list:
    """CORS_ORIGINS is a comma-separated list. Unset or empty means any origin (the old behaviour)."""
    items = [o.strip().rstrip("/") for o in (raw or "").split(",") if o.strip()]
    return items or ["*"]
