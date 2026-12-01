import asyncio
import getpass
import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import SessionFactory
from app.core.security import hash_password
from app.models.base import RoleName
from app.models.models import Role, User


async def bootstrap(name: str, email: str, password: str) -> None:
    async with SessionFactory() as db:
        existing = await db.scalar(select(User).where(User.email == email.strip().lower()))
        if existing:
            raise RuntimeError("A user with this email already exists")
        role = await db.scalar(select(Role).where(Role.name == RoleName.ADMIN))
        if not role:
            raise RuntimeError("Run database migrations before bootstrapping an administrator")
        db.add(User(
            id=uuid.uuid4(),
            email=email.strip().lower(),
            full_name=name.strip(),
            password_hash=hash_password(password),
            is_active=True,
            role_id=role.id,
        ))
        await db.commit()


if __name__ == "__main__":
    print("Create the first TerraCase administrator")
    administrator_name = input("Full name: ").strip()
    administrator_email = input("Email: ").strip()
    administrator_password = getpass.getpass("Password: ")
    confirmation = getpass.getpass("Confirm password: ")
    if administrator_password != confirmation:
        raise SystemExit("Passwords do not match")
    asyncio.run(bootstrap(administrator_name, administrator_email, administrator_password))
    print("Administrator created")
