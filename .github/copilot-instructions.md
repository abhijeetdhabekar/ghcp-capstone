# GitHub Copilot Instructions - Storefront MERN E-Commerce Store

## Project Overview
Brownfield MERN (MongoDB/Express/React+Vite) e-commerce store located in `ecommerce-store/` with integrated agentic automation.

## Essential Paths & Structure
- **Backend API:** `ecommerce-store/server/` (Node.js, Express)
- **Frontend UI:** `ecommerce-store/client/` (React, Vite)

## Essential Commands
- **Start Backend:** `cd ecommerce-store/server && npm run dev` (API on `:5002`)
- **Start Frontend:** `cd ecommerce-store/client && npm run dev` (Web UI on `:5173` / `:5175`)
- **Run Tests:** `npm test`

## Architecture Guidelines
- **Backend:** Node.js, Express, RESTful endpoints.
- **Frontend:** React, Vite, Axios proxy.
- **Coding Style:** Clean, modular, well-commented code with robust input validation and error handling.
- **HITL Governance:** Every SDLC phase must pause for explicit human review before file modification, git commit, or phase transition.