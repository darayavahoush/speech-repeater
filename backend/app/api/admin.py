"""
Admin page API: one shared password, short-lived token, aggregate numbers only.

Switched off (404) until ADMIN_PASSWORD and SESSION_SECRET are both set. It never returns children's names:
recent signups show a masked email/phone and counts, nothing a stranger could look up.
"""
import hashlib
import hmac
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response
from pydantic import BaseModel
from sqlalchemy import and_, case, distinct, func

from app.core.config import settings
from app.core.database import get_session
from app.core.models import Child, GeneratedImage, PracticeAttempt, ProcessedPayment
from app.services import mailer, ratelimit
from app.services.session import make_admin_token, verify_admin_token

TRIAL_DAYS = 7
REMINDER_BATCH = 100

router = APIRouter(prefix="/admin", tags=["admin"])


def _enabled() -> bool:
    import os
    return bool(settings.ADMIN_PASSWORD) and bool(os.getenv("SESSION_SECRET"))


def _password_ok(given: str) -> bool:
    a = hashlib.sha256((given or "").encode()).digest()
    b = hashlib.sha256((settings.ADMIN_PASSWORD or "").encode()).digest()
    return hmac.compare_digest(a, b)


def require_admin(response: Response, authorization: str = Header(default=None)):
    response.headers["Cache-Control"] = "no-store"
    if not _enabled():
        raise HTTPException(status_code=404, detail="Not Found")
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not verify_admin_token(token):
        raise HTTPException(status_code=401, detail="Admin sign-in required.")
    return True


class LoginRequest(BaseModel):
    password: str


@router.post("/login")
def admin_login(req: LoginRequest, request: Request, response: Response):
    response.headers["Cache-Control"] = "no-store"
    if not _enabled():
        raise HTTPException(status_code=404, detail="Not Found")
    # Slow guessing from one address, and cap the total across all addresses.
    blocked = ratelimit.enforce(request, "admin-login", "all", per_ip=(5, 900), per_id=(30, 3600))
    if blocked:
        return blocked
    if not _password_ok(req.password):
        print(f"[admin] failed sign-in from {ratelimit.client_ip(request)}", flush=True)
        raise HTTPException(status_code=401, detail="Incorrect password.")
    print(f"[admin] sign-in from {ratelimit.client_ip(request)}", flush=True)
    return {"token": make_admin_token(), "expires_in": 4 * 3600}


def _aware(dt):
    return dt if dt is None or dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _mask(email, mobile):
    if email and "@" in email:
        local, _, domain = email.partition("@")
        return f"{local[:1]}***@{domain}"
    if mobile:
        return f"***{str(mobile)[-3:]}"
    return "-"


def _classify(now):
    """SQL expression that sorts an account into paid / paid_lapsed / trial / trial_ended, like get_trial_status."""
    paid = and_(Child.subscription_status == "active",
                (Child.subscription_expires_at.is_(None)) | (Child.subscription_expires_at > now))
    lapsed = and_(Child.subscription_status == "active", Child.subscription_expires_at <= now)
    live_trial = and_(Child.subscription_status != "active", Child.trial_started_at > now - timedelta(days=TRIAL_DAYS))
    return case((paid, "paid"), (lapsed, "paid_lapsed"), (live_trial, "trial"), else_="trial_ended")


def _reminder_window(now):
    # remaining = 7 - elapsed whole days, so 5 or 6 elapsed days means 2 or 1 day left.
    return and_(
        Child.subscription_status != "active",
        Child.trial_started_at <= now - timedelta(days=TRIAL_DAYS - 2),
        Child.trial_started_at > now - timedelta(days=TRIAL_DAYS),
        Child.trial_reminder_sent_at.is_(None),
    )


@router.get("/stats")
def stats(_: bool = Depends(require_admin)):
    now = datetime.now(timezone.utc)
    day0 = now.replace(hour=0, minute=0, second=0, microsecond=0)
    with get_session() as s:
        total = s.query(func.count(Child.id)).scalar() or 0
        cls = _classify(now)
        by_state = dict(s.query(cls, func.count(Child.id)).group_by(cls).all())
        plans = dict(
            s.query(Child.subscription_plan, func.count(Child.id))
            .filter(Child.subscription_status == "active", Child.subscription_plan.isnot(None))
            .group_by(Child.subscription_plan).all()
        )
        expiring_7d = s.query(func.count(Child.id)).filter(
            Child.subscription_status == "active",
            Child.subscription_expires_at.between(now, now + timedelta(days=7)),
        ).scalar() or 0
        ever_paid = s.query(func.count(Child.id)).filter(Child.razorpay_payment_id.isnot(None)).scalar() or 0
        practised = s.query(func.count(distinct(PracticeAttempt.child_id))).scalar() or 0
        payments_logged = s.query(func.count(ProcessedPayment.payment_id)).scalar() or 0

        since7 = now - timedelta(days=7)
        att7, ok7 = s.query(
            func.count(PracticeAttempt.id),
            func.coalesce(func.sum(case((PracticeAttempt.success.is_(True), 1), else_=0)), 0),
        ).filter(PracticeAttempt.created_at >= since7).one()
        active7 = s.query(func.count(distinct(PracticeAttempt.child_id))).filter(PracticeAttempt.created_at >= since7).scalar() or 0
        by_language = [
            {"label": l or "unknown", "count": c}
            for l, c in s.query(PracticeAttempt.language, func.count(PracticeAttempt.id))
            .filter(PracticeAttempt.created_at >= now - timedelta(days=30))
            .group_by(PracticeAttempt.language).order_by(func.count(PracticeAttempt.id).desc()).limit(8).all()
        ]

        since30 = now - timedelta(days=30)
        per_day = {
            str(d): c
            for d, c in s.query(func.date(Child.created_at), func.count(Child.id))
            .filter(Child.created_at >= since30).group_by(func.date(Child.created_at)).all()
        }
        signups_30d = [
            {"date": (day0 - timedelta(days=i)).date().isoformat(),
             "count": per_day.get((day0 - timedelta(days=i)).date().isoformat(), 0)}
            for i in range(29, -1, -1)
        ]

        images_total = s.query(func.count(GeneratedImage.key)).scalar() or 0
        images_today = s.query(func.count(GeneratedImage.key)).filter(GeneratedImage.created_at >= day0).scalar() or 0

        counts = dict(
            s.query(PracticeAttempt.child_id, func.count(PracticeAttempt.id)).group_by(PracticeAttempt.child_id).all()
        ) if total <= 5000 else {}
        recent = []
        for c in s.query(Child).order_by(Child.created_at.desc()).limit(15).all():
            exp, started = _aware(c.subscription_expires_at), _aware(c.trial_started_at)
            if c.subscription_status == "active" and (exp is None or exp > now):
                state = "paid"
            elif c.subscription_status == "active":
                state = "paid_lapsed"
            elif started and started > now - timedelta(days=TRIAL_DAYS):
                state = "trial"
            else:
                state = "trial_ended"
            recent.append({
                "who": _mask(c.email, c.mobile),
                "signed_up": c.created_at.date().isoformat() if c.created_at else None,
                "state": state,
                "attempts": counts.get(c.id, 0),
                "consented": bool(c.consent_at),
            })

        due = s.query(Child).filter(_reminder_window(now))
        reminders_due = due.filter(Child.email.isnot(None)).count()
        reminders_no_email = due.filter(Child.email.is_(None)).count()

    return {
        "generated_at": now.isoformat(),
        "totals": {
            "accounts": total,
            "paid_now": by_state.get("paid", 0),
            "paid_lapsed": by_state.get("paid_lapsed", 0),
            "in_trial": by_state.get("trial", 0),
            "trial_ended_unpaid": by_state.get("trial_ended", 0),
            "ever_paid": ever_paid,
            "payments_logged": payments_logged,
            "expiring_in_7d": expiring_7d,
        },
        "funnel": {"signed_up": total, "practised": practised, "paid": ever_paid},
        "plans": plans,
        "activity_7d": {
            "attempts": att7, "successful": int(ok7), "active_children": active7,
            "success_rate": round(100.0 * int(ok7) / att7, 1) if att7 else None,
        },
        "languages_30d": by_language,
        "signups_30d": signups_30d,
        "images": {"total_cached": images_total, "generated_today": images_today,
                   "daily_cap": _int_env("IMAGE_DAILY_CAP", 500)},
        "recent_signups": recent,
        "reminders": {"due": reminders_due, "no_email": reminders_no_email,
                      "mail_configured": _mail_configured()},
    }


def _int_env(name, default):
    import os
    try:
        return int(os.getenv(name, default))
    except ValueError:
        return default


def _mail_configured() -> bool:
    return bool((settings.RESEND_API_KEY and settings.MAIL_FROM) or (settings.GMAIL_ADDRESS and settings.GMAIL_APP_PASSWORD))


class ReminderRequest(BaseModel):
    dry_run: bool = True


@router.post("/send-trial-reminders")
def send_trial_reminders(req: ReminderRequest, _: bool = Depends(require_admin)):
    """Email parents whose free trial ends within 2 days. Each account is only ever reminded once."""
    now = datetime.now(timezone.utc)
    with get_session() as s:
        rows = (
            s.query(Child).filter(_reminder_window(now), Child.email.isnot(None))
            .order_by(Child.trial_started_at).limit(REMINDER_BATCH).all()
        )
        targets = []
        for c in rows:
            started = _aware(c.trial_started_at)
            targets.append((c.id, c.email, c.name, max(1, TRIAL_DAYS - (now - started).days)))
        if req.dry_run:
            return {"dry_run": True, "would_send": len(targets), "sent": 0, "failed": 0}
        if not _mail_configured():
            raise HTTPException(status_code=503, detail="No email provider is configured on the server.")
        sent = failed = 0
        for cid, email, name, days_left in targets:
            try:
                subject, text, body = mailer.trial_reminder_email(name, days_left)
                mailer.send_email(email, subject, text, body)
            except Exception as exc:  # noqa: BLE001
                failed += 1
                print(f"[admin] reminder failed: {type(exc).__name__}", flush=True)
                continue
            s.query(Child).filter(Child.id == cid).update({"trial_reminder_sent_at": now})
            s.commit()  # per account, so a crash half way never causes a double send
            sent += 1
    return {"dry_run": False, "would_send": len(targets), "sent": sent, "failed": failed}
