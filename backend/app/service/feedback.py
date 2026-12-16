from app.db.uow import UnitOfWork
from app.domain.feedback.models import FeedbackDraft


class FeedbackService:
    def __init__(self, uow: UnitOfWork):
        self._uow = uow

    def submit(self, family_id: str, draft: FeedbackDraft) -> str:
        self._uow.families.lock(family_id)
        return self._uow.feedback.add(family_id, draft)

    def export(self, family_id: str) -> dict:
        return {
            "mode": "demo",
            "scope": "Только отзывы этой демо-сессии",
            "items": self._uow.feedback.list(family_id),
        }
