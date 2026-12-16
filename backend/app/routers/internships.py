from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import config
from ..auth import get_current_user
from ..database import get_db
from ..models import Application, Internship, User
from ..schemas import ApplicationIn, ApplicationUpdateIn
from ..utils import (
    ensure_profile,
    internship_state,
    parse_iso_date,
    serialize_internship,
    skill_map,
    today_iso,
)

router = APIRouter(prefix="/api/internships", tags=["internships"])
apps_router = APIRouter(prefix="/api/applications", tags=["applications"])

STATUSES = ["Saved", "Applied", "Interview", "Rejected", "Selected"]


def _app_map(db: Session, user_id: int) -> dict[str, Application]:
    rows = db.query(Application).filter(Application.user_id == user_id).all()
    return {row.internship_id: row for row in rows}


def _app_payload(app: Application) -> dict:
    return {
        "id": app.id,
        "status": app.status,
        "notes": app.notes,
        "reminder_at": app.reminder_at,
        "created_at": app.created_at.isoformat(),
        "updated_at": app.updated_at.isoformat(),
    }


@router.get("")
def list_internships(
    q: str | None = Query(default=None),
    domain: str | None = Query(default=None),
    source: str | None = Query(default=None),
    include_inactive: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    profile = ensure_profile(user, db)
    levels = skill_map(profile.skills)
    apps = _app_map(db, user.id)

    base_query = db.query(Internship).filter(Internship.verified.is_(True))
    if not config.DEMO_MODE:
        base_query = base_query.filter(Internship.demo.is_(False))
    items = base_query.all()
    if domain:
        items = [i for i in items if i.domain == domain]
    if source:
        items = [i for i in items if i.source == source]
    if q:
        needle = q.strip().lower()
        items = [
            i
            for i in items
            if needle in i.title.lower()
            or needle in i.company.lower()
            or needle in i.description.lower()
            or any(needle in s.lower() for s in (i.skills or []))
        ]

    if not include_inactive:
        items = [i for i in items if internship_state(i) == "active"]

    serialized = []
    for item in items:
        data = serialize_internship(item, levels)
        app = apps.get(item.id)
        data["application"] = _app_payload(app) if app else None
        serialized.append(data)

    serialized.sort(
        key=lambda i: (
            0 if i["status"] == "active" else 1,
            -(i.get("match_percent") or 0),
            i.get("deadline") or "9999-12-31",
        )
    )
    source_query = db.query(Internship).filter(Internship.verified.is_(True))
    if not config.DEMO_MODE:
        source_query = source_query.filter(Internship.demo.is_(False))
    sources = sorted({i.source for i in source_query.all()})
    return {
        "items": serialized,
        "total": len(serialized),
        "sources": sources,
        "statuses": STATUSES,
        "generated_at": today_iso(),
        "expiry_policy": (
            "Active results hide listings past their deadline or marked closed. "
            "Expired and closed roles remain in history. Listings with no published deadline "
            "stay visible but are flagged for manual confirmation."
        ),
        "demo": config.DEMO_MODE,
        "note": (
            "Curated demo listings. Apply on the employer site."
            if config.DEMO_MODE
            else (
                "Live listings from the configured internship feed. Apply on the employer site."
                if config.INTERNSHIP_API_CONFIGURED
                else "No live internship feed is configured."
            )
        ),
    }


@router.get("/{internship_id}")
def get_internship(
    internship_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.get(Internship, internship_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Internship not found.")
    if not item.verified and not user.is_admin:
        raise HTTPException(status_code=404, detail="Internship not found.")
    if item.demo and not config.DEMO_MODE and not user.is_admin:
        raise HTTPException(status_code=404, detail="Internship not found.")
    profile = ensure_profile(user, db)
    data = serialize_internship(item, skill_map(profile.skills))
    app = (
        db.query(Application)
        .filter(Application.user_id == user.id, Application.internship_id == item.id)
        .first()
    )
    data["application"] = _app_payload(app) if app else None
    return data


@router.post("/{internship_id}/save")
def save_internship(
    internship_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.get(Internship, internship_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Internship not found.")
    state = internship_state(item)
    if state != "active":
        raise HTTPException(
            status_code=400,
            detail="This listing is expired or closed. It cannot be saved as an active opportunity.",
        )
    app = (
        db.query(Application)
        .filter(Application.user_id == user.id, Application.internship_id == internship_id)
        .first()
    )
    if app is None:
        app = Application(user_id=user.id, internship_id=internship_id, status="Saved")
        db.add(app)
        db.commit()
        db.refresh(app)
    return {"message": "Saved to your application tracker.", "application": _app_payload(app)}


@apps_router.get("")
def list_applications(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    profile = ensure_profile(user, db)
    levels = skill_map(profile.skills)
    rows = (
        db.query(Application)
        .filter(Application.user_id == user.id)
        .order_by(Application.updated_at.desc())
        .all()
    )
    internships = {
        item.id: item
        for item in db.query(Internship)
        .filter(Internship.id.in_([row.internship_id for row in rows] or [""]))
        .all()
    }
    items = []
    for row in rows:
        item = internships.get(row.internship_id)
        if item is None:
            continue
        data = serialize_internship(item, levels)
        items.append({**_app_payload(row), "internship": data})
    counts = {status: 0 for status in STATUSES}
    for row in rows:
        counts[row.status] = counts.get(row.status, 0) + 1
    return {
        "items": items,
        "total": len(items),
        "counts": counts,
        "statuses": STATUSES,
        "reminder_note": "Reminders are shown in your tracker. Enable calendar reminders yourself for critical deadlines.",
    }


@apps_router.post("")
def upsert_application(
    payload: ApplicationIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    item = db.get(Internship, payload.internship_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Internship not found.")
    if payload.reminder_at:
        if parse_iso_date(payload.reminder_at) is None:
            raise HTTPException(status_code=422, detail="Reminder must be a valid date (YYYY-MM-DD).")
    app = (
        db.query(Application)
        .filter(
            Application.user_id == user.id,
            Application.internship_id == payload.internship_id,
        )
        .first()
    )
    if app is None:
        app = Application(
            user_id=user.id,
            internship_id=payload.internship_id,
            status=payload.status,
            notes=payload.notes,
            reminder_at=payload.reminder_at,
        )
        db.add(app)
    else:
        app.status = payload.status
        app.notes = payload.notes
        app.reminder_at = payload.reminder_at
    db.commit()
    db.refresh(app)
    return {"message": "Application tracker updated.", "application": _app_payload(app)}


@apps_router.patch("/{application_id}")
def update_application(
    application_id: int,
    payload: ApplicationUpdateIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    app = (
        db.query(Application)
        .filter(Application.id == application_id, Application.user_id == user.id)
        .first()
    )
    if app is None:
        raise HTTPException(status_code=404, detail="Application not found.")
    changes = payload.model_dump(exclude_unset=True)
    if "reminder_at" in changes:
        reminder = changes["reminder_at"] or None
        if reminder and parse_iso_date(reminder) is None:
            raise HTTPException(status_code=422, detail="Reminder must be a valid date (YYYY-MM-DD).")
        app.reminder_at = reminder
    if "status" in changes and changes["status"]:
        app.status = changes["status"]
    if "notes" in changes and changes["notes"] is not None:
        app.notes = changes["notes"]
    db.commit()
    db.refresh(app)
    return {"message": "Application updated.", "application": _app_payload(app)}


@apps_router.delete("/{application_id}")
def delete_application(
    application_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = (
        db.query(Application)
        .filter(Application.id == application_id, Application.user_id == user.id)
        .delete()
    )
    db.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail="Application not found.")
    return {"message": "Application removed from your tracker."}
