"""
Outgoing email for Vaakify.

Providers, in order:
  1. Resend (HTTPS API) when RESEND_API_KEY and MAIL_FROM are set. MAIL_FROM must be on a domain verified in
     Resend (SPF/DKIM), e.g. "Vaakify <hello@manaslearning.com>". This is the one that lands in the inbox.
  2. Gmail SMTP when GMAIL_ADDRESS and GMAIL_APP_PASSWORD are set (fallback; Gmail caps sending and is more
     likely to be filtered).
Each provider is tried twice for transient failures. If every provider fails, MailError is raised so the
caller can tell the person instead of pretending the email went out.
"""
import html
import json
import re
import smtplib
import time
import urllib.error
import urllib.request
from email.message import EmailMessage
from email.utils import formataddr, formatdate, make_msgid, parseaddr

from app.core.config import settings

BRAND_NAME = "Vaakify"
PARENT_NAME = "Manas Learning"
DEFAULT_SITE_URL = "https://vaakify.manaslearning.com"
_EMAIL_RE = re.compile(r"^[^@\s<>\"',;]{1,64}@[^@\s<>\"',;]+\.[^@\s<>\"',;]{2,}$")


class MailError(Exception):
    pass


def valid_address(addr: str) -> bool:
    return bool(addr) and len(addr) <= 254 and bool(_EMAIL_RE.match(addr.strip()))


def _site_url() -> str:
    return (getattr(settings, "SITE_URL", None) or DEFAULT_SITE_URL).rstrip("/")


def _sender():
    """(display name, address) for the From header, or (None, None) if nothing is configured."""
    configured = (getattr(settings, "MAIL_FROM", None) or "").strip()
    if configured:
        name, addr = parseaddr(configured)
        if valid_address(addr):
            return (name or BRAND_NAME), addr
    if settings.GMAIL_ADDRESS:
        return BRAND_NAME, settings.GMAIL_ADDRESS
    return None, None


def _build(to_addr, subject, text, body_html):
    name, addr = _sender()
    if not addr:
        raise MailError("No sender address configured (set MAIL_FROM or GMAIL_ADDRESS).")
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = formataddr((name, addr))
    msg["To"] = to_addr
    msg["Date"] = formatdate(localtime=False)
    msg["Message-ID"] = make_msgid(domain=addr.split("@", 1)[1])
    reply_to = (getattr(settings, "MAIL_REPLY_TO", None) or "").strip()
    if valid_address(reply_to):
        msg["Reply-To"] = reply_to
    msg.set_content(text)
    msg.add_alternative(body_html, subtype="html")
    return msg


def _send_resend(msg, to_addr, subject, text, body_html):
    payload = {
        "from": msg["From"],
        "to": [to_addr],
        "subject": subject,
        "text": text,
        "html": body_html,
    }
    if msg["Reply-To"]:
        payload["reply_to"] = msg["Reply-To"]
    req = urllib.request.Request(
        "https://api.resend.com/emails",
        data=json.dumps(payload).encode(),
        headers={
            "Authorization": f"Bearer {settings.RESEND_API_KEY}",
            "Content-Type": "application/json",
            "User-Agent": "vaakify-backend/1.0",
        },
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        if resp.status >= 300:
            raise MailError(f"Resend answered {resp.status}")


def _send_gmail(msg):
    with smtplib.SMTP("smtp.gmail.com", 587, timeout=10) as server:
        server.starttls()
        server.login(settings.GMAIL_ADDRESS, settings.GMAIL_APP_PASSWORD)
        server.send_message(msg)


def _transient(exc) -> bool:
    if isinstance(exc, urllib.error.HTTPError):
        return exc.code == 429 or exc.code >= 500
    # Timeouts, DNS blips and dropped connections are worth one more try; bad credentials are not.
    return not isinstance(exc, (smtplib.SMTPAuthenticationError, smtplib.SMTPRecipientsRefused, MailError))


def send_email(to_addr: str, subject: str, text: str, body_html: str) -> str:
    """Send one email. Returns the provider used. Raises MailError if none could deliver it."""
    to_addr = (to_addr or "").strip()
    if not valid_address(to_addr):
        raise MailError("That doesn't look like a valid email address.")

    msg = _build(to_addr, subject, text, body_html)
    providers = []
    if settings.RESEND_API_KEY and (getattr(settings, "MAIL_FROM", None) or "").strip():
        providers.append(("resend", lambda: _send_resend(msg, to_addr, subject, text, body_html)))
    if settings.GMAIL_ADDRESS and settings.GMAIL_APP_PASSWORD:
        providers.append(("gmail", lambda: _send_gmail(msg)))
    if not providers:
        raise MailError("No email provider configured (RESEND_API_KEY + MAIL_FROM, or GMAIL_*).")

    last = None
    for name, send in providers:
        for attempt in range(2):
            try:
                send()
                return name
            except Exception as exc:  # noqa: BLE001 - we log and move on to the next attempt/provider
                last = exc
                print(f"[mail] {name} attempt {attempt + 1} failed: {type(exc).__name__}: {exc}", flush=True)
                if not _transient(exc):
                    break
                time.sleep(1.0)
    raise MailError(f"Could not send email ({type(last).__name__}).")


# ---------------------------------------------------------------- templates

_VIOLET = "#6D4AFF"
_INK = "#1F2433"
_MUTED = "#6B7280"
_BG = "#F5F3FF"


def _layout(preheader: str, heading: str, inner_html: str) -> str:
    esc = html.escape
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>{esc(heading)}</title></head>
<body style="margin:0;padding:0;background:{_BG};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">{esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{_BG};padding:24px 12px;">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:{_INK};">
<tr><td style="background:{_VIOLET};padding:20px 28px;color:#ffffff;font-size:22px;font-weight:700;letter-spacing:.3px;">{BRAND_NAME}</td></tr>
<tr><td style="padding:28px 28px 8px 28px;">
<h1 style="margin:0 0 14px 0;font-size:20px;line-height:1.3;color:{_INK};">{esc(heading)}</h1>
{inner_html}
</td></tr>
<tr><td style="padding:16px 28px 26px 28px;color:{_MUTED};font-size:12px;line-height:1.5;border-top:1px solid #EEF0F4;">
{BRAND_NAME} is a {PARENT_NAME} initiative, built to help children practise speech at home.<br>
Questions? Just reply to this email.
</td></tr>
</table>
</td></tr></table></body></html>"""


def _button(url: str, label: str) -> str:
    return (
        f'<p style="margin:22px 0;"><a href="{html.escape(url, quote=True)}" '
        f'style="background:{_VIOLET};color:#ffffff;text-decoration:none;font-weight:600;'
        f'padding:12px 22px;border-radius:10px;display:inline-block;">{html.escape(label)}</a></p>'
    )


def otp_email(name: str, code: str, minutes: int):
    """(subject, text, html) for the verification code."""
    who = (name or "there").strip() or "there"
    subject = f"{code} is your {BRAND_NAME} verification code"
    text = (
        f"Hi {who},\n\nYour {BRAND_NAME} verification code is: {code}\n\n"
        f"It expires in {minutes} minutes. If you didn't ask for it, you can ignore this email; "
        f"nobody can sign in with just this message.\n\n- The {BRAND_NAME} team\n"
    )
    inner = (
        f'<p style="margin:0 0 16px 0;font-size:15px;line-height:1.6;">Hi {html.escape(who)}, use this code to verify your email:</p>'
        f'<p style="margin:0 0 18px 0;font-size:34px;font-weight:700;letter-spacing:8px;color:{_VIOLET};'
        f'background:{_BG};border-radius:12px;padding:14px 0;text-align:center;">{html.escape(code)}</p>'
        f'<p style="margin:0 0 14px 0;font-size:13px;line-height:1.6;color:{_MUTED};">It expires in {minutes} minutes. '
        f"If you didn't ask for it, you can ignore this email.</p>"
    )
    return subject, text, _layout(f"Your code is {code}. It expires in {minutes} minutes.", "Verify your email", inner)


def trial_reminder_email(name: str, days_left: int):
    """(subject, text, html) nudging a parent before the free trial ends."""
    who = (name or "your child").strip() or "your child"
    when = "tomorrow" if days_left <= 1 else f"in {days_left} days"
    url = f"{_site_url()}/"
    subject = f"{who}'s free {BRAND_NAME} trial ends {when}"
    text = (
        f"Hi,\n\n{who}'s free trial of {BRAND_NAME} ends {when}. Pick a plan to keep the practice, pictures and "
        f"progress going; everything {who} has done so far stays saved.\n\nSee the plans: {url}\n\n"
        f"If something wasn't working well, just reply and tell us. We read every message.\n\n- The {BRAND_NAME} team\n"
    )
    inner = (
        f'<p style="margin:0 0 14px 0;font-size:15px;line-height:1.6;">{html.escape(who)}\'s free trial ends <b>{when}</b>.</p>'
        f'<p style="margin:0 0 6px 0;font-size:15px;line-height:1.6;">Choose a plan to keep the daily practice going. '
        f"Everything {html.escape(who)} has done so far stays saved.</p>"
        f"{_button(url, 'See plans')}"
        f'<p style="margin:0 0 14px 0;font-size:13px;line-height:1.6;color:{_MUTED};">Something not working well for you? '
        f"Reply to this email and tell us. We read every message.</p>"
    )
    return subject, text, _layout(f"{who}'s free trial ends {when}.", "Your free trial is ending soon", inner)
