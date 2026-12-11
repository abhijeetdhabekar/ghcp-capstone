# Wishlist Feature Verification Report

## Scope

Added backend route/controller integration tests and frontend component tests for the Wishlist feature. The backend tests mount the real Wishlist router and controller in an isolated Express app, while mocking JWT authentication, persistence models, and the MongoDB session. The frontend tests render `WishlistButton` and `WishlistPage` with mocked auth and wishlist contexts.

No production application logic was changed for this test task.

## Test coverage

### Backend — Jest and Supertest

Test file: `ecommerce-store/server/tests/wishlist.test.js`

- `GET /api/wishlist` returns the authenticated user's entries and current product data.
- `POST /api/wishlist` creates an entry in a transaction.
- Duplicate POST is idempotent and returns the existing entry.
- Invalid product IDs are rejected before database access.
- Missing products return 404.
- `DELETE /api/wishlist/:productId` uses both the authenticated user and product ID in its deletion filter.

The test middleware supplies a fixed mock user. Models and session operations are mocked, so the suite does not require a live MongoDB instance.

### Frontend — Vitest and React Testing Library

Test file: `ecommerce-store/client/src/__tests__/Wishlist.test.jsx`

- `WishlistButton` renders accessible saved/unsaved state, adds and removes items, disables while pending, displays request errors, and routes guests to login.
- `WishlistPage` renders loading and empty states, product details and remove action, removal errors, and the retry control.

Auth and wishlist contexts are mocked; these are component tests rather than browser/backend end-to-end tests.

## Commands and captured output

### Backend

Command: `cd ecommerce-store/server && npm test`

```text
> ecommerce-server@1.0.0 test
> jest --runInBand

Test Suites: 1 passed, 1 total
Tests:       6 passed, 6 total
Snapshots:   0 total
Time:        2.794 s, estimated 3 s
Ran all test suites.
```

### Frontend

Command: `cd ecommerce-store/client && npm test`

```text
> ecommerce-client@1.0.0 test
> vitest run

 RUN  v2.1.9 C:/Users/AbhijeetDhabekar/Capstone projects/ghcp/ecommerce-store/client

 ✓ src/__tests__/Wishlist.test.jsx (10 tests) 436ms

 Test Files  1 passed (1)
      Tests  10 passed (10)
   Start at  01:47:23
   Duration  4.77s (transform 262ms, setup 0ms, collect 775ms, tests 436ms, environment 2.20s, prepare 226ms)
```

### Production build

Command: `cd ecommerce-store/client && npm run build`

```text
> ecommerce-client@1.0.0 build
> vite build

vite v5.4.21 building for production...
transforming...
✓ 112 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.81 kB │ gzip:  0.45 kB
dist/assets/index-Db8FCvFQ.css    7.32 kB │ gzip:  2.01 kB
dist/assets/index-B8llPCFO.js   255.61 kB │ gzip: 81.98 kB
✓ built in 3.33s
```

## Result and limitations

All 16 tests passed, and the client production build succeeded. `git diff --check` also completed without errors.

Backend dependencies used: Jest 30 and Supertest 7. Frontend dependencies used: Vitest 2 (compatible with the existing Vite 5), React Testing Library, jest-dom, and jsdom.

The backend tests verify route/controller behavior with mocked persistence and transaction callbacks; they do not prove MongoDB replica-set transaction behavior or concurrent add/delete serialization against a real database. The frontend tests do not exercise a real browser or live API.

During dependency installation, npm reported 25 audit findings for the server dependency tree (21 moderate, 2 high, 2 critical) and 11 for the client dependency tree (4 moderate, 5 high, 2 critical). These findings were not investigated or remediated as part of this test task.
