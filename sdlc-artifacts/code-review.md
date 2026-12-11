# Wishlist Feature Code Review

## Scope and outcome

Reviewed the Wishlist implementation in `ecommerce-store/server/` and `ecommerce-store/client/` against `sdlc-artifacts/requirements.md`, with attention to correctness, authentication and authorization, data integrity, error handling, and maintainability. The findings table captures review-time findings; follow-up remediation is recorded at the end of this report.

The core feature is present: authenticated list/add/remove endpoints, owner-scoped database operations, duplicate protection through a unique compound index, and client-side loading, error, empty-state, and per-user cache handling. No direct IDOR or query-injection issue was identified. The findings below are risks that should be addressed or explicitly accepted.

## Findings

| # | Severity | File | Lines | Vulnerability | Confidence |
|---|----------|------|-------|---------------|------------|
| 1 | 🟡 MEDIUM | [WishlistContext.jsx](../ecommerce-store/client/src/context/WishlistContext.jsx) | 111-130, 175-230 | An in-flight refresh can overwrite a successful add/remove with an older server snapshot, leaving the UI stale or resurrecting a removed item. Mutations do not invalidate outstanding refresh requests. | 9/10 |
| 2 | 🟡 MEDIUM | [wishlistController.js](../ecommerce-store/server/controllers/wishlistController.js), [productController.js](../ecommerce-store/server/controllers/productController.js) | 71-90, 126-141 | An add can pass its product-existence check and insert after a concurrent product-delete cascade has already removed wishlist rows, leaving an orphan wishlist entry. The check and insert are not coordinated with deletion. | 8/10 |
| 3 | 🟡 MEDIUM | [authMiddleware.js](../ecommerce-store/server/middleware/authMiddleware.js), [axios.js](../ecommerce-store/client/src/api/axios.js) | 9-24, 17-22 | The auth middleware maps database lookup failures as well as JWT failures to 401. The client then clears stored credentials on any 401, so a transient database outage can incorrectly log out the shopper. | 9/10 |
| 4 | ⚪ LOW | [productController.js](../ecommerce-store/server/controllers/productController.js) | 126-141 | Product deletion depends on MongoDB transactions. If deployed against a standalone MongoDB topology, deletion will fail; transaction support in the target environment was not verified. | 8/10 |
| 5 | ⚪ LOW | [WishlistContext.jsx](../ecommerce-store/client/src/context/WishlistContext.jsx), [WishlistPage.jsx](../ecommerce-store/client/src/pages/WishlistPage.jsx) | 27-44, 77-100 | Cached items are checked only for a string `productId`; malformed or manually altered product fields can render broken links or invalid price/availability values while offline. | 8/10 |
| 6 | ⚪ LOW | [authMiddleware.js](../ecommerce-store/server/middleware/authMiddleware.js) | 9-13 | JWT signature and expiry are verified, but issuer/audience and revocation policy are not explicitly enforced. This is a hardening gap, not an observed authentication bypass. | 8/10 |

## Detailed recommendations

### 1. Prevent stale refreshes from replacing mutations

On successful add/remove, invalidate any refresh request that started earlier, or use a state version so responses are applied only if they are newer than the latest mutation. Preserve the existing request invalidation on account changes. Add focused tests where a delayed GET resolves after an add and after a remove.

### 2. Coordinate wishlist additions with product deletion

The add flow checks for a product and then creates a wishlist row; product deletion separately removes wishlist rows and deletes the product in a transaction. These independent operations permit an add/delete interleaving. Coordinate both operations through a shared product lifecycle write or another mechanism that ensures a conflicting change is detected, or introduce durable orphan cleanup/reconciliation. Add a concurrency test for the interleaving.

### 3. Distinguish invalid authentication from dependency failures

Keep JWT verification failures as 401 responses, but handle failures from `User.findById` as server/dependency errors rather than invalid credentials. This avoids triggering the client interceptor's credential-clearing behavior during a database outage. Preserve explicit handling for a validly signed token whose user no longer exists.

### 4. Verify transaction support before deployment

Confirm that the configured MongoDB deployment supports multi-document transactions. If the application must support standalone MongoDB, redesign product deletion and wishlist cleanup to work without a transaction while preserving a reliable cleanup strategy.

### 5. Validate cached data before rendering

Validate the cached product fields needed by `WishlistPage` before hydrating the UI, or cache only identifiers and rely on validated server responses for product display. Treat invalid cache data as a cache miss and surface any storage read/write errors using the existing warning behavior.

### 6. Define JWT claim policy

If tokens are intended for multiple issuers, audiences, or services, pass the expected issuer/audience to `jwt.verify` and document the token revocation/session policy. No direct IDOR was found: wishlist routes are protected and lookups use the authenticated user's ID rather than a caller-supplied owner ID. Product identifiers are validated before database lookup, and query shapes are fixed.

## Checklist notes

- **Correctness:** The expected list/add/remove operations and wishlist UI are implemented. The asynchronous refresh race is the main observed client correctness issue.
- **Security:** Wishlist routes use JWT protection and owner-scoped queries; no direct IDOR or injection path was identified. JWT claim policy remains a hardening consideration.
- **Error handling:** API failures are surfaced in the wishlist flow. The broad authentication catch can misclassify database failures as 401 responses.
- **Data integrity and indexing:** Duplicate additions are handled and the model has a unique `{ user, product }` compound index, plus a product-leading index for cleanup. The add/delete race remains.
- **Performance:** The current list response is not paginated. No explicit wishlist size limit was found in the requirements; consider pagination or a documented maximum if large lists are expected.
- **Testing:** No application test/spec files or `test` scripts were found in the server or client packages. Race behavior, authorization isolation, and failure handling therefore lack automated coverage.

## Review disposition

The user approved fixes for findings 1-3. The implementation now invalidates outstanding wishlist refreshes after a successful mutation, allows database lookup errors in authentication middleware to reach the 500 error path, and coordinates wishlist addition with product deletion through a shared product-document write in MongoDB transactions.

Validation should include focused delayed-response tests for add/remove, an auth middleware test distinguishing JWT failures from database outages, and a MongoDB-backed concurrent add/delete test. The repository currently has no application test/spec files or test scripts. Transaction-capable MongoDB topology remains a deployment prerequisite.
