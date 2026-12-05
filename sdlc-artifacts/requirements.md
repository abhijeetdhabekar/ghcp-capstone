# Wishlist Feature - Requirements

## Status

- Phase: Step 1 - Requirements
- Status: Approved
- Epic: [EPMCDMETST-74639](https://jiraeu.epam.com/browse/EPMCDMETST-74639) - Wishlist & Saved Items
- Stories:
  - [EPMCDMETST-74642](https://jiraeu.epam.com/browse/EPMCDMETST-74642) - Wishlist persistence and API
  - [EPMCDMETST-74643](https://jiraeu.epam.com/browse/EPMCDMETST-74643) - Wishlist UI

## Sources

- Jira epic and both child stories were retrieved successfully.
- Repository review found an existing wishlist controller, but no wishlist route registration or complete User wishlist field/model wiring was confirmed.
- Repository review found no guest wishlist implementation or Wishlist page in the frontend.

## Scope Decisions

1. Wishlist support is for authenticated users only. Guest wishlist support is out of scope for this implementation.
2. Guest-to-account synchronization is not implemented in this scope. If guest support is introduced later, guest product IDs must merge with the authenticated account wishlist.
3. MongoDB persistence must store product ObjectIds in `User.wishlist`. A separate Wishlist model is out of scope.
4. The wishlist API returns all saved products; the stakeholder explicitly waived an item-count response bound. Product fields remain limited to those required by the UI.

## User Stories

### US-1: Save a Product

As a logged-in shopper, I want to save a product to my wishlist so that I can return to it later.

### US-2: View and Remove Wishlist Items

As a logged-in shopper, I want to view and remove my saved products so that I can manage products I am considering.

### US-3: Use Wishlist Entry Points

As a logged-in shopper, I want wishlist controls on product listing and product detail views so that saving and removing products is easy.

## Functional Requirements

| ID | Requirement |
|---|---|
| FR-1 | The system shall allow an authenticated user to add a valid, existing product to their wishlist. |
| FR-2 | The system shall prevent duplicate product IDs in `User.wishlist`. |
| FR-3 | The system shall allow an authenticated user to remove a product from their wishlist; removing an absent item shall be handled successfully and without an error. |
| FR-4 | The system shall return the authenticated user's current wishlist, including populated product details. |
| FR-5 | Wishlist changes shall persist in MongoDB across user sessions and page refreshes. |
| FR-6 | Wishlist API routes shall require JWT authentication and restrict access to the current user's wishlist. |
| FR-7 | The frontend shall provide a protected Wishlist page at `/wishlist`. |
| FR-8 | The Wishlist page shall display each saved product's image, name, category or basic details, price, and a remove action. |
| FR-9 | The Wishlist page shall display a clear empty state with a "Continue shopping" action when no items are saved. |
| FR-10 | The frontend shall show loading and error states for wishlist operations and API failures. |
| FR-11 | Product listing and product detail entry points shall indicate whether a product is in the current user's wishlist and allow add/remove actions for authenticated users. |
| FR-12 | The frontend shall not expose wishlist add/remove controls as functional actions to unauthenticated users; unauthenticated users shall be redirected or guided to sign in. |
| FR-13 | The application shall not implement guest/localStorage wishlist persistence in this scope. |

## Non-Functional Requirements

| ID | Requirement |
|---|---|
| NFR-1 - Security | Wishlist endpoints shall use the existing JWT authentication middleware and shall not accept or trust a user ID supplied by the client. |
| NFR-2 - Security | Product IDs shall be validated as MongoDB ObjectIds before database operations. |
| NFR-3 - Security | API and JSON payload sizes shall remain within the project's existing Express limits and validation conventions. |
| NFR-4 - Reliability | Add/remove operations shall be idempotent; repeat add requests shall not create duplicates and repeat remove requests shall not fail. |
| NFR-5 - Data Integrity | `User.wishlist` shall contain references to `Product` documents and shall not contain duplicate references. |
| NFR-6 - Error Handling | Invalid IDs, missing products, database failures, and unauthorized requests shall return clear HTTP errors using the existing API error middleware. |
| NFR-7 - UX | Wishlist updates shall provide immediate, understandable UI feedback and preserve existing application behavior if an API request fails. |
| NFR-8 - Responsiveness | The Wishlist page and controls shall remain usable on the project's supported desktop and mobile layouts. |
| NFR-9 - Performance | Wishlist list retrieval shall populate only the product data needed for the UI. Per the stakeholder clarification, the response shall include all saved items and will not enforce a count limit or pagination in this scope. |
| NFR-10 - Testing | Backend and frontend behavior shall be covered by focused tests for authenticated add/remove/list, duplicate prevention, unauthorized access, empty state, and loading/error states. |

## API Requirements

The following endpoints extend the existing MERN API:

- `GET /api/wishlist` - List the authenticated user's wishlist.
- `POST /api/wishlist/:productId` - Add a product to the authenticated user's wishlist.
- `DELETE /api/wishlist/:productId` - Remove a product from the authenticated user's wishlist.

All endpoints require `Authorization: Bearer <JWT>`.

## Acceptance Criteria

### AC-1: Add a Product

```gherkin
Given I am logged in
And a product exists and is not already in my wishlist
When I add the product to my wishlist
Then the product appears in my wishlist
And the product ID is stored once in my User document
And the change remains available after refresh
```

### AC-2: Duplicate Add

```gherkin
Given I am logged in
And a product is already in my wishlist
When I add the same product again
Then the operation succeeds
And the wishlist contains no duplicate entry for the product
```

### AC-3: Remove a Product

```gherkin
Given I am logged in
And a product is in my wishlist
When I remove the product
Then the product no longer appears in the wishlist
And the change persists after refresh
```

### AC-4: Remove an Already-Absent Product

```gherkin
Given I am logged in
And a product is not in my wishlist
When I remove the product
Then the operation succeeds
And the wishlist remains unchanged
```

### AC-5: View Wishlist

```gherkin
Given I am logged in
And my wishlist contains saved products
When I open the Wishlist page
Then I see the saved products with basic product details
And each item provides a working remove action
```

### AC-6: Empty Wishlist

```gherkin
Given I am logged in
And my wishlist is empty
When I open the Wishlist page
Then I see an empty state message
And I see a Continue shopping action that opens the product listing
```

### AC-7: Unauthorized Wishlist Access

```gherkin
Given I am not logged in
When I request a Wishlist API endpoint or protected Wishlist page
Then the API rejects the request as unauthorized
And the UI redirects or guides me to sign in
```

### AC-8: Invalid or Missing Product

```gherkin
Given I am logged in
When I add or remove an invalid or nonexistent product ID
Then the system returns a clear 400 or 404 error
And the wishlist remains consistent
```

### AC-9: Wishlist API Failure

```gherkin
Given I am viewing the Wishlist page
When the wishlist request fails
Then the UI displays a clear error state
And no false success is shown
```

## Out of Scope

- Guest wishlist storage using localStorage or cookies
- Guest-to-account wishlist merge
- Wishlist sharing or social features
- Wishlist names, folders, multiple lists, or wishlist audit/history
- Separate MongoDB Wishlist collection or model
- Automated recommendations based on wishlist activity
- Numeric success metrics

## Traceability

| Requirement | Jira Epic/Story |
|---|---|
| Wishlist add/remove/list | EPMCDMETST-74639, EPMCDMETST-74642 |
| Authenticated persistence | EPMCDMETST-74642 |
| Wishlist UI and empty state | EPMCDMETST-74643 |
| Listing/detail entry points | EPMCDMETST-74639 |
| Guest support excluded | EPMCDMETST-74639 scope decision clarified by stakeholder |
| MongoDB design | EPMCDMETST-74639 and EPMCDMETST-74642 technical notes |
