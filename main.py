import os
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import RedirectResponse
from fastapi.staticfiles import StaticFiles

from app.api import routes_analysis
from app.core import config

app = FastAPI(title="SmartRecruit", version="3.0.0")


@app.middleware("http")
async def no_cache(request: Request, call_next):
    response = await call_next(request)
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "private, no-store"
    return response


@app.get("/health")
def health():
    return {"status": "ok", "ai_configured": bool(config.AI_KEY)}


app.include_router(routes_analysis.router, prefix="/api/v1")

public = Path(__file__).parent / "public"
if not os.getenv("VERCEL") and public.is_dir():
    app.mount("/", StaticFiles(directory=public, html=True), name="public")
elif os.getenv("VERCEL"):

    @app.get("/", include_in_schema=False)
    def home():
        return RedirectResponse("/index.html")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="127.0.0.1", port=8000)
