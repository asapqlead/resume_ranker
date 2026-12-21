from uuid import UUID

import httpx
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core import config
from app.storage.repository import Repository

bearer = HTTPBearer()


async def current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer),
):
    if not config.configured():
        raise HTTPException(503, "Supabase is not configured.")
    async with httpx.AsyncClient(base_url=config.URL, timeout=15) as client:
        response = await client.get(
            "/auth/v1/user",
            headers={
                "apikey": config.PUBLIC_KEY,
                "Authorization": "Bearer " + credentials.credentials,
            },
        )
        if response.status_code in (400, 401, 403):
            raise HTTPException(401, "Sign in again.")
        response.raise_for_status()
        user = response.json()
        if user.get("is_anonymous") or not user.get("email_confirmed_at"):
            raise HTTPException(403, "A confirmed email account is required.")
        yield Repository(client, UUID(user["id"]))
