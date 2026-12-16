from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from ..ai_service import AIServiceError
from ..auth import get_current_user
from ..database import get_db
from ..models import ResumeAnalysis, User
from ..resume_service import DISCLAIMER, analyze_resume, export_report, extract_text

router = APIRouter(prefix="/api/resume", tags=["resume"])

MAX_BYTES = 5 * 1024 * 1024
ALLOWED_EXTENSIONS = (".pdf", ".docx", ".txt", ".md")


@router.post("/analyze")
async def analyze(
    file: UploadFile | None = File(default=None),
    text: str = Form(default=""),
    target_role: str = Form(default=""),
    job_description: str = Form(default=""),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    warnings: list[str] = []
    filename = ""
    resume_text = (text or "").strip()
    if file is not None and file.filename:
        filename = file.filename
        if not filename.lower().endswith(ALLOWED_EXTENSIONS):
            raise HTTPException(
                status_code=400,
                detail="Unsupported file type. Upload a PDF, DOCX, TXT, or paste your resume text.",
            )
        data = await file.read()
        if not data:
            raise HTTPException(status_code=400, detail="The uploaded file is empty.")
        if len(data) > MAX_BYTES:
            raise HTTPException(status_code=413, detail="File is too large. Maximum size is 5 MB.")
        try:
            parsed, warnings = extract_text(filename, data)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail=str(exc))
        if parsed:
            resume_text = parsed
    if not resume_text:
        raise HTTPException(
            status_code=400,
            detail="Provide resume text or upload a readable PDF/DOCX file.",
        )
    if len(resume_text) < 40:
        raise HTTPException(status_code=400, detail="The resume text is too short to analyse.")
    if len(resume_text) > 60_000:
        resume_text = resume_text[:60_000]
        warnings.append("Only the first 60,000 characters were analysed.")

    try:
        analysis = analyze_resume(resume_text, target_role, job_description, warnings)
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message)
    row = ResumeAnalysis(
        user_id=user.id,
        filename=filename[:255],
        target_role=analysis.get("target_role", target_role)[:120],
        analysis=analysis,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return {
        "id": row.id,
        "filename": row.filename,
        "created_at": row.created_at.isoformat(),
        "characters_analyzed": len(resume_text),
        "analysis": analysis,
    }


@router.get("")
def history(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.user_id == user.id)
        .order_by(ResumeAnalysis.id.desc())
        .limit(20)
        .all()
    )
    return {
        "items": [
            {
                "id": row.id,
                "filename": row.filename,
                "target_role": row.target_role,
                "created_at": row.created_at.isoformat(),
                "scores": row.analysis.get("scores", {}),
                "warnings_count": len(row.analysis.get("warnings", [])),
            }
            for row in rows
        ],
        "total": len(rows),
        "disclaimer": DISCLAIMER,
    }


@router.get("/{analysis_id}")
def get_analysis(
    analysis_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.id == analysis_id, ResumeAnalysis.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Resume analysis not found.")
    return {
        "id": row.id,
        "filename": row.filename,
        "target_role": row.target_role,
        "created_at": row.created_at.isoformat(),
        "analysis": row.analysis,
    }


@router.get("/{analysis_id}/export", response_class=PlainTextResponse)
def export_analysis(
    analysis_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    row = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.id == analysis_id, ResumeAnalysis.user_id == user.id)
        .first()
    )
    if row is None:
        raise HTTPException(status_code=404, detail="Resume analysis not found.")
    body = export_report(row.analysis, row.filename)
    return PlainTextResponse(
        body,
        headers={
            "Content-Disposition": f'attachment; filename="skillbridge-resume-report-{row.id}.txt"'
        },
    )


@router.delete("/{analysis_id}")
def delete_analysis(
    analysis_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    deleted = (
        db.query(ResumeAnalysis)
        .filter(ResumeAnalysis.id == analysis_id, ResumeAnalysis.user_id == user.id)
        .delete()
    )
    db.commit()
    if not deleted:
        raise HTTPException(status_code=404, detail="Resume analysis not found.")
    return {"message": "Analysis deleted."}
