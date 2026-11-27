# admin

The admin's HTTP routes and overview. It owns no tables: each piece of work is done by the module that owns the table (modularity rule 1): accounts by `auth`, proposal totals by `proposals`, past research by `similarity`.

## What it does

- Admins list, create, edit and delete accounts of any role. Students can also register themselves (`auth`); faculty and admin accounts exist only through here (or the seed's first admin).
- **Password reset:** editing an account with a new password replaces the old one and ends that user's sessions. ESPA sends no email, so the admin gives the new password to the user in person.
- **Lock-out protection:** an admin can't delete their own account or change their own role, so there is always at least one admin.
- Deleting a student deletes their proposals and evaluations; deleting a faculty member deletes their reviews. The Users screen says so before deleting.
- **Overview:** totals of users by role, proposals, evaluations, reviews, past research (and how many studies have an abstract), and how many proposals have each verdict as their latest ESPA evaluation.
- **Past research import:** a CSV file with the columns `code, title, abstract, program, year` (the template is `datasets/to_collect/past_research.csv`). The whole file is checked first; one bad row rejects it with its spreadsheet row number, and nothing is imported. Records already present (same `code`) are skipped. `replace: true` deletes the existing records first, in the same transaction, to swap the sample data for the client's real data.

## Routes (`routes.ts`)

| Route | Who | Does |
|---|---|---|
| `GET /api/users` | Admin | List every account (never the password hash) |
| `POST /api/users` | Admin | Create: `{ name, email, role, program?, password }` (program required for students) |
| `PUT /api/users/:id` | Admin | Edit: same fields; leave `password` out or empty to keep it |
| `DELETE /api/users/:id` | Admin | Delete |
| `GET /api/admin/overview` | Admin | Totals for the dashboard |
| `GET /api/research` | Admin | Every past study |
| `POST /api/research/import` | Admin | `{ csv, replace? }` (the file's text), returns `{ added, skipped }` |

Non-admins get 403, logged-out requests 401.

## Public functions (`service.ts`)

| Function | Purpose |
|---|---|
| `getOverview(db)` | The dashboard totals, gathered from `auth`, `proposals` and `similarity` |

## Depends on

`auth` (account functions, `countUsersByRole`, `requireRole`, `currentUser`), `proposals` (`proposalStats`), `similarity` (parse, import, list and count functions), `shared/http.ts`.
