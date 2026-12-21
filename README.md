# SmartRecruit

FastAPI serves a private résumé review API. The React and TypeScript frontend in `frontend/` uses Supabase email/password sign-in, uploads PDF and DOCX files directly to private Storage and sends only record IDs to analysis endpoints. Gemini provides feedback. The weighted score measures document quality on a 100-point scale. It is not a job qualification or a hiring decision.

## Before pushing

The original project tracked an API key, local settings and candidate records. Replace the Gemini key, revoke the exposed key and check usage. The cleanup is staged in Git and keeps working copies on disk. Include the source changes, new files and staged removals together when committing. Review Git history and any copies or previous deployments before sharing. A commit removing files does not erase earlier versions. For a new public repository publish a clean source snapshot without the old history.

## Set up a private preview

1. Use a fresh Supabase project for testing. Run [the migration](supabase/migrations/202612200001_smartrecruit.sql) once in its SQL Editor. It creates two tables, a rate-limit function and a private `smartrecruit-resumes` bucket. Verify the project Storage size ceiling permits 10 MiB. Existing broad Storage policies in shared projects may grant unintended access.
2. In Supabase Authentication enable email/password, disable public sign-ups and anonymous sign-ins, and create confirmed test users with passwords. The UI is sign-in only. Each account sees only its own documents. The access token is tab-scoped. Sign in again when it expires.
3. Set the variables below in the local ignored `.env` and in Vercel project settings. Use separate preview and production credentials. Keep existing secrets out of commits and client bundles. For local setup merge the values into your existing file instead of overwriting it.
4. Import the repository root as a [FastAPI project on Vercel](https://vercel.com/docs/frameworks/backend/fastapi). Use Python 3.14, Node 24 and no dashboard build or output-directory overrides. The build command in `vercel.json` installs the frontend dependencies and builds the four pages into `public/`. The entrypoint is `main.py`. Vercel serves `public/` directly. Keep the preview protected. Deploy again after environment changes.
5. Check `/health` for both configuration flags. These check configuration presence only. Complete the preview checks below before processing any private documents.

| Variable | Value |
| --- | --- |
| SUPABASE_URL | Project HTTPS URL on the standard supabase.co domain |
| SUPABASE_PUBLISHABLE_KEY | Browser-safe sb_publishable_ key |
| SUPABASE_SECRET_KEY | Server-only sb_secret_ key. Never use it in browser code |
| GEMINI_API_KEY | Newly issued server-only Gemini API key |
| GEMINI_MODEL | Defaults to gemini-3.8-flash. Verify model access in your project |

Use [Supabase's current API keys](https://supabase.com/docs/guides/getting-started/api-keys). The application expects the new prefixes. The private API verifies the user's access token with Supabase Auth on every request. Server-side queries using the privileged key always need owner filters. Browser uploads use the user's JWT and a policy restricted to reserved object paths. Check [Storage access policies](https://supabase.com/docs/guides/storage/security/access-control) after any policy change.

## Local development

From the repository root in PowerShell, with Python 3.14 and Node 24+ installed, run

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
npm ci --prefix frontend --ignore-scripts
npm run build --prefix frontend
.\.venv\Scripts\python.exe -m pytest -q tests
.\.venv\Scripts\ruff.exe check app main.py tests
npm ci --prefix tests --ignore-scripts
npm test --prefix tests
.\.venv\Scripts\python.exe main.py
```

Open http://127.0.0.1:8000. Use a fresh environment. The original `venv` points to an unavailable interpreter. Build the frontend before running FastAPI or the page tests. Vite writes generated files to the ignored `public/` directory. Edit the sources in `frontend/src/` and rerun the build to update the served pages. The tests mock external HTTP calls and use temporary Postgres with stand-ins for Supabase roles. No cloud keys are needed to run tests.

For live frontend development, leave FastAPI running on port 8000 and run `npm run dev --prefix frontend` in another terminal. Open the Vite URL. It proxies `/api` to FastAPI. The four HTML entry points share React components, Tailwind CSS, a customized shadcn/ui Button and TanStack Query. Keep credentials in the backend environment. The browser obtains public configuration from `/api/v1/config`.

## Workflow and limits

- The version 2 upload contract replaces multipart endpoints. POST JSON metadata to `/api/v1/upload`, optionally with `?batch=true`. Use the returned paths for direct uploads, then POST `/api/v1/resumes/{id}/confirm` and `/api/v1/analyze/{id}`. See `/openapi.json` for the current API. Legacy file-based endpoints and historical analysis IDs are retired.
- Each record owns one immutable successful analysis stored as JSONB. A batch groups records by a shared ID. Results links to batch rankings and CSV. Statistics and rankings are computed from current rows. Deleting a record removes it from the batch. There is no automatic import of local candidate data.
- The browser coordinates up to 20 files sequentially. Keep the tab open. Results → View batch → Resume unfinished items retries saved uploads. Re-upload missing files and delete abandoned rows. Processing claims expire after five minutes. There is no unattended worker. Per user, hourly limits are 30 upload reservations (single or batch) and 60 analysis attempts.
- Files are limited to 10 MiB, 50,000 extracted characters and 30 PDF pages. Scanned PDFs without extractable text, encrypted PDFs and binary DOC files are unsupported. Text sent to Gemini may contain personal information despite contact redaction. Confirm authorization, provider terms and retention rules before use.
- Records persist until deleted. Retry any deletion marked deleting. Remove user files before deleting the Auth account. Set a retention schedule and monitor failed uploads, provider usage and storage before expanding access.

## Preview acceptance checks

- Sign in as A, upload a synthetic PDF and DOCX, run analysis and check the same score appears in Results, batch and CSV. Verify a second account cannot read, modify or delete A's records or upload to A's paths.
- Exercise a file above 4.5 MB, an invalid file, a mixed batch, an interruption and a failed Gemini call. Failures must have no score. Retry and check that already completed work is reused.
- Redeploy and verify persistence. Delete the test data and confirm both bucket objects and database rows are gone. Review project access controls and costs before enabling production.

[Original architecture audit](ARCHITECTURE_AUDIT.md) describes the pre-migration snapshot.
