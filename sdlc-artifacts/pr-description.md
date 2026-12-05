# PR: Add authenticated Wishlist feature

## Status

- Phase: Step 8 - PR Description
- Status: Approved
- Jira epic: [EPMCDMETST-74639](https://jiraeu.epam.com/browse/EPMCDMETST-74639)
- Jira stories:
  - [EPMCDMETST-74642](https://jiraeu.epam.com/browse/EPMCDMETST-74642) - Wishlist persistence and API
  - [EPMCDMETST-74643](https://jiraeu.epam.com/browse/EPMCDMETST-74643) - Wishlist UI

## Summary

Add a JWT-protected wishlist for authenticated shoppers. Users can save products from listings and product detail pages, view saved products at `/wishlist`, and remove products. The wishlist persists as Product references in each MongoDB User document and synchronizes through a shared React context.

Guest wishlist storage, localStorage wishlist persistence, guest-to-account merging, and social sharing are not included.

## Changes Made

### Backend

- Added `User.wishlist`, an empty-by-default array of `Product` ObjectIds.
- Added JWT-protected `GET /api/wishlist`, `POST /api/wishlist/:productId`, and `DELETE /api/wishlist/:productId` routes.
- Used `req.user._id` as the sole account scope; no client-supplied user ID is accepted.
- Validated Product ObjectIds and Product existence before mutations.
- Used MongoDB `$addToSet` and `$pull` for idempotent add/remove operations.
- Populated only UI-required Product fields in API responses.

### Frontend

- Added `WishlistContext` for shared list state, membership checks, API mutations, errors, and loading state.
- Added an account-scoped state guard so wishlist data is not exposed across account changes.
- Added a protected `/wishlist` page, authenticated header link and item count, and save/remove controls on product cards and product details.
- Added loading, empty, retry/error, and mutation feedback states.
- Added sign-in guidance rather than guest wishlist behavior.

### Tests and Tooling

- Added Jest/Supertest tests for schema and protected wishlist routes.
- Added Vitest/React Testing Library tests for Wishlist page, context, account switching, and ProductCard controls.
- Added `test` scripts and the corresponding test dependencies.

## Test Evidence

| Check | Result |
|---|---|
| Backend `npm test` | Passed: 2 suites, 9 tests |
| Frontend `npm test` | Passed: 3 files, 10 tests |
| Frontend `npm run build` | Passed |
| `git diff --check` | Passed |
| Live MongoDB integration | Not run; backend route tests use model mocks |
| Browser end-to-end testing | Not run |

The account-switch regression test first reproduced a cross-account wishlist state exposure. With stakeholder authorization, the context was updated to key data by owner and mask it during account changes; the full frontend suite then passed.

## Known Limitations and Follow-ups

- **Dependency advisories remain open.** Audits reported critical/high vulnerabilities in resolved production dependencies and critical advisories in the new Vitest toolchain. See [code-review.md](./code-review.md) and [verification.md](./verification.md) for audited packages and details. Dependency upgrades were not included in this feature change.
- **Production error responses may expose internal details.** The shared Express error handler currently returns `err.message` for unexpected 5xx errors. This medium-severity code-review finding remains open.
- **Wishlist size is unbounded.** By stakeholder decision, API responses include all saved items without pagination or a maximum size. Product fields are allow-listed; growth and response-size risks are documented.
- **No live database or browser E2E run.** Automated tests validate mocked database behavior and component/context flows, not a deployed end-to-end session.
- **Product detail UI has no dedicated component test.** ProductCard entry-point tests are present; the detail-page control remains covered indirectly by production build only.

## Reviewer Checklist

- [ ] Confirm all wishlist endpoints remain behind JWT `protect`.
- [ ] Verify controllers derive ownership from `req.user._id` only.
- [ ] Confirm ObjectId/Product validation and idempotent `$addToSet`/`$pull` behavior.
- [ ] Review account-scoped context state and account-switch regression coverage.
- [ ] Decide whether dependency remediation is required before merge; rerun audits after upgrades.
- [ ] Address or explicitly accept the production 5xx error-detail finding.
- [ ] Consider a focused ProductDetailsPage wishlist control test.
- [ ] Confirm the accepted unbounded response behavior is appropriate for release.
- [ ] Run live MongoDB integration and browser E2E checks where the release environment permits.

## Traceability

- Requirements: [requirements.md](./requirements.md)
- Architecture: [architecture.md](./architecture.md)
- Security/design review: [design-review.md](./design-review.md)
- Implementation plan: [impl-plan.md](./impl-plan.md)
- QA verification: [verification-report.md](./verification-report.md)
- Code review: [code-review.md](./code-review.md)
