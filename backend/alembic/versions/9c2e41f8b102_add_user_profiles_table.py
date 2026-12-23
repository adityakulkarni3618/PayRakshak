"""Add user_profiles table

Revision ID: 9c2e41f8b102
Revises: 5bad73a0c140
Create Date: 2026-12-23 13:15:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "9c2e41f8b102"
down_revision: Union[str, Sequence[str], None] = "5bad73a0c140"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Create user_profiles table if it does not already exist."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if not inspector.has_table("user_profiles"):
        op.create_table(
            "user_profiles",
            sa.Column("id", sa.String(length=36), nullable=False),
            sa.Column("user_id", sa.String(length=36), nullable=False),
            sa.Column("upi_vpa", sa.String(length=100), nullable=True),
            sa.Column("primary_bank", sa.String(length=80), nullable=True),
            sa.Column("preferred_psp", sa.String(length=40), nullable=True),
            sa.Column("preferred_language", sa.String(length=10), nullable=False, server_default="en"),
            sa.Column("masked_phone", sa.String(length=24), nullable=True),
            sa.Column("two_factor_enabled", sa.Boolean(), nullable=False, server_default=sa.false()),
            sa.Column("updated_at", sa.DateTime(timezone=True), nullable=True),
            sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
            sa.PrimaryKeyConstraint("id"),
            sa.UniqueConstraint("user_id"),
        )
        op.create_index("ix_user_profiles_user_id", "user_profiles", ["user_id"], unique=True)


def downgrade() -> None:
    """Drop user_profiles table."""
    bind = op.get_bind()
    inspector = sa.inspect(bind)
    if inspector.has_table("user_profiles"):
        op.drop_index("ix_user_profiles_user_id", table_name="user_profiles")
        op.drop_table("user_profiles")
