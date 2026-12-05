# Wishlist Feature - Security and Design Review

## Status

- Phase: Step 3 - Design Review
- Status: Approved
- Architecture basis: [architecture.md](./architecture.md)
- Requirements basis: [requirements.md](./requirements.md)

## Review Summary

No exploitable security vulnerabilities were identified in the approved architecture.

The design correctly uses JWT authentication, derives the target user from the authenticated request context, validates MongoDB ObjectIds, validates Product existence, and uses atomic `$addToSet` and `$pull` operations. The embedded `User.wishlist` approach avoids a separate cross-document authorization surface and provides no direct route for one authenticated user to modify another user's wishlist.

## Security Findings

| # | Severity | Area | Finding | Confidence |
|---|----------|------|---------|------------|
| None | - | Authentication / Authorization / IDOR / JWT / MongoDB / React | No exploitable vulnerabilities identified | 9/10 |

## Review Areas

### Authentication and Authorization

- Every wishlist route is to be mounted behind `protect`.
- The JWT is resolved by the existing middleware and attached to `req.user`.
- Controllers derive ownership from `req.user._id`.
- No client-supplied user ID is accepted.
- The protected frontend route redirects unauthenticated users to login.

Agreed mitigation:

- Keep `router.use(protect)` in the wishlist router.
- Do not add optional public wishlist routes or alternate controllers that bypass `protect`.

### IDOR

- No wishlist endpoint includes a target user ID.
- Product operations update only the authenticated user's `User` document.
- Access to another user's wishlist is not possible through the documented API.

Agreed mitigation:

- In tests, assert that User A cannot read or mutate User B's wishlist.

### JWT Handling

- The existing bearer-token interceptor supplies the JWT.
- The existing JWT middleware validates signature and expiry.
- The existing Axios 401 interceptor removes stale local authentication state.

Agreed mitigation:

- Use the existing middleware and token interceptor without introducing a second JWT implementation.
- Do not store JWT data in React or the wishlist context.

### MongoDB and Data Integrity

- `User.wishlist` is the approved persistence model.
- Product references use `Schema.Types.ObjectId` with `ref: 'Product'`.
- `$addToSet` prevents duplicate entries atomically.
- `$pull` is idempotent.
- Product existence is checked before mutations.

Agreed mitigation:

- Add the wishlist field with `default: []`.
- Retain explicit ObjectId validation.
- Add controller tests for duplicate add and absent remove operations.

### Database Indexing

- `User._id` is already the primary index and is the lookup key for all wishlist operations.
- `User.wishlist` is not used as a standalone query key.
- No compound index is required for the approved embedded-array design.
- The documented separate Wishlist collection/compound index would increase complexity without a demonstrated performance need.

Agreed mitigation:

- Do not add a compound `_id`/`wishlist` index.
- Revisit indexing only if profiling shows a demonstrated query or scale problem.

### Wishlist Response Size

- The API populates only UI-required Product fields.
- The stakeholder explicitly chose to return all saved items without pagination or a maximum item count, waiving the original NFR-9 item-count bound.
- Large wishlist arrays can therefore increase response size and document growth; pagination or a separate collection should be reconsidered if observed scale warrants it.

### React Security and State

- Wishlist state contains populated Product data and no account credentials or JWT.
- `PrivateRoute` protects `/wishlist`.
- Logout clears wishlist state.
- API failures preserve the last known state and expose an error rather than reporting false success.

Agreed mitigation:

- Clear wishlist items and error state on logout.
- Keep membership and mutations in `WishlistContext`, not in localStorage.
- Add frontend tests for unauthenticated routing and API failure states.

### Input and Error Handling

- Invalid ObjectIds receive `400`.
- Missing Products receive `404`.
- Authentication failures receive `401`.
- Unexpected failures use the existing error middleware.

Agreed mitigation:

- Preserve existing Express try/catch and `asyncHandler` conventions.
- Keep generic database errors out of client response details in production.

## Risk Assessment

| Risk | Rating | Rationale |
|---|---|---|
| Cross-user IDOR | Low | Routes have no target user parameter; ownership comes from JWT context |
| Wishlist duplicates | Low | `$addToSet` provides an atomic duplicate guard |
| Invalid ObjectId or missing Product | Low | Explicit validation and Product lookup precede mutations |
| JWT bypass | Low | Shared route-level `protect` middleware is required |
| Data exposure | Low | Wishlist responses contain populated Product data, not passwords or auth secrets |
| MongoDB performance | Low | `_id` lookup and embedded array are suitable for the documented scope |
| Large wishlist response | Medium | All items are returned by stakeholder decision; Product fields are allow-listed, but item count is not capped |

## Agreed Mitigations

1. Add `User.wishlist` as an array of `Product` ObjectId references with an empty-array default.
2. Protect the complete wishlist router with `protect`.
3. Derive the user exclusively from `req.user._id`.
4. Validate each `productId` with `mongoose.isValidObjectId`.
5. Verify Product existence before add/remove operations.
6. Use `$addToSet` for add and `$pull` for remove.
7. Populate only for list responses and use existing API error middleware.
8. Keep `/wishlist` behind `PrivateRoute`.
9. Store no wishlist guest data in localStorage.
10. Add backend and frontend security-focused tests listed in this review.
11. Monitor wishlist document/response growth; implement pagination or a different persistence design only after a scope decision and evidence of need.

## Recommended Test Cases

### Backend

- Missing JWT is rejected with `401`.
- Invalid JWT is rejected with `401`.
- Invalid Product ObjectId is rejected with `400`.
- Missing Product is rejected with `404`.
- Valid add stores the Product once.
- Repeated add remains idempotent.
- Valid remove succeeds.
- Removing an absent wishlist item succeeds and remains unchanged.
- User A cannot read or mutate User B's wishlist.
- Database failures use the existing error response structure.

### Frontend

- `/wishlist` redirects unauthenticated users.
- Loading, populated, empty, and error states render correctly.
- Logout clears wishlist state.
- Add/remove operations update shared context state.
- A failed mutation exposes an error and does not report false success.

## Architectural Approval Conditions

The architecture may proceed to implementation when:

- The agreed mitigations are retained in implementation.
- The security test cases are included in the verification phase.
- No user-ID parameter or alternate unauthenticated route is introduced.
