# Wishlist & Saved Items — Functional Requirements

## Document status

This specification covers only Functional Requirements, as approved for this draft. Non-Functional Requirements and Edge Cases are deferred for review.

## Context and scope

The Wishlist capability is described by Jira epic [EPMCDMETST-74639](https://jiraeu.epam.com/browse/EPMCDMETST-74639) and its child stories [EPMCDMETST-74642](https://jiraeu.epam.com/browse/EPMCDMETST-74642) and [EPMCDMETST-74643](https://jiraeu.epam.com/browse/EPMCDMETST-74643). The Jira scope is to let logged-in shoppers save products, view and manage saved items, and use product-listing and product-detail entry points. Wishlist sharing and social features are out of scope.

The storefront currently uses a React/Vite client and an Express/Mongoose API. Product discovery is on the home page, product details have their own route, authentication is JWT-based, and protected client routes already exist.

## Functional requirements

### FR-01 — Save a product

A logged-in shopper shall be able to add a product to their wishlist from both the product listing and product detail views. On successful addition, the product shall appear in that shopper's wishlist.

### FR-02 — Prevent duplicate wishlist entries

The system shall not create multiple wishlist entries for the same product for the same shopper. Repeated add requests shall be handled gracefully and shall leave the product saved once.

### FR-03 — Persist saved products

The system shall retain a logged-in shopper's wishlist across page refreshes and later sessions. A shopper shall see the same saved products after signing in again.

### FR-04 — View a wishlist

The storefront shall provide a Wishlist page for logged-in shoppers. The page shall list that shopper's saved products and show basic product details, including the product image, name, current price, and availability. A shopper shall be able to open a saved product's detail page.

### FR-05 — Remove a saved product

A logged-in shopper shall be able to remove a product from the Wishlist page. Once removed, the product shall no longer appear in that shopper's wishlist.

### FR-06 — Navigate to the Wishlist page

The storefront shall provide a navigation entry point to the Wishlist page for logged-in shoppers.

### FR-07 — Show an empty-wishlist state

When a shopper has no saved products, the Wishlist page shall show an explanatory empty-state message and a **Continue shopping** action that takes the shopper back to product discovery.

### FR-08 — Show operation status

The storefront shall provide clear feedback while wishlist content is loading and after add or remove actions. If a wishlist operation fails, the shopper shall be informed that the requested change did not complete.

### FR-09 — Keep wishlist data shopper-specific

Wishlist list, add, and remove operations shall apply to the currently authenticated shopper's wishlist. A shopper shall not see or modify another shopper's saved products.

## Traceability

| Requirement | Jira source |
|---|---|
| FR-01, FR-02, FR-03, FR-09 | [EPMCDMETST-74642](https://jiraeu.epam.com/browse/EPMCDMETST-74642) |
| FR-04, FR-05, FR-06, FR-07 | [EPMCDMETST-74643](https://jiraeu.epam.com/browse/EPMCDMETST-74643) |
| Overall goal, product entry points, and scope | [EPMCDMETST-74639](https://jiraeu.epam.com/browse/EPMCDMETST-74639) |
