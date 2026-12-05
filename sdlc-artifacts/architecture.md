# Wishlist Feature - Architecture

## Status

- Phase: Step 2 - Architecture
- Status: Approved
- Requirements basis: [requirements.md](./requirements.md)
- Epic: [EPMCDMETST-74639](https://jiraeu.epam.com/browse/EPMCDMETST-74639)
- Stories: [EPMCDMETST-74642](https://jiraeu.epam.com/browse/EPMCDMETST-74642), [EPMCDMETST-74643](https://jiraeu.epam.com/browse/EPMCDMETST-74643)

## Architecture Decisions

1. Store wishlist product references in `User.wishlist`.
2. Do not create a separate `Wishlist` Mongoose model or MongoDB collection.
3. Store only `Product` ObjectIds in MongoDB; return populated `Product` documents to the React client.
4. Require the existing JWT `protect` middleware for every wishlist endpoint.
5. Derive the current user from `req.user._id`; never accept a user ID from the request body or URL.
6. Use `$addToSet` and `$pull` for idempotent add/remove operations.
7. Add a dedicated `WishlistContext` in React and place it below `AuthProvider` in the provider hierarchy.
8. Guest wishlist support and localStorage wishlist persistence are out of scope.
9. Return all saved products in wishlist responses, with only the UI-required Product fields populated. The stakeholder explicitly waived the item-count bound; pagination and list-size limits are out of scope.

## System Component Diagram

```mermaid
flowchart LR
    U[Authenticated Shopper] --> H[Header and Wishlist navigation]
    U --> PC[ProductCard]
    U --> PD[Product Details]
    H --> WP[WishlistPage]
    PC --> WC[WishlistContext]
    PD --> WC
    WP --> WC

    WC --> AX[Axios API client]
    AX --> AUTH[JWT Authorization header]
    AUTH --> RR[Express wishlistRoutes]
    RR --> PM[protect middleware]
    PM --> CT[WishlistController]
    CT --> UM[User Mongoose model]
    CT --> PRM[Product Mongoose model]
    UM --> MDB[(MongoDB)]
    PRM --> MDB
```

## Mongoose Wishlist Data Schema

The requirements mandate no separate Wishlist collection. The wishlist is represented by a field on the existing `User` document.

```javascript
wishlist: [
  {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product'
  }
]
```

Add this field to `ecommerce-store/server/models/User.js`:

```javascript
const userSchema = new mongoose.Schema(
  {
    // Existing fields remain unchanged.
    wishlist: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product'
        }
      ],
      default: []
    }
  },
  { timestamps: true }
);
```

Schema rules:

- `wishlist` defaults to an empty array.
- The array contains only `Product` references.
- `$addToSet` prevents duplicate Product ObjectIds.
- Product existence is validated before add/remove operations.
- The controller uses `.populate('wishlist')` for API list responses.
- The response includes all saved items without pagination or a maximum count, following the stakeholder clarification. Populated Product fields remain allow-listed.
- Separate timestamps and wishlist event history are not stored.

### Indexing

- MongoDB already indexes `User._id`, so a compound or secondary wishlist index is not required for the authenticated list, add, or remove operations.
- `Product` is addressed directly by the API and `_id`/ObjectId validation.
- A separate compound index such as `{ _id: 1, 'wishlist': 1 }` would provide no useful lookup benefit because `_id` already isolates the user's document.
- The current `User._id` lookup remains the primary access path. A separate Wishlist collection would only be justified by future scale requirements or metadata beyond the approved scope.

## REST API Contracts

All routes use `router.route()` or equivalent Express routing and call `protect` before controller execution.

### GET /api/wishlist

Purpose: return the current authenticated user's populated wishlist.

Headers:

```http
Authorization: Bearer <JWT>
```

Success `200`:

```json
{
  "success": true,
  "count": 2,
  "wishlist": [
    {
      "_id": "64b000000000000000000001",
      "name": "Product name",
      "image": "https://example.com/product.jpg",
      "price": 1499,
      "category": "Category"
    }
  ]
}
```

Error responses:

- `401`: missing, invalid, or expired JWT.
- `500`: unexpected database or population failure.

### POST /api/wishlist/:productId

Purpose: idempotently add one existing product.

Headers:

```http
Authorization: Bearer <JWT>
```

Success `200`:

```json
{
  "success": true,
  "count": 2,
  "wishlist": []
}
```

The `wishlist` array is populated with Product details using the same response shape as `GET`.

Error responses:

- `400`: `productId` is not a valid MongoDB ObjectId.
- `401`: missing, invalid, or expired JWT.
- `404`: Product or authenticated User does not exist.
- `500`: database operation failed.

Controller behavior:

1. Validate `productId` with `mongoose.isValidObjectId`.
2. Find the Product and return 404 if absent.
3. Update only `req.user._id` using `$addToSet: { wishlist: product._id }`.
4. Load the user and `.populate('wishlist')`.
5. Return the normalized wishlist response.

### DELETE /api/wishlist/:productId

Purpose: idempotently remove one product.

Headers:

```http
Authorization: Bearer <JWT>
```

Success `200`:

```json
{
  "success": true,
  "count": 1,
  "wishlist": []
}
```

If the product is absent from the user's wishlist, the operation succeeds and returns the unchanged wishlist.

Error responses:

- `400`: `productId` is not a valid MongoDB ObjectId.
- `401`: missing, invalid, or expired JWT.
- `404`: Product does not exist.
- `500`: database operation failed.

Controller behavior:

1. Validate `productId`.
2. Find the Product and return 404 if absent.
3. Update only `req.user._id` using `$pull: { wishlist: product._id }`.
4. Load the user and `.populate('wishlist')`.
5. Return the normalized wishlist response.

## Express Wiring

Create `ecommerce-store/server/routes/wishlistRoutes.js`:

```javascript
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
  getWishlist,
  addToWishlist,
  removeFromWishlist
} = require('../controllers/wishlistController');

router.use(protect);
router.get('/', getWishlist);
router.post('/:productId', addToWishlist);
router.delete('/:productId', removeFromWishlist);

module.exports = router;
```

Register the route in `server.js`:

```javascript
const wishlistRoutes = require('./routes/wishlistRoutes');
app.use('/api/wishlist', wishlistRoutes);
```

## React Context Architecture

Create `client/src/context/WishlistContext.jsx`.

The provider owns:

- `items`: populated wishlist product documents.
- `itemsCount`: derived wishlist length.
- `loading`: active list or mutation loading state.
- `error`: last visible wishlist error message.
- `isInWishlist(productId)`: membership lookup.
- `addToWishlist(productId)`: API mutation.
- `removeFromWishlist(productId)`: API mutation.
- `refreshWishlist()`: list reload.

Provider hierarchy:

```text
BrowserRouter
  AuthProvider
    CartProvider
      WishlistProvider
        App
```

Place `WishlistProvider` below `AuthProvider` and above `App`, following the existing Context API pattern.

State synchronization:

1. `WishlistProvider` loads `GET /api/wishlist` after a successful authenticated user state is available.
2. Every add/remove mutation replaces local `items` with the populated `wishlist` returned by the API.
3. If the API is unavailable, retain the last known local state and set `error`; do not falsely report a successful mutation.
4. On logout, clear `items`, `itemsCount`, and `error` instead of retaining account data.
5. A 401 response is handled by the existing Axios interceptor, which removes the token and user. The Wishlist page also remains protected by `PrivateRoute`.
6. Multiple entry points read the same membership helper and update through the same mutations, keeping cards, detail pages, and the Wishlist page consistent.

Guest behavior:

- No guest list is stored in localStorage or React state.
- Wishlist controls are unavailable or guide unauthenticated users to `/login`.
- Protected API endpoints remain inaccessible without JWT.

## Frontend Components and Route

Add:

- `/wishlist` route in `client/src/App.jsx`.
- Protected route using the existing `<PrivateRoute />`.
- `client/src/pages/WishlistPage.jsx`.
- Wishlist link in `Header.jsx`, visible only to authenticated users.
- Add/remove controls in `ProductCard.jsx`.
- Add/remove control in `ProductDetailsPage.jsx`.

The Wishlist page shall render:

- Loader while loading.
- Error message for retrieval or mutation failures.
- Populated product cards for saved items.
- Remove action for each item.
- Empty state with a "Continue shopping" action linking to `/`.

## Security Design

- Protect every wishlist route with `authMiddleware.protect`.
- Verify JWT signature and expiry using `JWT_SECRET`.
- Resolve the account from the JWT before controller operations.
- Do not accept a user ID in parameters, query parameters, or body.
- Validate all product IDs using Mongoose ObjectId validation.
- Validate Product existence before mutations.
- Return no password or authentication data during wishlist population.
- Use the existing Axios bearer-token interceptor.
- Rely on Express JSON limits, CORS configuration, and API rate limiting already configured in `server.js`.
- Use existing `notFound` and `errorHandler` middleware for consistent HTTP failures.

## Error and State Design

| Condition | Backend behavior | Frontend behavior |
|---|---|---|
| Missing/invalid JWT | `401` | Existing auth cleanup and redirect/guidance to login |
| Invalid ObjectId | `400` | Clear inline error |
| Product not found | `404` | Clear inline error |
| Duplicate add | `$addToSet`, `200` | One item displayed, no duplicate state |
| Remove absent item | `$pull`, `200` | Unchanged list, success response |
| Database failure | `500` | Error state, retain last known list |
| Empty wishlist | `200`, count `0` | Empty state and Continue shopping action |

## Request Sequences

### Add Flow

```mermaid
sequenceDiagram
    participant U as User
    participant C as Product UI
    participant WC as WishlistContext
    participant API as Axios
    participant S as Express
    participant DB as MongoDB

    U->>C: Add to wishlist
    C->>WC: addToWishlist(productId)
    WC->>API: POST /api/wishlist/:productId
    API->>S: Bearer JWT
    S->>S: protect JWT
    S->>DB: $addToSet on req.user._id
    DB-->>S: Updated user
    S->>DB: populate wishlist
    DB-->>S: Populated products
    S-->>API: success, count, wishlist
    API-->>WC: Wishlist response
    WC-->>C: Synchronized membership and item count
```

### Remove Flow

```mermaid
sequenceDiagram
    participant U as User
    participant W as WishlistPage
    participant WC as WishlistContext
    participant API as Axios
    participant S as Express
    participant DB as MongoDB

    U->>W: Remove item
    W->>WC: removeFromWishlist(productId)
    WC->>API: DELETE /api/wishlist/:productId
    API->>S: Bearer JWT
    S->>S: protect JWT
    S->>DB: $pull on req.user._id
    DB-->>S: Updated user
    S->>DB: populate wishlist
    DB-->>S: Populated products
    S-->>API: success, count, wishlist
    API-->>WC: Wishlist response
    WC-->>W: Updated list and empty state
```

## Testing Architecture

Backend tests:

- JWT required for all three endpoints.
- Add valid Product stores once.
- Duplicate add remains one array entry.
- Remove existing Product succeeds.
- Remove absent Product succeeds.
- Invalid ObjectId returns `400`.
- Missing Product returns `404`.
- One user cannot modify another user's wishlist.
- Populated response contains only the available fields needed by UI.

Frontend tests:

- Protected `/wishlist` route redirects unauthenticated users.
- Loading state is shown during retrieval.
- Populated items render.
- Empty state includes Continue shopping.
- Add/remove actions update shared context.
- API failures show an error and do not falsely report success.

## Requirements Traceability

| Architecture element | Requirements |
|---|---|
| `User.wishlist` references | FR-1, FR-2, FR-5, NFR-5 |
| JWT-protected API routes | FR-6, NFR-1 |
| ObjectId validation and Product lookup | FR-1, FR-3, NFR-2, AC-8 |
| `$addToSet` and `$pull` | FR-2, FR-3, NFR-4 |
| Populated GET response | FR-4, FR-8 |
| Protected `/wishlist` page | FR-7, FR-12, AC-7 |
| Empty/loading/error UI states | FR-9, FR-10, AC-6, AC-9 |
| Shared `WishlistContext` | FR-11 |
| No guest persistence | FR-13, Out of Scope |
