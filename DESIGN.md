# DESIGN

## 1. Interpretation of the brief
A single 5×5 warehouse floor (columns A–E, rows 1–5). A1 is a transient transfer point and never holds stock; the other 24 cells are storage, one pallet each. Operations are instantaneous: **Load** = palletise at A1 and shuttle to a chosen free cell; **Unload** = shuttle the pallet from a cell back to A1, after which it is no longer warehouse stock. There is one shuttle whose status/battery are stored values (display only).

## 2. Architecture
- **UI:** React + TypeScript (Vite), plain CSS, Recharts. Talks to the API over JSON/HTTPS with a Bearer token. Polling (map 4 s, dashboard 10 s) keeps other sessions in sync within the 5 s requirement; no websockets.
- **API:** Django 5.2 + DRF. Apps: `accounts` (custom `User` with a `role`, `AuthToken`), `warehouse` (locations, pallets, shuttle, audit log, occupancy snapshots). Business rules live in `warehouse/services.py`; views are thin.
- **Database:** SQLite locally (`SQLITE_PATH`), PostgreSQL hosted (`DATABASE_URL`).

### Data model
| Table | Purpose |
|---|---|
| `Location` | 25 rows (A1–E5), created by a data migration; `is_transfer_point` true for A1 |
| `Pallet` | full lifecycle: number, barcode, product, quantity, `status` (stored/unloaded), location (last known once unloaded), who/when loaded and unloaded |
| `OperationLog` | append-only audit of each load/unload (denormalised pallet/user fields so entries survive user removal) |
| `OccupancySnapshot` | one row per calendar day: occupied and free counts |
| `Shuttle` | identifier, status, battery % |
| `User` / `AuthToken` | role (admin/auditor/technician), active flag; opaque expiring tokens |

Unloaded pallets are kept (status change, not deletion) so history and audit stay intact. Uniqueness rules apply only to pallets **in stock** via partial unique constraints: one stored pallet per location, unique pallet number, unique barcode.

## 3. Roles and permissions (enforced in the API; the UI only mirrors them)
| Capability | Admin | Auditor | Technician |
|---|---|---|---|
| View map, pallet details, shuttle | ✓ | ✓ | ✓ |
| Load / unload | ✓ | – | ✓ |
| Dashboard, operation log, unloaded-pallet history | ✓ | ✓ | – |
| User administration | ✓ | – | – |

Admins can create **auditor/technician** accounts only, change their role, reset passwords and remove access. "Remove" = deactivate (soft delete) and revoke sessions. Admin accounts cannot be demoted, disabled or have their password reset by another admin through the API, which prevents lockout and removal of the last admin; an admin can change their own password.

## 4. Validation and failure handling
- **Load:** all five fields required; pallet number (letters/digits/`-`/`_`, ≤32) and barcode (4–64 chars) are trimmed and upper-cased; quantity is an integer 1–100,000; destination must be A2–E5, existing and free. Duplicates of an in-stock pallet number or barcode → 400 with field errors.
- **Unload:** location must be a storage cell holding a pallet; A1 → 400; empty cell → 409.
- **Concurrency:** each operation runs in a transaction with a row lock on the location; the partial unique constraints are the final guard. If two users race for one cell, one gets 201 and the other 409 with a refresh-and-retry message. (A test for this exists but only runs on PostgreSQL.)
- **Stale UI:** the map refreshes after every operation and by polling, so a stale selection just resolves to the current state or a clear 409 message. Network failures show a banner and keep the last known state.
- **Auth:** login is rate-limited; tokens expire after 12 h and are revoked on logout, password reset, role change and access removal; a 401 returns the UI to login. Passwords: 12–128 chars, no whitespace.
- **Reusing identifiers:** a pallet number/barcode can be reused once its pallet has been unloaded.

## 5. What the history chart means
Each bar is one day (default UTC): **occupied storage locations at the end of that day**, with free = 24 − occupied.
- Every load/unload updates **today's** snapshot, so a day's row equals that day's last state. Today is always shown live.
- A past day with no snapshot (no activity) is **carried forward** from the previous day.
- **Sample data:** `seed_demo` fills the previous 6 days using a fixed-seed random walk ending near the current count. It is illustrative only and does **not** reconcile with the operation log. Real history accumulates once the app runs.

## 6. Trade-offs
- Polling over websockets: simpler and sufficient for 5 s freshness, at the cost of constant light traffic.
- Opaque DB tokens over JWT: revocable server-side; costs one DB lookup per request. Tokens are stored unhashed.
- Token in `localStorage`: simple, but exposed to XSS; an httpOnly cookie would need CSRF handling.
- Snapshot table instead of recomputing history from the log: cheap chart queries and allows sample data, but sample days are not auditable.
- Custom user model with a single `role` field: simple, no multi-role users.

## 7. Deferred / not done
Websocket updates, pagination beyond `?limit=`, self-service password change for non-admins, hashed tokens, code-splitting the UI bundle, automated mobile-layout tests, and Playwright results (tests are written; run and record them before submitting).
