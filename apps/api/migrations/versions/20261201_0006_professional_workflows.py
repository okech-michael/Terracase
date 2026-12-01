"""Add persistent records for professional ACC workflows.

Revision ID: 20261201_0006
Revises: 20261201_0005
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "20261201_0006"
down_revision = "20261201_0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "workflow_records",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("created_by_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("workflow_type", sa.String(50), nullable=False),
        sa.Column("case_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("cases.id")),
        sa.Column("case_reference", sa.String(50)),
        sa.Column("title", sa.String(255), nullable=False),
        sa.Column("details", sa.Text(), nullable=False),
        sa.Column("ai_draft", sa.Text()),
        sa.Column("scheduled_at", sa.DateTime(timezone=True)),
        sa.Column("attachment_key", sa.String(1024)),
        sa.Column("attachment_name", sa.String(255)),
        sa.Column("attachment_content_type", sa.String(127)),
        sa.Column("attachment_size", sa.Integer()),
        sa.Column("status", sa.String(30), nullable=False, server_default="pending_review"),
        sa.Column("review_note", sa.Text()),
        sa.Column("reviewed_by_id", postgresql.UUID(as_uuid=True), sa.ForeignKey("users.id")),
        sa.Column("reviewed_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_workflow_records_created_by_id", "workflow_records", ["created_by_id"])
    op.create_index("ix_workflow_records_workflow_type", "workflow_records", ["workflow_type"])
    op.create_index("ix_workflow_records_case_id", "workflow_records", ["case_id"])
    op.create_index("ix_workflow_records_case_reference", "workflow_records", ["case_reference"])


def downgrade() -> None:
    op.drop_table("workflow_records")
