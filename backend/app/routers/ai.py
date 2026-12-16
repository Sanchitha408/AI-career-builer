from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import catalog, config
from ..ai_service import (
    AIServiceError,
    generate_copilot_reply,
    generate_mentor_reply,
    mentor_projects,
)
from ..auth import get_current_user
from ..database import get_db
from ..models import ChatMessage, User
from ..schemas import CopilotIn, MentorIn
from ..utils import ensure_profile

router = APIRouter(prefix="/api/ai", tags=["ai"])


def _history(db: Session, user_id: int, mode: str, limit: int = 60):
    rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.user_id == user_id, ChatMessage.mode == mode)
        .order_by(ChatMessage.id.asc())
        .limit(limit)
        .all()
    )
    return [
        {
            "id": row.id,
            "role": row.role,
            "content": row.content,
            "demo": row.demo,
            "created_at": row.created_at.isoformat(),
        }
        for row in rows
    ]


@router.post("/copilot")
def copilot(
    payload: CopilotIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = ensure_profile(user, db)
    role = catalog.resolve_role(user.target_role) or catalog.resolve_role(user.starting_role)
    try:
        result = generate_copilot_reply(payload.message, user, profile, role)
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    db.add(ChatMessage(user_id=user.id, mode="copilot", role="user", content=payload.message))
    db.add(
        ChatMessage(
            user_id=user.id,
            mode="copilot",
            role="assistant",
            content=result["reply"],
            demo=result["demo"],
        )
    )
    db.commit()
    return result


@router.get("/copilot/history")
def copilot_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"items": _history(db, user.id, "copilot")}


@router.delete("/copilot/history")
def clear_copilot_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(ChatMessage).filter(
        ChatMessage.user_id == user.id, ChatMessage.mode == "copilot"
    ).delete()
    db.commit()
    return {"message": "Copilot history cleared."}


@router.post("/mentor")
def mentor(
    payload: MentorIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = ensure_profile(user, db)
    try:
        result = generate_mentor_reply(
            payload.message, payload.career, payload.level, payload.project, user, profile
        )
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    if payload.message and result.get("reply"):
        db.add(ChatMessage(user_id=user.id, mode="mentor", role="user", content=payload.message))
        db.add(
            ChatMessage(
                user_id=user.id,
                mode="mentor",
                role="assistant",
                content=result["reply"],
                demo=result["demo"],
            )
        )
        db.commit()
    return result


@router.get("/mentor/history")
def mentor_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return {"items": _history(db, user.id, "mentor")}


@router.delete("/mentor/history")
def clear_mentor_history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.query(ChatMessage).filter(
        ChatMessage.user_id == user.id, ChatMessage.mode == "mentor"
    ).delete()
    db.commit()
    return {"message": "Mentor history cleared."}


@router.get("/mentor/projects")
def get_mentor_projects(
    career: str = Query(default=""),
    level: str = Query(default="beginner"),
    _user: User = Depends(get_current_user),
):
    return {
        "projects": mentor_projects(career, level),
        "demo": config.DEMO_MODE,
        "note": "Curated project ideas. Adapt scope and stack to what you can genuinely build.",
    }
