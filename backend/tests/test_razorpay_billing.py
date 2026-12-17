"""Unit tests for Vaakify Razorpay billing service, SQLite schema, and idempotency."""

import hashlib
import hmac
import os
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

# Provide minimal stubs if lightweight test env omits requests/bcrypt.
if "requests" not in sys.modules:
    sys.modules["requests"] = types.SimpleNamespace(post=None, get=None)
if "bcrypt" not in sys.modules:
    sys.modules["bcrypt"] = types.SimpleNamespace(hashpw=lambda *a: b"", gensalt=lambda: b"", checkpw=lambda *a: False)

from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

from app.core.config import settings
from app.core.database import Base, ensure_billing_columns
from app.core.models import Child
from app.services import auth, razorpay_service


class RazorpayBillingTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(bind=self.engine)
        self.Session = sessionmaker(bind=self.engine, autoflush=False, autocommit=False)
        self._orig_key_id = settings.RAZORPAY_KEY_ID
        self._orig_secret = settings.RAZORPAY_KEY_SECRET
        self._orig_wh = settings.RAZORPAY_WEBHOOK_SECRET
        settings.RAZORPAY_KEY_ID = "rzp_test_123"
        settings.RAZORPAY_KEY_SECRET = "secret_abc"
        settings.RAZORPAY_WEBHOOK_SECRET = "Manas@2026"

    def tearDown(self):
        settings.RAZORPAY_KEY_ID = self._orig_key_id
        settings.RAZORPAY_KEY_SECRET = self._orig_secret
        settings.RAZORPAY_WEBHOOK_SECRET = self._orig_wh
        self.engine.dispose()

    def test_payment_and_webhook_signatures(self):
        sig = hmac.new(b"secret_abc", b"order_1|pay_1", hashlib.sha256).hexdigest()
        self.assertTrue(razorpay_service.verify_payment_signature("order_1", "pay_1", sig))
        self.assertFalse(razorpay_service.verify_payment_signature("order_1", "pay_1", "bad"))

        body = b'{"event":"payment.captured"}'
        wh_sig = hmac.new(b"Manas@2026", body, hashlib.sha256).hexdigest()
        self.assertTrue(razorpay_service.verify_webhook_signature(body, wh_sig))
        self.assertFalse(razorpay_service.verify_webhook_signature(body, "wrong"))

    def test_ensure_billing_columns_adds_missing_sqlite_columns(self):
        legacy = create_engine("sqlite:///:memory:")
        with legacy.begin() as conn:
            conn.execute(text("CREATE TABLE children (id VARCHAR PRIMARY KEY, name VARCHAR NOT NULL)"))
        ensure_billing_columns(legacy)
        with legacy.connect() as conn:
            cols = {row[1] for row in conn.execute(text("PRAGMA table_info(children)")).fetchall()}
        self.assertTrue({"subscription_plan", "subscription_expires_at", "razorpay_order_id", "razorpay_payment_id"} <= cols)
        legacy.dispose()

    def test_activate_subscription_is_idempotent_and_extends_cleanly(self):
        with self.Session() as s:
            child = Child(name="Aarav", subscription_status="trial")
            s.add(child)
            s.commit()
            s.refresh(child)
            account_id = str(child.id)

        def _session_ctx():
            return self.Session()

        with patch.object(auth, "get_session", _session_ctx):
            first = auth.activate_subscription(account_id, "monthly", 30, "order_1", "pay_1")
            self.assertEqual(first["subscription_status"], "active")
            self.assertEqual(first["subscription_plan"], "monthly")
            exp_1 = first["subscription_expires_at"]
            self.assertIsNotNone(exp_1)

            # Replaying the exact same payment_id (e.g. webhook + verify) must not stack extra days.
            replay = auth.activate_subscription(account_id, "monthly", 30, "order_1", "pay_1")
            self.assertEqual(replay["subscription_expires_at"], exp_1)
            self.assertEqual(auth.get_trial_status(replay)["status"], "active")

            # A distinct renewal payment extends from existing expiry.
            renewed = auth.activate_subscription(account_id, "annual", 365, "order_2", "pay_2")
            self.assertEqual(renewed["subscription_plan"], "annual")
            self.assertGreater(renewed["subscription_expires_at"], exp_1)

            # Replaying an older payment must not add days either.
            old = auth.activate_subscription(account_id, "monthly", 30, "order_1", "pay_1")
            self.assertEqual(old["subscription_expires_at"], renewed["subscription_expires_at"])


if __name__ == "__main__":
    unittest.main()
