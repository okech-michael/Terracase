"""Reconcile audit log columns on databases already marked at head.

Revision ID: 20261202_0007
Revises: 20261201_0006
"""
from alembic import op
import sqlalchemy as sa

revision = "20261202_0007"
down_revision = "20261201_0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    columns = {
        column["name"]
        for column in sa.inspect(bind).get_columns("audit_logs")
    }
    for name, column_type in (
        ("request_id", sa.String(100)),
        ("previous_values", sa.Text()),
        ("new_values", sa.Text()),
    ):
        if name not in columns:
            op.add_column("audit_logs", sa.Column(name, column_type, nullable=True))

    indexes = {
        index["name"]
        for index in sa.inspect(bind).get_indexes("audit_logs")
    }
    if "ix_audit_logs_request_id" not in indexes:
        op.create_index("ix_audit_logs_request_id", "audit_logs", ["request_id"])


def downgrade() -> None:
    pass
