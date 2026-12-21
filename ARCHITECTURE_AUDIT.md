> Historical review of the original version. See [README](README.md) for the current implementation, remaining limitations and deployment checks.

# SmartRecruit architecture and deployment audit

**Decision — hold public deployment.** Keep FastAPI, Pydantic and the existing HTML and JavaScript. The application is a small modular monolith with moderate workflow complexity. The main risks are candidate privacy, inconsistent scoring and persistence across requests. A framework rewrite would leave all three unresolved.

Reviewed the working tree based on `6241ee0`, including local changes, on 2026-12-20. The 15 Python files and eight frontend files total about 4,050 lines including CSS, comments and blanks. The checked-in virtual environment alone accounts for 5,466 files. There is no project test suite, CI configuration, Supabase migration or Supabase integration in the repository.

## Before sharing the repository or deploying

1. **Rotate the committed Gemini credential.** HEAD contains a Google-format key in `.env`. Its validity and exposure outside Git are unknown. Replace it in server-side settings, disable the old key and review provider usage following [Google's leak response checklist](https://ai.google.dev/gemini-api/docs/api-key#leak-response). Never put it in frontend JavaScript.
2. **Remove private artifacts from distribution.** Git tracks a PDF and 16 JSON files under `model/` and `data/`. Treat them as sensitive. Preserve any required records privately, stop tracking runtime data, `.env`, `venv/`, caches and editor artifacts, and populate the empty `.gitignore`. Provide a placeholder-only environment example. Check prior pushes, collaborators, previews and retained history. Ignoring files leaves earlier commits intact. Coordinate any history cleanup with collaborators.
3. **Require authentication and ownership checks.** The routers in `app/api/` expose listing, details, analysis, export and deletion without an identity check. `app/core/security.py` is empty. There is no owner in `app/storage/data_models.py`. Remove wildcard credentialed CORS in `main.py` for same-origin hosting. CORS alone cannot authorize requests. Apply per-user limits to uploads and paid analysis.
4. **Render untrusted data as text.** Filenames and AI output flow into HTML templates in `frontend/js/results.js:103–118,258–279`, `frontend/js/upload.js:189–222` and `frontend/batch.html:285,412`. Use DOM text nodes, property assignment and event listeners. Test with markup-like filenames and feedback. Keep provider exceptions and file paths out of client responses.

## Vercel and Supabase fit

The root `main.py` already exports an app Vercel can discover. Serve CSS, JS and static pages from `public/` if moving them to the CDN. Preserve existing page URLs and remove redundant mounts and the duplicate `/upload.html` handler. See [Vercel FastAPI routing](https://vercel.com/docs/frameworks/backend/fastapi).

| Current behavior | Deployment consequence | Recommended change |
|---|---|---|
| Startup creates directories. Uploads, metadata, parsed text, results and CSVs use local paths in `app/storage/file_manager.py` and `app/utils/file_handler.py`. | Writes can fail on a [read-only runtime filesystem](https://vercel.com/docs/functions/runtimes). Scratch files cannot serve as shared state. | Use a private Storage bucket for originals and Postgres for records. Parse in memory or temporary storage. Stream exports on demand. |
| `app/core/config.py` allows 10 MiB per file. `frontend/batch.html:315–329` sends up to 20 in one request. | A single valid file can exceed the [4.5 MB default function request limit](https://vercel.com/docs/functions/limitations). Even the 20 MiB Python public beta cannot cover a maximum batch of 200 MiB plus overhead. | Upload each object directly to private Supabase Storage. Send IDs to FastAPI. Verify ownership, size and actual format before processing. |
| `routes_upload.py:59–155` processes files sequentially. `ai_analyzer.py:73` makes a blocking network call inside async code. | Request duration grows with every file. Interruptions leave partially saved data. | Persist jobs before returning HTTP 202. Run one bounded task per résumé with timeouts, retry limits and idempotent writes. |

### Suggested design

Assume private accounts initially. If recruiters must share records, establish organization membership and scope policies to that organization before importing data.

1. The browser signs in with Supabase Auth. FastAPI verifies the access token and derives the owner from it. Apply [Postgres row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) and [Storage policies](https://supabase.com/docs/guides/storage/security/access-control) for every operation. Use user-scoped clients for user requests. Isolate privileged worker credentials on the server and check ownership explicitly there.
2. Create a pending résumé record with a generated object path under the owner's ID. The browser uploads directly, then confirms the upload. Check that the object exists at the expected path. Clean up abandoned uploads.
3. Use versioned migrations for `resumes` (owner, path, original name, state, parsed data), `analyses` (résumé, status, model, rubric version, raw and final scores, feedback), `batches` (owner, state) and `batch_items` (batch, résumé, analysis, state, attempts). Enforce same-owner relationships, unique batch membership and score bounds. Index owner and creation time, plus résumé and analysis time.
4. Share one parse → analyze → validate → score → persist service across both endpoints. Start with single uploads. For batches use [Supabase Queues](https://supabase.com/docs/guides/queues) and a scheduled consumer or dedicated worker. The queue needs a consumer. Acknowledge only after saving results. Rank successful items and expose partial failures. Stop browser polling at terminal states.
5. Keep only necessary candidate data. Define retention, provider disclosure and deletion behavior before using real résumés. Remove unnecessary identifiers before AI processing. Make deletion retryable across Storage and Postgres, including derived exports and pending jobs.

## Correctness findings

| Priority | Evidence and effect | Fix and regression check |
|---|---|---|
| Critical | `file_manager.py:63–85` deletes metadata before looking up the original, skips parsed data and searches for the wrong analysis filename. Deletion reported success with all three artifacts remaining. | Record the object path first, delete related records by foreign key and verify object removal. Repeat deletion safely. Check batch snapshots too. |
| High | `file_manager.py:35–40` saves by analysis ID. `routes_upload.py:222,268` searches filenames by résumé ID. Other endpoints scan every analysis JSON. | Query by résumé ID and select the latest successful result deterministically. Verify the list and details agree after reanalysis. |
| High | `ai_analyzer.py:20–35,73–105` converts failures to 50s. A late JSON import masks early provider failures. DeepSeek is a placeholder. Scoring and ranking also catch broad exceptions and return default results. | Return an explicit failed state without a score. Exclude failures from ranking. Validate structured output, including all five categories and 0–100 bounds. Disable placeholder providers. Migrate from the [legacy Gemini SDK](https://ai.google.dev/gemini-api/docs/libraries) and verify the configured model with synthetic input. |
| High | Single analysis saves weighted scores in `routes_analysis.py:32–47`. Batch saves raw AI output before scoring in `routes_upload.py:106–121`. The prompt requests `soft` but reads `presentation`. Results display a 100-point score as out of 10 in `results.js:98`. | Define one final score contract. With fixed AI output, assert identical single, batch, detail and CSV scores. |
| High | `resume_parser.py:57–106` matches substrings. “Email JavaScript” produced AI, Java and JavaScript. Presentation scoring looks for extracted text inside parsed fields although the parser returns it separately. | Use token-aware matching, pass text explicitly, reject empty extraction, and test representative documents. Evaluate rankings against a job-specific rubric with human review before relying on them for hiring. |
| High | Batch upload saves ranked files but never the batch record read by `file_manager.py:get_all_batch_results`. All failures still return completed with no rankings. `batch.html:350–369` retries errors indefinitely. | Persist the batch before work begins. Test all-failed, partial, successful and interrupted batches. Cap retries and display item errors. |
| Medium | Broad handlers across routers turn expected 4xx errors into 500s. `routes_batch.py:163–181` returns JSON linking to itself instead of a CSV download. Batch endpoints overlap those in `routes_upload.py`. | Preserve HTTP exceptions, centralize unexpected error logging, consolidate routes and return a CSV attachment with spreadsheet-safe cells. |
| Medium | `validators.py` relies on extensions and size. `resume_parser.py:15–16` treats legacy DOC as DOCX. | Restrict UI and API to supported PDF and DOCX, validate actual content and bound parsing resources. Test corrupt, oversized, scanned and empty documents. |

## Release sequence

1. Contain secrets and data. Build a clean environment with a supported, pinned Python version and tested dependencies. Add CI for clean installation, app startup, route tests and frontend checks.
2. Deploy a protected preview with synthetic data. Implement Auth, policies, direct upload and one complete single-résumé flow. Confirm anonymous and second-account access fails for every operation, including storage reads and deletes. Confirm records survive redeployment.
3. Resolve scoring and deletion defects. Add the durable batch worker, progress UI and CSV export. Test duplicate deliveries, provider outages, deletion during processing and a full 20-file batch. Log request IDs, timings and failure counts without résumé content.
4. Verify production configuration and run the same checks against a preview with separate credentials before admitting real data.

## Verification limits

All 15 project Python files compiled in memory. Node syntax checks passed for the three JS files and inline batch script. Isolated checks used temporary files, synthetic records and stand-ins for unavailable dependencies. They reproduced missing analysis lookup, incomplete deletion, a 500 for missing analysis, fallback scoring and skill false positives. The tracked environment references a missing Python 3.12 executable. The system Python 3.14 import stopped at missing `pydantic_settings`. No clean installation, full HTTP/browser run, live AI request, cloud configuration review or deployment was performed. No credential was tested.
