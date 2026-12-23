import asyncio
import io
import json
import re

import httpx
import pytest
from docx import Document
from fastapi import HTTPException

from app.api import routes_analysis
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
        assert json.loads(req.content)["generationConfig"]["maxOutputTokens"] == 2048
        calls.append(req)
        if b"temporarily-busy" in req.content and len(calls) == 1:
            return httpx.Response(503)
        if b"persistent-outage" in req.content:
            return httpx.Response(503)
        if b"access-denied" in req.content:
            return httpx.Response(403, text="private upstream detail")
        if b"partial-output" in req.content:
            return httpx.Response(
                200, json={"candidates": [{"finishReason": "MAX_TOKENS"}]}
            )
        if config.AI_KEY == "synthetic-key" and b"quota-test" in req.content:
            return httpx.Response(429)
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


def test_client_windows(service, monkeypatch):
    call, calls = service
    monkeypatch.setattr(config, "ON_VERCEL", False)
    now = 1000
    monkeypatch.setattr(routes_analysis, "monotonic", lambda: now)
    for _ in range(25):
        limit("127.0.0.1")
    result = call(body=document(), **{"x-vercel-forwarded-for": "192.0.2.2"})
    assert result.status_code == 429
    assert result.headers["retry-after"] == "600"
    assert not calls
    monkeypatch.setattr(config, "ON_VERCEL", True)
    assert (
        call(body=document(), **{"x-vercel-forwarded-for": "192.0.2.2"}).status_code
        == 200
    )
    now += 600
    for _ in range(5):
        limit("127.0.0.1")
    with pytest.raises(HTTPException) as error:
        limit("127.0.0.1")
    assert error.value.headers["Retry-After"] == "3000"
    now += 3000
    limit("127.0.0.1")


def test_global_limit(service, monkeypatch):
    now = 0
    monkeypatch.setattr(routes_analysis, "monotonic", lambda: now)
    for client in range(100):
        limit(str(client))
    with pytest.raises(HTTPException) as error:
        limit("another")
    assert error.value.status_code == 429
    assert error.value.headers["Retry-After"] == "3600"
    now = 3600
    limit("another")
    assert len(attempts) == 1


def test_file_limits(service, monkeypatch):
    call, calls = service
    doc = Document()
    doc.add_paragraph("x" * 15001)
    output = io.BytesIO()
    doc.save(output)
    assert call(body=output.getvalue()).status_code == 422

    class Page:
        def extract_text(self):
            return "Python"

    pages = [Page()] * 11
    monkeypatch.setattr(
        "app.services.resume_parser.PdfReader",
        lambda _: type("Reader", (), {"is_encrypted": False, "pages": pages}),
    )
    pdf = b"%PDF-synthetic"
    assert call(body=pdf, media="application/pdf").status_code == 422
    assert not calls
    pages.pop()
    assert call(body=pdf, media="application/pdf").status_code == 200


def test_gemini_quota(service):
    call, calls = service
    doc = Document()
    doc.add_paragraph("quota-test")
    output = io.BytesIO()
    doc.save(output)
    assert call(body=output.getvalue()).status_code == 429
    assert len(calls) == 1


@pytest.mark.parametrize(
    "scenario, expected, count, message",
    [
        ("temporarily-busy", 200, 2, "overall_score"),
        ("persistent-outage", 503, 2, "temporarily unavailable"),
        ("access-denied", 503, 1, "model access"),
        ("partial-output", 502, 1, "output limit"),
    ],
)
def test_provider_failures(service, scenario, expected, count, message, caplog):
    call, calls = service
    doc = Document()
    doc.add_paragraph(scenario)
    output = io.BytesIO()
    doc.save(output)
    response = call(body=output.getvalue())
    assert response.status_code == expected
    assert message in response.text
    assert len(calls) == count
    for sensitive in ("private upstream detail", "synthetic-key", scenario):
        assert sensitive not in response.text + caplog.text
