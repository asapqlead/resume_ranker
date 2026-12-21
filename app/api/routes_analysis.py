from datetime import UTC, datetime, timedelta
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from starlette.concurrency import run_in_threadpool

from app.core import config
from app.core.security import current_user
from app.services.ai_analyzer import analyze_resume
from app.services.resume_parser import parse_resume
from app.services.scoring_engine import scoring_engine

router = APIRouter()


@router.post("/analyze/{resume_id}")
async def analyze(resume_id: UUID, db=Depends(current_user)):
    item = await db.get(resume_id)
    if item["status"] == "completed":
        return {"analysis": item["analysis"]}
    if item["status"] in ("deleting", "uploading"):
        raise HTTPException(409, "Upload not ready.")
    if item["status"] == "processing" and datetime.fromisoformat(
        item["updated_at"]
    ) > datetime.now(UTC) - timedelta(minutes=5):
        raise HTTPException(409, "Already processing. Try again in five minutes.")
    await db.limit("analyze")
    item = await db.change(item, status="processing")
    try:
        content = await db.download(item)
        parsed = await run_in_threadpool(parse_resume, content, item["filename"])
        assessment = await analyze_resume(parsed["extracted_text"])
        result = scoring_engine.score_resume(parsed, assessment)
        result.update(
            feedback=assessment.feedback,
            suggestions=assessment.suggestions,
            model=config.MODEL,
            analysis_date=datetime.now(UTC).isoformat(),
        )
    except Exception:
        await db.change(item, status="failed")
        raise
    await db.change(item, status="completed", analysis=result)
    return {"analysis": result}
