import asyncio
import io
import json
import re

import httpx
import pytest
from docx import Document
from fastapi import HTTPException

from app.api.routes_analysis import TYPES, attempts, limit
from app.core import config
from app.services.resume_parser import extract_skills
from app.storage.data_models import CATEGORIES
from main import app

DOCX = next(key for key in TYPES if "wordprocessingml" in key)
URL = "/api/v1/analyze"


def document():
    output = io.BytesIO()
    doc = Document()
    doc.add_paragraph("test@example.com JavaScript")
    doc.add_paragraph("Experience in Python test@example.com")
    doc.add_paragraph("Education at Example University")
    doc.save(output)
    return output.getvalue()


@pytest.fixture
def service(monkeypatch):
    attempts.clear()
    monkeypatch.setattr(config, "AI_KEY", "synthetic-key")
    calls = []

    def handler(req):
        assert req.url.host == "generativelanguage.googleapis.com"
        assert req.headers["x-goog-api-key"] == "synthetic-key"
        assert b"test@example.com" not in req.content
        calls.append(req)
        output = {
            "category_scores": dict.fromkeys(CATEGORIES, 80),
            "feedback": "Good",
            "suggestions": ["Add dates"],
        }
        return httpx.Response(
            200,
            json={
                "candidates": [{"content": {"parts": [{"text": json.dumps(output)}]}}]
            },
        )

    real = httpx.AsyncClient
    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **kw: real(transport=httpx.MockTransport(handler), **kw),
    )

    def call(path=URL, body=None, media=DOCX, **headers):
        async def run():
            async with real(
                transport=httpx.ASGITransport(app=app), base_url="http://test"
            ) as client:
                return await client.request(
                    "GET" if body is None else "POST",
                    path,
                    content=body,
                    headers={"Content-Type": media, **headers},
                )

        return asyncio.run(run())

    return call, calls


def test_pages(service):
    call, calls = service
    for path in ("/", "/upload.html", "/results.html", "/batch.html", "/health"):
        assert call(path).status_code == 200
    assets = re.findall(r'"/assets/([^"]+)"', call("/").text)
    for suffix in (".js", ".css"):
        asset = next(name for name in assets if name.endswith(suffix))
        assert call("/assets/" + asset).status_code == 200
    for path in ("/.env", "/api/v1/config", "/api/v1/resumes", "/api/v1/stats"):
        assert call(path).status_code == 404
    assert not calls


def test_analysis(service, tmp_path, monkeypatch):
    monkeypatch.chdir(tmp_path)
    call, calls = service
    assert extract_skills("Email JavaScript") == ["JavaScript"]
    response = call(body=document())
    assert response.status_code == 200
    assert response.headers["Cache-Control"] == "private, no-store"
    assert "extracted_text" not in response.text
    assert "test@example.com" not in response.text
    data = response.json()
    assert data["skills"] == ["Python", "JavaScript"]
    assert data["experience"] == ["Experience in Python [redacted]"]
    assert data["education"] == ["Education at Example University"]
    assert 0 <= data["overall_score"] <= 100
    assert len(calls) == 1
    assert not list(tmp_path.iterdir())


def test_rejections(service, monkeypatch):
    call, calls = service
    assert call(body=b"bad", media="text/plain").status_code == 415
    for media in TYPES:
        assert call(body=b"bad", media=media).status_code == 422
    assert call(body=b"x" * (config.MAX_BYTES + 1)).status_code == 413
    assert call(body=b"x", **{"Sec-Fetch-Site": "cross-site"}).status_code == 403
    monkeypatch.setattr(config, "AI_KEY", "")
    assert call(body=document()).status_code == 503
    assert not calls


def test_limit(service):
    for _ in range(60):
        limit("test-client")
    with pytest.raises(HTTPException) as error:
        limit("test-client")
    assert error.value.status_code == 429
    limit("different-client")
    attempts.clear()
