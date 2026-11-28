# Warehouse UI (React + TypeScript + Vite)

Frontend for the warehouse management take-home.
- API repo: _<link your API repo>_ · Hosted UI: _<https URL>_ · Hosted API: _<https URL>_
- Docs: `DESIGN.md`, `AI_USAGE.md` (to be added) · API setup: see the API repo README.
- Demo users (passwords supplied separately, never committed): `demo_admin`, `demo_auditor`, `demo_technician`.

## Runtime
Node.js 20+ (built and type-checked on Node 22). Browser tests use Chromium via Playwright.

## Run
```bash
npm install
API_BASE_URL=http://127.0.0.1:8000 HOST=127.0.0.1 PORT=3000 npm start
npm run build        # type-check + production build into dist/
```
The API base URL is read from `VITE_API_BASE_URL`, `API_BASE_URL` or `REACT_APP_API_BASE_URL` (first one set wins; default `http://127.0.0.1:8000`) and baked in at build/start time. The API must list the UI origin in `CORS_ALLOWED_ORIGINS`. `HOST`/`PORT` are honoured by `npm start`.

## Tests (Playwright, Chromium)
Start the API (seeded with `seed_demo`) and the UI first; Playwright does not start servers.
```bash
npm run test:install     # once: installs Chromium
export UI_BASE_URL=http://127.0.0.1:3000 API_BASE_URL=http://127.0.0.1:8000
export EVAL_ADMIN_PASSWORD=... EVAL_AUDITOR_PASSWORD=... EVAL_TECHNICIAN_PASSWORD=...   # same values the API was seeded with
npm test                 # list + JSON report (PLAYWRIGHT_JSON_OUTPUT_FILE, default test-results/results.json)
```
Covered (`tests/e2e.spec.ts`): (1) technician load -> map shows occupied -> pallet details -> duplicate rejected -> unload -> free; (2) auditor has no Load/Users UI, sees dashboard, and the API returns 403 for a direct load; (3) admin creates a user, duplicate username rejected. Tests pick the first free cell and unique pallet numbers, so they can be re-run against the same database.

**Recorded results:** _not yet run — see "Known limitations". Paste your real `npm test` output here before submitting._

## Structure
`src/api.ts` fetch wrapper, types, token handling · `src/App.tsx` login, nav, role-gated tabs · `src/pages.tsx` Map (+ Load dialog), Shuttle, Dashboard (Recharts), Users. The map polls `/api/locations/` every 4 s; the dashboard every 10 s. A 401 clears the session and returns to login. UI role gating mirrors, but never replaces, API enforcement.

## Known limitations
- E2E tests were written but **not executed** in the environment that generated this code (no Chromium download possible); the app was type-checked and built, and API/CORS/dev-server were smoke-tested with curl. Run `npm test` yourself and record the result.
- Token is kept in `localStorage` (XSS trade-off); no automated tests for mobile layout; JS bundle is ~540 kB (no code-splitting).
