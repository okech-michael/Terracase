"""Convert case status to PostgreSQL enum.

Revision ID: 20261201_0005
Revises: 20261201_0004
"""
from alembic import op

revision = "20261201_0005"
down_revision = "20261201_0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        DO $$
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'case_status') THEN
                CREATE TYPE case_status AS ENUM (
                    'open', 'assigned', 'investigation', 'adr', 'resolved', 'closed'
                );
            END IF;
        END $$;
        """
    )
    op.execute(
        """
        ALTER TABLE cases
        ALTER COLUMN status TYPE case_status
        USING (
            CASE
                WHEN status IN ('open', 'assigned', 'investigation', 'adr', 'resolved', 'closed')
                THEN status
                ELSE 'open'
            END
        )::case_status
        """
    )


def downgrade() -> None:
    op.execute("ALTER TABLE cases ALTER COLUMN status TYPE VARCHAR(30) USING status::text")
