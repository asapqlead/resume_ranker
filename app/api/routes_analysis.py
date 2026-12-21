from collections import deque
from datetime import UTC, datetime
from time import monotonic

from fastapi import APIRouter, HTTPException, Request
from starlette.concurrency import run_in_threadpool

from app.core import config
from app.services.ai_analyzer import analyze_resume, redact_contacts
from app.services.resume_parser import parse_resume
from app.services.scoring_engine import scoring_engine

router = APIRouter()
TYPES = {
    "application/pdf": "resume.pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "resume.docx",
}
# A bounded, per-process backstop. Use edge limits for a public deployment.
attempts: deque[tuple[float, str]] = deque()


def limit(client: str):
    now = monotonic()
    while attempts and attempts[0][0] <= now - 3600:
        attempts.popleft()
    if len(attempts) >= 300 or sum(ip == client for _, ip in attempts) >= 60:
        raise HTTPException(429, "Hourly analysis limit reached. Try again later.")
    attempts.append((now, client))


@router.post("/analyze")
async def analyze(request: Request):
    media = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if media not in TYPES:
        raise HTTPException(415, "Choose a PDF or DOCX file.")
    if request.headers.get("sec-fetch-site") == "cross-site":
        raise HTTPException(403, "Cross-site uploads are disabled.")
    if not config.AI_KEY:
        raise HTTPException(503, "Gemini is not configured.")
    limit(request.client.host if request.client else "unknown")
    # Raw request bodies avoid multipart file spooling to temporary disk.
    content = bytearray()
    async for chunk in request.stream():
        if len(content) + len(chunk) > config.MAX_BYTES:
            raise HTTPException(413, "Choose a file up to 4 MiB.")
        content.extend(chunk)
    parsed = await run_in_threadpool(parse_resume, bytes(content), TYPES[media])
    del content
    assessment = await analyze_resume(parsed["extracted_text"])
    result = scoring_engine.score_resume(parsed, assessment)
    # Only send selected structured fields back. Exclude full text and contacts.
    return {
        "overall_score": result["overall_score"],
        "category_scores": result["category_scores"],
        "skills": parsed["skills"],
        "experience": [
            redact_contacts(line)[:300] for line in parsed["experience"][:10]
        ],
        "education": [redact_contacts(line)[:300] for line in parsed["education"][:10]],
        "feedback": assessment.feedback,
        "suggestions": assessment.suggestions,
        "model": config.MODEL,
        "analysis_date": datetime.now(UTC).isoformat(),
    }
