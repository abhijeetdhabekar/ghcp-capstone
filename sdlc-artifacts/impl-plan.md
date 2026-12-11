# Wishlist Feature — Dependency-Ordered Implementation Plan

## Plan basis

This plan turns the agreed functional requirements, architecture, and security review into implementation work across `ecommerce-store/server` and `ecommerce-store/client`.

Key design decisions carried forward:

- Wishlist entries are separate records referencing `User` and `Product`.
- The server derives ownership from the authenticated `req.user._id`; every wishlist route is protected.
- A user-keyed localStorage cache is approved for authenticated UI hydration only; the API is authoritative, and the cache is cleared on logout/account switch. No guest wishlist is included.
- A unique `{ user: 1, product: 1 }` index is the duplicate guard. Duplicate adds, including concurrent duplicates, succeed idempotently.
- Product deletion cascades to associated wishlist entries. Prefer a transaction; if the deployed MongoDB topology does not support transactions, implement reliable retry/reconciliation.
- Current product fields are read from `Product`, not duplicated as stale wishlist snapshots.
- JWT claim/storage hardening remains a separate cross-cutting security decision; this feature reuses the existing `protect` middleware and tests its behavior.
- No wishlist test files or `test` scripts were found in either package. Add a minimal test foundation as part of the testing phase.

## Pre-implementation gate

The current worktree marks `ecommerce-store/server/controllers/wishlistController.js` as deleted. The implementation team must confirm whether this is intentional with the maintainer before restoring or recreating it; do not overwrite or revert the existing worktree state without approval. Also confirm MongoDB transaction support before committing to the product-deletion implementation strategy.

## 1. Backend Data & API layer

| ID | Task | Depends on | Primary role |
|---|---|---|---|
| BE-0 | Confirm baseline and database capabilities | None | Tech Lead / Backend |
| BE-1 | Create WishlistEntry model and indexes | BE-0 | Backend |
| BE-2 | Implement wishlist controller operations | BE-1 | Backend |
| BE-3 | Implement product-deletion cascade | BE-1, BE-0 | Backend |
| BE-4 | Add protected routes and mount the API | BE-2, BE-3 | Backend |

### BE-0 — Confirm baseline and database capabilities

- Review the existing worktree deletion of `wishlistController.js` with the maintainer; agree whether to recreate the controller or preserve the deletion until a later change.
- Confirm development/test/production MongoDB topology and whether multi-document transactions are available.
- Confirm the API contract from `architecture.md`: `GET /api/wishlist`, `POST /api/wishlist` with `productId`, and `DELETE /api/wishlist/:productId`.

**Exit criteria:** controller file handling and product-deletion consistency strategy are agreed; no existing user changes are discarded.

### BE-1 — Create WishlistEntry model and indexes

- Add a Mongoose model with required `user` and `product` ObjectId references and server-generated `savedAt`.
- Add a unique compound index on `{ user: 1, product: 1 }`.
- Add a product-leading index such as `{ product: 1 }` to support the agreed deletion cascade.
- Check query plans before retaining a standalone `{ user: 1 }` index; the compound index may already serve owner-leading queries.
- Ensure index creation is part of the deployment path and fails visibly if existing data violates uniqueness.

**Acceptance:** one user/product pair cannot be stored twice; owner and product lookups can use the intended indexes; dates are server-generated.

### BE-2 — Implement wishlist controller operations

- Implement list, add, and remove using `req.user._id` as the only owner identity.
- Validate product IDs before database lookup; reject malformed IDs with 400 and unknown products on add with 404.
- For list, query only the authenticated user's entries and populate only the required current product fields (image, name, price, availability). Return an empty array for an empty wishlist; safely handle a missing product reference.
- For add, create the entry and return a created response for a new item. On duplicate-key race, verify the same user/product pair exists and return idempotent success. Do not convert unrelated duplicate-key errors into success.
- For remove, delete by both authenticated user and product. Repeated removal is harmless and does not reveal another user's saved state.
- Preserve the existing `{ success, ... }` response/error convention and avoid success-shaped fallbacks on database failures.

**Acceptance:** sequential and concurrent duplicate adds result in exactly one entry; all operations remain owner-scoped; product data reflects current catalog values.

### BE-3 — Implement product-deletion cascade

- Update the existing admin product deletion flow so associated wishlist entries are also removed.
- Use a MongoDB transaction for the product and wishlist-entry deletion when supported.
- If transactions are unavailable, implement the agreed retry/reconciliation approach; do not report a complete deletion while associated entry cleanup is silently incomplete.
- Verify the `{ product: 1 }` index is used for cleanup.

**Acceptance:** deleting a product leaves no wishlist references after successful completion; failures are visible and recoverable without silently losing consistency.

### BE-4 — Add protected routes and mount the API

- Create/register the wishlist router and mount it at `/api/wishlist` in `server.js`.
- Apply the existing `protect` middleware to every list/add/remove route. Do not rely on React route protection for API authorization.
- Ensure requests cannot select an owner using a body, query, or path `userId`; every query and mutation uses `req.user._id`.
- Return consistent statuses: 401 for missing/invalid/expired authentication, 400 for malformed input, 404 for an unknown product, and appropriate server errors for unexpected/database failures.
- Keep error responses safe for production and let unrelated failures reach the global error handler.

**Acceptance:** direct unauthenticated API calls are rejected; cross-user access attempts cannot read or modify another shopper's wishlist.

**Phase gate:** review backend routes, data ownership, duplicate handling, and product-deletion behavior before moving to frontend work.

## 2. Frontend State & Service layer

| ID | Task | Depends on | Primary role |
|---|---|---|---|
| FE-1 | Add wishlist API service | BE-4 | Frontend |
| FE-2 | Add shared wishlist state | FE-1 | Frontend |

### FE-1 — Add wishlist API service

- Add a focused client API module for list/add/remove operations.
- Use the existing Axios instance so its configured API base URL and JWT interceptor remain in effect.
- Keep request/response mapping in the service; surface rejected requests to callers rather than treating failures as success.

**Acceptance:** service calls match the backend contract and require no client-supplied owner ID.

### FE-2 — Add shared wishlist state

- Add a `WishlistContext` or equivalent shared hook for entries, load status, errors, and pending item mutations.
- Place its provider under `AuthProvider` in `main.jsx` so wishlist loading can follow authenticated user changes.
- Load from the API when the authenticated user becomes available; clear account-specific in-memory state on logout or account switch, then load the newly authenticated account's server data.
- Use a user-keyed localStorage cache only as provisional UI state while the server is refreshed. Replace it with successful API results, update it only after successful mutations, and clear the previous account's cache on logout/account switch.
- Update state only after successful mutations, or implement an explicit optimistic update with rollback on failure.
- Prevent duplicate clicks while an item operation is pending and distinguish an empty successful list from a failed load.

**Acceptance:** refresh/login restores the server-backed list; account changes do not expose stale items; API failures remain visible to the UI.

**Phase gate:** review state ownership, auth lifecycle, and failure handling before building UI consumers.

## 3. Frontend UI Components

| ID | Task | Depends on | Primary role |
|---|---|---|---|
| UI-1 | Add wishlist controls to product surfaces | FE-2 | Frontend |
| UI-2 | Build Wishlist page and item management | FE-2 | Frontend |
| UI-3 | Wire route and navigation | UI-2 | Frontend |

### UI-1 — Add wishlist controls to product surfaces

- Add save/already-saved and pending states to `ProductCard` and `ProductDetailsPage`.
- Keep wishlist state consistent between listing cards, details, and the Wishlist page through the shared state layer.
- Because `ProductCard` is itself a product link, prevent button interaction from unintentionally navigating to product details.
- Show actionable feedback on add failure and do not display a product as saved unless the API confirms it.

**Acceptance:** shoppers can save from both required entry points; failed/pending actions do not show false success or issue duplicate requests.

### UI-2 — Build Wishlist page and item management

- Create the Wishlist page with loading, populated, empty, and error states.
- Render current product image, name, price, availability, and a link to product details.
- Add a remove action; remove the item from the visible list only after successful completion, and show an error while retaining it if the request fails.
- In the empty state, explain that no items are saved and provide **Continue shopping** navigation to `/`.
- Handle a product that is unavailable or no longer resolves without breaking the rest of the list.

**Acceptance:** list, remove, empty-state, and failure behaviors match FR-04, FR-05, FR-07, and FR-08.

### UI-3 — Wire route and navigation

- Add `/wishlist` inside the existing `PrivateRoute` section in `App.jsx`.
- Add a Wishlist link in `Header` for logged-in shoppers.
- Preserve the existing login return-path behavior for protected navigation.

**Acceptance:** logged-in shoppers can navigate to the Wishlist page; API authorization remains authoritative even if client routing is bypassed.

## 4. Testing & Verification

| ID | Task | Depends on | Primary role |
|---|---|---|---|
| QA-0 | Select and configure test foundation | BE-4, FE-2 | Tech Lead / QA |
| QA-1 | Add backend unit and integration coverage | QA-0, BE-4 | Backend / QA |
| QA-2 | Add frontend component and state coverage | QA-0, UI-3 | Frontend / QA |
| QA-3 | Run end-to-end verification and sign-off | QA-1, QA-2 | QA / Tech Lead |

### QA-0 — Select and configure test foundation

- Agree on minimal backend and frontend test runners and add only required test dependencies/scripts.
- Configure isolated test data/database settings; never point automated tests at production data.
- For transaction tests, use a test MongoDB topology that supports transactions or exercise and verify the agreed fallback path.

**Acceptance:** developers and CI can run the relevant server and client tests with documented package scripts.

### QA-1 — Backend unit and integration coverage

- Model/index: required references, unique user/product pair, and product-leading cleanup index.
- Authentication: missing, malformed, invalid, and expired JWTs return 401 on every wishlist endpoint.
- Authorization: shopper A cannot list, delete, or infer shopper B's entries; client-supplied owner IDs cannot override `req.user._id`.
- Validation: malformed ObjectIds return 400; valid but nonexistent products return 404 on add.
- Integrity: repeated and concurrent adds yield exactly one entry and successful idempotent results; unrelated duplicate-key failures remain errors.
- Removal: repeated and non-owned removals are harmless and do not disclose another user's saved state.
- Lifecycle: data persists across requests/refresh; product deletion cascades atomically or follows the tested retry/reconciliation path.
- Indexes: verify representative owner-list and product-cleanup queries with `explain()`.

### QA-2 — Frontend component and state coverage

- Product listing and product detail save actions; pending state prevents repeated submissions.
- Authenticated Header link and private Wishlist route.
- Wishlist loading, populated, empty, and API error states.
- Remove success and failure behavior; failed requests do not remove items or show success.
- Account switch/logout clears stale in-memory wishlist data.
- ProductCard wishlist button does not trigger the enclosing product link.

### QA-3 — End-to-end verification and sign-off

- Run the new server and client test scripts and the client production build.
- Manually verify: sign in → save from listing → save from details → refresh → open Wishlist → inspect current details → remove → verify empty state and Continue shopping.
- Verify direct unauthenticated API access and cross-user attempts fail.
- Record test outcomes, known limitations, and index/transaction decisions.

**Final gate:** obtain maintainer review of test results and behavior before declaring the feature complete or committing changes.
