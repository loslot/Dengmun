from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import ScamCategory

CATEGORIES = [
    ("ប្រាក់កម្ចីក្លែងក្លាយ", "Fake online loan"),
    ("អ្នកលក់ក្លែងក្លាយ", "Fake seller"),
    ("ការងារបោកប្រាស់", "Job scam"),
    ("ក្លែងធ្វើជាអ្នកដទៃ", "Impersonation"),
    ("ហៅត្រឡប់ទៅលេខមានតម្លៃខ្ពស់", "Call-back to premium number"),
    ("ឆ្នោត ឬស្នេហាបោកប្រាស់", "Lottery or romance scam"),
    ("ផ្សេងៗ", "Other"),
]


def seed_categories(db: Session) -> None:
    if db.scalar(select(func.count(ScamCategory.id))):
        return
    db.add_all(ScamCategory(name_km=km, name_en=en) for km, en in CATEGORIES)
    db.commit()
