# Wishlist Architecture — Security & Design Review

## Review scope

Reviewed [architecture.md](./architecture.md) against the requested areas: JWT authentication and authorization, IDOR, duplicate-write integrity, race handling, and MongoDB indexes. Existing authentication, API error handling, and token-storage code were inspected to validate integration risks.

The Wishlist route, controller, and persistence model are not currently available for enforcement-level verification. Findings about wishlist behavior are therefore design gaps or implementation requirements, not confirmed exploitable wishlist vulnerabilities.

## Findings

| # | Severity | Confidence | Location | Finding | Mitigation |
|---|---|---:|---|---|---|
| 1 | 🟠 HIGH* | 8/10 | [axios.js](../ecommerce-store/client/src/api/axios.js:8) | The existing client stores and reads the bearer token from `localStorage`. An exploitable XSS could steal it. No XSS was demonstrated in this review; this is a conditional exposure. | As cross-cutting auth hardening, consider moving tokens to `HttpOnly`, `Secure`, appropriately `SameSite` cookies and add CSRF defenses. In the interim, apply strong output encoding, avoid unsafe HTML, and use a restrictive Content Security Policy. |
| 2 | 🟡 MEDIUM | 9/10 | [errorMiddleware.js](../ecommerce-store/server/middleware/errorMiddleware.js:19) | The existing global handler maps MongoDB duplicate-key errors to HTTP 400. A concurrent duplicate wishlist add would therefore violate the architecture's idempotent-success behavior unless handled before reaching this handler. | In the wishlist add operation, handle only the duplicate-key error for the `{ user, product }` unique index; verify that the same pair exists and return the existing entry as success. Do not convert unrelated duplicate-key errors into success. |
| 3 | 🟡 MEDIUM | 8/10 | [authMiddleware.js](../ecommerce-store/server/middleware/authMiddleware.js:12), [generateToken.js](../ecommerce-store/server/config/generateToken.js:4) | JWT verification checks the signature and expiry, while token issuance sets a seven-day expiry. The current flow does not define issuer/audience validation or a revocation mechanism for password changes or account disablement. | For the wishlist, retain `protect` on every endpoint. As a broader auth improvement, explicitly constrain the accepted algorithm and validate issuer/audience where applicable; define token revocation/session-version behavior for account changes. |
| 4 | ⚪ LOW | 7/10 | [architecture.md](./architecture.md:45) | The `{ user: 1, product: 1 }` unique index supports owner-scoped lookup through its leading `user` key. The separately proposed `{ user: 1 }` index may duplicate that access path and add storage/write overhead. Cascade cleanup also needs an efficient reverse lookup by product. | Keep the unique compound index. Validate the owner-list query with `explain()` before retaining a separate `{ user: 1 }` index. Because product deletion will cascade to wishlist entries, add a `{ product: 1 }` index (or equivalent product-leading index) for cleanup. |
| 5 | ⚪ LOW | 8/10 | [architecture.md](./architecture.md:47) | Product deletion behavior was previously left open between omitting, representing, or removing unresolved wishlist entries. A partial cascade could leave orphaned entries. | **Decision recorded below:** cascade-delete wishlist entries when a product is deleted. Perform the product and wishlist-entry deletion atomically in a MongoDB transaction where supported. If the deployment cannot support transactions, use a reliable retry/reconciliation mechanism and do not report cleanup as complete until it succeeds. |

*The HIGH rating is conditional on an exploitable XSS; this review did not establish that one exists.

## Security and authorization assessment

- **No explicit IDOR path is specified in the reviewed design.** It says ownership comes from the authenticated identity, prohibits a client-provided `userId`, and scopes removal by owner and product.
- **Implementation enforcement is unverified.** Apply the existing `protect` middleware to every wishlist route. Derive the owner exclusively from `req.user._id`; use that owner in every database read, insert, and delete filter. Never trust a body, query, or path `userId`.
- A caller who substitutes another product ID must be able to affect only their own relationship. A delete for an item not owned by that caller should be harmless and must not disclose whether another shopper saved it.
- Return 401 for missing, malformed, invalid, or expired tokens. Do not allow the React route guard to substitute for API authorization.
- Existing JWT storage in `localStorage` is a conditional token-theft risk if XSS is present. It is not evidence of an IDOR or of a confirmed XSS vulnerability.

## Data integrity and race handling

- **Agreed:** enforce uniqueness for each user/product pair with a MongoDB unique compound index on `{ user: 1, product: 1 }`.
- **Agreed:** wishlist add is idempotent. Return a successful existing-item result if the pair is already present, including when concurrent requests race.
- The database unique index, not a prior read alone, must be the final duplicate guard. A read-then-insert sequence without the index is race-prone.
- Catch and classify the duplicate-key error in the add operation. Confirm the conflicting key is the intended user/product pair before returning success. Allow other database errors to reach normal error handling.
- Scope removal with both `user` and `product`; a missing relationship is an idempotent result. Test repeated removals and simultaneous add/remove requests.
- Product existence should be checked when saving. Concurrent deletion of a product during add/list must not return another user's data or fail the entire wishlist response.
- Serialize add and delete through a write to the same product document inside their MongoDB transactions. The wishlist add increments a hidden product revision before inserting its entry; product deletion writes/deletes that product in its cascade transaction. This makes an overlapping transaction conflict and retry rather than leaving an orphan entry.

## Indexing and performance

| Index | Purpose | Review |
|---|---|---|
| Unique `{ user: 1, product: 1 }` | Enforces pair uniqueness and supports user-leading queries | Required. |
| `{ user: 1 }` | Owner-only list/delete queries | Potentially redundant because `user` is the leading field of the compound index. Confirm with query plans before keeping both. |
| `{ product: 1 }` | Find entries for product-deletion cascade | Required by the agreed cascade policy unless an equivalent product-leading index is used. |

Use an `explain()` plan with representative wishlist sizes and the actual owner-scoped list/delete filters before adding redundant indexes. Indexes improve reads but increase storage and write cost.

## Agreed design decisions

1. **Authentication and ownership:** every wishlist endpoint is protected by server-side JWT authentication; the server derives the shopper from `req.user._id`, and all wishlist operations are owner-scoped.
2. **Uniqueness:** MongoDB enforces one entry per `{ user, product }` using a unique compound index.
3. **Duplicate add behavior:** duplicate adds, including concurrent duplicates, are successful and idempotent. The wishlist controller must handle the relevant duplicate-key race before the global handler turns it into HTTP 400.
4. **Product deletion:** cascade-delete wishlist entries when a product is deleted. Prefer a transaction for deleting the product and its entries together; otherwise use reliable retry/reconciliation.
5. **Index strategy:** retain the unique compound index; validate whether the standalone user index adds value; provide a product-leading index for the cascade cleanup query.
6. **Cross-cutting authentication risks:** JWT claim/revocation hardening and token storage changes are recorded as recommendations for the authentication design. They are not wishlist code changes in this review.
7. **Add/delete race:** wishlist addition and product deletion write the shared product document within transactions so MongoDB detects conflicting operations. Transaction-capable MongoDB deployment is required.

### Client cache clarification

For frontend implementation, an authenticated-only, per-user localStorage cache is approved as provisional UI hydration. The server remains authoritative; API mutations must succeed before the cache changes, and the cache is cleared on logout/account switch. This does not add guest-wishlist support and does not change the separate JWT-in-localStorage risk finding.

## Required implementation tests

- Unauthenticated requests to list, add, and remove return 401.
- User A cannot list, remove, or otherwise affect User B's entries by changing product IDs or request payloads.
- Client-supplied owner IDs are ignored or rejected; they never override `req.user._id`.
- Two simultaneous adds for the same pair create exactly one entry and both resolve to an idempotent successful outcome.
- Duplicate-key errors for unrelated indexes are not hidden as wishlist success.
- Invalid ObjectIds return a client error; valid but nonexistent products return not found on add.
- Removing a nonexistent or non-owned entry is idempotent and does not reveal another user's saved state.
- Product deletion removes its wishlist entries atomically where transactions are supported; failure/retry behavior is verified otherwise.
- Owner-scoped list and product-cascade queries use the intended indexes as confirmed by `explain()`.
- Invalid, expired, and revoked tokens are rejected by the API even if the client-side route is bypassed.
