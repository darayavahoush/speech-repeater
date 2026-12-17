"""
Email + password authentication, backed by local PostgreSQL (via SQLAlchemy).
Mobile number is collected but NOT verified (no SMS/OTP provider configured
yet) — it's a placeholder field for future OTP integration.
"""
import re
import uuid
import bcrypt
from datetime import datetime, timedelta, timezone
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from app.core.database import get_session
from app.core.models import Child, PracticeAttempt, ProcessedPayment

TRIAL_DURATION_DAYS = 7


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_password(password: str, password_hash: str) -> bool:
    if not password or not password_hash:
        # Google/phone-only accounts have no password_hash to check against.
        return False
    return bcrypt.checkpw(password.encode("utf-8"), password_hash.encode("utf-8"))


def normalize_mobile(raw):
    """Canonical E.164 form (+<digits>), or None if it isn't a plausible number.
    A bare 10-digit number is assumed to be Indian (+91). Every code path that
    sends an OTP or looks up / stores a number goes through this, so the same
    number typed differently can never become two accounts."""
    if not raw or not str(raw).strip():
        return None
    raw = str(raw).strip()
    digits = re.sub(r"\D", "", raw)
    if raw.startswith("+"):
        pass
    elif len(digits) == 10:
        digits = "91" + digits
    elif len(digits) == 12 and digits.startswith("91"):
        pass
    elif len(digits) == 11 and digits.startswith("0"):
        digits = "91" + digits[1:]  # 098765 43210 style trunk-prefix
    else:
        return None
    if not 8 <= len(digits) <= 15:
        return None
    return "+" + digits


def is_valid_email(email: str) -> bool:
    return bool(re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email))


def get_account_by_email(email: str):
    with get_session() as session:
        child = session.query(Child).filter(func.lower(Child.email) == email.lower()).first()
        return child.to_dict() if child else None


def get_account_by_mobile(mobile: str):
    mobile = normalize_mobile(mobile) or mobile
    with get_session() as session:
        child = session.query(Child).filter(Child.mobile == mobile).first()
        return child.to_dict() if child else None


def get_account_by_google_id(google_id: str):
    with get_session() as session:
        child = session.query(Child).filter(Child.google_id == google_id).first()
        return child.to_dict() if child else None


def _unique_placeholder_name(session, base: str) -> str:
    """`name` is unique, so a bare first-name from a Google profile (or the
    fallback for a phone-only signup) may already be taken. Suffix with a
    short counter until it isn't."""
    base = (base or "Friend").strip() or "Friend"
    candidate = base
    n = 1
    while session.query(Child).filter(Child.name == candidate).first():
        n += 1
        candidate = f"{base} {n}"
    return candidate


def create_account(name: str, email: str = None, password: str = None, mobile: str = None, mobile_verified: bool = False):
    password_hash = hash_password(password) if password else None
    now = datetime.now(timezone.utc)
    with get_session() as session:
        # `name` is unique; a second "Priya" gets "Priya 2" instead of a crash.
        name = _unique_placeholder_name(session, name)
        child = Child(
            name=name,
            email=email,
            mobile=mobile,
            mobile_verified=mobile_verified,
            password_hash=password_hash,
            trial_started_at=now,
            subscription_status="trial",
            character=None,
            language=None,
        )
        session.add(child)
        session.commit()
        session.refresh(child)
        return child.to_dict()


def get_or_create_google_account(name: str, email: str, google_id: str):
    """Find-or-create for 'Sign in with Google'. If an account already
    exists with this email (e.g. signed up with a password originally), the
    Google identity is linked to it rather than creating a duplicate."""
    now = datetime.now(timezone.utc)
    with get_session() as session:
        child = session.query(Child).filter(Child.google_id == google_id).first()
        if child:
            return child.to_dict(), False

        child = session.query(Child).filter(func.lower(Child.email) == email.lower()).first()
        if child:
            child.google_id = google_id
            child.email_verified = True  # Google already verified this address
            session.commit()
            session.refresh(child)
            return child.to_dict(), False

        unique_name = _unique_placeholder_name(session, name)
        child = Child(
            name=unique_name,
            email=email,
            password_hash=None,
            google_id=google_id,
            email_verified=True,
            trial_started_at=now,
            subscription_status="trial",
            character=None,
            language=None,
        )
        session.add(child)
        session.commit()
        session.refresh(child)
        return child.to_dict(), True


def set_verified_mobile(account_id: str, mobile: str, verified: bool = True):
    """Attach a mobile number that has just passed OTP verification. Returns the
    account dict, or raises ValueError('mobile_taken') if another account has it."""
    mobile = normalize_mobile(mobile)
    with get_session() as session:
        other = session.query(Child).filter(Child.mobile == mobile, Child.id != account_id).first()
        if other:
            raise ValueError("mobile_taken")
        child = session.query(Child).filter(Child.id == account_id).first()
        if not child:
            return None
        child.mobile = mobile
        child.mobile_verified = verified
        session.commit()
        session.refresh(child)
        return child.to_dict()


def set_verified_email(account_id: str, email: str):
    """Attach an email that has just passed OTP verification. Returns the
    account dict, or raises ValueError('email_taken')."""
    email = email.strip().lower()
    with get_session() as session:
        other = session.query(Child).filter(func.lower(Child.email) == email, Child.id != account_id).first()
        if other:
            raise ValueError("email_taken")
        child = session.query(Child).filter(Child.id == account_id).first()
        if not child:
            return None
        child.email = email
        child.email_verified = True
        session.commit()
        session.refresh(child)
        return child.to_dict()


def get_or_create_phone_account(mobile: str, name: str = None):
    """Find-or-create for phone (Twilio Verify) sign-in. Only call this
    AFTER the OTP has been confirmed. Returns (account_dict, is_new). If the
    number is new and no name was supplied, raises ValueError('name_required')
    so the caller can prompt for one and retry."""
    now = datetime.now(timezone.utc)
    with get_session() as session:
        child = session.query(Child).filter(Child.mobile == mobile).first()
        if child:
            if not child.mobile_verified:
                child.mobile_verified = True
                session.commit()
                session.refresh(child)
            return child.to_dict(), False

        if not name or not name.strip():
            raise ValueError("name_required")

        unique_name = _unique_placeholder_name(session, name.strip())
        child = Child(
            name=unique_name,
            mobile=mobile,
            password_hash=None,
            mobile_verified=True,
            trial_started_at=now,
            subscription_status="trial",
            character=None,
            language=None,
        )
        session.add(child)
        session.commit()
        session.refresh(child)
        return child.to_dict(), True


def update_account_profile(account_id: str, character: str = None, language: str = None):
    with get_session() as session:
        child = session.query(Child).filter(Child.id == account_id).first()
        if not child:
            return None
        if character is not None:
            child.character = character
        if language is not None:
            child.language = language
        session.commit()
        session.refresh(child)
        return child.to_dict()


def get_trial_status(account: dict) -> dict:
    status = account.get("subscription_status", "trial")
    if status == "active":
        expires_raw = account.get("subscription_expires_at")
        if expires_raw:
            expires_at = datetime.fromisoformat(expires_raw.replace("Z", "+00:00"))
            if expires_at.tzinfo is None:
                expires_at = expires_at.replace(tzinfo=timezone.utc)
            if expires_at <= datetime.now(timezone.utc):
                return {"status": "expired", "days_remaining": 0}
        return {"status": "active", "days_remaining": None}

    trial_started_at = account.get("trial_started_at")
    if not trial_started_at:
        return {"status": "expired", "days_remaining": 0}

    started = datetime.fromisoformat(trial_started_at.replace("Z", "+00:00"))
    elapsed = datetime.now(timezone.utc) - started
    remaining_days = TRIAL_DURATION_DAYS - elapsed.days

    if remaining_days <= 0:
        return {"status": "expired", "days_remaining": 0}
    return {"status": "trial", "days_remaining": remaining_days}


def record_consent(account_id: str, version: str):
    try:
        target_id = uuid.UUID(str(account_id))
    except ValueError:
        return None
    with get_session() as session:
        child = session.query(Child).filter(Child.id == target_id).first()
        if not child:
            return None
        child.consent_at = datetime.now(timezone.utc)
        child.consent_version = version
        session.commit()
        return child.to_dict()


def activate_subscription(account_id: str, plan_id: str, duration_days: int, order_id: str, payment_id: str):
    """Idempotently activate or extend a Child's paid subscription."""
    now = datetime.now(timezone.utc)
    try:
        target_id = uuid.UUID(str(account_id))
    except ValueError:
        return None
    with get_session() as session:
        child = session.query(Child).filter(Child.id == target_id).with_for_update().first()
        if not child:
            return None
        # Repeated webhook/callback for the same payment must not stack extra days.
        if not payment_id or child.razorpay_payment_id == payment_id or session.get(ProcessedPayment, payment_id):
            return child.to_dict()

        base = now
        if child.subscription_expires_at:
            existing_exp = child.subscription_expires_at
            if existing_exp.tzinfo is None:
                existing_exp = existing_exp.replace(tzinfo=timezone.utc)
            if existing_exp > now:
                base = existing_exp

        child.subscription_status = "active"
        child.subscription_plan = plan_id
        child.subscription_expires_at = base + timedelta(days=duration_days)
        child.razorpay_order_id = order_id
        child.razorpay_payment_id = payment_id
        session.add(ProcessedPayment(payment_id=payment_id, account_id=str(target_id)))
        try:
            session.commit()
        except IntegrityError:  # webhook and verify arrived at the same moment
            session.rollback()
        session.refresh(child)
        return child.to_dict()


def change_email(account_id: str, new_email: str, password: str):
    """Returns (success, error_message, updated_account_dict|None).
    Requires the current password. Marks the account unverified so the
    existing OTP flow can re-confirm the new address."""
    new_email = new_email.strip().lower()
    if not is_valid_email(new_email):
        return False, "Please enter a valid email address.", None

    with get_session() as session:
        child = session.query(Child).filter(Child.id == account_id).first()
        if not child:
            return False, "Account not found.", None
        if not verify_password(password, child.password_hash):
            return False, "Incorrect password.", None

        existing = (
            session.query(Child)
            .filter(func.lower(Child.email) == new_email, Child.id != account_id)
            .first()
        )
        if existing:
            return False, "That email is already in use.", None

        child.email = new_email
        child.email_verified = False
        session.commit()
        session.refresh(child)
        return True, "", child.to_dict()


def delete_account(account_id: str, password: str):
    """Returns (success, error_message). Hard-deletes the account and all
    of its practice history."""
    with get_session() as session:
        child = session.query(Child).filter(Child.id == account_id).first()
        if not child:
            return False, "Account not found."
        if not verify_password(password, child.password_hash):
            return False, "Incorrect password."

        session.query(PracticeAttempt).filter(PracticeAttempt.child_id == account_id).delete()
        session.delete(child)
        session.commit()
        return True, ""


def get_account_by_id(account_id: str):
    with get_session() as session:
        child = session.query(Child).filter(Child.id == account_id).first()
        return child.to_dict() if child else None


def set_password_by_email(email: str, new_password: str) -> bool:
    with get_session() as session:
        child = session.query(Child).filter(func.lower(Child.email) == email.lower()).first()
        if not child:
            return False
        child.password_hash = hash_password(new_password)
        session.commit()
        return True
