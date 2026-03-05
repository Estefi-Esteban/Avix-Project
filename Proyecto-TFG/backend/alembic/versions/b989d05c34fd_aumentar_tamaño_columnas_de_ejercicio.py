"""Aumentar tamaño columnas de ejercicio

Revision ID: b989d05c34fd
Revises: 8e79fab1aadc
Create Date: 2025-05-23 10:25:25.762686

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'b989d05c34fd'
down_revision: Union[str, None] = '8e79fab1aadc'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    pass


def downgrade() -> None:
    """Downgrade schema."""
    pass
