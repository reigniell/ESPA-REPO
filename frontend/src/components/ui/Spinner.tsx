import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

/**
 * A spinning loader with a message that screen readers announce. `timed` adds a running "1 min 05 s" counter,
 * counting from `since` (a Date.now() time) if given, so a wait that began before the page opened shows its full time.
 */
export function Spinner({ label = 'Loading…', timed = false, since }: { label?: string; timed?: boolean; since?: number }) {
  return (
    <div role="status" className="flex items-center gap-3 text-brand">
      <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      <span className="text-sm font-medium">{label}</span>
      {timed && <Elapsed since={since} />}
    </div>
  );
}

/** Seconds since `since` (or since it appeared). Hidden from screen readers, which would otherwise announce every tick. */
function Elapsed({ since }: { since?: number }) {
  const [seconds, setSeconds] = useState(since === undefined ? 0 : Math.floor((Date.now() - since) / 1000));
  useEffect(() => {
    const started = since ?? Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [since]);
  return <span aria-hidden className="shrink-0 text-sm tabular-nums text-gray-500">{formatDuration(seconds)}</span>;
}

/** "45 s" or "1 min 05 s". */
export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  return minutes ? `${minutes} min ${String(seconds % 60).padStart(2, '0')} s` : `${seconds} s`;
}
