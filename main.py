import os
from pathlib import Path

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app.api import routes_analysis, routes_batch, routes_resume, routes_upload
from app.core import config

app = FastAPI(title="SmartRecruit", version="2.0.0")


@app.middleware("http")
async def no_cache(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "private, no-store"
    return response


@app.exception_handler(httpx.HTTPError)
async def upstream_error(request, exc):
    return JSONResponse(
        {"detail": "Storage or account service unavailable."}, status_code=503
    )


@app.get("/health")
def health():
    return {
        "status": "ok",
        "supabase_configured": config.configured(),
        "ai_configured": bool(config.AI_KEY),
    }


@app.get("/api/v1/config")
def public_config():
    if not config.configured():
        raise HTTPException(
            503, "Set Supabase environment variables before signing in."
        )
    return {"url": config.URL, "key": config.PUBLIC_KEY}


for module in (routes_upload, routes_analysis, routes_resume, routes_batch):
    app.include_router(module.router, prefix="/api/v1")

# Vercel serves public at the CDN. The local server mirrors those paths.
if not os.getenv("VERCEL"):
    app.mount(
        "/",
        StaticFiles(directory=Path(__file__).parent / "public", html=True),
        name="public",
    )

else:

    @app.get("/", include_in_schema=False)
    def home():
        return RedirectResponse("/index.html")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000)
