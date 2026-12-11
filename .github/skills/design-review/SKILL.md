---
name: design-review
description: Conduct a structured senior-level review of architecture before production implementation. Validates that design review reports cover JWT security, IDOR prevention, MongoDB indexing performance, and edge-case error handling.
---

# Design Review

Review the architecture against the approved requirements and repository evidence.

## Review Areas
1. Requirements coverage and traceability
2. Component responsibilities and boundaries
3. Data flow and integration contracts
4. Security, secrets, and sensitive data handling
5. Error handling and failure scenarios
6. Maintainability, testability, and scalability
7. Technology choices and compatibility
8. Missing dependencies, assumptions, and operational concerns


## Required Output: design-review.md
 
Create `design-review.md` with:
- Review scope
- Findings
- Security and authorization assessment
- Data integrity and race handling
- Indexing and performance
- Agreed design decisions
- Required implementation tests 


Do not approve the design automatically. Record the actual review outcome and obtain user approval for material changes.