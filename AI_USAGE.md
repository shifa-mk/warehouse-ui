# AI_USAGE

## Tools used
- **Claude (Anthropic, chat interface)** as the only AI tool. No other AI assistants were used.

## What AI supported
- Reading the brief and proposing a plan: stack, data model, roles, validation rules and deployment targets.
- Generating the first version of the **Django REST API** (models, services, views, permissions, seed command, Django tests), the **React + TypeScript UI**, the **Playwright tests**, and drafts of `README.md` and `DESIGN.md`.
- Debugging help while running the project on my Windows machine (PowerShell commands, git remote setup).

## What I did myself
- Set up the project locally, ran the API and UI together, and chose my own demo passwords.
- Manually tested the app in the browser as technician, auditor and admin.
- Pushed the code to GitHub and deployed it (Neon + Render).
- [Edit this section: add anything you changed in the code, and the parts you studied.]

## How outputs were checked
- **API tests:** the generated Django test suite (22 tests plus one PostgreSQL-only concurrency test, skipped on SQLite) covers permissions per role, load/unload validation, conflicts, user administration, session revocation and the dashboard history. [Edit: state whether you ran `python manage.py test` yourself and what it showed.]
- **Smoke tests:** the API was exercised with real HTTP requests (login, load into an occupied cell → 409, auditor load → 403, CORS preflight, dashboard history, repeated `seed_demo` runs).
- **UI:** type-check and production build pass. I ran it locally in a browser and checked the map, load/unload, shuttle page, dashboard and user admin. [Edit: state whether you checked phone width.]
- **Playwright:** [Edit with the truth: either "ran `npm test`, result: X passed / Y failed" or "not run". The tests were written by AI and the AI could not run a browser in its environment.]

## Concrete problems found and corrected
- Login rate limiting made many tests fail because throttle state was shared between tests; fixed by clearing the cache in test setup.
- Tests initially returned 404 for grid locations because the test runner flushed the migration-seeded locations; fixed with `serialized_rollback`.
- Real passwords were briefly typed into `.env.example` (a file that is committed); they were removed before publishing. Local passwords are separate from the hosted ones.
- `seed_demo` skipped users until the `EVAL_*` variables were set in the terminal; this is expected behaviour (there are no default passwords).
- Added a database connection health check so the first request after the hosted database idles does not fail.

## Remaining uncertainty
- - **Playwright:** ran `npm test` locally against the local API and UI: 3 passed. The first attempts failed only because Chromium was not installed and the servers were not running; the tests themselves needed no changes. Not run against the hosted site.
- Free hosting sleeps when idle, so the first hosted request can be slow; I have not load-tested anything.
- The concurrency guarantee (partial unique constraints + row locks) is only verified on PostgreSQL by the skipped-on-SQLite test, which I have [not / have] run.
- Auth tokens are stored unhashed and the UI keeps the token in `localStorage` (see `DESIGN.md` trade-offs).
- I should be able to explain every part of the code in an interview; areas I am least sure about: [Edit: list honestly].
