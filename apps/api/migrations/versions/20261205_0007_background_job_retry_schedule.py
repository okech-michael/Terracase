"""Persist background-job retry schedule."""

from alembic import op
import sqlalchemy as sa

revision = "20261205_0007"
down_revision = "20261205_0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "background_jobs",
        sa.Column("next_attempt_at", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("background_jobs", "next_attempt_at")
