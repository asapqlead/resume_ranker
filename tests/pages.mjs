import { JSDOM } from "jsdom";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const page = process.argv[2];
if (!page) {
  for (const name of [
    "index",
    "upload",
    "batch",
    "limited",
    "outage",
    "results",
  ]) {
    const child = spawnSync(
      process.execPath,
      [fileURLToPath(import.meta.url), name],
      { stdio: "inherit", timeout: 30000 },
    );
    assert.equal(child.status, 0, name);
  }
  console.log(
    "Dashboard, uploads, retries, downloads, import and session checks passed",
  );
} else {
  const name = page === "limited" || page === "outage" ? "batch" : page;
  const file = new URL("../frontend/dist/" + name + ".html", import.meta.url);
  const { window } = new JSDOM(fs.readFileSync(file, "utf8"), {
    url: "https://example.test/" + name + ".html",
  });
  globalThis.window = globalThis.self = window;
  for (const key of [
    "document",
    "sessionStorage",
    "location",
    "history",
    "MutationObserver",
    "HTMLElement",
    "HTMLAnchorElement",
    "XMLHttpRequest",
  ])
    globalThis[key] = window[key];
  globalThis.confirm = () => true;
  const key = "smartrecruit.reports.v1";
  const analysis = {
    overall_score: 72,
    category_scores: {
      completeness: 90,
      technical_skills: 70,
      experience: 75,
      education: 65,
      presentation: 58,
    },
    feedback: "<b>Good</b> use of technical examples.",
    suggestions: ["Describe measurable outcomes."],
    skills: ["Python", "SQL"],
    experience: ["Work experience"],
    education: [],
    model: "test-model",
    analysis_date: "2026-01-01T00:00:00Z",
  };
  const saved = {
    ...analysis,
    id: crypto.randomUUID(),
    filename: "Saved.pdf",
    batch_id: null,
    imported: false,
  };
  if (page === "results") sessionStorage.setItem(key, JSON.stringify([saved]));
  const calls = [];
  globalThis.fetch = async (url, options) => {
    assert.equal(url, "/api/v1/analyze");
    assert.equal(options.method, "POST");
    calls.push(options.body.name);
    if (page === "outage" && calls.length === 2)
      return Response.json(
        { detail: "Gemini is temporarily unavailable." },
        { status: 503 },
      );
    if (page === "limited" && calls.length === 2)
      return new Response("Rate limited", {
        status: 429,
        headers: { "Retry-After": "600" },
      });
    if (page === "batch" && calls.length === 2)
      return Response.json({ detail: "Try again" }, { status: 502 });
    return Response.json({
      ...analysis,
      overall_score: calls.length > 1 ? 85 : 72,
    });
  };
  const find = (selector) => document.querySelector(selector);
  const button = (text) =>
    Array.from(document.querySelectorAll("button")).find(
      (b) => b.textContent === text && !b.disabled,
    );
  const has = (text) => document.body.textContent.includes(text);
  async function until(predicate) {
    for (let i = 0; i < 350; i++) {
      if (predicate()) return;
      await delay(20);
    }
    assert.fail(document.body.textContent);
  }
  function select(files) {
    const input = find("input[type=file]");
    Object.defineProperty(input, "files", { configurable: true, value: files });
    input.dispatchEvent(new window.Event("change", { bubbles: true }));
  }
  const downloads = {};
  window.HTMLAnchorElement.prototype.click = function () {
    downloads[this.download.split(".").pop()] = this.href;
  };
  const script = find("script[type=module]").getAttribute("src");
  await import(new URL("." + script, file));
  await until(() => has("SmartRecruit"));
  if (page === "index") {
    assert.ok(has("Total resumes0"));
    assert.ok(!find("input[type=password]"));
  }
  if (page === "limited" || page === "outage") {
    const files = Array.from(
      { length: 20 },
      (_, i) => new File(["sample"], "file" + i + ".pdf"),
    );
    select(files);
    await until(() => button("Analyze batch"));
    button("Analyze batch").click();
    await until(() => button("Retry unfinished files"));
    assert.ok(
      has(
        page === "limited"
          ? "Try again in 10 minutes"
          : "Gemini is temporarily unavailable.",
      ),
    );
    assert.deepEqual(calls, ["file0.pdf", "file1.pdf"]);
    button("Retry unfinished files").click();
    await until(() => has("20 reports"));
    assert.deepEqual(calls, [
      "file0.pdf",
      "file1.pdf",
      ...files.slice(1).map((file) => file.name),
    ]);
  }
  if (page === "upload" || page === "batch") {
    select([new File(["test"], "bad.doc")]);
    await until(() => find("[role=alert]"));
    assert.equal(calls.length, 0);
    const files = [new File(["test"], "=Test.pdf")];
    if (page === "batch") files.push(new File(["test"], "second.docx"));
    select(files);
    const label = page === "batch" ? "Analyze batch" : "Analyze resume";
    await until(() => button(label));
    button(label).click();
    if (page === "batch") {
      await until(() => button("Retry unfinished files"));
      assert.ok(has("Try again"));
      button("Retry unfinished files").click();
      await until(() => has("2 reports"));
      assert.deepEqual(calls, ["=Test.pdf", "second.docx", "second.docx"]);
      assert.ok(has("#1 · second.docx"));
      const sort = find('[aria-label="Sort reports"]');
      sort.value = "name";
      sort.dispatchEvent(new window.Event("change", { bubbles: true }));
      await until(() => find("article h3").textContent.includes("Test.pdf"));
      const search = find("input[type=search]");
      function filter(value) {
        const setter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          "value",
        ).set;
        setter.call(search, value);
        search.dispatchEvent(new window.Event("input", { bubbles: true }));
      }
      filter("SECOND");
      await until(() => has("Showing 1 of 2 reports."));
      assert.ok(find("article h3").textContent.includes("second.docx"));
      filter("sql");
      await until(() => has("Showing 2 of 2 reports."));
      filter("missing");
      await until(() => has("No matching reports."));
      button("Clear search").click();
      await until(() => document.querySelectorAll("article").length === 2);
    } else {
      await until(() => has("<b>Good</b>"));
      assert.equal(find("b"), null);
    }
    for (const format of ["CSV", "JSON", "PDF"]) {
      const name = format === "PDF" ? "Download PDF" : "Export " + format;
      await until(() => button(name));
      button(name).click();
      await until(() => downloads[format.toLowerCase()]);
    }
    const { resolveObjectURL } = await import("node:buffer");
    const blob = (ext) => resolveObjectURL(downloads[ext]);
    assert.ok((await blob("csv").text()).includes("'=Test.pdf"));
    const archive = JSON.parse(await blob("json").text());
    assert.equal(archive.reports.length, files.length);
    assert.equal(archive.reports[0].rank, 1);
    const buffer = Buffer.from(await blob("pdf").arrayBuffer());
    assert.equal(buffer.subarray(0, 5).toString(), "%PDF-");
    if (process.env.REVIEW_PDF)
      fs.writeFileSync(new URL(page + ".pdf", process.env.REVIEW_PDF), buffer);
    assert.equal(JSON.parse(sessionStorage.getItem(key)).length, files.length);
  }
  if (page === "results") {
    assert.ok(has("Saved.pdf"));
    const archive = (rows) =>
      new File(
        [JSON.stringify({ format: "smartrecruit-v1", reports: rows })],
        "report.json",
      );
    select([archive([{ ...saved, overall_score: 200 }])]);
    await until(() => has("Invalid report"));
    assert.equal(JSON.parse(sessionStorage.getItem(key)).length, 1);
    select([archive([saved])]);
    await until(() => has("2 reports"));
    assert.ok(has("Imported"));
    const rows = JSON.parse(sessionStorage.getItem(key));
    assert.notEqual(rows[0].id, rows[1].id);
    find('[aria-label^="Remove"]').click();
    await until(() => JSON.parse(sessionStorage.getItem(key)).length === 1);
  }
  if (page !== "index") {
    await until(() => button("Clear session"));
    button("Clear session").click();
    await until(() => sessionStorage.getItem(key) === null && !has("72/100"));
  }
  if (page === "index" || page === "results") assert.equal(calls.length, 0);
  window.close();
  process.exit(0);
}
