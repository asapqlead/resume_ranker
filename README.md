# SmartRecruit

Review a résumé or compare a batch of up to 20 PDF and DOCX files. FastAPI parses one document per request in memory, sends résumé text to Gemini for feedback and calculates a weighted document-quality score. Scores do not determine job suitability.

## Run locally

Use Python 3.14 and Node 24+. Open PowerShell in the repository root.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
npm ci --prefix frontend --ignore-scripts
npm run build --prefix frontend
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Set `GEMINI_API_KEY` in the ignored root `.env` and optionally override `GEMINI_MODEL` (default `gemini-3.8-flash`). Use a key with access to that model. Keep both settings on the server. The app requires no accounts, database or Supabase settings.

Run `.\.venv\Scripts\python.exe main.py` and open http://127.0.0.1:8000. For frontend development leave FastAPI running and start `npm run dev --prefix frontend` in another terminal. Vite proxies API requests to port 8000. Edit `frontend/src` and rebuild to update the generated `frontend/dist/` files.

## Review and download

- Choose **Upload** or **Batch review**. Each non-empty file must be at most 4 MiB. PDFs need extractable text, at most 10 pages and no encryption. The text limit is 15,000 characters per document.
- Keep the page open while the batch runs. Successful reports are saved as they finish. Retry failed files on the same page. After navigating away, select unfinished files again.
- **Results** ranks reports by score. Download all reports together or expand one for individual downloads. **View batch** limits the comparison to that batch.
- **PDF** includes category charts, extracted skills, feedback and suggestions. **CSV** includes scores and structured excerpts. **JSON** saves a versioned report archive. **Import JSON** on Overview or Results restores reports without an API call. Imported reports are labeled and their contents can be edited outside the app.
- **Clear session** removes this tab's reports. It cannot delete downloaded copies. Use it before leaving a shared computer.

## Data handling and limits

The browser posts raw PDF or DOCX bytes to `POST /api/v1/analyze` with the matching MIME type. Filenames stay client-side. The application does not write uploads, parsed documents or reports to server storage. Gemini receives text after best-effort contact redaction. Some personal information can remain. Obtain permission and review the provider's data handling terms before using real documents.

The tab uses `sessionStorage` for up to 100 reports, including filenames, skills, experience and education excerpts, scores and feedback. These can contain personal information. Reports survive reloads. Closing the tab normally ends the session, though browsers may restore tabs. If storage is unavailable or full, download the results before leaving the page. Only export to a trusted device.

The API has no login. Each FastAPI process allows up to 25 analysis attempts per IP in a rolling 10-minute window, 30 per IP per hour and 100 total per hour. Shared networks share a quota. The process keeps recent timestamps and client IPs in memory and expires old entries on new requests. The browser pauses batches on HTTP 429 and keeps unfinished files available for manual retry. Gemini output is capped at 2,048 tokens per document.

These counters reset on process restart and are separate for each instance. For deployment, add a [Vercel Firewall rule](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) matching POST requests to `/api/v1/analyze`, keyed by IP with a fixed window of 25 requests per 600 seconds and action 429. Review and apply the rule. For a paid project, review the [AI Studio monthly spend cap](https://aistudio.google.com/spend) and set a budget such as $5 where available. Billing delays can allow overages. Neither dashboard setting is applied by this repository. Revoke any credentials previously exposed in earlier versions. Migrating code does not remove any old external data or credentials.

## Deployment

Use the repository root as one [Vercel Services](https://vercel.com/docs/services) project. Leave project-wide build and output overrides unset. The `app` service runs FastAPI from `main.py` with a 120-second function timeout. The `frontend` service builds the four Vite entry points into `frontend/dist/`. Set the Gemini variables in Vercel for each environment and redeploy. Never use a `VITE_` prefix for the key.

Public routes are evaluated in order. `/api/(.*)` and `/health` go to FastAPI with the original path. All other paths go to Vite, including `/`, the HTML pages and assets. The browser posts directly to the same-origin `/api/v1/analyze`. No service binding is needed because the static frontend has no server function calling the backend. Gemini is an external API.

Run `npx vercel dev --local` from the repository root to test both services without linking a project. For a linked project use `vercel dev`. Check the home page, `/batch.html`, `/health` and a synthetic document upload on the same port. The health endpoint checks configuration presence only. The 4 MiB per-file limit fits the [default Vercel request limit](https://vercel.com/docs/functions/limitations#request-body-size).

## Tests

Build the frontend first. The Python tests mock Gemini. The browser tests load the compiled pages in jsdom and use synthetic files.

```powershell
.\.venv\Scripts\python.exe -m pytest -q tests
.\.venv\Scripts\ruff.exe check app main.py tests
npm ci --prefix tests --ignore-scripts
npm test --prefix tests
```
