"""Privileged requests must always be scoped to the verified account."""

from uuid import UUID

import httpx
from fastapi import HTTPException

from app.core import config


class Repository:
    def __init__(self, client: httpx.AsyncClient, owner: UUID):
        self.client = client
        self.owner = str(owner)
        self.headers = {"apikey": config.SECRET}

    async def limit(self, action):
        r = await self.client.post(
            "/rest/v1/rpc/recruit_use_quota",
            headers=self.headers,
            json={"account": self.owner, "operation": action},
        )
        r.raise_for_status()
        if not r.json():
            raise HTTPException(429, "Hourly limit reached. Try later.")

    async def rows(self, method="GET", values=None, **filters):
        params = {**filters, "owner_id": "eq." + self.owner}
        if method == "POST":
            params = {}
            values = [dict(item, owner_id=self.owner) for item in values]
        r = await self.client.request(
            method,
            "/rest/v1/recruit_resumes",
            params=params,
            headers={**self.headers, "Prefer": "return=representation"},
            json=values,
        )
        r.raise_for_status()
        return r.json()

    async def get(self, resume_id):
        rows = await self.rows(id=f"eq.{resume_id}")
        if not rows:
            raise HTTPException(404, "Resume not found.")
        return rows[0]

    async def change(self, item, **values):
        rows = await self.rows(
            "PATCH", values, id="eq." + item["id"], version="eq." + item["version"]
        )
        if not rows:
            raise HTTPException(409, "Resume changed. Refresh and try again.")
        return rows[0]

    def path(self, item):
        ext = "pdf" if item["filename"].lower().endswith(".pdf") else "docx"
        return f"{self.owner}/{UUID(item['id'])}.{ext}"

    async def download(self, item):
        path = f"/storage/v1/object/authenticated/{config.BUCKET}/{self.path(item)}"
        r = await self.client.get(path, headers=self.headers)
        if r.status_code in (400, 404):
            raise HTTPException(422, "File missing. Upload it again.")
        r.raise_for_status()
        if len(r.content) != item["file_size"] or len(r.content) > config.MAX_BYTES:
            raise HTTPException(422, "File size mismatch.")
        return r.content

    async def delete(self, item):
        item = await self.change(item, status="deleting", analysis=None)
        r = await self.client.request(
            "DELETE",
            f"/storage/v1/object/{config.BUCKET}",
            headers=self.headers,
            json={"prefixes": [self.path(item)]},
        )
        r.raise_for_status()
        await self.rows(
            "DELETE", id="eq." + item["id"], version="eq." + item["version"]
        )

    async def count(self, **filters):
        r = await self.client.head(
            "/rest/v1/recruit_resumes",
            params={"owner_id": "eq." + self.owner, "select": "id", **filters},
            headers={**self.headers, "Prefer": "count=exact"},
        )
        r.raise_for_status()
        return int(r.headers["content-range"].split("/")[-1])
