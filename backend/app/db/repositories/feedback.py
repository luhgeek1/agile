from dataclasses import asdict

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.db.models import Feedback
from app.domain.common.clock import as_utc, uid
from app.domain.feedback.models import FeedbackDraft


class FeedbackRepository:
    def __init__(self, session: Session):
        self._session = session

    def add(self, family_id: str, draft: FeedbackDraft) -> str:
        feedback_id = uid()
        self._session.add(Feedback(id=feedback_id, family_id=family_id, **asdict(draft)))
        return feedback_id

    def list(self, family_id: str) -> list[dict]:
        rows = self._session.execute(
            select(Feedback.usefulness, Feedback.difficulty, Feedback.comment, Feedback.created_at)
            .where(Feedback.family_id == family_id)
            .order_by(Feedback.created_at.desc(), Feedback.id.desc())
        ).mappings()
        return [{**row, "created_at": as_utc(row["created_at"])} for row in rows]

    def clear(self, family_id: str) -> None:
        self._session.execute(delete(Feedback).where(Feedback.family_id == family_id))
