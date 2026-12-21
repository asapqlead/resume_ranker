import asyncio
import io
import json
import re
from datetime import UTC, datetime
from uuid import uuid4

import httpx
import pytest
from docx import Document
from fastapi import HTTPException

from app.core import config
from app.services.resume_parser import extract_skills, parse_resume
from app.storage.data_models import CATEGORIES
from main import app


def document():
    output = io.BytesIO()
    doc = Document()
    doc.add_paragraph("Email JavaScript")
    doc.save(output)
    return output.getvalue()


def test_parser():
    assert extract_skills("Email JavaScript") == ["JavaScript"]
    assert parse_resume(document(), "resume.docx")["skills"] == ["JavaScript"]
    for suffix in (".pdf", ".docx"):
        with pytest.raises(HTTPException):
            parse_resume(b"not a document", "bad" + suffix)


@pytest.fixture
def service(monkeypatch):
    monkeypatch.setattr(config, "URL", "https://test.supabase.co")
    monkeypatch.setattr(config, "PUBLIC_KEY", "sb_publishable_test")
    monkeypatch.setattr(config, "SECRET", "sb_secret_test")
    monkeypatch.setattr(config, "AI_KEY", "fake")
    accounts = {key: str(uuid4()) for key in ("one", "two")}
    state = {"rows": {}, "files": {}, "calls": 0}

    def handler(req):
        path = req.url.path
        data = json.loads(req.content or b"null")
        if path == "/auth/v1/user":
            key = req.headers["authorization"].split()[1]
            if key not in accounts:
                return httpx.Response(401)
            return httpx.Response(
                200, json={"id": accounts[key], "email_confirmed_at": "2026-01-01"}
            )
        if req.url.host == "generativelanguage.googleapis.com":
            state["calls"] += 1
            if state.get("offline"):
                return httpx.Response(503)
            output = {
                "category_scores": dict.fromkeys(CATEGORIES, 80),
                "feedback": "Good",
                "suggestions": [],
            }
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {"content": {"parts": [{"text": json.dumps(output)}]}}
                    ]
                },
            )
        assert req.headers["apikey"] == config.SECRET
        if path.startswith("/storage/"):
            if req.method == "DELETE":
                for key in data["prefixes"]:
                    state["files"].pop(key, None)
                return httpx.Response(200, json=[])
            key = path.split(config.BUCKET + "/")[1]
            if key not in state["files"]:
                return httpx.Response(404)
            return httpx.Response(200, content=state["files"][key])
        if path.endswith("recruit_use_quota"):
            return httpx.Response(200, json=True)
        assert path == "/rest/v1/recruit_resumes"
        rows = state["rows"]
        if req.method == "POST":
            for row in data:
                rows[row["id"]] = dict(
                    row,
                    status="uploading",
                    version=str(uuid4()),
                    analysis=None,
                    created_at="2026-01-01",
                )
            return httpx.Response(201, json=data)
        assert "owner_id" in req.url.params
        found = [
            r
            for r in rows.values()
            if all(
                r[k] == v[3:] for k, v in req.url.params.items() if v.startswith("eq.")
            )
        ]
        if req.method == "HEAD":
            return httpx.Response(200, headers={"content-range": f"*/{len(found)}"})
        for r in found:
            if req.method == "PATCH":
                r.update(
                    data,
                    version=str(uuid4()),
                    updated_at=datetime.now(UTC).isoformat(),
                )
            if req.method == "DELETE":
                del rows[r["id"]]
        return httpx.Response(200, json=found)

    real = httpx.AsyncClient
    monkeypatch.setattr(
        httpx,
        "AsyncClient",
        lambda **kw: real(transport=httpx.MockTransport(handler), **kw),
    )

    def call(path, method="GET", body=None, user="one"):
        async def run():
            async with real(
                transport=httpx.ASGITransport(app=app), base_url="http://test"
            ) as client:
                return await client.request(
                    method,
                    path,
                    json=body,
                    headers={"Authorization": "Bearer " + user} if user else {},
                )

        return asyncio.run(run())

    return call, state


def test_access_and_pages(service):
    call, _ = service
    for path in (
        "/",
        "/upload.html",
        "/results.html",
        "/batch.html",
        "/health",
    ):
        assert call(path).status_code == 200
    assets = re.findall(r'"/assets/([^"]+)"', call("/").text)
    for suffix in (".js", ".css"):
        asset = next(name for name in assets if name.endswith(suffix))
        assert call("/assets/" + asset).status_code == 200
    assert "sb_secret" not in call("/api/v1/config").text
    assert call("/api/v1/resumes", user=None).status_code == 401
    assert call("/api/v1/resumes", user="invalid").status_code == 401
    assert call("/api/v1/resumes/" + str(uuid4())).status_code == 404
    assert call("/.env").status_code == 404
    for name, size in [("a.doc", 2), ("a.pdf", 10485761), ("../file.pdf", 1)]:
        assert (
            call(
                "/api/v1/upload", "POST", [dict(filename=name, file_size=size)]
            ).status_code
            == 422
        )


def test_workflow(service):
    call, state = service
    content = document()
    meta = {"filename": "=candidate.docx", "file_size": len(content)}
    single = call("/api/v1/upload", "POST", [meta]).json()["uploads"][0]
    batch = call("/api/v1/upload?batch=true", "POST", [meta, meta]).json()
    items = [single, *batch["uploads"]]
    for i, item in enumerate(items):
        path = "/api/v1/resumes/" + item["id"]
        assert call(path, user="two").status_code == 404
        assert call(path, "DELETE", user="two").status_code == 404
        state["files"][item["path"]] = content
        assert call(path + "/confirm", "POST").status_code == 200
        analyze = "/api/v1/analyze/" + item["id"]
        state["offline"] = i == 2
        response = call(analyze, "POST")
        if i == 2:
            assert response.status_code == 502
            assert call(path).json()["analysis"] is None
        else:
            assert response.status_code == 200
            assert call(analyze, "POST").json() == response.json()
    assert state["calls"] == 3
    assert call("/api/v1/stats").json()["analyzed_resumes"] == 2
    ranked = "/api/v1/batch/ranked_results/" + batch["batch_id"]
    assert call(ranked, user="two").status_code == 404
    result = call(ranked).json()
    assert result["status"] == "partial" and result["total_candidates"] == 1
    assert (
        result["ranked_candidates"][0]["score"]
        == state["rows"][single["id"]]["analysis"]["overall_score"]
    )
    csv = call("/api/v1/batch/" + batch["batch_id"] + "/download_csv")
    assert (
        csv.headers["content-type"].startswith("text/csv") and "'=candidate" in csv.text
    )
    state["offline"] = False
    assert call("/api/v1/analyze/" + items[-1]["id"], "POST").status_code == 200
    assert call(ranked).json()["status"] == "completed"
    assert call("/api/v1/batch/" + batch["batch_id"], "DELETE").status_code == 204
    assert call("/api/v1/resumes/" + single["id"], "DELETE").status_code == 204
    assert not state["files"] and not state["rows"]


def test_pdf():
    from pypdf import PdfWriter
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

    writer = PdfWriter()
    page = writer.add_blank_page(width=612, height=792)
    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    page[NameObject("/Resources")] = DictionaryObject(
        {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})}
    )
    stream = DecodedStreamObject()
    stream.set_data(b"BT /F1 12 Tf 50 700 Td (Python developer) Tj ET")
    page[NameObject("/Contents")] = stream
    output = io.BytesIO()
    writer.write(output)
    assert parse_resume(output.getvalue(), "test.pdf")["skills"] == ["Python"]


def test_batch_limits_and_failure(service):
    call, state = service
    meta = {"filename": "broken.pdf", "file_size": 3}
    path = "/api/v1/upload?batch=true"
    assert call(path, "POST", [meta] * 21).status_code == 422
    batch = call(path, "POST", [meta] * 20).json()
    assert len(batch["uploads"]) == 20
    for item in batch["uploads"]:
        state["files"][item["path"]] = b"pdf"
        assert (
            call("/api/v1/resumes/" + item["id"] + "/confirm", "POST").status_code
            == 200
        )
        assert call("/api/v1/analyze/" + item["id"], "POST").status_code == 422
    result = call("/api/v1/batch/ranked_results/" + batch["batch_id"]).json()
    assert result["status"] == "failed" and not result["ranked_candidates"]
    assert not state["calls"]
