---
name: code-review
description: Reviews code changes for correctness, security(JWT/IDOR), error handling, coverage,  DRY principles, clarity, duplication, dependency safety, workflow configuration externalization, and AI-generated PR identification. 
---

# Review Checklist

## 1. Correctness
- Does each component behave as specified in `requirements.md`?
- Does implementation match the approved architecture and plan?
- Are generated documentation sections accurate and deterministic?

## 2. Security
- Are secrets, tokens, API keys, and `.env` values excluded from output?
- Is user input validated?
- Are paths and file operations handled safely?

## 3. Error Handling
- Are API failures handled gracefully?
- Are missing source files, empty directories, and missing fields handled?
- Are errors actionable rather than silent or misleading?

## 4. Test Coverage
- Are happy paths covered?
- Are `Not Found`, missing-field, empty-input, and failure cases tested?
- Do tests validate expected output and regression behavior?

## 5. Code Clarity
- Are names self-explanatory?
- Is the logic easy to follow?
- Are abstractions appropriate?

## 6. DRY Principle
- Is logic unnecessarily duplicated?
- Could shared functionality reduce duplication without overengineering?

## 7. Dependency Safety
- Are dependency versions appropriate?
- Is there evidence of known vulnerabilities?
- Were available dependency or security checks run?
- Inspect actual manifests/lockfiles and scanner output when available; if they are unavailable, mark Not Verified rather than Passed.

## Review Evidence
- Inspect actual staged/unstaged diff and relevant untracked files, not only implementation notes.
- If no baseline diff is available, state that review is Blocked/Not Verified for diff scope.
- Mark repository-inapplicable checks Not Applicable with a brief rationale.


# Required Output
Create `code-review.md` containing:
1. Scope and outcome 
2. Findings
3. Detailed recommendations
4. Checklist notes
5. Review disposition
