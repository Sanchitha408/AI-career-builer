from datetime import date, datetime
from typing import Any

from .models import Internship, LearningResource, Profile, User


def today() -> date:
    return date.today()


def today_iso() -> str:
    return today().isoformat()


def parse_iso_date(value: Any) -> date | None:
    if not value:
        return None
    try:
        return date.fromisoformat(str(value)[:10])
    except ValueError:
        return None


def days_left(deadline: Any) -> int | None:
    parsed = parse_iso_date(deadline)
    if parsed is None:
        return None
    return (parsed - today()).days


def internship_state(item: Internship) -> str:
    """expired | closed | active. Missing deadlines stay active but flagged."""
    if (item.status or "open") != "open":
        return "closed"
    parsed = parse_iso_date(item.deadline)
    if parsed is not None and parsed < today():
        return "expired"
    return "active"


def serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.full_name,
        "is_verified": user.is_verified,
        "is_admin": user.is_admin,
        "starting_role": user.starting_role,
        "target_role": user.target_role,
        "onboarding_complete": user.onboarding_complete,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


def ensure_profile(user: User, db) -> Profile:
    profile = db.query(Profile).filter(Profile.user_id == user.id).first()
    if profile is None:
        profile = Profile(
            user_id=user.id,
            education=[],
            interests=[],
            skills=[],
            projects=[],
            links={},
            resume_text="",
            weekly_hours=8,
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


def serialize_profile(profile: Profile | None) -> dict:
    if profile is None:
        return {
            "education": [],
            "interests": [],
            "skills": [],
            "projects": [],
            "links": {},
            "resume_text": "",
            "weekly_hours": 8,
            "updated_at": None,
        }
    return {
        "education": profile.education or [],
        "interests": profile.interests or [],
        "skills": profile.skills or [],
        "projects": profile.projects or [],
        "links": profile.links or {},
        "resume_text": profile.resume_text or "",
        "weekly_hours": profile.weekly_hours,
        "updated_at": profile.updated_at.isoformat() if profile.updated_at else None,
    }


def skill_map(skills: list[dict] | None) -> dict[str, int]:
    result: dict[str, int] = {}
    for skill in skills or []:
        if not isinstance(skill, dict):
            continue
        name = str(skill.get("name", "")).strip()
        if not name:
            continue
        try:
            level = int(skill.get("level", 1))
        except (TypeError, ValueError):
            level = 1
        result[name.lower()] = max(0, min(3, level))
    return result


def serialize_internship(item: Internship, user_skills: dict[str, int] | None = None) -> dict:
    state = internship_state(item)
    days = days_left(item.deadline)
    required = [str(s) for s in (item.skills or [])]
    matched: list[str] = []
    missing: list[str] = []
    if user_skills is not None:
        for skill in required:
            if user_skills.get(skill.lower(), 0) >= 2:
                matched.append(skill)
            else:
                missing.append(skill)
        total = len(required) or 1
        partial = sum(
            min(3, user_skills.get(s.lower(), 0)) / 3 for s in required
        )
        match = round((partial / total) * 100)
    else:
        match = 0
    warnings: list[str] = []
    if not item.deadline:
        warnings.append("No deadline listed by the source — confirm on the employer site.")
    if state == "expired":
        warnings.append("This listing has passed its deadline and is hidden from active results.")
    if state == "closed":
        warnings.append("This role is marked as closed by the source.")
    if not item.verified:
        warnings.append("Listing not yet verified by an administrator.")
    return {
        "id": item.id,
        "title": item.title,
        "company": item.company,
        "location": item.location,
        "remote": item.remote,
        "url": item.url,
        "source": item.source,
        "source_url": item.source_url,
        "description": item.description,
        "skills": required,
        "domain": item.domain,
        "posted_at": item.posted_at,
        "deadline": item.deadline,
        "days_left": days,
        "last_verified": item.last_verified,
        "verified": item.verified,
        "demo": item.demo,
        "status": state,
        "match_percent": match,
        "matched_skills": matched,
        "missing_skills": missing,
        "warnings": warnings,
    }


def serialize_resource(resource: LearningResource, saved=None) -> dict:
    return {
        "id": resource.id,
        "title": resource.title,
        "url": resource.url,
        "type": resource.type,
        "difficulty": resource.difficulty,
        "domain": resource.domain,
        "skills": resource.skills or [],
        "free": resource.free,
        "provider": resource.provider,
        "description": resource.description,
        "last_verified": resource.last_verified,
        "verified": resource.verified,
        "demo": resource.demo,
        "saved": saved is not None,
        "save_status": saved.status if saved else None,
        "notes": saved.notes if saved else "",
    }


def dt_iso(value: datetime | None) -> str | None:
    return value.isoformat() if value else None
