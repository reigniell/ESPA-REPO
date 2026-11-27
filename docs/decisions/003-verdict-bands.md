# 003. Verdict bands: 86–100, 75–85, below 75

Date: 2026-10-19 · Status: accepted

## Context

The Rating Sheet defines three verdicts: Approved (minor revisions, not re-checked by all panelists), Approved with Revisions (major revisions, checked by the panelists) and Disapproved (not researchable or scholarly). The sheet gives 86–100 and 75–85 for the first two and "below 70" for Disapproved, which leaves 70–74 undefined. The manuscript uses different cut-offs (90 and 75).

## Decision

**Approved 86–100, Approved with Revisions 75–85, Disapproved below 75.** Decided with the client on 2026-10-19: Disapproved starts below 75 so every score has a verdict. Faculty reviews may pick any verdict regardless of their score, since a panelist's decision may not follow the bands.

## Consequences

- The bands live in one place, `VERDICT_BANDS` in `backend/modules/evaluation/types.ts`; the backend, the frontend and the faculty review form all use it.
- The manuscript's 90/75 cut-offs (lines 100, 431, 1788) need updating.
- If the official sheet is revised, changing that one constant changes the whole system.
