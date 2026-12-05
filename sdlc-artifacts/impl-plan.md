# Wishlist Feature - Implementation Plan

## Status

- Phase: Step 4 - Implementation Planning
- Status: Approved
- Basis:
  - [requirements.md](./requirements.md)
  - [architecture.md](./architecture.md)
  - [design-review.md](./design-review.md)

## Objective

Implement an authenticated, MongoDB-persisted wishlist across the existing MERN storefront:

- Store `Product` ObjectIds in `User.wishlist`.
- Expose protected wishlist list/add/remove API operations.
- Add a protected Wishlist page and wishlist entry points.
- Synchronize state through a dedicated React context.
- Add focused backend and frontend verification.

Guest/localStorage wishlist behavior is explicitly out of scope.

## Sequencing Rules

1. Establish persistence before API work.
2. Establish authenticated API routes before frontend integration.
3. Establish context data synchronization before UI entry points.
4. Add the Wishlist page after the context contract is stable.
5. Integrate product entry points after shared context is available.
6. Add tests alongside the implementation, then run focused and build verification.

## Implementation Tasks

### Phase A - Backend Foundation

#### T1. Add Wishlist Field to User Model

Files:

- `ecommerce-store/server/models/User.js`

Work:

- Add `wishlist` as an array of `Product` references.
- Set `default: []`.
- Use `mongoose.Schema.Types.ObjectId` and `ref: 'Product'`.
- Preserve existing User fields and timestamps.

Dependencies: None.

Acceptance:

- New and existing User documents can represent an empty wishlist.
- Wishlist entries are Product ObjectIds.
- No separate Wishlist collection is introduced.

Estimate: 0.5 story points.

Requirements: FR-5, NFR-5.

#### T2. Complete the Wishlist Controller

Files:

- `ecommerce-store/server/controllers/wishlistController.js`

Work:

- Retain or implement `getWishlist`, `addToWishlist`, and `removeFromWishlist`.
- Validate `productId` with `mongoose.isValidObjectId`.
- Find the Product and return `404` when absent.
- Use `$addToSet` for add.
- Use `$pull` for remove.
- Update only `req.user._id`.
- Populate wishlist products and return normalized `{ success, count, wishlist }` responses.
- Ensure absent remove is successful and idempotent.
- Keep database failures under the existing error middleware.

Dependencies: T1.

Acceptance:

- Duplicate add produces one array entry.
- Remove absent item succeeds.
- Invalid and missing products produce clear errors.
- Cross-user mutation is not possible.

Estimate: 2 story points.

Requirements: FR-1 through FR-6, NFR-1, NFR-2, NFR-4, NFR-5, NFR-6.

#### T3. Register and Mount Wishlist Routes

Files:

- `ecommerce-store/server/routes/wishlistRoutes.js` (new)
- `ecommerce-store/server/server.js`

Work:

- Create protected routes:
  - `GET /`
  - `POST /:productId`
  - `DELETE /:productId`
- Mount the route with `router.use(protect)`.
- Register `/api/wishlist` in `server.js`.

Dependencies: T2.

Acceptance:

- Unauthenticated requests return `401`.
- All routes use the existing JWT middleware.
- No route accepts a target user ID.

Estimate: 1 story point.

Requirements: FR-6, NFR-1.

#### T4. Add Backend Focused Tests

Files:

- Existing or new Jest/Supertest test files under `ecommerce-store/server/test/`

Work:

- Add the backend test runner dependencies only if required by the project setup.
- Test missing/invalid JWT.
- Test valid add, duplicate add, remove existing, remove absent.
- Test invalid ObjectId and missing Product.
- Test cross-user isolation.
- Test list population and empty count.

Dependencies: T1, T2, T3.

Acceptance:

- Focused tests cover authenticated add/remove/list behavior.
- IDOR and idempotency cases are measurable.

Estimate: 2 story points.

Requirements: NFR-10 and design-review test recommendations.

### Phase B - Frontend State Foundation

#### T5. Create Wishlist Context

Files:

- `ecommerce-store/client/src/context/WishlistContext.jsx` (new)
- `ecommerce-store/client/src/main.jsx`

Work:

- Create `WishlistContext` and `useWishlist`.
- Own `items`, `loading`, `error`, and mutation functions.
- Implement `refreshWishlist`, `addToWishlist`, `removeFromWishlist`, and `isInWishlist`.
- Replace context items with the API response after mutations.
- Clear wishlist state on logout.
- Add `WishlistProvider` below `AuthProvider` and `CartProvider`.
- Do not store wishlist Product IDs or lists in localStorage.

Dependencies: T3, because API behavior must exist before frontend contracts are exercised.

Acceptance:

- Context exposes synchronized product membership and item count.
- One mutation updates all consumers.
- Logout removes account-specific state.
- Guest state is not persisted.

Estimate: 2 story points.

Requirements: FR-10, FR-11, FR-13.

### Phase C - Frontend Pages and Entry Points

#### T6. Add the Protected Wishlist Route and Page

Files:

- `ecommerce-store/client/src/pages/WishlistPage.jsx` (new)
- `ecommerce-store/client/src/App.jsx`
- `ecommerce-store/client/src/components/Header.jsx`

Work:

- Add `/wishlist` behind `PrivateRoute`.
- Add the Wishlist link for authenticated users.
- Render loading, error, populated item, and empty states.
- Add per-item remove control.
- Add a "Continue shopping" link to `/`.

Dependencies: T5.

Acceptance:

- Authenticated users can open `/wishlist`.
- Unauthenticated users are redirected by `PrivateRoute`.
- Empty state matches the requirements.

Estimate: 2 story points.

Requirements: FR-7, FR-8, FR-9, FR-10, FR-12.

#### T7. Add Wishlist Controls to Product Views

Files:

- `ecommerce-store/client/src/components/ProductCard.jsx`
- `ecommerce-store/client/src/pages/ProductDetailsPage.jsx`

Work:

- Read authenticated user state and WishlistContext membership.
- Render add/remove controls only for authenticated users.
- Provide login guidance for unauthenticated users without a functioning guest wishlist.
- Prevent nested links or controls with invalid click behavior.
- Update button state immediately from context/API response.

Dependencies: T5.

Acceptance:

- Listing and detail views expose consistent wishlist controls.
- Controls update membership and product count.
- No guest wishlist action is implemented.

Estimate: 2 story points.

Requirements: FR-11, FR-12, FR-13.

#### T8. Add Frontend Focused Tests

Files:

- New React Testing Library/Vitest or existing chosen test files under `ecommerce-store/client/src`

Work:

- Test protected route behavior.
- Test loading, populated, empty, and API failure states.
- Test add/remove membership updates.
- Test logout state clearing.
- Test unauthenticated entry-point guidance.

Dependencies: T5, T6, T7.

Acceptance:

- Focused tests cover the design-review frontend cases.
- Existing client build remains successful.

Estimate: 2 story points.

Requirements: FR-9, FR-10, FR-11, NFR-7, NFR-10.

### Phase D - Integration and Verification

#### T9. Integrate and Verify the Complete Flow

Files:

- The files changed by T1-T8

Work:

- Start the API and client.
- Verify login, add, refresh, remove, empty state, and unauthorized access.
- Run backend and frontend test commands.
- Run `npm run build` in the client.
- Record any environment or test tooling setup required.

Dependencies: T4 and T8.

Acceptance:

- `GET`, `POST`, and `DELETE` behave through the running storefront.
- Wishlist persists across refresh and re-login.
- UI states and responsive behavior are usable.

Estimate: 2 story points.

Requirements: All functional acceptance criteria.

#### T10. Final Review and SDLC Evidence

Files:

- Changed implementation files
- `sdlc-artifacts/verification.md`
- Walkthrough evidence

Work:

- Review diff for security and scope compliance.
- Confirm no guest/localStorage wishlist implementation.
- Confirm no client-supplied user ID or public wishlist route.
- Document test commands and outcomes.
- Record remaining risks or environment gaps.

Dependencies: T9.

Acceptance:

- Implementation matches approved requirements and architecture.
- Verification results are recorded in the required artifact.
- No known critical or high review issues remain.

Estimate: 1 story point.

## Dependency Sequence

```mermaid
flowchart TD
    T1[T1 User wishlist field] --> T2[T2 Wishlist controller]
    T2 --> T3[T3 Wishlist routes]
    T3 --> T4[T4 Backend tests]
    T3 --> T5[T5 WishlistContext]
    T5 --> T6[T6 Wishlist page]
    T5 --> T7[T7 Product entry points]
    T6 --> T8[T8 Frontend tests]
    T7 --> T8
    T4 --> T9[T9 Integration verification]
    T8 --> T9
    T9 --> T10[T10 Final review and evidence]
```

## Definition of Done

- Authenticated `GET`, `POST`, and `DELETE` wishlist operations work.
- `$addToSet` and `$pull` are used for idempotent mutations.
- `User.wishlist` persists Product references in MongoDB.
- `/wishlist` is protected and displays loading, list, empty, and error states.
- Listing/detail entry points synchronize through `WishlistContext`.
- Guest wishlist behavior is absent.
- JWT and IDOR tests pass.
- Duplicate add and absent remove behavior pass.
- Client builds successfully.
- Verification evidence is saved under `sdlc-artifacts/`.

## Estimated Effort

| Phase | Tasks | Story Points |
|---|---|---:|
| Backend foundation | T1-T4 | 5.5 |
| Frontend state | T5 | 2 |
| Frontend UI | T6-T8 | 6 |
| Integration and review | T9-T10 | 3 |
| Total | T1-T10 | 16.5 |

## Test and Tooling Decisions

The backend currently has no Jest/Supertest or test script, and the frontend currently has no React Testing Library/Vitest setup. Implementation planning therefore includes test-tool setup as part of T4 and T8.

Recommended setup:

- Backend: Jest and Supertest.
- Frontend: Vitest and React Testing Library.
- Backend test database: MongoDB memory server or an isolated test database.
- Frontend tests: mock the Axios API module or API endpoints.

These are implementation choices, not scope changes. Dependency manifests should be updated only after implementation approval.

## Risk Register

| Risk | Mitigation |
|---|---|
| Existing wishlist controller is present but not wired | T2 reviews and completes it, T3 explicitly mounts it |
| Existing User model lacks wishlist field | T1 adds schema field with default |
| Product UI controls are only links/card-level | T7 adjusts layout without breaking card navigation |
| 401 state clearing may remove auth data | Existing Axios interceptor and context logout behavior remain compatible |
| Test tooling is absent | T4/T8 add the smallest focused Jest/Supertest and Vitest/RTL setups |
| Frontend context timing at login/logout | T5 refreshes after authenticated state and clears on logout |

## Traceability

| Task | Requirements / Acceptance |
|---|---|
| T1 | FR-5, NFR-5 |
| T2 | FR-1-FR-6, AC-1-AC-4, AC-8 |
| T3 | FR-6, AC-7 |
| T4 | NFR-10, design review backend tests |
| T5 | FR-10-FR-13 |
| T6 | FR-7-FR-10, AC-5-AC-7, AC-9 |
| T7 | FR-11-FR-13 |
| T8 | NFR-10, design review frontend tests |
| T9 | All acceptance criteria |
| T10 | Verification and scope compliance |
