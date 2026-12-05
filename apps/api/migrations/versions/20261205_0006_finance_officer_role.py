"""Add a dedicated finance officer role."""

from datetime import datetime, timezone
from uuid import uuid4

from alembic import context, op
import sqlalchemy as sa

revision = "20261205_0006"
down_revision = "1f35c8247942"
branch_labels = None
depends_on = None


def upgrade() -> None:
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE role_name ADD VALUE IF NOT EXISTS 'finance_officer'")

    if context.is_offline_mode():
        op.execute(
            "INSERT INTO roles (id, name, description, created_at, updated_at) "
            "VALUES (gen_random_uuid(), 'finance_officer'::role_name, "
            "'Finance Officer role', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) "
            "ON CONFLICT (name) DO NOTHING"
        )
        return

    bind = op.get_bind()
    existing = bind.execute(
        sa.text("SELECT 1 FROM roles WHERE name = :name"),
        {"name": "finance_officer"},
    ).first()
    if existing is None:
        now = datetime.now(timezone.utc)
        bind.execute(
            sa.text(
                "INSERT INTO roles (id, name, description, created_at, updated_at) "
                "VALUES (:id, :name, :description, :created_at, :updated_at)"
            ),
            {
                "id": str(uuid4()),
                "name": "finance_officer",
                "description": "Finance Officer role",
                "created_at": now,
                "updated_at": now,
            },
        )


def downgrade() -> None:
    # PostgreSQL enum values cannot be removed without rebuilding the type.
    pass
