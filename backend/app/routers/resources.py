from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.orm import Session

from .. import catalog, config
from ..auth import get_current_user
from ..database import get_db
from ..models import LearningResource, SavedResource, User
from ..schemas import SaveResourceIn
from ..utils import serialize_resource

router = APIRouter(prefix="/api/resources", tags=["resources"])


def _serialize_many(resources, saved_map):
    return [serialize_resource(r, saved_map.get(r.id)) for r in resources]


@router.get("")
def list_resources(
    q: str | None = Query(default=None),
    type: str | None = Query(default=None),
    difficulty: str | None = Query(default=None),
    domain: str | None = Query(default=None),
    free: str | None = Query(default=None),
    saved_only: bool = Query(default=False),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = db.query(LearningResource)
    if q:
        needle = f"%{q.strip()}%"
        query = query.filter(
            or_(
                LearningResource.title.ilike(needle),
                LearningResource.description.ilike(needle),
                LearningResource.provider.ilike(needle),
            )
        )
    if type:
        query = query.filter(LearningResource.type == type)
    if difficulty:
        query = query.filter(LearningResource.difficulty == difficulty)
    if domain:
        query = query.filter(LearningResource.domain == domain)
    if free in {"true", "false"}:
        query = query.filter(LearningResource.free.is_(free == "true"))

    resources = query.order_by(LearningResource.title.asc()).all()
    saved_rows = db.query(SavedResource).filter(SavedResource.user_id == user.id).all()
    saved_map = {row.resource_id: row for row in saved_rows}
    if saved_only:
        resources = [r for r in resources if r.id in saved_map]

    return {
        "items": _serialize_many(resources, saved_map),
        "total": len(resources),
        "saved_count": len(saved_rows),
        "demo": config.DEMO_MODE,
        "note": "Curated resources. Check the provider page for current content and pricing.",
    }


@router.get("/meta")
def meta(db: Session = Depends(get_db)):
    domains = [
        {"id": d["id"], "name": d["name"]}
        for d in catalog.DOMAINS
    ]
    return {
        "types": catalog.RESOURCE_TYPES,
        "difficulties": catalog.DIFFICULTIES,
        "domains": domains,
        "statuses": ["Not Started", "In Progress", "Completed"],
    }


@router.get("/saved")
def saved_resources(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    rows = (
        db.query(SavedResource)
        .filter(SavedResource.user_id == user.id)
        .order_by(SavedResource.updated_at.desc())
        .all()
    )
    resources = {
        r.id: r
        for r in db.query(LearningResource)
        .filter(LearningResource.id.in_([row.resource_id for row in rows] or [""]))
        .all()
    }
    items = []
    for row in rows:
        resource = resources.get(row.resource_id)
        if resource:
            items.append(serialize_resource(resource, row))
    return {"items": items, "total": len(items), "demo": config.DEMO_MODE}


@router.post("/{resource_id}/save")
def save_resource(
    resource_id: str,
    payload: SaveResourceIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resource = db.get(LearningResource, resource_id)
    if resource is None:
        raise HTTPException(status_code=404, detail="Learning resource not found.")
    row = (
        db.query(SavedResource)
        .filter(
            SavedResource.user_id == user.id,
            SavedResource.resource_id == resource_id,
        )
        .first()
    )
    if row is None:
        row = SavedResource(
            user_id=user.id,
            resource_id=resource_id,
            status=payload.status,
            notes=payload.notes,
        )
        db.add(row)
    else:
        row.status = payload.status
        row.notes = payload.notes
    db.commit()
    db.refresh(row)
    return {
        "message": "Resource saved.",
        "resource": serialize_resource(resource, row),
    }


@router.delete("/{resource_id}/save")
def unsave_resource(
    resource_id: str,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = (
        db.query(SavedResource)
        .filter(
            SavedResource.user_id == user.id,
            SavedResource.resource_id == resource_id,
        )
        .delete()
    )
    db.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail="Resource was not saved.")
    return {"message": "Removed from saved resources."}
