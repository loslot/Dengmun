"""Create a moderator: python scripts/create_admin.py you@example.com [--role admin]"""
import argparse
import getpass
import sys

from sqlalchemy import select

from app.core.security import hash_password
from app.db.session import SessionLocal
from app.models import AdminUser

parser = argparse.ArgumentParser()
parser.add_argument("email")
parser.add_argument("--role", choices=["moderator", "admin"], default="admin")
args = parser.parse_args()

password = getpass.getpass("Password (12+ characters): ")
if len(password) < 12 or password != getpass.getpass("Repeat: "):
    sys.exit("Passwords must match and be at least 12 characters.")

with SessionLocal() as db:
    if db.scalar(select(AdminUser).where(AdminUser.email == args.email.lower())):
        sys.exit("That e-mail already exists.")
    db.add(AdminUser(email=args.email.lower(), password_hash=hash_password(password), role=args.role))
    db.commit()
print("Created.")
