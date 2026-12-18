import json

from app.services.csp_report import summarise_report


def test_legacy_format_strips_query_strings():
    raw = json.dumps({"csp-report": {
        "document-uri": "https://vaakify.manaslearning.com/practice?token=secret",
        "violated-directive": "script-src-elem",
        "effective-directive": "script-src-elem",
        "blocked-uri": "https://evil.example/x.js?a=1",
    }}).encode()
    line = summarise_report(raw)
    assert "script-src-elem" in line
    assert "https://evil.example/x.js" in line
    assert "secret" not in line and "a=1" not in line


def test_reporting_api_format():
    raw = json.dumps([{"type": "csp-violation", "body": {
        "effectiveDirective": "img-src", "blockedURL": "https://x.test/p.png#frag",
        "documentURL": "https://vaakify.manaslearning.com/",
    }}]).encode()
    line = summarise_report(raw)
    assert line.startswith("img-src") and "frag" not in line


def test_keywords_are_kept():
    raw = json.dumps({"csp-report": {"effective-directive": "script-src", "blocked-uri": "inline"}}).encode()
    assert "blocked=inline" in summarise_report(raw)


def test_garbage_and_non_csp_bodies_are_ignored():
    assert summarise_report(b"not json") is None
    assert summarise_report(b"{}") is None
    assert summarise_report(b"[]") is None
    assert summarise_report(json.dumps([{"type": "network-error", "body": {}}]).encode()) is None


def test_oversized_body_is_cut_not_crashed():
    assert summarise_report(b"[" + b"1," * 10000) is None
