"""
SQLAlchemy engine/session setup for local PostgreSQL.
Replaces the Supabase client used previously.
"""
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import sessionmaker, declarative_base
from app.core.config import settings

engine = create_engine(settings.DATABASE_URL, pool_pre_ping=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)
Base = declarative_base()


def get_session():
    """Use as a context manager: `with get_session() as session:`"""
    return SessionLocal()


_BILLING_COLUMNS = (
    ("subscription_plan", "VARCHAR"),
    ("subscription_expires_at", "TIMESTAMPTZ", "DATETIME"),
    ("razorpay_order_id", "VARCHAR"),
    ("razorpay_payment_id", "VARCHAR"),
    ("consent_at", "TIMESTAMPTZ", "DATETIME"),
    ("consent_version", "VARCHAR"),
    ("trial_reminder_sent_at", "TIMESTAMPTZ", "DATETIME"),
)


def ensure_billing_columns(target_engine=None) -> None:
    """Idempotently add Razorpay billing columns to existing `children` tables."""
    eng = target_engine or engine
    from app.core.models import ProcessedPayment
    ProcessedPayment.__table__.create(bind=eng, checkfirst=True)
    inspector = inspect(eng)
    if "children" not in inspector.get_table_names():
        return
    existing = {col["name"] for col in inspector.get_columns("children")}
    is_pg = eng.dialect.name == "postgresql"
    with eng.begin() as conn:
        for spec in _BILLING_COLUMNS:
            col_name = spec[0]
            if col_name in existing:
                continue
            col_type = spec[1] if (is_pg or len(spec) < 3) else spec[2]
            conn.execute(text(f"ALTER TABLE children ADD COLUMN {col_name} {col_type}"))
