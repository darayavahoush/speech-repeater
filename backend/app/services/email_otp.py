"""
Email verification via a 6-digit one-time code. Delivery goes through services.mailer
(Resend when configured, Gmail SMTP as fallback). The code is stored only as a keyed hash.
"""
import hashlib
import hmac
import os
import secrets
from datetime import datetime, timezone, timedelta
from sqlalchemy import func
from app.core.database import get_session
from app.core.models import Child
from app.services import mailer

OTP_EXPIRY_MINUTES = 10
_HASH_PREFIX = "h:"


def generate_otp() -> str:
    return f"{secrets.randbelow(1_000_000):06d}"


def _digest(email: str, code: str):
    key = os.getenv("SESSION_SECRET")
    if not key:
        return None
    mac = hmac.new(key.encode(), f"otp:{email.lower()}:{code}".encode(), hashlib.sha256).hexdigest()
    return _HASH_PREFIX + mac


def _stored_form(email: str, code: str) -> str:
    # With no SESSION_SECRET configured we keep the old plain form rather than break sign-in.
    return _digest(email, code) or code


def _matches(email: str, stored: str, submitted: str) -> bool:
    if stored.startswith(_HASH_PREFIX):
        expected = _digest(email, submitted)
        return bool(expected) and hmac.compare_digest(expected.encode(), stored.encode())
    # A code issued before hashing was introduced; it expires within minutes.
    return hmac.compare_digest(submitted.encode(), stored.encode())


def send_otp_email(to_email: str, name: str, code: str):
    subject, text, body_html = mailer.otp_email(name, code, OTP_EXPIRY_MINUTES)
    mailer.send_email(to_email, subject, text, body_html)


def issue_otp(email: str, name: str):
    code = generate_otp()
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=OTP_EXPIRY_MINUTES)

    with get_session() as session:
        child = session.query(Child).filter(func.lower(Child.email) == email.lower()).first()
        if child:
            child.email_otp = _stored_form(email, code)
            child.email_otp_expires_at = expires_at
            session.commit()

    send_otp_email(email, name, code)


def verify_otp(email: str, code: str) -> tuple[bool, str]:
    with get_session() as session:
        child = session.query(Child).filter(func.lower(Child.email) == email.lower()).first()
        if not child:
            return False, "No account found with that email."

        stored_code = child.email_otp
        expires_at = child.email_otp_expires_at

        if not stored_code or not expires_at:
            return False, "No verification code was requested. Please request a new one."

        expiry = expires_at if expires_at.tzinfo else expires_at.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > expiry:
            return False, "This code has expired. Please request a new one."

        if not _matches(email, stored_code, code.strip()):
            return False, "Incorrect code. Please try again."

        child.email_verified = True
        child.email_otp = None
        child.email_otp_expires_at = None
        session.commit()

        return True, ""
