import { cx } from './classes.ts';

const TONES = {
  success: 'bg-brand text-white',
  warning: 'bg-yellow-100 text-brand border border-yellow-200',
  danger: 'bg-red-50 text-red-800 border border-red-300',
  neutral: 'bg-gray-100 text-gray-700',
};

/** A small uppercase status tag (verdicts, statuses, programs). */
export function Badge({ tone = 'neutral', children }: { tone?: keyof typeof TONES; children: string }) {
  return (
    <span className={cx('inline-block px-3 py-1 text-xs font-bold uppercase tracking-wider', TONES[tone])}>
      {children}
    </span>
  );
}
