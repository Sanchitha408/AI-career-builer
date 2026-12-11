from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import catalog
from ..auth import get_current_user
from ..database import get_db
from ..models import User
from ..schemas import ProfileUpdateIn
from ..utils import ensure_profile, serialize_profile, serialize_user

router = APIRouter(prefix="/api/me", tags=["profile"])


@router.get("")
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = ensure_profile(user, db)
    return {"user": serialize_user(user), "profile": serialize_profile(profile)}


@router.patch("/profile")
def update_profile(
    payload: ProfileUpdateIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = ensure_profile(user, db)

    if payload.full_name is not None:
        name = payload.full_name.strip()
        if not name:
            raise HTTPException(status_code=422, detail="Full name cannot be empty.")
        user.full_name = name[:120]

    if payload.target_role is not None:
        target = payload.target_role.strip()
        if target:
            role = catalog.resolve_role(target)
            if role is None:
                raise HTTPException(status_code=422, detail="Unknown target role.")
            user.target_role = role["slug"]
        else:
            user.target_role = ""

    if payload.education is not None:
        profile.education = payload.education[:10]
    if payload.interests is not None:
        profile.interests = [str(i)[:80] for i in payload.interests][:20]
    if payload.skills is not None:
        seen = set()
        skills = []
        for skill in payload.skills:
            name = skill.name.strip()
            key = name.lower()
            if not name or key in seen:
                continue
            seen.add(key)
            skills.append({"name": name[:80], "level": max(0, min(3, skill.level))})
        profile.skills = skills[:40]
    if payload.projects is not None:
        profile.projects = payload.projects[:20]
    if payload.links is not None:
        profile.links = {
            str(k)[:40]: str(v)[:400] for k, v in payload.links.items() if str(v).strip()
        }
    if payload.resume_text is not None:
        profile.resume_text = payload.resume_text[:60_000]
    if payload.weekly_hours is not None:
        profile.weekly_hours = payload.weekly_hours

    db.commit()
    db.refresh(profile)
    db.refresh(user)
    return {
        "message": "Profile updated.",
        "user": serialize_user(user),
        "profile": serialize_profile(profile),
    }


@router.get("/export")
def export_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """User-scoped data export — supports privacy and account portability."""
    from ..models import Application, ChatMessage, InterviewSession, ResumeAnalysis, SavedResource

    profile = ensure_profile(user, db)
    applications = db.query(Application).filter(Application.user_id == user.id).all()
    saved = db.query(SavedResource).filter(SavedResource.user_id == user.id).all()
    interviews = db.query(InterviewSession).filter(InterviewSession.user_id == user.id).all()
    resumes = db.query(ResumeAnalysis).filter(ResumeAnalysis.user_id == user.id).all()
    chats = db.query(ChatMessage).filter(ChatMessage.user_id == user.id).all()
    return {
        "user": serialize_user(user),
        "profile": serialize_profile(profile),
        "applications": [
            {
                "internship_id": a.internship_id,
                "status": a.status,
                "notes": a.notes,
                "reminder_at": a.reminder_at,
            }
            for a in applications
        ],
        "saved_resources": [
            {"resource_id": s.resource_id, "status": s.status, "notes": s.notes} for s in saved
        ],
        "interviews": [
            {"role": i.role, "difficulty": i.difficulty, "score": i.score, "created_at": str(i.created_at)}
            for i in interviews
        ],
        "resumes": [
            {"target_role": r.target_role, "analysis": r.analysis, "created_at": str(r.created_at)}
            for r in resumes
        ],
        "chat_messages": [
            {"mode": c.mode, "role": c.role, "content": c.content} for c in chats
        ],
    }
