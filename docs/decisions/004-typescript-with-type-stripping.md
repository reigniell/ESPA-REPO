# 004. TypeScript, run directly by Node

Date: 2026-10-19 · Status: accepted

## Context

The old system was JavaScript (the manuscript says so too, line 1796). The rebuild should be modular, with reusable code and self-documenting interfaces, maintained by students after the defense. The frontend and backend share many shapes (the 8 sections, verdicts, evaluation results). A build step for the server adds tooling to learn and to break.

## Decision

Write both the backend and the frontend in **TypeScript (strict)**. The server runs `.ts` files directly through Node's built-in type stripping (Node 22.18+), so there is no server build step. The code uses only syntax Node can strip: no `enum`, no `namespace`, no constructor parameter properties, and imports end in `.ts`. Vite builds the frontend. The frontend imports the backend's `types.ts` files, so both sides share one definition of every shape.

## Consequences

- Type errors are caught by `npm run typecheck` before they reach users, and editors show the types on hover.
- `npm start` runs the source as-is; nothing to compile for the server.
- Contributors must stick to erasable syntax (enforced by `erasableSyntaxOnly` in `tsconfig.base.json`).
- The manuscript's "JavaScript" (line 1796) should say TypeScript.
