from datetime import datetime, timedelta, timezone

from app.domain.common.clock import uid
from app.domain.goal.models import GoalDraft
from app.domain.wallet.models import Category, Kind, TransactionDraft

EXAMPLE_GOAL = GoalDraft("Мой первый велосипед", 250000, "bike")
EXAMPLE_ACTIVITY = "dream"


def example_transactions(at: datetime) -> list[tuple[TransactionDraft, datetime]]:
    today = at.astimezone(timezone(timedelta(hours=3))).date()
    entries: list[tuple[Kind, Category, int, int, str]] = [
        ("deposit", "save", 50000, 8, "Подарок на день рождения"),
        ("deposit", "spend", 35000, 6, "Карманные деньги"),
        ("deposit", "help", 20000, 5, "Оставил на добрые дела"),
        ("deposit", "save", 35000, 3, "Ещё один шаг к велосипеду"),
        ("withdraw", "spend", 10000, 2, "Набор цветных карандашей"),
        ("deposit", "save", 40000, 1, "Пополнение копилки"),
    ]
    return [
        (
            TransactionDraft(
                request_id=uid(),
                kind=kind,
                category=category,
                destination=None,
                amount=amount,
                occurred_on=today - timedelta(days=days),
                note=note,
            ),
            at - timedelta(days=days),
        )
        for kind, category, amount, days, note in entries
    ]
