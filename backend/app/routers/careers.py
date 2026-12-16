from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import catalog, config
from ..auth import get_current_user
from ..database import get_db
from ..models import AssessmentResult, User
from ..schemas import AssessmentIn
from ..services import run_assessment
from ..utils import ensure_profile

router = APIRouter(prefix="/api/careers", tags=["careers"])


@router.get("/domains")
def list_domains():
    domains = []
    for domain in catalog.DOMAINS:
        roles = [r for r in catalog.ROLES if r["domain"] == domain["id"]]
        domains.append(
            {
                **domain,
                "role_count": len(roles),
                "roles": [
                    {"slug": r["slug"], "title": r["title"], "summary": r["summary"]}
                    for r in roles
                ],
            }
        )
    return {"domains": domains, "total_roles": len(catalog.ROLES), "demo": config.DEMO_MODE}


@router.get("/roles")
def list_roles(
    q: str | None = Query(default=None),
    domain: str | None = Query(default=None),
):
    roles = catalog.ROLES
    if domain:
        roles = [r for r in roles if r["domain"] == domain]
    if q:
        needle = q.strip().lower()
        roles = [
            r
            for r in roles
            if needle in r["title"].lower()
            or needle in r["summary"].lower()
            or needle in r["domain_name"].lower()
            or any(needle in s["name"].lower() for s in r["skills"])
        ]
    return {
        "roles": [catalog.role_card(r) for r in roles],
        "total": len(roles),
        "demo": config.DEMO_MODE,
        "note": "Curated career data; validate specifics with real job postings.",
    }


@router.get("/roles/{slug}")
def get_role(slug: str):
    role = catalog.ROLE_BY_SLUG.get(slug)
    if role is None:
        raise HTTPException(status_code=404, detail="Career role not found.")
    detail = catalog.role_detail(role)
    detail["related_detail"] = [
        catalog.role_card(catalog.ROLE_BY_SLUG[r])
        for r in role["related"]
        if r in catalog.ROLE_BY_SLUG
    ]
    detail["demo"] = config.DEMO_MODE
    return detail


@router.get("/assessment/questions")
def assessment_questions():
    return {
        "options": catalog.ASSESSMENT_OPTIONS,
        "note": (
            "There are no right answers. The result is a starting point for exploration, "
            "not a fixed prescription of what you should do."
        ),
        "demo": config.DEMO_MODE,
    }


@router.post("/assessment")
def submit_assessment(
    payload: AssessmentIn,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    answers = payload.model_dump()
    if not any(answers.values()):
        raise HTTPException(status_code=422, detail="Select at least one option to run the assessment.")
    result = run_assessment(answers)
    row = AssessmentResult(user_id=user.id, answers=answers, results=result)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"id": row.id, "created_at": row.created_at.isoformat(), **result}


@router.get("/assessment/history")
def assessment_history(
    user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    rows = (
        db.query(AssessmentResult)
        .filter(AssessmentResult.user_id == user.id)
        .order_by(AssessmentResult.id.desc())
        .limit(10)
        .all()
    )
    return {
        "items": [
            {
                "id": row.id,
                "created_at": row.created_at.isoformat(),
                "answers": row.answers,
                "recommendations": row.results.get("recommendations", []),
            }
            for row in rows
        ]
    }
