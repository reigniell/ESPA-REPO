# 005. SQLite through Node's built-in `node:sqlite`

Date: 2026-10-19 · Status: accepted

## Context

ESPA runs on one computer for a single college, with a handful of users at a time. The manuscript already specifies SQLite. The usual Node packages for SQLite (`sqlite3`, `better-sqlite3`) compile native code at install time, which often fails on student machines without build tools.

## Decision

Use **SQLite through `node:sqlite`**, built into Node. One database file (`backend/espa.db` by default, `DB_PATH` to change it). `backend/db.ts` is the only file that creates tables, and the tables use SQLite `CHECK` and foreign-key constraints so bad data can't be stored even if code has a bug.

## Consequences

- `npm install` needs no compiler, and there is no database server to install or run.
- Backing up ESPA means copying one file.
- Tests run on an in-memory database, so they are fast and isolated.
- One computer at a time writes to the database, which fits a single-laptop or LAN deployment. A multi-server deployment would need a different database.
- Schema changes after real data exists need a migration step (not built; tables are created with `CREATE TABLE IF NOT EXISTS`).
