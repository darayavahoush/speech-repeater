"""razorpay billing columns on children

Revision ID: e9f4b2c18a7d
Revises: d8e2a1b73c5f
Create Date: 2026-12-15 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'e9f4b2c18a7d'
down_revision: Union[str, Sequence[str], None] = 'd8e2a1b73c5f'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('children', sa.Column('subscription_plan', sa.String(), nullable=True))
    op.add_column('children', sa.Column('subscription_expires_at', sa.DateTime(timezone=True), nullable=True))
    op.add_column('children', sa.Column('razorpay_order_id', sa.String(), nullable=True))
    op.add_column('children', sa.Column('razorpay_payment_id', sa.String(), nullable=True))


def downgrade() -> None:
    op.drop_column('children', 'razorpay_payment_id')
    op.drop_column('children', 'razorpay_order_id')
    op.drop_column('children', 'subscription_expires_at')
    op.drop_column('children', 'subscription_plan')
