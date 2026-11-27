// Runs the API server and the Vite dev server together; Ctrl+C stops both.
import { spawn } from 'node:child_process';

for (const workspace of ['backend', 'frontend']) {
  // A single command string (not command + args) because `shell: true` is needed for npm on Windows.
  spawn(`npm run dev -w ${workspace}`, { stdio: 'inherit', shell: true });
}
