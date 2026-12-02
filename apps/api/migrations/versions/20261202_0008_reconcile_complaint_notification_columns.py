"""Reconcile complaint and notification columns on databases marked at head.

Revision ID: 20261202_0008
Revises: 20261202_0007
"""
from alembic import op
import sqlalchemy as sa

revision = "20261202_0008"
down_revision = "20261202_0007"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    columns_by_table = {
        table: {column["name"] for column in sa.inspect(bind).get_columns(table)}
        for table in ("complaints", "notifications")
    }
    missing_columns = (
        (
            "complaints",
            "claimed_amount",
            sa.Numeric(14, 2),
            {"nullable": True},
        ),
        (
            "complaints",
            "claimed_currency",
            sa.String(3),
            {"server_default": "KES", "nullable": False},
        ),
        (
            "notifications",
            "delivery_status",
            sa.String(30),
            {"server_default": "delivered", "nullable": False},
        ),
        (
            "notifications",
            "delivery_attempts",
            sa.Integer(),
            {"server_default": "0", "nullable": False},
        ),
        (
            "notifications",
            "last_error",
            sa.String(500),
            {"nullable": True},
        ),
    )
    for table, name, column_type, options in missing_columns:
        if name not in columns_by_table[table]:
            op.add_column(table, sa.Column(name, column_type, **options))


def downgrade() -> None:
    pass
