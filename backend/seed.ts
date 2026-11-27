// Loads the sample past research into the database and makes sure an admin exists.
// Safe to run more than once: existing records are skipped.
// Usage: npm run seed   (set ADMIN_EMAIL and ADMIN_PASSWORD to choose the first admin's login)
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadConfig } from './config.ts';
import { openDatabase } from './db.ts';
import { createUser } from './modules/auth/service.ts';
import { importResearch, parseResearchCsv } from './modules/similarity/service.ts';

const db = openDatabase(loadConfig().dbPath);

// Sample data until the client's real past research arrives (see datasets/README.md).
const csv = readFileSync(join(import.meta.dirname, '..', 'datasets', 'samples', 'past_research.csv'), 'utf8');
const research = importResearch(db, parseResearchCsv(csv));
console.log(`Past CCS research (sample data): ${research.added} added, ${research.skipped} already present`);

if (db.prepare("SELECT 1 FROM users WHERE role = 'admin'").get()) {
  console.log('Admin: an admin account already exists');
} else {
  // `||`, not `??`: a blank line in .env (ADMIN_EMAIL=) reads as "", and means "use the default" too.
  const email = process.env.ADMIN_EMAIL || 'admin@espa.local';
  const password = process.env.ADMIN_PASSWORD || randomBytes(9).toString('base64url');
  createUser(db, { name: 'Administrator', email, password, role: 'admin', program: null });
  console.log(`Admin created: ${email}`);
  if (!process.env.ADMIN_PASSWORD) console.log(`Generated password (shown only once; write it down): ${password}`);
}
