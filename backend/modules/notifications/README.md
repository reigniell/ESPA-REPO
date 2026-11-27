# notifications

Tells users when something happened to a proposal that concerns them. Shown as a bell in the navbar.

## What it does

- **Faculty** are notified when a student asks them to review a proposal ("Ana asked you to review "…""). Only newly assigned faculty are notified: saving the reviewer list again doesn't notify those already on it. Faculty removed from the list lose their notifications about that proposal, since they can no longer open it.
- **Students** are notified when a faculty member reviews their proposal, with the score and verdict ("Prof Reyes reviewed "…": 82, Approved with Revisions").
- Each user sees only their own: the latest 30, newest first, and how many are unread. Opening the bell marks them all read.
- The message is written when the event happens, so it keeps the title and names of that moment. Notifications are deleted with their proposal or user.
- The browser checks every 30 seconds; there is no push, which is enough for a single-machine deployment.

## Public functions (`service.ts`)

| Function | Purpose |
|---|---|
| `notify(db, userId, proposalId, message)` | Record a notification (called by `proposals`) |
| `listNotifications(db, user)` | The user's latest notifications and unread count |
| `markAllRead(db, user)` | Mark all of the user's notifications read |

## Routes

| Route | Who | Does |
|---|---|---|
| `GET /api/notifications` | Logged in | `{ notifications, unread }` |
| `POST /api/notifications/read` | Logged in | Mark all read; returns the same as GET |

## Depends on

`auth` (`requireRole`, `currentUser`, the `User` type), `db.ts`. Owns the `notifications` table.
