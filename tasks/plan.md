# Implementation Plan: Edit profile

## Overview
Any logged-in user changes their own name and password on a `/profile` page, opened by clicking their name in the top bar. Spec: SPEC.md, "Edit profile (decided 2026-11-07)".

## Architecture Decisions
- Two small routes under `/api/auth/me` (name, password), next to the existing `GET /me`, behind `requireRole()`. They are not under `/api/users`, which is admin-only.
- The routes read only the fields they change (`name`, or `currentPassword` and `newPassword`), so email, role and program can't be changed through them.
- A password change deletes the user's other sessions but keeps the current one. Its token comes from `sessionToken(req)`, as logout already does.
- `/profile` joins `/how-it-works` as a path every role may open; there's no per-role copy.

## Task List

### Task 1: Change your own name, end to end
**Description:** Add `renameSelf` and `PUT /api/auth/me` with API tests written first. Add `Profile.tsx` with the name form, make the name in the top bar link to `/profile`, and have `AuthProvider` take the updated user, so the top bar changes straight away.

**Acceptance criteria:**
- [x] Renaming changes `GET /me`; a blank name gets 400; `email`, `role` and `program` in the body are ignored; logged out gets 401.
- [x] Clicking your name in the top bar opens `/profile` for students, faculty and admins.
- [x] Saving a new name updates the top bar without reloading.

**Verification:**
- [x] The new tests fail first, then pass: `npm test`
- [x] `npm run typecheck` and `npm run build` are clean
- [x] Browser (throwaway DB, separate port): rename as each role and see the top bar change

**Dependencies:** None
**Files:** `backend/modules/auth/service.ts`, `backend/modules/auth/routes.ts`, `backend/modules/auth/auth.test.ts`, `frontend/src/api/auth.ts`, `frontend/src/features/auth/AuthProvider.tsx`, `frontend/src/pages/Profile.tsx`, `frontend/src/App.tsx`, `frontend/src/components/layout/Navbar.tsx`
**Scope:** M (the routing and Navbar changes are one line each)

### Task 2: Change your own password
**Description:** Add `changeOwnPassword` and `PUT /api/auth/me/password` with API tests written first, then the password form on `/profile`: current, new, and the new one again, with the match checked in the browser.

**Acceptance criteria:**
- [x] A wrong current password gets 400 `Current password is incorrect`, and the old password still logs in.
- [x] A new password under 8 characters gets 400.
- [x] After a correct change the new password logs in, the old one fails, this session still works, and the user's other session gets 401.
- [x] The form refuses to send when the two new boxes differ, and clears itself after success with a "Password changed" message.

**Verification:**
- [x] The new tests fail first, then pass: `npm test`
- [x] `npm run typecheck` and `npm run build` are clean
- [x] Browser: a wrong current password shows the error; a correct change logs out a second browser context

**Dependencies:** Task 1 (the page and routing)
**Files:** `backend/modules/auth/service.ts`, `backend/modules/auth/routes.ts`, `backend/modules/auth/auth.test.ts`, `frontend/src/api/auth.ts`, `frontend/src/pages/Profile.tsx`
**Scope:** S

### Checkpoint: Complete
- [x] `npm test`, `npm run typecheck` and `npm run build` pass
- [x] Manual browser check done for both forms
- [x] Docs: one line in `README.md` and `GETTING_STARTED.md` where they mention changing the admin password, if they do
- [ ] Review with the user, then branch, PR, and merge on approval

## Risks and Mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| A password change logs out the person's own session | High | Test: the same client still gets 200 on `/me` after the change |
| The routes accept email, role or program through the body | High | The routes read named fields only; a test sends them and checks they're unchanged |
| `/profile` gets redirected to the role's home | Medium | Allowed next to `/how-it-works` in `App.tsx`; checked for all three roles |

## Open Questions
- A name length limit (for example 100 characters on sign-up, the admin form and this page): asked, but no answer yet. Left out until you decide.
