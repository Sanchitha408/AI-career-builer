from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import catalog
from ..auth import get_current_user
from ..database import get_db
from ..models import User
from ..schemas import SimulatorIn
from ..services import simulate, skill_gap
from ..utils import ensure_profile, skill_map

router = APIRouter(tags=["career-tools"])


@router.post("/api/simulator")
def simulate_path(
    payload: SimulatorIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    role = catalog.resolve_role(payload.target_role)
    if role is None:
        raise HTTPException(status_code=404, detail="Unknown target role.")
    profile = ensure_profile(user, db)
    levels = (
        skill_map([s.model_dump() for s in payload.current_skills])
        if payload.current_skills
        else skill_map(profile.skills)
    )
    result = simulate(role, payload.weekly_hours, levels)
    result["role"] = role["slug"]
    return result


@router.get("/api/skill-gap")
def get_skill_gap(
    role: str | None = Query(default=None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = (
        catalog.resolve_role(role)
        or catalog.resolve_role(user.target_role)
        or catalog.resolve_role(user.starting_role)
    )
    if target is None:
        raise HTTPException(
            status_code=400,
            detail="Choose a target role to analyse your skill gap.",
        )
    profile = ensure_profile(user, db)
    result = skill_gap(target, skill_map(profile.skills))
    result["role"] = target["slug"]
    result["summary"] = target["summary"]
    result["prerequisites"] = target["prerequisites"]
    result["related"] = target["related_titles"]
    return result
