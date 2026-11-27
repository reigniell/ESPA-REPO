# auth

Accounts, logins and role checks.

## What it does

- Students create their own accounts (`POST /api/auth/register`). Faculty and admin accounts are created by an admin (through the `admin` module, which calls `createUser`).
- Passwords are hashed with `scrypt` and a random salt. The plain password is never stored or returned. A password is kept exactly as typed, spaces included. Checking one at login doesn't block the server, so a burst of attempts doesn't slow everyone else down.
- Logging in creates a random session token, stored in the `sessions` table and sent to the browser as an httpOnly cookie (`espa_session`). JavaScript in the page can't read it. A session lasts 7 days; expired sessions are deleted at the next login.
- After 5 wrong passwords for one email, that email is refused (429) for 15 minutes, even with the right password, so passwords can't be guessed by trying many. A successful login clears the count. The counts are in memory and reset when the server restarts.
- Every request passes through `authenticate`, which sets `req.user` when the cookie matches a valid session.

## Public functions

From `service.ts` (no Express, usable from scripts and other modules):

| Function | Purpose |
|---|---|
| `createUser(db, user)` | Create an account of any role |
| `registerStudent(db, user)` | Create a student account |
| `login(db, email, password)` | Check credentials (async), start a session; 429 while the email is locked |
| `findUserBySession(db, token)` | Who is logged in with this token |
| `logout(db, token)` | End a session |
| `listUsers(db)` | Every account, by role then name |
| `updateUser(db, admin, id, user)` | Edit an account; an optional new password logs the user out everywhere. Admins can't change their own role. |
| `deleteUser(db, admin, id)` | Delete an account and everything it owns. Admins can't delete themselves. |
| `hashPassword`, `verifyPassword` | Password hashing (`verifyPassword` is async) |
| `countUsersByRole(db)` | Account totals per role, for the admin overview |

From `middleware.ts` (for other modules' `routes.ts`):

| Function | Purpose |
|---|---|
| `requireRole(...roles)` | Allow only logged-in users with these roles (401 if logged out, 403 if wrong role). No roles = any logged-in user. |
| `currentUser(req)` | The logged-in user, after `requireRole` |

## Routes

| Route | Who | Does |
|---|---|---|
| `POST /api/auth/register` | Anyone | Creates a student account and logs in |
| `POST /api/auth/login` | Anyone | Logs in |
| `POST /api/auth/logout` | Anyone | Logs out |
| `GET /api/auth/me` | Logged in | Returns the current user |

## Depends on

`db.ts`, `shared/http.ts`. No other modules.
