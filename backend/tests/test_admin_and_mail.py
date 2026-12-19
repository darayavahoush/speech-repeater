"""Admin page API (password, token, aggregate-only data, one-time trial reminders) and the mail/OTP service."""

import os
import sys
import types
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))
if "requests" not in sys.modules:
    sys.modules["requests"] = types.SimpleNamespace(post=None, get=None)
if "bcrypt" not in sys.modules:
    sys.modules["bcrypt"] = types.SimpleNamespace(hashpw=lambda *a: b"", gensalt=lambda: b"", checkpw=lambda *a: False)

os.environ["SESSION_SECRET"] = "test-secret"
os.environ.setdefault("DATABASE_URL", "sqlite://")

from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.api import admin
from app.core.config import settings
from app.core.database import Base
from app.core import models
from app.services import mailer, ratelimit, email_otp, session as sess


def _make_client():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    app = FastAPI()
    app.include_router(admin.router)
    return TestClient(app), Session


class AdminAuthTests(unittest.TestCase):
    def setUp(self):
        ratelimit._hits.clear()
        self.client, self.Session = _make_client()
        self.p = [patch.object(settings, "ADMIN_PASSWORD", "correct horse"), patch.object(admin, "get_session", self.Session)]
        for p in self.p:
            p.start()

    def tearDown(self):
        for p in self.p:
            p.stop()

    def _token(self):
        r = self.client.post("/admin/login", json={"password": "correct horse"})
        self.assertEqual(r.status_code, 200)
        return r.json()["token"]

    def test_disabled_without_password(self):
        with patch.object(settings, "ADMIN_PASSWORD", None):
            self.assertEqual(self.client.post("/admin/login", json={"password": "x"}).status_code, 404)
            self.assertEqual(self.client.get("/admin/stats").status_code, 404)

    def test_wrong_password_is_401_and_right_one_returns_token(self):
        self.assertEqual(self.client.post("/admin/login", json={"password": "nope"}).status_code, 401)
        self.assertTrue(self._token())

    def test_login_is_rate_limited(self):
        codes = [self.client.post("/admin/login", json={"password": "nope"}).status_code for _ in range(7)]
        self.assertEqual(codes[:5], [401] * 5)
        self.assertEqual(codes[5], 429)

    def test_stats_need_a_token(self):
        self.assertEqual(self.client.get("/admin/stats").status_code, 401)
        self.assertEqual(self.client.get("/admin/stats", headers={"Authorization": "Bearer junk"}).status_code, 401)

    def test_account_token_is_not_an_admin_token(self):
        account_token = sess.make_session_token("11111111-1111-1111-1111-111111111111")
        r = self.client.get("/admin/stats", headers={"Authorization": f"Bearer {account_token}"})
        self.assertEqual(r.status_code, 401)

    def test_expired_admin_token_is_refused(self):
        with patch("app.services.session.time.time", return_value=0):
            old = sess.make_admin_token()
        r = self.client.get("/admin/stats", headers={"Authorization": f"Bearer {old}"})
        self.assertEqual(r.status_code, 401)


class AdminDataTests(unittest.TestCase):
    def setUp(self):
        ratelimit._hits.clear()
        self.client, self.Session = _make_client()
        now = datetime.now(timezone.utc)
        with self.Session() as s:
            s.add_all([
                models.Child(name="Paid Kid", email="parent@example.com", subscription_status="active",
                             subscription_plan="monthly", subscription_expires_at=now + timedelta(days=10),
                             razorpay_payment_id="pay_1", trial_started_at=now - timedelta(days=30), created_at=now - timedelta(days=30)),
                models.Child(name="Due Kid", email="due@example.com", trial_started_at=now - timedelta(days=5, hours=1), created_at=now - timedelta(days=5)),
                models.Child(name="Fresh Kid", email="fresh@example.com", trial_started_at=now - timedelta(hours=2), created_at=now),
                models.Child(name="Phone Kid", mobile="+919999999123", trial_started_at=now - timedelta(days=6), created_at=now - timedelta(days=6)),
                models.Child(name="Old Kid", email="old@example.com", trial_started_at=now - timedelta(days=20), created_at=now - timedelta(days=20)),
            ])
            s.commit()
        self.p = [patch.object(settings, "ADMIN_PASSWORD", "pw"), patch.object(admin, "get_session", self.Session)]
        for p in self.p:
            p.start()
        token = self.client.post("/admin/login", json={"password": "pw"}).json()["token"]
        self.h = {"Authorization": f"Bearer {token}"}

    def tearDown(self):
        for p in self.p:
            p.stop()

    def test_totals_and_no_names(self):
        r = self.client.get("/admin/stats", headers=self.h)
        self.assertEqual(r.status_code, 200)
        body = r.json()
        t = body["totals"]
        self.assertEqual((t["accounts"], t["paid_now"], t["in_trial"], t["trial_ended_unpaid"]), (5, 1, 3, 1))
        self.assertEqual(t["ever_paid"], 1)
        self.assertEqual(len(body["signups_30d"]), 30)
        text = r.text
        for name in ("Paid Kid", "Due Kid", "Fresh Kid", "Phone Kid", "Old Kid", "parent@example.com", "+919999999123"):
            self.assertNotIn(name, text)
        self.assertIn("p***@example.com", text)
        self.assertEqual(r.headers.get("cache-control"), "no-store")

    def test_reminders_counts_and_dry_run(self):
        body = self.client.get("/admin/stats", headers=self.h).json()
        self.assertEqual(body["reminders"]["due"], 1)
        self.assertEqual(body["reminders"]["no_email"], 1)
        r = self.client.post("/admin/send-trial-reminders", json={"dry_run": True}, headers=self.h)
        self.assertEqual(r.json()["would_send"], 1)
        self.assertEqual(r.json()["sent"], 0)

    def test_reminder_sent_once(self):
        sent = []
        with patch.object(settings, "GMAIL_ADDRESS", "a@b.com"), patch.object(settings, "GMAIL_APP_PASSWORD", "x"), \
                patch.object(mailer, "send_email", lambda to, subj, text, html: sent.append((to, subj))):
            first = self.client.post("/admin/send-trial-reminders", json={"dry_run": False}, headers=self.h).json()
            second = self.client.post("/admin/send-trial-reminders", json={"dry_run": False}, headers=self.h).json()
        self.assertEqual((first["sent"], first["failed"]), (1, 0))
        self.assertEqual(second["sent"], 0)
        self.assertEqual([to for to, _ in sent], ["due@example.com"])

    def test_failed_send_is_not_marked_and_can_retry(self):
        def boom(*a):
            raise mailer.MailError("down")
        with patch.object(settings, "GMAIL_ADDRESS", "a@b.com"), patch.object(settings, "GMAIL_APP_PASSWORD", "x"), \
                patch.object(mailer, "send_email", boom):
            r = self.client.post("/admin/send-trial-reminders", json={"dry_run": False}, headers=self.h).json()
        self.assertEqual((r["sent"], r["failed"]), (0, 1))
        self.assertEqual(self.client.get("/admin/stats", headers=self.h).json()["reminders"]["due"], 1)


class MailTests(unittest.TestCase):
    def test_address_validation(self):
        self.assertTrue(mailer.valid_address("a@b.co"))
        for bad in ("", "no-at", "a@b", "a b@c.com", "a@b.com\nBcc: x@y.com", "a@b.com,c@d.com"):
            self.assertFalse(mailer.valid_address(bad), bad)

    def test_otp_template_escapes_name_and_has_both_parts(self):
        subject, text, body = mailer.otp_email('<script>alert(1)</script>', "123456", 10)
        self.assertIn("123456", subject)
        self.assertIn("123456", text)
        self.assertNotIn("<script>", body)
        self.assertIn("&lt;script&gt;", body)

    def test_no_provider_raises_mailerror(self):
        with patch.object(settings, "RESEND_API_KEY", None), patch.object(settings, "GMAIL_ADDRESS", None), \
                patch.object(settings, "GMAIL_APP_PASSWORD", None):
            with self.assertRaises(mailer.MailError):
                mailer.send_email("a@b.com", "s", "t", "<p>t</p>")

    def test_falls_back_to_gmail_when_resend_fails(self):
        calls = []
        def bad_resend(*a):
            calls.append("resend")
            raise OSError("down")
        with patch.object(settings, "RESEND_API_KEY", "k"), patch.object(settings, "MAIL_FROM", "Vaakify <hi@manaslearning.com>"), \
                patch.object(settings, "GMAIL_ADDRESS", "g@gmail.com"), patch.object(settings, "GMAIL_APP_PASSWORD", "p"), \
                patch.object(mailer, "_send_resend", bad_resend), \
                patch.object(mailer, "_send_gmail", lambda m: calls.append("gmail")), \
                patch.object(mailer.time, "sleep", lambda s: None):
            used = mailer.send_email("a@b.com", "s", "t", "<p>t</p>")
        self.assertEqual(used, "gmail")
        self.assertEqual(calls, ["resend", "resend", "gmail"])

    def test_bad_gmail_login_is_not_retried(self):
        import smtplib
        calls = []
        def bad(*a):
            calls.append(1)
            raise smtplib.SMTPAuthenticationError(535, b"bad")
        with patch.object(settings, "RESEND_API_KEY", None), patch.object(settings, "GMAIL_ADDRESS", "g@gmail.com"), \
                patch.object(settings, "GMAIL_APP_PASSWORD", "p"), patch.object(mailer, "_send_gmail", bad):
            with self.assertRaises(mailer.MailError):
                mailer.send_email("a@b.com", "s", "t", "<p>t</p>")
        self.assertEqual(len(calls), 1)


class OtpHashTests(unittest.TestCase):
    def test_hash_roundtrip_and_wrong_code(self):
        stored = email_otp._stored_form("A@b.com", "123456")
        self.assertTrue(stored.startswith("h:"))
        self.assertNotIn("123456", stored)
        self.assertTrue(email_otp._matches("a@b.com", stored, "123456"))
        self.assertFalse(email_otp._matches("a@b.com", stored, "654321"))
        self.assertFalse(email_otp._matches("other@b.com", stored, "123456"))

    def test_plain_code_issued_before_hashing_still_verifies(self):
        self.assertTrue(email_otp._matches("a@b.com", "123456", "123456"))
        self.assertFalse(email_otp._matches("a@b.com", "123456", "111111"))


if __name__ == "__main__":
    unittest.main()
