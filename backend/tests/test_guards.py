"""Who may read or score which child, upload size limits, and the CORS origin list."""

import io
import sys
import types
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

if "requests" not in sys.modules:
    sys.modules["requests"] = types.SimpleNamespace(post=None, get=None)
if "bcrypt" not in sys.modules:
    sys.modules["bcrypt"] = types.SimpleNamespace(hashpw=lambda *a: b"", gensalt=lambda: b"", checkpw=lambda *a: False)

from fastapi import Depends, FastAPI, HTTPException
from fastapi.testclient import TestClient

from app.services import access, guards, ratelimit

ME = {"id": "11111111-1111-1111-1111-111111111111", "name": "Aarav"}
OTHER = "22222222-2222-2222-2222-222222222222"


def _upload(n):
    return SimpleNamespace(file=io.BytesIO(b"x" * n))


class OwnershipTests(unittest.TestCase):
    def test_own_id_matches(self):
        self.assertTrue(guards.owns_child(ME, ME["id"]))

    def test_other_missing_and_anonymous_do_not_match(self):
        for bad in (OTHER, None, "", "anonymous"):
            self.assertFalse(guards.owns_child(ME, bad), bad)

    def test_resolve_defaults_to_the_account(self):
        self.assertEqual(guards.resolve_child_id(ME, None), ME["id"])
        self.assertEqual(guards.resolve_child_id(ME, ME["id"]), ME["id"])

    def test_resolve_refuses_someone_elses_id(self):
        with self.assertRaises(HTTPException) as cm:
            guards.resolve_child_id(ME, OTHER)
        self.assertEqual(cm.exception.status_code, 403)


class UploadAndOriginTests(unittest.TestCase):
    def test_small_upload_passes_and_is_rewound(self):
        up = _upload(1000)
        guards.check_upload_size(up)
        self.assertEqual(up.file.tell(), 0)

    def test_oversized_upload_is_413(self):
        with self.assertRaises(HTTPException) as cm:
            guards.check_upload_size(_upload(guards.MAX_UPLOAD_BYTES + 1))
        self.assertEqual(cm.exception.status_code, 413)

    def test_origins(self):
        self.assertEqual(guards.parse_origins(None), ["*"])
        self.assertEqual(guards.parse_origins("  "), ["*"])
        self.assertEqual(
            guards.parse_origins("https://a.example/, https://b.example"),
            ["https://a.example", "https://b.example"],
        )


class CounterTests(unittest.TestCase):
    def test_hit_allows_up_to_the_limit_then_blocks(self):
        key = "test:counter:" + ME["id"]
        self.assertEqual([ratelimit.hit(key, 3, 60) for _ in range(5)], [True, True, True, False, False])

    def test_counters_are_separate_per_key(self):
        self.assertTrue(ratelimit.hit("test:a", 1, 60))
        self.assertTrue(ratelimit.hit("test:b", 1, 60))
        self.assertFalse(ratelimit.hit("test:a", 1, 60))


class ProgressRouteTests(unittest.TestCase):
    """The same login + owner check the /progress routes use, on a tiny app."""

    def setUp(self):
        app = FastAPI()

        @app.get("/progress/{child_id}")
        def progress(child_id: str, account: dict = Depends(access.require_login)):
            guards.require_owner(account, child_id)
            return {"success": True}

        @app.post("/score")
        def score(account: dict = Depends(access.require_access)):
            return {"id": account["id"]}

        self.client = TestClient(app)
        self.patches = [
            patch.object(access, "verify_session_token", lambda t: ME["id"] if t == "good" else None),
            patch.object(access, "get_account_by_id", lambda i: ME if i == ME["id"] else None),
            patch.object(access, "is_revoked", lambda t: False),
        ]
        for p in self.patches:
            p.start()

    def tearDown(self):
        for p in self.patches:
            p.stop()

    def get(self, child_id, token=None):
        h = {"Authorization": f"Bearer {token}"} if token else {}
        return self.client.get(f"/progress/{child_id}", headers=h)

    def test_no_login_is_401(self):
        self.assertEqual(self.get(ME["id"]).status_code, 401)

    def test_bad_token_is_401(self):
        self.assertEqual(self.get(ME["id"], "forged").status_code, 401)

    def test_someone_elses_child_is_403(self):
        self.assertEqual(self.get(OTHER, "good").status_code, 403)

    def test_own_child_is_200(self):
        self.assertEqual(self.get(ME["id"], "good").status_code, 200)

    def test_scoring_returns_the_account(self):
        with patch.object(access, "get_trial_status", lambda a: {"status": "trial"}), \
             patch.object(access, "has_consent", lambda a: True):
            r = self.client.post("/score", headers={"Authorization": "Bearer good"})
        self.assertEqual(r.json(), {"id": ME["id"]})

    def test_scoring_still_blocks_expired_and_unconsented(self):
        h = {"Authorization": "Bearer good"}
        with patch.object(access, "get_trial_status", lambda a: {"status": "expired"}):
            self.assertEqual(self.client.post("/score", headers=h).status_code, 402)
        with patch.object(access, "get_trial_status", lambda a: {"status": "trial"}), \
             patch.object(access, "has_consent", lambda a: False):
            self.assertEqual(self.client.post("/score", headers=h).status_code, 403)


if __name__ == "__main__":
    unittest.main()
