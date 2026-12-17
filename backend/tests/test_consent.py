"""Parent/guardian consent: recorded on the account and enforced by the scoring paywall."""

import sys
import types
import uuid
import unittest
from pathlib import Path
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

if "requests" not in sys.modules:
    sys.modules["requests"] = types.SimpleNamespace(post=None, get=None)
if "bcrypt" not in sys.modules:
    sys.modules["bcrypt"] = types.SimpleNamespace(hashpw=lambda *a: b"", gensalt=lambda: b"", checkpw=lambda *a: False)

from fastapi import HTTPException
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.core.database import Base
from app.core.models import Child
from app.services import access, auth


class ConsentTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(bind=self.engine)
        self.Session = sessionmaker(bind=self.engine, autoflush=False, autocommit=False)
        with self.Session() as s:
            child = Child(name="Aarav", subscription_status="active")
            s.add(child)
            s.commit()
            s.refresh(child)
            self.account_id = str(child.id)

    def tearDown(self):
        self.engine.dispose()

    def _call(self):
        with patch.object(auth, "get_session", lambda: self.Session()), \
             patch.object(access, "get_account_by_id", lambda i: auth.get_account_by_id(uuid.UUID(i))), \
             patch.object(access, "verify_session_token", lambda t: self.account_id), \
             patch.object(access, "is_revoked", lambda t: False):
            return access.require_access("Bearer tok")

    def test_no_consent_blocks_scoring_until_recorded(self):
        with patch.object(auth, "get_session", lambda: self.Session()):
            self.assertFalse(access.has_consent(auth.get_account_by_id(uuid.UUID(self.account_id))))
        with self.assertRaises(HTTPException) as ctx:
            self._call()
        self.assertEqual(ctx.exception.status_code, 403)

        with patch.object(auth, "get_session", lambda: self.Session()):
            updated = auth.record_consent(self.account_id, access.CONSENT_VERSION)
        self.assertTrue(access.has_consent(updated))
        self._call()  # no exception: paid account with consent

    def test_old_consent_version_must_be_renewed(self):
        with patch.object(auth, "get_session", lambda: self.Session()):
            updated = auth.record_consent(self.account_id, "2020-01-01")
        self.assertFalse(access.has_consent(updated))


if __name__ == "__main__":
    unittest.main()
