# Wishlist Feature

## Summary

Adds a persistent, authenticated Wishlist across the MERN storefront so shoppers can save products from listings or product details, revisit current product information, and remove saved items. The implementation uses owner-scoped Express endpoints and a separate indexed MongoDB collection, with shared React state, per-user cache hydration, and transaction coordination with product deletion. This delivers the approved Wishlist requirements and architecture documented through the SDLC walkthrough.

## Changes Made

### Backend

- Added [Wishlist.js](../ecommerce-store/server/models/Wishlist.js) for per-user/product saved-item records, server-generated timestamps, a unique compound index, and a product-leading cleanup index.
- Added [wishlistRoutes.js](../ecommerce-store/server/routes/wishlistRoutes.js) and mounted it in [server.js](../ecommerce-store/server/server.js) at `/api/wishlist`; all operations use the existing authentication middleware. The server change also allows localhost Vite origins on ports 5173–5175 in development to address the startup CORS issue; production remains restricted to the configured client origin.
- Implemented owner-scoped GET, POST, and DELETE behavior in [wishlistController.js](../ecommerce-store/server/controllers/wishlistController.js), including ObjectId validation, idempotent duplicate handling, current product details, and transactional add coordination.
- Updated [productController.js](../ecommerce-store/server/controllers/productController.js) to remove product wishlist entries transactionally when an admin deletes a product.
- Updated [Product.js](../ecommerce-store/server/models/Product.js) with a hidden revision field used to coordinate concurrent wishlist additions and product deletions.
- Updated [authMiddleware.js](../ecommerce-store/server/middleware/authMiddleware.js) so database lookup failures are not misreported as invalid JWTs.
- Added [wishlist.test.js](../ecommerce-store/server/tests/wishlist.test.js) with Jest/Supertest route/controller tests; updated [package.json](../ecommerce-store/server/package.json) and [package-lock.json](../ecommerce-store/server/package-lock.json) with test dependencies and the `npm test` script.

### Frontend

- Added [wishlistService.js](../ecommerce-store/client/src/services/wishlistService.js) for authenticated calls to the Wishlist API.
- Added [WishlistContext.jsx](../ecommerce-store/client/src/context/WishlistContext.jsx) for shared state, loading/error handling, authenticated per-user cache hydration, and stale-refresh invalidation after successful mutations.
- Added [WishlistButton.jsx](../ecommerce-store/client/src/components/WishlistButton.jsx) for accessible save/remove controls, pending/error feedback, and guest login navigation.
- Added [WishlistPage.jsx](../ecommerce-store/client/src/pages/WishlistPage.jsx) for saved product details, remove actions, loading/error handling, and empty state.
- Integrated the provider, protected route, navigation, product entry points, and styling in [main.jsx](../ecommerce-store/client/src/main.jsx), [App.jsx](../ecommerce-store/client/src/App.jsx), [Header.jsx](../ecommerce-store/client/src/components/Header.jsx), [ProductCard.jsx](../ecommerce-store/client/src/components/ProductCard.jsx), [ProductDetailsPage.jsx](../ecommerce-store/client/src/pages/ProductDetailsPage.jsx), and [index.css](../ecommerce-store/client/src/styles/index.css).
- Added [Wishlist.test.jsx](../ecommerce-store/client/src/__tests__/Wishlist.test.jsx) with Vitest/React Testing Library coverage; configured jsdom in [vite.config.js](../ecommerce-store/client/vite.config.js) and updated [package.json](../ecommerce-store/client/package.json) and [package-lock.json](../ecommerce-store/client/package-lock.json) with test dependencies and the `npm test` script.

## Test Evidence

- Backend: `cd ecommerce-store/server && npm test` — **1 suite passed; 6 tests passed**.
- Frontend: `cd ecommerce-store/client && npm test` — **1 test file passed; 10 tests passed**.
- Production build: `cd ecommerce-store/client && npm run build` — **passed; 112 modules transformed**.
- `git diff --check` — **passed**.

## Known Limitations

- Backend tests mock authentication, persistence models, and transaction callbacks. They do not prove transaction behavior or concurrent add/delete serialization against a live MongoDB deployment. The target MongoDB topology must support multi-document transactions.
- Frontend tests mock the auth and wishlist contexts; they do not cover a live browser/API end-to-end journey. Direct JWT rejection and cross-user behavior still need verification against the running API.
- The requirements artifact covers functional requirements only; non-functional requirements and edge cases remain deferred. Wishlist sharing and social features are out of scope.
- Follow-up hardening remains for JWT issuer/audience and revocation policy, localStorage token exposure in the presence of XSS, and validation of cached product data. Pagination may be needed if large wishlists are expected.
- Dependency installation reported 25 server-tree audit findings (21 moderate, 2 high, 2 critical) and 11 client-tree findings (4 moderate, 5 high, 2 critical). These were not investigated or remediated in this PR scope.

## Reviewer Checklist

- [ ] Confirm the implementation meets all nine functional requirements, including save entry points from listing and product detail.
- [ ] Verify owner scoping, JWT-protected routes, duplicate handling, and the intended MongoDB indexes.
- [ ] Confirm the target MongoDB topology supports transactions for wishlist additions and product deletion.
- [ ] Run backend/frontend tests and the client production build; manually verify save, refresh persistence, remove, and empty-state flows.
- [ ] Review the development CORS allowlist and confirm production remains restricted to the configured origin.
- [ ] Triage dependency audit findings and decide on JWT, cache-validation, and pagination follow-ups.
