"""Add authentication sessions and password reset tokens.

Revision ID: 20261201_0002
Revises: 20261201_0001
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20261201_0002"
down_revision = "20261201_0001"
branch_labels = None
depends_on = None


def upgrade() -> None:
    bind = op.get_bind()
    if bind.dialect.name == "postgresql":
        op.execute(
            """
            DO $$
            BEGIN
                IF EXISTS (
                    SELECT 1 FROM pg_enum
                    WHERE enumlabel = 'huduma_centre_staff'
                      AND enumtypid = 'role_name'::regtype
                ) THEN
                    ALTER TYPE role_name RENAME VALUE 'huduma_centre_staff' TO 'huduma_staff';
                END IF;
                IF EXISTS (
                    SELECT 1 FROM pg_enum
                    WHERE enumlabel = 'administrator'
                      AND enumtypid = 'role_name'::regtype
                ) THEN
                    ALTER TYPE role_name RENAME VALUE 'administrator' TO 'admin';
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM pg_enum
                    WHERE enumlabel = 'huduma_staff'
                      AND enumtypid = 'role_name'::regtype
                ) THEN
                    ALTER TYPE role_name ADD VALUE 'huduma_staff';
                END IF;
                IF NOT EXISTS (
                    SELECT 1 FROM pg_enum
                    WHERE enumlabel = 'admin'
                      AND enumtypid = 'role_name'::regtype
                ) THEN
                    ALTER TYPE role_name ADD VALUE 'admin';
                END IF;
            END $$;
            """
        )

    op.create_table(
        "auth_sessions",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("revoked_at", sa.DateTime(timezone=True)),
        sa.Column("replaced_by_hash", sa.String(64)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("token_hash"),
    )
    op.create_index("ix_auth_sessions_user_id", "auth_sessions", ["user_id"])
    op.create_index("ix_auth_sessions_token_hash", "auth_sessions", ["token_hash"], unique=True)

    op.create_table(
        "password_reset_tokens",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("user_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token_hash", sa.String(64), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("token_hash"),
    )
    op.create_index("ix_password_reset_tokens_user_id", "password_reset_tokens", ["user_id"])
    op.create_index("ix_password_reset_tokens_token_hash", "password_reset_tokens", ["token_hash"], unique=True)

    roles = [
        ("complainant", "Complainant"),
        ("huduma_staff", "Huduma Centre staff"),
        ("registry_officer", "Registry officer"),
        ("investigator", "Investigator"),
        ("adr_officer", "ADR officer"),
        ("admin", "Administrator"),
        ("advocate", "Advocate"),
    ]
    for name, description in roles:
        op.execute(
            sa.text(
                "INSERT INTO roles (id, name, description, created_at, updated_at) "
                "SELECT gen_random_uuid(), CAST(:name AS role_name), :description, now(), now() "
                "WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = CAST(:name AS role_name))"
            ).bindparams(name=name, description=description)
        )


def downgrade() -> None:
    op.drop_index("ix_password_reset_tokens_token_hash", table_name="password_reset_tokens")
    op.drop_index("ix_password_reset_tokens_user_id", table_name="password_reset_tokens")
    op.drop_table("password_reset_tokens")
    op.drop_index("ix_auth_sessions_token_hash", table_name="auth_sessions")
    op.drop_index("ix_auth_sessions_user_id", table_name="auth_sessions")
    op.drop_table("auth_sessions")
