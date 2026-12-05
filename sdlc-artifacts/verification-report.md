# Wishlist Feature - QA Verification Report

## Status

- Phase: Step 7 - QA Verification
- Status: Approved
- Scope: Backend API, Mongoose schema, React wishlist context, Wishlist page, and product-card entry point
- Related implementation verification: [verification.md](./verification.md)
- Related code review: [code-review.md](./code-review.md)

## Test Environment

- Node.js: `v26.13.1`
- npm: `11.20.0`
- Backend runner: Jest with Supertest
- Frontend runner: Vitest with React Testing Library and jsdom
- Database: No live MongoDB instance; backend route tests use isolated model mocks.

## Suites Executed

| Command | Result | Summary |
|---|---|---|
| `cd ecommerce-store/server; npm test` | Passed | 2 suites, 9 tests passed |
| `cd ecommerce-store/client; npm test` | Passed | 3 files, 10 tests passed |
| `cd ecommerce-store/client; npm run build` | Passed | Vite production build completed |

## Backend Coverage

Backend tests in `server/test/` cover:

- Missing and invalid bearer tokens.
- Populated and empty wishlist retrieval.
- Authenticated add and duplicate-add idempotency.
- Remove idempotency.
- Invalid ObjectId and nonexistent Product cases for add and remove.
- User wishlist schema default and Product reference.
- Authenticated user isolation in mutation behavior.

Result: **9/9 passed**.

## Frontend Coverage

Frontend tests cover:

- Wishlist page populated, empty, loading, error, and retry states.
- Protected route redirect for unauthenticated visitors.
- Remove action and API failure handling.
- Context logout clearing and mutation error behavior.
- ProductCard add action and unauthenticated sign-in guidance.
- Account-switch isolation regression.

Result: **10/10 passed**.

## Regression Found and Fixed

### QA-WL-01 - Previous account wishlist is observable during account switch

- Severity: Medium - privacy/correctness.
- Test: `WishlistContext > does not expose the previous account wishlist during an account switch`
- Initial result: The test captured a render with `userId: user-2` and `hasPreviousAccountItem: true` before the passive effect cleared the previous user's wishlist.
- Fix: Wishlist items and errors are now keyed to their owning user; context selectors mask state whenever the owner does not match the currently authenticated user. Loading also remains active while the current account has not loaded its own state.
- Verification: The regression test passes after the authorized fix. The complete frontend suite passes.
- Initial risk (resolved): A shared browser or direct account switch could briefly display the prior user's saved products before the fix.
- Status: Resolved and verified.

## Build and Output

The client production build completed successfully after the account-scoped state fix.

## Out of Scope / Not Verified

- Live MongoDB integration and persistence across process restarts were not exercised.
- No browser-driven end-to-end session was run.
- Dependency audit findings remain documented in [verification.md](./verification.md) and [code-review.md](./code-review.md).
- The all-items/no-pagination behavior follows the explicit stakeholder clarification.

## QA Conclusion

The backend and frontend suites pass, and the frontend production build succeeds. QA-WL-01 was fixed and is covered by a passing account-switch regression test. Live MongoDB integration and browser-driven end-to-end testing were not performed.

## Approval Gate

The account-switch fix and updated QA report were approved by the stakeholder.
