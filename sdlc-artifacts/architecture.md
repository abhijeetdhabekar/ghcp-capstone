# Wishlist & Saved Items — High-Level Architecture

## 1. Purpose and scope

This design supports the Functional Requirements in [requirements.md](./requirements.md): authenticated shoppers save products from listing and detail views, view their persisted wishlist, remove items, and see an empty state when no items are saved.

The existing application is a React/Vite client and an Express/Mongoose API backed by MongoDB. It uses JWT bearer authentication, an Axios request interceptor, protected React routes, and Mongoose `User` and `Product` models. Wishlist sharing and social features are outside this design.

The separate wishlist-entry collection, endpoint shapes, persistence details, and timestamp conventions below are architectural recommendations; Jira specifies capabilities, not these implementation choices.

## 2. Component responsibilities

### React client (`ecommerce-store/client`)

- **Header** adds a Wishlist navigation link for logged-in shoppers.
- **Product listing and product detail views** provide save actions. The saved state is updated from API results and duplicate clicks are prevented while a request is pending.
- **Wishlist page** is protected by the existing `PrivateRoute`. It loads the current shopper's items, renders the product details, supports removal, and provides loading, empty, and error states.
- **Wishlist API module** encapsulates list/add/remove calls through the existing Axios instance. The Axios interceptor attaches the JWT from local storage; the page does not send an arbitrary user ID.
- **Wishlist context** may hydrate from a per-user localStorage cache for an authenticated shopper, then revalidate against the API. The backend remains authoritative; clear the previous account's cache on logout or account switch, and do not create a guest wishlist.

### Express API (`ecommerce-store/server`)

- **Application route mount** registers a `/api/wishlist` router beside the existing auth, product, and order routers.
- **Wishlist router** applies the existing `protect` middleware to every operation.
- **Controller** derives the shopper identity from `req.user`, validates product identifiers, checks product existence when adding, invokes the persistence layer, and maps outcomes into the existing `{ success, ... }` response convention. Wishlist adds use a transaction and update a hidden product revision field before inserting the entry so they serialize against product deletion.
- **WishlistEntry model** stores one saved-product relationship and its timestamp.
- **Product model** supplies the current product details returned by the wishlist list operation.
- **Existing error middleware** formats errors consistently and must not expose stack traces in production.

### MongoDB

- **Wishlist entries** are persisted independently from the `User` document and reference a user and product.
- **Products** remain the source of truth for name, image, price, and stock availability. These fields are populated or joined when listing saved products rather than copied as stale snapshots.
- **Users** remain the identity source used by JWT authentication and the `protect` middleware.

### Authenticated client cache

The client can keep a best-effort, user-keyed cache to render the last confirmed wishlist while refreshing. Treat cached data as provisional only: successful API responses replace it, failed mutations do not update it, and every write remains server-backed. Clear the active user's cache on logout or account switch. Never use the cache as authorization, as a guest wishlist, or as the source of truth.

## 3. Persistence model recommendation

Use one `WishlistEntry` document per saved user/product pair:

| Field | Type | Purpose |
|---|---|---|
| `user` | ObjectId reference to `User` | Owner of this saved item |
| `product` | ObjectId reference to `Product` | Saved catalog product |
| `savedAt` | BSON Date | Server-generated time the item was saved |

Add a unique compound index on `{ user: 1, product: 1 }` to enforce the no-duplicates requirement, including concurrent add requests. Add an index on `user` to support listing and deleting a shopper's entries. Avoid embedding an unbounded product list in `User`; separate entries can be independently indexed and queried.

The wishlist stores references, not product snapshots. The response should return the current product image, name, price, and availability. If a referenced product has been deleted, the API should omit or safely represent that entry and allow the shopper to remove it; it must not fail the whole wishlist response.

## 4. API surface recommendation

All endpoints require a valid bearer token and scope queries to `req.user._id`.

| Operation | Suggested endpoint | Behavior |
|---|---|---|
| List | `GET /api/wishlist` | Return the authenticated shopper's saved entries with current product details; an empty wishlist returns an empty `items` array. |
| Add | `POST /api/wishlist` with `{ "productId": "<ObjectId>" }` | Validate the ID and product, then create the relationship. A repeated add returns the already-saved entry as a successful idempotent result. |
| Remove | `DELETE /api/wishlist/:productId` | Delete only the matching relationship owned by the authenticated shopper. Repeating the operation is harmless. |

The client must not submit a `userId` to choose the owner. The server derives ownership exclusively from the verified JWT identity. HTTP response details can follow the existing API convention: `200` for list and successful/idempotent operations, `201` for a newly created entry, and `204` is also suitable for a successful deletion if the client does not require a response body.

## 5. Data flow

### Add from a listing or product detail

1. A logged-in shopper selects the save control for a product.
2. The React feature calls its wishlist API module with the product ID.
3. Axios adds `Authorization: Bearer <token>` and sends JSON to `POST /api/wishlist`.
4. Express routes the request through `protect`, which verifies the JWT and sets `req.user`.
5. The controller validates the product ID and starts a MongoDB transaction. It checks the product and increments its internal wishlist revision before creating the user/product entry.
6. Product deletion also writes the product document in its cleanup transaction. The shared write forces a conflict/retry if add and delete overlap, preventing an entry from being inserted after the deletion cascade.
7. MongoDB's unique index enforces one entry per pair. If a concurrent or prior add already created it, the operation is treated as already saved.
8. The API returns the saved result. React updates the control's saved state and gives the shopper feedback. On failure it retains the previous state and displays an error.

Both wishlist addition and product deletion require a MongoDB topology that supports multi-document transactions.

### List the wishlist

1. The shopper opens `/wishlist`; the client `PrivateRoute` requires a logged-in user.
2. The Wishlist page calls `GET /api/wishlist` through Axios.
3. The Express `protect` middleware establishes the user identity.
4. The controller queries entries by `req.user._id` only and resolves each product reference.
5. MongoDB returns the saved relationships and current product data.
6. The controller returns the list. React renders the saved products, or the empty state if the list is empty.

### Remove an item

1. The shopper selects Remove on a wishlist product.
2. React sends `DELETE /api/wishlist/:productId` with the JWT attached by Axios.
3. The protected controller deletes only the entry matching both `req.user._id` and `productId`.
4. The API confirms completion; React removes the item from the view. If the request fails, React leaves the item visible and reports the failure.

## 6. Component diagram

```mermaid
flowchart LR
  subgraph Browser["React client"]
    Header["Header / Wishlist link"]
    Catalog["Product listing and detail"]
    Page["Protected Wishlist page"]
    FeatureApi["Wishlist API module"]
    Axios["Axios client / JWT interceptor"]
    Header --> Page
    Catalog --> FeatureApi
    Page --> FeatureApi
    FeatureApi --> Axios
  end

  subgraph Server["Express API"]
    Mount["server.js /api/wishlist mount"]
    Router["Wishlist router"]
    Protect["protect middleware"]
    Controller["Wishlist controller"]
    EntryModel["Mongoose WishlistEntry model"]
    ProductModel["Mongoose Product model"]
    UserModel["Mongoose User model"]
    Mount --> Router --> Protect --> Controller
    Controller --> EntryModel
    Controller --> ProductModel
    Protect --> UserModel
  end

  subgraph Database["MongoDB"]
    Entries[("Wishlist entries<br/>user + product + savedAt<br/>unique user/product")]
    Products[("Products")]
    Users[("Users")]
  end

  Axios -->|"HTTPS JSON + Bearer token"| Mount
  EntryModel --> Entries
  ProductModel --> Products
  UserModel --> Users
```

## 7. Date handling, validation, and error strategy

### Dates and timestamps

Wishlist requirements do not define user-entered dates, deadlines, or date filters. The only date in this design is `savedAt`, which is server-generated metadata:

- Store it as a MongoDB BSON `Date` in UTC; do not accept a client-supplied `savedAt`.
- Serialize dates in API JSON as ISO-8601 UTC strings (for example, `2026-12-04T00:00:00.000Z`).
- If the UI displays the saved time, parse the ISO timestamp and format it with the browser's locale and time zone. The timestamp is informational and does not affect wishlist behavior.
- If a future requirement introduces user-entered dates, first define their meaning and timezone. Require an unambiguous ISO-8601 value with an explicit offset, reject invalid values, and normalize accepted instants to UTC. Do not rely on implementation-dependent browser date parsing.

### Request validation

- Require authentication before accessing wishlist data.
- Validate `productId` as a 24-character hexadecimal MongoDB ObjectId before querying. Return a client error for malformed IDs rather than relying on a Mongoose cast failure.
- Require the add request body to contain a valid `productId`; reject malformed JSON or missing/invalid fields with a consistent 400 response.
- Confirm that a product exists before adding it. A syntactically valid but unknown product returns 404.
- Scope every read and mutation by the authenticated `req.user._id`; never trust a client-provided owner ID.
- Use the unique compound index as the final guard against duplicate entries. Handle duplicate-key races as an idempotent “already saved” outcome rather than a generic failure.
- Treat deleting a product not currently saved by the user as an idempotent success. A product reference that no longer resolves must not break the rest of the wishlist.

### Errors and client behavior

Use the API's existing JSON error shape (`success: false` and a useful `message`) and map errors to appropriate statuses:

| Condition | Suggested status | Client behavior |
|---|---:|---|
| Invalid ID or request body | 400 | Keep the current view and show a validation message. |
| Missing, invalid, or expired token | 401 | Follow existing authentication behavior and require sign-in again. |
| Product does not exist when adding | 404 | Explain that the product is unavailable; do not mark it saved. |
| Unexpected server error | 500 | Show a recoverable failure message; do not present the mutation as successful. |
| MongoDB unavailable | 503 when identified as a temporary dependency failure | Show a temporary service error and allow retry. |

Keep database and implementation details out of production responses. Log actionable server-side diagnostics without logging bearer tokens. The client should distinguish a successful empty list from a failed list request, prevent repeated submissions while a mutation is pending, and update visible state only after the operation succeeds (or roll back an explicitly optimistic update).

## 8. Existing application integration points

- Client routing and protected route composition: `ecommerce-store/client/src/App.jsx` and `ecommerce-store/client/src/components/RouteGuards.jsx`.
- Existing API client and JWT interceptor: `ecommerce-store/client/src/api/axios.js`.
- Product listing and product detail entry points: `ecommerce-store/client/src/pages/HomePage.jsx`, `ecommerce-store/client/src/components/ProductCard.jsx`, and `ecommerce-store/client/src/pages/ProductDetailsPage.jsx`.
- Existing route mounting, auth middleware, models, and error formatting: `ecommerce-store/server/server.js`, `ecommerce-store/server/middleware/authMiddleware.js`, `ecommerce-store/server/models/Product.js`, `ecommerce-store/server/models/User.js`, and `ecommerce-store/server/middleware/errorMiddleware.js`.
