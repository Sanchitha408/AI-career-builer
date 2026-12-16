from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import catalog, config
from ..ai_service import AIServiceError
from ..auth import get_current_user
from ..database import get_db
from ..interview_service import DISCLAIMER, evaluate_session, generate_questions
from ..models import InterviewSession, User
from ..schemas import InterviewStartIn, InterviewSubmitIn

router = APIRouter(prefix="/api/interviews", tags=["interviews"])


def _summary(row: InterviewSession) -> dict:
    role = catalog.resolve_role(row.role)
    return {
        "id": row.id,
        "role": row.role,
        "role_title": role["title"] if role else row.role,
        "difficulty": row.difficulty,
        "score": row.score,
        "status": row.status,
        "created_at": row.created_at.isoformat(),
        "question_count": len(row.questions or []),
        "summary": (row.feedback or {}).get("summary", ""),
    }


@router.post("/start")
def start(
    payload: InterviewStartIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    role = catalog.resolve_role(payload.role)
    if role is None:
        raise HTTPException(status_code=404, detail="Unknown role. Choose a role from Career Explorer.")
    try:
        questions = generate_questions(role["slug"], payload.difficulty)
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    row = InterviewSession(
        user_id=user.id,
        role=role["slug"],
        difficulty=payload.difficulty,
        questions=questions,
        answers=[],
        feedback={},
        score=0,
        status="in_progress",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "role": role["slug"],
        "role_title": role["title"],
        "difficulty": payload.difficulty,
        "questions": questions,
        "status": row.status,
        "disclaimer": "Questions are practice material, not a real interview.",
        "demo": config.DEMO_MODE and not config.AI_CONFIGURED,
        "provider": "live" if config.AI_CONFIGURED else "heuristic",
    }


@router.post("/{session_id}/submit")
def submit(
    session_id: int,
    payload: InterviewSubmitIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(InterviewSession)
        .filter(InterviewSession.id == session_id, InterviewSession.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    answers = [answer.model_dump() for answer in payload.answers]
    try:
        feedback = evaluate_session(row.questions or [], answers)
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    row.answers = answers
    row.feedback = feedback
    row.score = feedback["score"]
    row.status = "completed"
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "role": row.role,
        "difficulty": row.difficulty,
        "score": row.score,
        "feedback": feedback,
        "status": row.status,
        "disclaimer": feedback.get("disclaimer", DISCLAIMER),
        "demo": feedback.get("demo", config.DEMO_MODE),
    }


@router.get("")
def history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(InterviewSession)
        .filter(InterviewSession.user_id == user.id)
        .order_by(InterviewSession.id.desc())
        .limit(25)
        .all()
    )
    return {"items": [_summary(row) for row in rows], "total": len(rows)}


@router.get("/{session_id}")
def detail(
    session_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(InterviewSession)
        .filter(InterviewSession.id == session_id, InterviewSession.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    role = catalog.resolve_role(row.role)
    return {
        "id": row.id,
        "role": row.role,
        "role_title": role["title"] if role else row.role,
        "difficulty": row.difficulty,
        "questions": row.questions,
        "answers": row.answers,
        "feedback": row.feedback,
        "score": row.score,
        "status": row.status,
        "created_at": row.created_at.isoformat(),
        "disclaimer": DISCLAIMER,
    }


@router.delete("/{session_id}")
def delete(
    session_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = (
        db.query(InterviewSession)
        .filter(InterviewSession.id == session_id, InterviewSession.user_id == user.id)
        .delete()
    )
    db.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail="Interview session not found.")
    return {"message": "Interview session deleted."}
