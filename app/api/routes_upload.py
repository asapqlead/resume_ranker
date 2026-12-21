from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Body, Depends, HTTPException

from app.core.security import current_user
from app.storage.data_models import Upload

router = APIRouter()


@router.post("/upload", status_code=201)
async def reserve(
    files: Annotated[list[Upload], Body(min_length=1, max_length=20)],
    batch: bool = False,
    db=Depends(current_user),
):
    if len(files) > 1 and not batch:
        raise HTTPException(400, "Use batch mode for multiple files.")
    await db.limit("upload")
    batch_id = str(uuid4()) if batch else None
    records = [
        dict(file.model_dump(), id=str(uuid4()), batch_id=batch_id) for file in files
    ]
    await db.rows("POST", records)
    return {
        "batch_id": batch_id,
        "uploads": [{"id": r["id"], "path": db.path(r)} for r in records],
    }


@router.post("/resumes/{resume_id}/confirm")
async def confirm(resume_id: UUID, db=Depends(current_user)):
    item = await db.get(resume_id)
    if item["status"] == "uploading":
        await db.download(item)
        item = await db.change(item, status="ready")
    return {"id": resume_id, "status": item["status"]}
