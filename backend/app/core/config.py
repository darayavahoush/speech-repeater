from pydantic_settings import BaseSettings
from typing import Optional

class Settings(BaseSettings):
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    DEBUG: bool = True
    WHISPER_MODEL: str = "medium"
    WHISPER_DEVICE: str = "cpu"
    WHISPER_COMPUTE_TYPE: str = "int8"
    DATABASE_URL: str = "postgresql://vaakify:vaakify@localhost:5432/vaakify"
    TARGET_RMS_MIN: float = 0.02
    TARGET_RMS_MAX: float = 0.15
    TARGET_RATE_MIN: float = 2.0
    TARGET_RATE_MAX: float = 3.5
    SCORE_PASS: int = 80
    SCORE_RETRY: int = 60
    SCORE_SIMPLIFY: int = 40
    SCORE_SUPPORT: int = 20
    MAX_ATTEMPTS: int = 3
    WEIGHTS: dict = {
        "autism":        {"phoneme": 0.65, "loudness": 0.10, "pitch": 0.10, "rate": 0.08, "voice_quality": 0.07},
        "articulation":  {"phoneme": 0.75, "loudness": 0.06, "pitch": 0.05, "rate": 0.07, "voice_quality": 0.07},
        "stuttering":    {"phoneme": 0.40, "loudness": 0.08, "pitch": 0.10, "rate": 0.30, "voice_quality": 0.12},
        "seizure_meds":  {"phoneme": 0.60, "loudness": 0.10, "pitch": 0.10, "rate": 0.12, "voice_quality": 0.08}
    }
    OLLAMA_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "phi3:mini"
    ESPEAK_VOICE: str = "en-in"
    ANTHROPIC_API_KEY: Optional[str] = None
    SUPABASE_URL: Optional[str] = None
    SUPABASE_SERVICE_ROLE_KEY: Optional[str] = None
    SUPABASE_ANON_KEY: Optional[str] = None
    GMAIL_ADDRESS: Optional[str] = None
    GMAIL_APP_PASSWORD: Optional[str] = None
    RESEND_API_KEY: Optional[str] = None
    MAIL_FROM: Optional[str] = None  # e.g. "Vaakify <hello@manaslearning.com>"; must be a domain verified with the mail provider
    MAIL_REPLY_TO: Optional[str] = None
    SITE_URL: Optional[str] = None
    ADMIN_PASSWORD: Optional[str] = None  # admin page is switched off while this is unset
    REQUIRE_EMAIL_VERIFICATION: bool = False  # flip to True once real SMTP works (e.g. on Azure)
    # Signup sends an SMS code and only creates the account once the number is confirmed.
    # Set to false (e.g. local dev without Twilio, or a Twilio outage) to fall back to
    # collecting the number unverified.
    REQUIRE_PHONE_VERIFICATION: bool = True
    GOOGLE_CLIENT_ID: Optional[str] = None  # OAuth web client ID, also used to verify the ID token
    TWILIO_ACCOUNT_SID: Optional[str] = None
    TWILIO_AUTH_TOKEN: Optional[str] = None
    TWILIO_VERIFY_SERVICE_SID: Optional[str] = None  # Twilio Verify service, handles SMS OTP send+check
    RAZORPAY_KEY_ID: Optional[str] = None
    RAZORPAY_KEY_SECRET: Optional[str] = None
    RAZORPAY_WEBHOOK_SECRET: Optional[str] = None

    class Config:
        env_file = ".env"

settings = Settings()
