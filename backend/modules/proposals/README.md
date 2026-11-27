# proposals

Concept papers written by students, their ESPA evaluation history, and faculty reviews.

## What it does

- A student creates a proposal by sending the concept paper's sections. The proposal's program is the student's program, and its title is the paper's Title section (or "Untitled proposal").
- The sections are the 10 boxes of the concept paper form in `evaluation/types.ts` (`SECTIONS`). Unknown sections, non-text values and sections over 30,000 characters are rejected; missing sections are saved as empty text.
- **Who sees what:** students see and edit only their own proposals. Faculty read only the proposals whose student asked them to review it; admins read every proposal; neither can create or edit one. A student asking for someone else's proposal, or a faculty member for one not assigned to them, gets 404, the same as for an id that doesn't exist, so ids don't leak.
- **Reviewers:** the student asks faculty members to review the proposal by picking names from a searchable menu of faculty accounts; saving replaces the list. These are reviewers, not the defense panel. Only the owner can change it, and only faculty accounts can be chosen. Faculty and admins see each proposal's reviewers. Assigning is what gives a faculty member access: removing them takes it away, though reviews they already wrote stay. Newly assigned faculty are notified (`notifications`).
- **Calibrated scores:** the database keeps Qwen's raw score and verdict. Every evaluation and summary this module returns is calibrated when read (`calibrate()` in `evaluation/calibration.ts`, SPEC "Calibrated score"): `finalScore`, `verdict` and `outlook` are what users see, and evaluations also carry `passChance`, `rawScore` and `rawVerdict`. Past evaluations are shown calibrated too.
- **Faculty reviews** record a faculty member's final score (whole number 0–100), verdict (one of the three Rating Sheet bands) and optional comments, the same fields as the panel's Rating Sheet. Only an assigned faculty member can post one; a faculty member can review the same proposal more than once (for example after a revision). The student sees the reviews of their own proposals and is notified of each one.

## Public functions (`service.ts`)

| Function | Purpose |
|---|---|
| `parseSections(input)` | Validate a request's sections; fill missing ones with "" |
| `createProposal(db, student, paper)` | Create a proposal for a student |
| `getProposal(db, user, id)` | Read one proposal, if `user` may see it |
| `updateProposal(db, student, id, paper)` | Replace the paper (owner only) |
| `listProposals(db, user)` | A student's own proposals, those assigned to a faculty member, or everyone's for admins, with the latest ESPA score, verdict and outlook (calibrated), the number of faculty reviews and the latest one |
| `evaluateProposal(db, ai, student, id)` | Run ESPA's evaluation on the saved paper and store it with a snapshot of the paper (owner only; 409 if one is already running) |
| `evaluatingSeconds(db, id)` | How long the proposal's running evaluation has taken so far, or null if none is running |
| `cancelEvaluation(db, student, id)` | Stop the running evaluation (owner only); the model call is aborted and nothing is saved |
| `listFaculty(db)` | Every faculty account by name, for the student to pick reviewers from |
| `setReviewers(db, student, id, facultyIds)` | Replace a proposal's reviewers (owner only; faculty ids only) |
| `listEvaluations(db, user, id)` | A proposal's evaluations, newest first, calibrated, with the raw score and verdict |
| `addReview(db, faculty, id, review)` | Record a faculty member's score, verdict and comments |
| `listReviews(db, user, id)` | A proposal's faculty reviews, newest first, with the reviewer's name |
| `proposalStats(db)` | Totals for the admin overview: proposals, evaluations, reviews, and proposals per latest calibrated verdict |

## Routes

| Route | Who | Does |
|---|---|---|
| `GET /api/proposals` | Logged in | List (own for students, assigned for faculty, all for admins) |
| `POST /api/proposals` | Student | Create |
| `GET /api/proposals/faculty` | Student | The faculty to pick reviewers from |
| `GET /api/proposals/:id` | Owner, assigned faculty, admin | Read, with its evaluations and reviews, and `evaluatingSeconds` (how long a running evaluation has taken, or null) |
| `PUT /api/proposals/:id` | Owner | Update |
| `PUT /api/proposals/:id/reviewers` | Owner | Assign reviewers: `{ facultyIds }` |
| `POST /api/proposals/:id/evaluate` | Owner | Evaluate (can take minutes on a CPU; saved even if the browser disconnects; 409 while one is already running) |
| `DELETE /api/proposals/:id/evaluate` | Owner | Cancel the running evaluation (409 if none is running) |
| `POST /api/proposals/:id/reviews` | Faculty | Add a review: `{ finalScore, verdict, comments? }` |

## Depends on

`auth` (`requireRole`, `currentUser`, the `User` type), `notifications` (`notify`), `evaluation` (`evaluateConceptPaper`, `SECTIONS` and result types), `db.ts`, `shared/http.ts`.

Owns the `proposals`, `evaluations`, `assigned_reviewers` and `reviews` tables.
