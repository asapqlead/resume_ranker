import { JSDOM } from "jsdom";
import fs from "node:fs";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";

const page = process.argv[2];
if (!page) {
  for (const name of ["login", "index", "results", "batch", "upload"]) {
    const child = spawnSync(
      process.execPath,
      [fileURLToPath(import.meta.url), name],
      { stdio: "inherit", timeout: 15000 },
    );
    assert.equal(child.status, 0, name);
  }
  console.log("Page smoke checks passed");
} else {
  const name = page === "login" ? "index" : page;
  const file = new URL("../public/" + name + ".html", import.meta.url);
  const { window } = new JSDOM(fs.readFileSync(file, "utf8"), {
    url: "https://example.test/" + name + ".html",
  });
  globalThis.window = window;
  for (const key of [
    "document",
    "sessionStorage",
    "location",
    "history",
    "MutationObserver",
    "HTMLElement",
    "FormData",
  ])
    globalThis[key] = window[key];
  if (page !== "login") sessionStorage.setItem("recruit-token", "test");
  const filename = "<b>test</b>.pdf";
  const calls = [];
  const id = "11111111-1111-1111-1111-111111111111";
  const analysis = {
    overall_score: 72,
    category_scores: { experience: 70 },
    feedback: "<b>Good</b>",
    suggestions: [],
    highlights: { top_skills: ["Python"] },
  };
  let done = false,
    deleted = false;
  globalThis.fetch = async (url, options) => {
    calls.push(url);
    if (url.endsWith("/config"))
      return Response.json({
        url: "https://test.supabase.co",
        key: "sb_publishable_test",
      });
    if (url.includes("/auth/v1/token")) {
      assert.equal(options.headers.apikey, "sb_publishable_test");
      assert.deepEqual(JSON.parse(options.body), {
        email: "user@example.test",
        password: "test-password",
      });
      return Response.json({}, { status: 400 });
    }
    assert.equal(options.headers.Authorization, "Bearer test");
    if (url.endsWith("/download_csv"))
      return new Response("Rank,Score", {
        headers: { "Content-Type": "text/csv" },
      });
    if (url.endsWith("/resumes/" + id) && options.method === "GET")
      return Response.json({ analysis });
    if (url.includes("/resumes?"))
      return Response.json(
        deleted
          ? []
          : [
              {
                filename,
                id,
                status: done ? "completed" : "ready",
                is_analyzed: done,
                score: done ? 72 : null,
                upload_date: "2026-01-01",
              },
            ],
      );
    if (url.endsWith("/resumes/" + id) && options.method === "DELETE") {
      deleted = true;
      return new Response(null, { status: 204 });
    }
    if (url.includes("/upload?")) {
      assert.deepEqual(JSON.parse(options.body), [{ filename, file_size: 4 }]);
      return Response.json({
        batch_id: page === "batch" ? id : null,
        uploads: [{ id, path: "test.pdf" }],
      });
    }
    if (url.includes("/analyze/")) {
      if (
        page === "batch" &&
        !calls.some((c) => c.includes("/ranked_results/"))
      )
        return Response.json({ detail: "Try again" }, { status: 503 });
      done = true;
      return Response.json({ analysis });
    }
    if (url.includes("/ranked_results/"))
      return Response.json({
        items: [{ id, filename, status: done ? "completed" : "failed" }],
        ranked_candidates: done
          ? [{ rank: 1, original_filename: filename, resume_id: id, analysis }]
          : [],
        summary_stats: {},
        total_candidates: done ? 1 : 0,
        total_files: 1,
        status: done ? "completed" : "failed",
      });
    if (url.endsWith("/stats"))
      return Response.json({
        total_resumes: 3,
        analyzed_resumes: 1,
        analysis_rate: 33,
      });
    return Response.json({});
  };
  const find = (selector) => document.querySelector(selector);
  const button = (text) =>
    Array.from(document.querySelectorAll("button")).find(
      (b) => b.textContent === text && !b.disabled,
    );
  const has = (text) => document.body.textContent.includes(text);
  async function until(predicate) {
    for (let i = 0; i < 150; i++) {
      if (predicate()) return;
      await delay(20);
    }
    assert.fail(document.body.textContent);
  }
  const script = find("script[type=module]").getAttribute("src");
  await import(new URL("." + script, file));
  if (page === "login") {
    await until(() => button("Sign in"));
    assert.ok(find("input[type=password]"));
    find('[aria-label="Show password"]').click();
    await until(() => find("#password").type === "text");
    find("input[type=email]").value = "user@example.test";
    find("#password").value = "test-password";
    button("Sign in").click();
    await until(() => has("Sign-in failed"));
    assert.equal(sessionStorage.getItem("recruit-token"), null);
  }
  if (page === "index") {
    await until(() => has("33%"));
    assert.ok(has("Total résumés3"));
  }
  if (page === "results") {
    await until(() => button("Analyze"));
    assert.ok(has(filename));
    button("Analyze").click();
    await until(() => button("View details"));
    const dialog = find("dialog");
    dialog.showModal ??= () => {
      dialog.open = true;
    };
    dialog.close ??= () => {
      dialog.open = false;
    };
    button("View details").click();
    await until(() => dialog.open && has("<b>Good</b>"));
    find('[aria-label="Close"]').click();
    button("Unfinished").click();
    await until(() => !has(filename));
    button("All").click();
    await until(() => has(filename));
    globalThis.confirm = () => true;
    find('[aria-label^="Delete"]').click();
    await until(() => deleted && !has(filename));
  }
  if (page === "upload" || page === "batch") {
    await until(() => find("input[type=file]"));
    const input = find("input[type=file]");
    function select(name) {
      Object.defineProperty(input, "files", {
        configurable: true,
        value: [new window.File(["test"], name)],
      });
      input.dispatchEvent(new window.Event("change", { bubbles: true }));
    }
    select("invalid.doc");
    await until(() => find("[role=alert]"));
    assert.ok(!calls.some((c) => c.includes("/upload?")));
    select(filename);
    const label = page === "batch" ? "Upload and analyze" : "Upload résumé";
    await until(() => button(label));
    button(label).click();
    if (page === "upload") {
      await until(() => button("Analyze résumé"));
      button("Analyze résumé").click();
    } else {
      await until(() => button("Resume unfinished items"));
      assert.ok(has("Try again"));
      assert.equal(location.search, "?id=" + id);
      button("Resume unfinished items").click();
      await until(() => button("Export CSV"));
      let downloaded;
      window.HTMLAnchorElement.prototype.click = function () {
        downloaded = this.download;
      };
      button("Export CSV").click();
      await until(() => downloaded === "batch-" + id + ".csv");
      assert.ok(calls.includes("/api/v1/batch/" + id + "/download_csv"));
    }
    await until(() => has("72/100"));
    assert.equal(
      calls.filter((c) => c.includes("/storage/v1/object/")).length,
      1,
    );
    assert.ok(calls.includes("/api/v1/resumes/" + id + "/confirm"));
    assert.ok(calls.includes("/api/v1/analyze/" + id));
    assert.ok(has("<b>Good</b>"));
  }
  assert.equal(document.querySelectorAll("b").length, 0);
  window.close();
  // The query cache schedules garbage collection after five minutes.
  process.exit(0);
}
