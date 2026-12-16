"""Resume parsing and analysis. Uses the configured AI provider when available
for extra review suggestions, with a deterministic heuristic baseline. Nothing
here fabricates experience. PDFs and DOCX files are parsed when readable."""
import io
import logging
import re

from pypdf import PdfReader
from docx import Document

from . import catalog, config
from .ai_service import AIServiceError, call_live_ai, parse_json_response

logger = logging.getLogger("skillbridge.resume")

STOPWORDS = {
    "about", "after", "also", "and", "are", "because", "been", "before", "being",
    "between", "both", "can", "could", "during", "each", "from", "have", "having",
    "into", "more", "most", "other", "over", "such", "than", "that", "their",
    "them", "then", "there", "these", "they", "this", "those", "through", "under",
    "until", "very", "was", "were", "what", "when", "where", "which", "while",
    "will", "with", "would", "your", "you", "our", "not", "for", "the", "able",
}
ACTION_VERBS = {
    "built", "led", "designed", "created", "improved", "reduced", "increased",
    "launched", "automated", "analysed", "analyzed", "delivered", "managed",
    "developed", "implemented", "optimised", "optimized", "researched", "tested",
    "shipped", "collaborated", "mentored", "documented", "migrated", "scaled",
}
SECTIONS = {
    "experience": ["experience", "employment", "work history", "internship", "professional"],
    "education": ["education", "university", "college", "bachelor", "master", "b.tech", "degree"],
    "skills": ["skills", "technologies", "technical skills", "tools"],
    "projects": ["project", "portfolio"],
    "summary": ["summary", "objective", "profile"],
}

DISCLAIMER = (
    "Scores are heuristic estimates based on text patterns, not hiring predictions. "
    "Suggestions only highlight clarity gaps — never invent qualifications, skills, "
    "or achievements you do not have."
)


def extract_text(filename: str, data: bytes) -> tuple[str, list[str]]:
    warnings: list[str] = []
    lower = (filename or "").lower()
    if lower.endswith(".pdf"):
        try:
            reader = PdfReader(io.BytesIO(data))
            pages = []
            for page in reader.pages:
                pages.append(page.extract_text() or "")
            text = "\n".join(pages).strip()
        except Exception as exc:
            raise ValueError(f"Could not read this PDF: {exc}")
        if not text:
            warnings.append(
                "No selectable text was found in this PDF. It may be a scan/image; "
                "paste the text instead so it can be analysed."
            )
        else:
            warnings.append(
                "PDF layout, tables, and multi-column designs can be parsed out of order — "
                "check the extracted text preview."
            )
        return text, warnings
    if lower.endswith(".docx"):
        try:
            document = Document(io.BytesIO(data))
            paragraphs = [p.text for p in document.paragraphs]
            for table in document.tables:
                for row in table.rows:
                    for cell in row.cells:
                        paragraphs.append(cell.text)
            text = "\n".join(part for part in paragraphs if part.strip()).strip()
        except Exception as exc:
            raise ValueError(f"Could not read this DOCX: {exc}")
        if not text:
            warnings.append("The DOCX file did not contain readable text.")
        return text, warnings
    if lower.endswith((".txt", ".md")):
        try:
            return data.decode("utf-8", errors="replace").strip(), warnings
        except Exception as exc:
            raise ValueError(f"Could not read this text file: {exc}")
    raise ValueError("Unsupported file type. Upload a PDF, DOCX, TXT, or paste your resume text.")


def _syllables(word: str) -> int:
    word = word.lower()
    groups = re.findall(r"[aeiouy]+", word)
    count = len(groups)
    if word.endswith("e") and count > 1:
        count -= 1
    return max(1, count)


def _readability(text: str) -> dict:
    sentences = [s for s in re.split(r"(?<=[.!?])\s+", text) if s.strip()]
    words = re.findall(r"[A-Za-z][A-Za-z'-]*", text)
    if not sentences or not words:
        return {
            "flesch_ease": 0,
            "grade_level": "Not enough text",
            "avg_sentence_words": 0,
            "word_count": len(words),
            "label": "Unreadable",
        }
    word_count = len(words)
    sentence_count = max(1, len(sentences))
    syllable_count = sum(_syllables(w) for w in words)
    ease = 206.835 - 1.015 * (word_count / sentence_count) - 84.6 * (syllable_count / word_count)
    ease = round(max(0, min(100, ease)), 1)
    if ease >= 70:
        label = "Easy to read"
    elif ease >= 55:
        label = "Fairly clear"
    elif ease >= 40:
        label = "Dense"
    else:
        label = "Hard to read"
    if ease >= 70:
        grade = "Grade 7–9"
    elif ease >= 55:
        grade = "Grade 10–12"
    elif ease >= 40:
        grade = "College"
    else:
        grade = "Postgraduate / dense"
    return {
        "flesch_ease": ease,
        "grade_level": grade,
        "avg_sentence_words": round(word_count / sentence_count, 1),
        "word_count": word_count,
        "label": label,
    }


def _jd_keywords(job_description: str) -> list[str]:
    if not job_description:
        return []
    tokens = re.findall(r"[A-Za-z][A-Za-z+#.]{2,}", job_description.lower())
    counts: dict[str, int] = {}
    for token in tokens:
        if token in STOPWORDS or len(token) < 4:
            continue
        counts[token] = counts.get(token, 0) + 1
    ranked = sorted(counts.items(), key=lambda item: (-item[1], item[0]))
    return [token for token, _ in ranked[:12]]


def _ai_resume_review(text: str, target_role: str, job_description: str, analysis: dict) -> dict:
    prompt = (
        f"Target role: {analysis.get('target_role') or target_role or 'not specified'}.\n"
        f"Job description: {(job_description or '')[:3000] or 'not provided'}.\n"
        f"Heuristic scores: {analysis.get('scores')}.\n\n"
        "Review the resume below and return strict JSON only: "
        '{"summary": "2-3 truthful sentences on strengths and gaps", '
        '"suggestions": ["up to 6 specific, actionable edits"]}. '
        "Never invent experience, skills, employers, or metrics. Only suggest truthful clarity improvements.\n\n"
        f"RESUME:\n{text[:12000]}"
    )
    raw = call_live_ai(
        "You are a careful resume reviewer. Return valid JSON only, no prose.",
        [{"role": "user", "content": prompt}],
        max_tokens=1000,
    )
    data = parse_json_response(raw)
    if not isinstance(data, dict):
        raise ValueError("AI provider returned an unexpected resume review payload.")
    suggestions = [str(item).strip() for item in (data.get("suggestions") or []) if str(item).strip()][:6]
    summary = str(data.get("summary") or "").strip()
    return {"summary": summary, "suggestions": suggestions}


def analyze_resume(text: str, target_role: str, job_description: str = "", parse_warnings=None) -> dict:
    parse_warnings = list(parse_warnings or [])
    text = (text or "").strip()
    lower = text.lower()
    role = catalog.resolve_role(target_role)
    role_skills = [s["name"] for s in role["skills"]] if role else []
    jd_keywords = _jd_keywords(job_description)
    keyword_targets = []
    for keyword in role_skills + jd_keywords:
        if keyword.lower() not in {k.lower() for k in keyword_targets}:
            keyword_targets.append(keyword)

    words = re.findall(r"[A-Za-z0-9+#./%-]+", text)
    bullet_lines = [
        line for line in text.splitlines() if re.match(r"^\s*[-•*·▪◦]", line)
    ]
    sentence_numbers = len(re.findall(r"\d+(?:\.\d+)?\s?(?:%|percent|x|k|hrs?|hours?|users?|customers?)|\$\s?\d", lower))
    email = re.search(r"[^@\s]+@[^@\s]+\.[^@\s]+", text)
    phone = re.search(r"(\+?\d[\d\s().-]{7,}\d)", text)
    links = re.findall(r"(https?://|www\.|linkedin\.com|github\.com)", lower)
    dates = re.findall(r"(19|20)\d{2}", text)

    found_sections = {}
    for key, needles in SECTIONS.items():
        found_sections[key] = any(needle in lower for needle in needles)
    contact_found = bool(email or phone)

    matched_keywords = [k for k in keyword_targets if k.lower() in lower]
    missing_keywords = [k for k in keyword_targets if k.lower() not in lower]
    coverage = round(len(matched_keywords) / len(keyword_targets) * 100) if keyword_targets else 0

    structure_checks = [
        found_sections["experience"] or found_sections["projects"],
        found_sections["education"],
        found_sections["skills"],
        found_sections["projects"],
        bool(found_sections["summary"]),
        contact_found,
        len(words) >= 120,
        len(bullet_lines) >= 5,
    ]
    structure_score = round(sum(1 for check in structure_checks if check) / len(structure_checks) * 100)
    keyword_score = coverage

    readability = _readability(text)
    ease = readability["flesch_ease"]
    readability_score = round(max(0, min(100, 100 - abs(ease - 60) * 1.8))) if words else 0

    verbs_used = sorted({w for w in re.findall(r"[A-Za-z]+", lower) if w in ACTION_VERBS})
    impact_score = 0
    impact_score += min(40, sentence_numbers * 12)
    impact_score += min(35, len(verbs_used) * 5)
    impact_score += min(25, len(bullet_lines) * 3)
    impact_score = min(100, impact_score)

    overall = round(
        keyword_score * 0.35
        + structure_score * 0.25
        + readability_score * 0.15
        + impact_score * 0.25
    )

    section_names = {
        "experience": "Experience",
        "education": "Education",
        "skills": "Skills",
        "projects": "Projects",
        "summary": "Summary",
    }
    missing_sections = [
        section_names[key] for key, present in found_sections.items() if not present
    ]

    warnings = list(parse_warnings)
    suggestions: list[str] = []

    if len(words) < 80:
        warnings.append("Very little text was found. Upload a complete resume or paste the full content.")
    if not contact_found:
        warnings.append("No email or phone number was detected in the text.")
        suggestions.append("Add a professional email and phone number near the top so recruiters can reach you.")
    if missing_sections:
        suggestions.append(
            "Consider adding clearly labelled sections for: " + ", ".join(missing_sections) + ". Only include sections that reflect real content."
        )
    if keyword_targets and missing_keywords:
        warnings.append(
            f"{len(missing_keywords)} of {len(keyword_targets)} target keywords were not found."
        )
        suggestions.append(
            "Where it is genuinely true, mention relevant tools from the target role: "
            + ", ".join(missing_keywords[:6])
            + ". Do not add skills you cannot demonstrate."
        )
    if sentence_numbers == 0:
        suggestions.append(
            "Describe outcomes with real, verifiable numbers where you have them (for example: time saved, users reached, grade achieved). Leave numbers out if you cannot verify them."
        )
    if len(bullet_lines) < 5:
        suggestions.append(
            "Use short bullet points for experience and project entries so the key actions and results are easy to scan."
        )
    if readability["avg_sentence_words"] > 26:
        suggestions.append("Shorten long sentences (aim for under ~22 words) to improve readability.")
    if not dates:
        suggestions.append("Add dates to education, projects, and experience so the timeline is clear.")
    if len(links) == 0:
        suggestions.append("If you have one, add a portfolio, GitHub, or LinkedIn link that is genuinely yours.")
    if overall >= 75:
        suggestions.append("Strong starting point — tailor the summary and top keywords to each role you apply for.")
    if not suggestions:
        suggestions.append("Keep the resume focused on evidence: what you did, how, and what changed as a result.")

    result = {
        "scores": {
            "overall": max(0, min(100, overall)),
            "keywords": keyword_score,
            "structure": structure_score,
            "readability": readability_score,
            "impact": impact_score,
        },
        "readability": readability,
        "keywords": {
            "target": keyword_targets,
            "matched": matched_keywords,
            "missing": missing_keywords,
            "coverage": coverage,
            "job_description_used": bool(job_description.strip()),
        },
        "sections": {
            "found": [section_names[k] for k, v in found_sections.items() if v],
            "missing": missing_sections,
            "contact_found": contact_found,
        },
        "stats": {
            "words": len(words),
            "bullets": len(bullet_lines),
            "action_verbs": verbs_used,
            "quantified_lines": sentence_numbers,
        },
        "warnings": warnings,
        "suggestions": suggestions[:8],
        "disclaimer": DISCLAIMER,
        "target_role": role["title"] if role else target_role,
        "demo": config.DEMO_MODE,
        "provider": "heuristic",
    }

    if config.AI_CONFIGURED:
        try:
            enhanced = _ai_resume_review(text, target_role, job_description, result)
            if enhanced.get("summary"):
                result["ai_summary"] = enhanced["summary"]
            if enhanced.get("suggestions"):
                merged = []
                for item in enhanced["suggestions"] + result["suggestions"]:
                    if item not in merged:
                        merged.append(item)
                result["suggestions"] = merged[:8]
            result["provider"] = "live"
            result["demo"] = False
            result["disclaimer"] = (
                "Scores are heuristic text-pattern estimates, while suggestions may include AI-assisted review. "
                "Not hiring predictions. Never add qualifications, skills, or achievements you do not have."
            )
        except Exception as exc:  # pragma: no cover - external provider
            if not config.DEMO_MODE:
                if isinstance(exc, AIServiceError):
                    raise
                raise AIServiceError(
                    "AI resume review failed. Check the AI provider configuration.", 502
                ) from exc
            logger.warning("AI resume review failed, using heuristic analysis only: %s", exc)

    return result


def export_report(analysis: dict, filename: str = "") -> str:
    scores = analysis.get("scores", {})
    lines = [
        "SkillBridge AI — Resume Review Report",
        "=====================================",
        f"Target role: {analysis.get('target_role', 'Not specified')}",
        f"Source file: {filename or 'Pasted text'}",
        "",
        "Scores (heuristic estimates)",
        f"- Overall: {scores.get('overall', 0)}/100",
        f"- Keywords: {scores.get('keywords', 0)}/100",
        f"- Structure: {scores.get('structure', 0)}/100",
        f"- Readability: {scores.get('readability', 0)}/100",
        f"- Impact signals: {scores.get('impact', 0)}/100",
        "",
        "Keyword coverage",
        f"- Matched: {', '.join(analysis.get('keywords', {}).get('matched', [])) or 'None'}",
        f"- Not found: {', '.join(analysis.get('keywords', {}).get('missing', [])) or 'None'}",
        "",
        "Warnings",
        *[f"- {w}" for w in analysis.get("warnings", [])],
        "",
        "Suggestions",
        *[f"- {s}" for s in analysis.get("suggestions", [])],
        "",
        "Readability",
        f"- Flesch reading ease: {analysis.get('readability', {}).get('flesch_ease', 0)} ({analysis.get('readability', {}).get('label', '')})",
        f"- Average sentence length: {analysis.get('readability', {}).get('avg_sentence_words', 0)} words",
        "",
        analysis.get("disclaimer", DISCLAIMER),
    ]
    return "\n".join(lines)
