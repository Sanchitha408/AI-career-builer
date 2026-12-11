from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import catalog
from ..auth import get_current_user
from ..database import get_db
from ..models import RoadmapProgress, User
from ..schemas import ProgressIn
from ..services import build_roadmap, get_roadmap_progress
from ..utils import ensure_profile

router = APIRouter(prefix="/api/roadmap", tags=["roadmap"])


def _resolve_target(role_value: str | None, user: User) -> dict:
    role = catalog.resolve_role(role_value) or catalog.resolve_role(user.target_role) or catalog.resolve_role(
        user.starting_role
    )
    if role is None:
        raise HTTPException(
            status_code=400,
            detail="Set a target role in your profile or choose a role to build a roadmap.",
        )
    return role


@router.get("")
def get_roadmap(
    role: str | None = Query(default=None),
    weekly_hours: int | None = Query(default=None, ge=1, le=60),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = _resolve_target(role, user)
    profile = ensure_profile(user, db)
    hours = weekly_hours or profile.weekly_hours or 8
    completed = get_roadmap_progress(db, user.id, target["slug"])
    roadmap = build_roadmap(target, hours, completed, (user.full_name or "").split(" ")[0])
    roadmap["source"] = "profile_target" if not role else "selected"
    return roadmap


@router.post("/progress")
def update_progress(
    payload: ProgressIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = catalog.resolve_role(payload.role)
    if target is None:
        raise HTTPException(status_code=404, detail="Unknown role.")
    row = (
        db.query(RoadmapProgress)
        .filter(
            RoadmapProgress.user_id == user.id,
            RoadmapProgress.roadmap_key == target["slug"],
            RoadmapProgress.item_key == payload.item_key,
        )
        .first()
    )
    if row is None:
        row = RoadmapProgress(
            user_id=user.id,
            roadmap_key=target["slug"],
            item_key=payload.item_key,
            completed=payload.completed,
        )
        db.add(row)
    else:
        row.completed = payload.completed
    db.commit()
    completed = get_roadmap_progress(db, user.id, target["slug"])
    profile = ensure_profile(user, db)
    roadmap = build_roadmap(target, profile.weekly_hours or 8, completed)
    return {
        "message": "Progress saved.",
        "completed_items": roadmap["completed_items"],
        "total_items": roadmap["total_items"],
        "progress_percent": roadmap["progress_percent"],
        "resume_item": roadmap["resume_item"],
    }


@router.post("/reset")
def reset_progress(
    role: str = Query(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = catalog.resolve_role(role)
    if target is None:
        raise HTTPException(status_code=404, detail="Unknown role.")
    db.query(RoadmapProgress).filter(
        RoadmapProgress.user_id == user.id,
        RoadmapProgress.roadmap_key == target["slug"],
    ).delete()
    db.commit()
    return {"message": f"Progress reset for {target['title']}."}
