/** Counts words the way the evaluation quality gate does: runs of non-space characters. */
export function countWords(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

/** Formats a server timestamp (UTC, "YYYY-MM-DD HH:MM:SS") as a local date and time. */
export function formatDate(timestamp: string): string {
  return new Date(`${timestamp.replace(' ', 'T')}Z`).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
