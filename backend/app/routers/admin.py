import logging
import re
from datetime import date

import httpx
from fastapi import APIRouter, Body, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import catalog, config
from ..auth import require_admin
from ..database import get_db
from ..models import (
    Application,
    Internship,
    LearningResource,
    SyncLog,
    User,
    utcnow,
)
from ..schemas import AdminInternshipUpdate, ResourceIn, SyncIn
from ..utils import (
    internship_state,
    parse_iso_date,
    serialize_internship,
    serialize_resource,
    today_iso,
)

logger = logging.getLogger("skillbridge.admin")
router = APIRouter(prefix="/api/admin", tags=["admin"])

ALLOWED_RESOURCE_FIELDS = {
    "title",
    "url",
    "type",
    "difficulty",
    "domain",
    "skills",
    "free",
    "provider",
    "description",
    "verified",
}


@router.get("/summary")
def summary(_admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    internships = db.query(Internship).all()
    resources = db.query(LearningResource).all()
    states = [internship_state(i) for i in internships]
    return {
        "users": db.query(User).count(),
        "verified_users": db.query(User).filter(User.is_verified.is_(True)).count(),
        "internships": {
            "total": len(internships),
            "verified": sum(1 for i in internships if i.verified),
            "unverified": sum(1 for i in internships if not i.verified),
            "active": states.count("active"),
            "expired": states.count("expired"),
            "closed": states.count("closed"),
        },
        "resources": {
            "total": len(resources),
            "verified": sum(1 for r in resources if r.verified),
            "unverified": sum(1 for r in resources if not r.verified),
        },
        "applications": db.query(Application).count(),
        "latest_log": _log_payload(
            db.query(SyncLog).order_by(SyncLog.id.desc()).first()
        ),
        "integrations": {
            "internship_feed": (
                "live"
                if config.INTERNSHIP_API_CONFIGURED
                else ("demo" if config.DEMO_MODE else "not_configured")
            ),
            "email": (
                ("brevo" if config.BREVO_CONFIGURED else "smtp")
                if config.EMAIL_CONFIGURED
                else ("demo" if config.DEMO_MODE else "not_configured")
            ),
            "ai": (
                "live" if config.AI_CONFIGURED else ("demo" if config.DEMO_MODE else "not_configured")
            ),
        },
        "mode": "demo" if config.DEMO_MODE else "production",
        "demo": config.DEMO_MODE and not config.INTERNSHIP_API_CONFIGURED,
    }


def _log_payload(log: SyncLog | None) -> dict | None:
    if log is None:
        return None
    return {
        "id": log.id,
        "source": log.source,
        "status": log.status,
        "message": log.message,
        "items": log.items,
        "created_at": log.created_at.isoformat(),
    }


@router.get("/internships")
def admin_internships(
    include_expired: bool = Query(default=True),
    include_unverified: bool = Query(default=True),
    q: str | None = Query(default=None),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    items = db.query(Internship).all()
    if not include_unverified:
        items = [i for i in items if i.verified]
    if not include_expired:
        items = [i for i in items if internship_state(i) == "active"]
    if q:
        needle = q.lower()
        items = [
            i
            for i in items
            if needle in i.title.lower() or needle in i.company.lower() or needle in i.source.lower()
        ]
    items.sort(key=lambda i: (0 if not i.verified else 1, i.deadline or "9999-12-31"))
    return {
        "items": [serialize_internship(item) for item in items],
        "total": len(items),
        "demo": config.DEMO_MODE,
    }


@router.patch("/internships/{internship_id}")
def update_internship(
    internship_id: str,
    payload: AdminInternshipUpdate,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    item = db.get(Internship, internship_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Internship not found.")
    changes = payload.model_dump(exclude_unset=True)
    if "deadline" in changes:
        deadline = changes["deadline"]
        if deadline and parse_iso_date(deadline) is None:
            raise HTTPException(status_code=422, detail="Deadline must be YYYY-MM-DD.")
        item.deadline = deadline or None
    if "status" in changes and changes["status"]:
        item.status = changes["status"]
    if "url" in changes and changes["url"] is not None:
        if changes["url"] and not re.match(r"^https?://", changes["url"]):
            raise HTTPException(status_code=422, detail="URL must start with http:// or https://.")
        item.url = changes["url"]
    if "verified" in changes and changes["verified"] is not None:
        item.verified = changes["verified"]
        if changes["verified"]:
            item.last_verified = today_iso()
    if "last_verified" in changes and changes["last_verified"]:
        if parse_iso_date(changes["last_verified"]) is None:
            raise HTTPException(status_code=422, detail="last_verified must be YYYY-MM-DD.")
        item.last_verified = changes["last_verified"]
    db.commit()
    db.refresh(item)
    return {"message": "Listing updated.", "item": serialize_internship(item)}


@router.post("/internships/{internship_id}/verify")
def verify_internship(
    internship_id: str,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    item = db.get(Internship, internship_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Internship not found.")
    item.verified = True
    item.last_verified = today_iso()
    db.commit()
    db.refresh(item)
    return {"message": "Listing verified.", "item": serialize_internship(item)}


@router.post("/sync")
def sync(payload: SyncIn, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    if not config.INTERNSHIP_API_CONFIGURED and not config.DEMO_MODE:
        raise HTTPException(
            status_code=503,
            detail=(
                "Live internship feed is not configured. Set INTERNSHIP_API_URL "
                "(and INTERNSHIP_API_KEY if required) before syncing."
            ),
        )
    if config.INTERNSHIP_API_CONFIGURED:
        try:
            headers = {}
            if config.INTERNSHIP_API_KEY:
                headers["Authorization"] = f"Bearer {config.INTERNSHIP_API_KEY}"
            response = httpx.get(config.INTERNSHIP_API_URL, headers=headers, timeout=25)
            response.raise_for_status()
            data = response.json()
            raw_items = (
                data
                if isinstance(data, list)
                else data.get("results") or data.get("jobs") or data.get("data") or []
            )
            if not isinstance(raw_items, list):
                raise ValueError("Live feed did not return a list of listings.")
            created = updated = 0
            for raw in raw_items[:100]:
                if not isinstance(raw, dict):
                    continue
                title = str(raw.get("title") or raw.get("role") or "").strip()
                company = str(raw.get("company") or raw.get("employer") or "").strip()
                if not title or not company:
                    continue
                external_id = str(raw.get("id") or raw.get("slug") or f"{company}-{title}")
                iid = f"live-{re.sub(r'[^a-z0-9]+', '-', external_id.lower()).strip('-')[:60]}"
                skills = raw.get("skills") or []
                if isinstance(skills, str):
                    skills = [s.strip() for s in skills.split(",") if s.strip()]
                existing = db.get(Internship, iid)
                values = {
                    "title": title[:200],
                    "company": company[:160],
                    "location": str(raw.get("location") or "")[:160],
                    "remote": bool(raw.get("remote", False)),
                    "url": str(raw.get("url") or raw.get("apply_url") or ""),
                    "source": config.INTERNSHIP_API_URL[:120],
                    "source_url": config.INTERNSHIP_API_URL[:500],
                    "description": str(raw.get("description") or "")[:5000],
                    "skills": [str(s)[:80] for s in skills][:20],
                    "domain": str(raw.get("domain") or "")[:60],
                    "posted_at": str(raw.get("posted_at") or "")[:10],
                    "deadline": str(raw.get("deadline") or "")[:10] or None,
                    "last_verified": today_iso(),
                    "verified": True,
                    "demo": False,
                    "status": "open",
                }
                if existing:
                    for key, value in values.items():
                        setattr(existing, key, value)
                    updated += 1
                else:
                    db.add(Internship(id=iid, **values))
                    created += 1
            db.add(
                SyncLog(
                    source=payload.source,
                    status="success",
                    message=f"Live sync completed: {created} new, {updated} updated.",
                    items=created + updated,
                )
            )
            db.commit()
            return {
                "status": "success",
                "mode": "live",
                "created": created,
                "updated": updated,
                "message": f"Synced {created + updated} listings from the configured feed.",
            }
        except Exception as exc:
            logger.warning("Internship sync failed: %s", exc)
            db.add(
                SyncLog(
                    source=payload.source,
                    status="error",
                    message=f"Live sync failed: {exc}",
                    items=0,
                )
            )
            db.commit()
            raise HTTPException(status_code=502, detail=f"Live feed sync failed: {exc}")

    demo_items = db.query(Internship).filter(Internship.demo.is_(True)).all()
    verified_count = 0
    for item in demo_items:
        if item.verified:
            item.last_verified = today_iso()
            verified_count += 1
    db.add(
        SyncLog(
            source=payload.source or "demo",
            status="success",
            message=(
                "Demo refresh completed. No live feed is configured, so demo listings were "
                f"re-marked as verified ({verified_count} listings)."
            ),
            items=verified_count,
        )
    )
    db.commit()
    return {
        "status": "success",
        "mode": "demo",
        "updated": verified_count,
        "message": "Demo refresh complete. Configure INTERNSHIP_API_URL for a live permitted feed.",
        "demo": True,
    }


@router.get("/logs")
def logs(_admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    rows = db.query(SyncLog).order_by(SyncLog.id.desc()).limit(40).all()
    return {"items": [_log_payload(row) for row in rows], "total": len(rows)}


@router.post("/sources/{source_name}/verify")
def verify_source(
    source_name: str,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    items = db.query(Internship).filter(Internship.source == source_name).all()
    if not items:
        raise HTTPException(status_code=404, detail="No listings found for that source.")
    newly_verified = 0
    for item in items:
        if not item.verified:
            newly_verified += 1
        item.verified = True
        item.last_verified = today_iso()
    db.add(
        SyncLog(
            source=source_name,
            status="success",
            message=(
                f"Admin verified {len(items)} listings from this source "
                f"({newly_verified} newly verified)."
            ),
            items=len(items),
        )
    )
    db.commit()
    return {
        "message": f"Verified {len(items)} listings from {source_name}.",
        "source": source_name,
        "verified": len(items),
        "newly_verified": newly_verified,
    }


@router.get("/sources")
def sources(_admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    items = db.query(Internship).all()
    grouped: dict[str, dict] = {}
    for item in items:
        group = grouped.setdefault(
            item.source or "Unknown",
            {
                "source": item.source or "Unknown",
                "total": 0,
                "verified": 0,
                "unverified": 0,
                "active": 0,
                "expired": 0,
                "closed": 0,
                "last_verified": "",
            },
        )
        group["total"] += 1
        group["verified" if item.verified else "unverified"] += 1
        group[internship_state(item)] += 1
        if item.last_verified > group["last_verified"]:
            group["last_verified"] = item.last_verified
    return {
        "items": sorted(grouped.values(), key=lambda g: g["total"], reverse=True),
        "feed_configured": config.INTERNSHIP_API_CONFIGURED,
        "demo": config.DEMO_MODE and not config.INTERNSHIP_API_CONFIGURED,
    }


@router.get("/resources")
def admin_resources(
    include_unverified: bool = Query(default=True),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(LearningResource)
    if not include_unverified:
        query = query.filter(LearningResource.verified.is_(True))
    rows = query.order_by(LearningResource.domain, LearningResource.title).all()
    return {"items": [serialize_resource(row) for row in rows], "total": len(rows)}


@router.post("/resources")
def create_resource(
    payload: ResourceIn,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    resource_id = payload.id or re.sub(r"[^a-z0-9]+", "-", payload.title.lower()).strip("-")[:70]
    if db.get(LearningResource, resource_id):
        raise HTTPException(status_code=409, detail="A resource with this id already exists.")
    if not re.match(r"^https?://", payload.url):
        raise HTTPException(status_code=422, detail="Resource URL must start with http:// or https://.")
    row = LearningResource(
        id=resource_id,
        title=payload.title,
        url=payload.url,
        type=payload.type,
        difficulty=payload.difficulty,
        domain=payload.domain,
        skills=payload.skills,
        free=payload.free,
        provider=payload.provider,
        description=payload.description,
        last_verified=today_iso(),
        verified=payload.verified,
        demo=False,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"message": "Resource created.", "item": serialize_resource(row)}


@router.patch("/resources/{resource_id}")
def update_resource(
    resource_id: str,
    payload: dict = Body(...),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.get(LearningResource, resource_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Resource not found.")
    if "url" in payload:
        url = str(payload.get("url") or "")
        if not re.match(r"^https?://", url):
            raise HTTPException(status_code=422, detail="Resource URL must start with http:// or https://.")
    for key, value in payload.items():
        if key not in ALLOWED_RESOURCE_FIELDS:
            continue
        if key == "skills":
            row.skills = [str(s)[:80] for s in (value or [])][:20]
        elif key == "free":
            row.free = bool(value)
        elif key == "verified":
            row.verified = bool(value)
            if row.verified:
                row.last_verified = today_iso()
        else:
            setattr(row, key, str(value)[:2000] if isinstance(value, str) else value)
    db.commit()
    db.refresh(row)
    return {"message": "Resource updated.", "item": serialize_resource(row)}


@router.post("/resources/{resource_id}/verify")
def verify_resource(
    resource_id: str,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = db.get(LearningResource, resource_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Resource not found.")
    row.verified = True
    row.last_verified = today_iso()
    db.commit()
    db.refresh(row)
    return {"message": "Resource verified.", "item": serialize_resource(row)}
