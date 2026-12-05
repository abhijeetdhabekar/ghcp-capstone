# Wishlist Feature - Verification

## Status

- Phase: Step 5 - Implementation and Verification
- Status: Approved
- Implementation plan: [impl-plan.md](./impl-plan.md)
- Requirements: [requirements.md](./requirements.md)
- Architecture: [architecture.md](./architecture.md)
- Design review: [design-review.md](./design-review.md)

## Implemented

- Added `User.wishlist` as an array of Product ObjectId references, defaulting to empty.
- Completed the authenticated wishlist list/add/remove controller and mounted protected routes.
- Added populated Product responses with an allow-list of fields.
- Added the React WishlistContext, protected Wishlist page, header navigation, and product list/detail actions.
- Added loading, empty, retry/error, mutation feedback, and logout-clearing behavior.
- Added Jest/Supertest and Vitest/Testing Library scripts and focused test coverage.
- Added no guest wishlist persistence or wishlist localStorage behavior.

## Stakeholder Clarification

The stakeholder chose to return all wishlist items, explicitly waiving the item-count bound from NFR-9. Product fields remain allow-listed. The API does not paginate or cap wishlist size; the residual growth risk is documented in [design-review.md](./design-review.md).

## Verification Results

| Check | Result | Details |
|---|---|---|
| Initial implementation backend tests | Passed | `server`: 2 suites, 9 tests |
| Initial implementation frontend tests | Passed | `client`: 2 suites, 7 tests |
| Frontend production build | Passed | `vite build` completed |
| Package manifest validation | Passed | Server and client `package.json` parse as valid JSON |
| Diff whitespace validation | Passed before final documentation-only updates | `git diff --check` reported no errors |
| Live MongoDB integration | Not run | Route tests use isolated model mocks; no external database was required |

### Follow-up QA Run

The expanded suites and results are recorded in [verification-report.md](./verification-report.md). The first expanded frontend run reproduced prior-account wishlist state during account switching. The stakeholder authorized a targeted fix that keys/masks wishlist state by account. After the fix, backend tests passed (9/9), frontend tests passed (10/10), and the production build passed.

## Test Coverage

Backend tests cover:

- Missing and invalid JWT rejection.
- Populated and empty wishlist retrieval.
- Add and duplicate-add idempotency.
- Remove idempotency.
- Invalid and nonexistent Product IDs on add and remove.
- Authenticated user isolation.
- User wishlist schema default and Product reference.

Frontend tests cover:

- Saved-item display and remove flow.
- Empty state and Continue shopping link.
- Loading and API failure/retry states.
- Unauthenticated protected-route redirect.
- Logout clearing account wishlist state.
- Mutation error reporting while retaining last-known items.

## Dependency Audit Findings

`npm audit --omit=dev --audit-level=high` reported existing production dependency advisories. Dependency ranges for these runtime packages were not changed as part of the Wishlist feature.

| Package area | Reported severity/count | Notes |
|---|---|---|
| Backend runtime dependencies | 5 vulnerabilities: 2 critical, 1 high, 2 moderate | npm audit identified Mongoose, body-parser, proxy-addr, qs, and Morgan advisories |
| Frontend runtime dependencies | 4 vulnerabilities: 3 high, 1 moderate | npm audit identified Axios and React Router dependency advisories |

These are not caused by the wishlist code, but should be reviewed and upgraded in a separate dependency-security change. No `npm audit fix` was applied to avoid unreviewed runtime dependency changes in this feature implementation.

## Remaining Risks / Limitations

- Wishlist arrays are unbounded and the complete list is returned, as explicitly chosen by the stakeholder. Large user lists may increase response latency and User document size.
- API tests mock Mongoose model behavior; a live MongoDB integration run remains environment-dependent.
- Production dependency audit findings remain open as listed above.

## Approval Gate

Implementation and verification results approved by the stakeholder. No code-review phase was started in this task.
