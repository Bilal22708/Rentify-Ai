"""add user roles and seed admin

Revision ID: 9f1c2a7b4e60
Revises: 4c3e6e373dd4
Create Date: 2026-11-23 18:30:00.000000

Default demo credentials: admin@rentify.ai / Admin@12345
Change the password after first login in any real deployment.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

import sqlalchemy as sa
from alembic import op

from app.core.security import hash_password

revision = "9f1c2a7b4e60"
down_revision = "4c3e6e373dd4"
branch_labels = None
depends_on = None

ADMIN_EMAIL = "admin@rentify.ai"
ADMIN_PASSWORD = "Admin@12345"


def upgrade() -> None:
    op.add_column("users", sa.Column("role", sa.String(length=20), nullable=False, server_default="USER"))
    op.create_index(op.f("ix_users_role"), "users", ["role"], unique=False)

    bind = op.get_bind()
    exists = bind.execute(sa.text("select id from users where email = :email"), {"email": ADMIN_EMAIL}).scalar()
    if exists is None:
        now = datetime.now(UTC)
        bind.execute(
            sa.text(
                "insert into users (id, email, password_hash, full_name, is_active, role, created_at, updated_at) "
                "values (:id, :email, :password_hash, :full_name, true, 'ADMIN', :created_at, :updated_at)"
            ),
            {
                "id": str(uuid.uuid4()),
                "email": ADMIN_EMAIL,
                "password_hash": hash_password(ADMIN_PASSWORD),
                "full_name": "Rentify Admin",
                "created_at": now,
                "updated_at": now,
            },
        )


def downgrade() -> None:
    bind = op.get_bind()
    bind.execute(sa.text("delete from users where email = :email"), {"email": ADMIN_EMAIL})
    op.drop_index(op.f("ix_users_role"), table_name="users")
    op.drop_column("users", "role")
