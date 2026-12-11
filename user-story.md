# EPIC: Task Management & Due Dates Extension

## User Story
**As a** store administrator / customer managing orders and fulfillment,
**I want to** assign **Due Dates** to store tasks/orders,
**So that** I can track deadlines, prioritize urgent fulfillment items, and prevent operational bottlenecks.

## Acceptance Criteria
1. **Database Schema:** Add a `dueDate` field (ISO date string / timestamp) to the task/order schema.
2. **API Layer:** Express REST endpoints (`POST /api/tasks`, `PUT /api/tasks/:id`) accept, validate, and return `dueDate`.
3. **Frontend UI:** React UI displays the task due date with visual warning indicators (e.g., overdue, due soon) and provides a date-picker input in task forms.
4. **Automated Tests:** Unit and API tests verify correct storage, retrieval, and edge-case handling of due dates.