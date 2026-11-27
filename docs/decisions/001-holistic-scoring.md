# 001. One overall score, no per-criterion scores

Date: 2026-10-19 · Status: accepted

## Context

The manuscript describes per-criterion scores (topic alignment, novelty, purpose, RRL, feasibility) combined with per-program weights (for example 40/20/20/20). The real Title Defense Rating Sheet lists criteria, but panelists write **only a final score and a verdict**. There is no panel data for individual criteria, so per-criterion scores and their weights could never be checked against anything.

## Decision

ESPA gives **one overall score from 0 to 100**, like a panelist. The criteria are given to the model as guidance for what to look at, not scored separately. The weaknesses (each marked critical, major or minor, with a quote) explain the score.

## Consequences

- ESPA's output can be compared directly with the panel's final scores and verdicts once those are collected (mean absolute error, correlation, verdict agreement).
- There is no number per criterion to show. The weaknesses and strengths carry that information in words.
- Research Question 4 in the manuscript ("weighted rubric scores") has to be reworded to final scores (see `thesis/review/MANUSCRIPT_INCONSISTENCIES.md`).
- If panels start scoring per criterion, criterion scores can be added to the model's answer format later; scoring each criterion before the total is also one way to reduce score bunching.
