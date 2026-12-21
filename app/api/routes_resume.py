from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.core.security import current_user

router = APIRouter()


def present(item):
    return {
        "id": item["id"],
        "filename": item["filename"],
        "file_size": item["file_size"],
        "upload_date": item["created_at"],
        "batch_id": item["batch_id"],
        "status": item["status"],
        "is_analyzed": item["status"] == "completed",
        "analysis": item.get("analysis"),
    }


@router.get("/resumes")
async def resumes(offset: int = Query(0, ge=0), db=Depends(current_user)):
    rows = await db.rows(
        order="created_at.desc,id.asc",
        limit=50,
        offset=offset,
        select="id,filename,file_size,created_at,batch_id,status,score:analysis->overall_score",
    )
    return [dict(present(row), score=row.get("score")) for row in rows]


@router.get("/resumes/{resume_id}")
@router.get("/resumes/{resume_id}/details")
async def details(resume_id: UUID, db=Depends(current_user)):
    return present(await db.get(resume_id))


@router.delete("/resumes/{resume_id}", status_code=204)
async def delete(resume_id: UUID, db=Depends(current_user)):
    await db.delete(await db.get(resume_id))


@router.get("/stats")
async def stats(db=Depends(current_user)):
    total = await db.count()
    analyzed = await db.count(status="eq.completed")
    return {
        "total_resumes": total,
        "analyzed_resumes": analyzed,
        "analysis_rate": 100 * analyzed / total if total else 0,
    }
