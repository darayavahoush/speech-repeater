"""
Turns a browser Content-Security-Policy violation report into one short log line.

Browsers POST these to /csp-report while the policy is in report-only mode. Two
formats exist: the older {"csp-report": {...}} and the newer Reporting API list
[{"type": "csp-violation", "body": {...}}]. Query strings and fragments are cut
from every URL so a report never carries tokens or anything a child typed.
"""
import json
from typing import Optional
from urllib.parse import urlsplit

MAX_BODY = 4096


def _clean_url(value) -> str:
    if not isinstance(value, str) or not value:
        return "-"
    if "://" not in value:
        return value[:60]  # keywords such as 'inline', 'eval', 'data', 'blob'
    parts = urlsplit(value)
    return f"{parts.scheme}://{parts.netloc}{parts.path}"[:200]


def _one(body: dict) -> Optional[str]:
    if not isinstance(body, dict):
        return None
    directive = body.get("effective-directive") or body.get("effectiveDirective") \
        or body.get("violated-directive") or body.get("violatedDirective")
    if not directive:
        return None
    blocked = body.get("blocked-uri") or body.get("blockedURL") or body.get("blockedURI")
    page = body.get("document-uri") or body.get("documentURL") or body.get("documentURI")
    source = body.get("source-file") or body.get("sourceFile")
    return f"{str(directive)[:40]} blocked={_clean_url(blocked)} page={_clean_url(page)} source={_clean_url(source)}"


def summarise_report(raw: bytes) -> Optional[str]:
    """One log line for the report, or None if it is empty or not a CSP report."""
    try:
        data = json.loads(raw[:MAX_BODY].decode("utf-8", errors="replace"))
    except ValueError:
        return None
    if isinstance(data, dict) and "csp-report" in data:
        return _one(data["csp-report"])
    if isinstance(data, list):
        lines = [_one(item.get("body")) for item in data[:5] if isinstance(item, dict) and item.get("type") == "csp-violation"]
        lines = [l for l in lines if l]
        return " ; ".join(lines) if lines else None
    return None
