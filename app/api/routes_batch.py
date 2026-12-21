from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response

from app.core.security import current_user
from app.services.ranking_engine import export_csv, rank

router = APIRouter()


async def summary(batch_id, db):
    rows = await db.rows(batch_id=f"eq.{batch_id}", order="created_at.asc,id.asc")
    if not rows:
        raise HTTPException(404, "Batch not found.")
    result = rank(rows)
    failures = sum(row["status"] == "failed" for row in rows)
    completed = result["total_candidates"]
    status = (
        "pending"
        if completed + failures < len(rows)
        else ("failed" if not completed else "partial" if failures else "completed")
    )
    return dict(
        result,
        batch_id=batch_id,
        status=status,
        total_files=len(rows),
        failed_files=failures,
        items=[{k: r[k] for k in ("id", "filename", "status")} for r in rows],
    )


@router.get("/batch/ranked_results/{batch_id}")
async def ranked(batch_id: UUID, db=Depends(current_user)):
    return await summary(batch_id, db)


@router.get("/batch/{batch_id}/candidates")
async def candidates(
    batch_id: UUID,
    min_score: float = 0,
    max_score: float = 100,
    category: str | None = None,
    category_min_score: float = 0,
    limit: int = Query(20, ge=1, le=20),
    db=Depends(current_user),
):
    data = await summary(batch_id, db)
    matches = [
        c
        for c in data["ranked_candidates"]
        if min_score <= c["score"] <= max_score
        and (
            not category or c["category_scores"].get(category, -1) >= category_min_score
        )
    ]
    return {
        "batch_id": batch_id,
        "total_candidates": len(matches),
        "candidates": matches[:limit],
    }


@router.get("/batch/{batch_id}/statistics")
async def statistics(batch_id: UUID, db=Depends(current_user)):
    return {
        "batch_id": batch_id,
        "statistics": (await summary(batch_id, db))["summary_stats"],
    }


@router.get("/batch/{batch_id}/top_candidates")
async def top(
    batch_id: UUID, top_n: int = Query(10, ge=1, le=20), db=Depends(current_user)
):
    return {
        "batch_id": batch_id,
        "top_candidates": (await summary(batch_id, db))["ranked_candidates"][:top_n],
    }


@router.get("/batch/{batch_id}/download_csv")
async def csv_download(batch_id: UUID, db=Depends(current_user)):
    result = await summary(batch_id, db)
    return Response(
        export_csv(result["ranked_candidates"]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="batch-{batch_id}.csv"'},
    )


@router.delete("/batch/{batch_id}", status_code=204)
async def delete_batch(batch_id: UUID, db=Depends(current_user)):
    for item in await db.rows(batch_id=f"eq.{batch_id}"):
        await db.delete(item)
