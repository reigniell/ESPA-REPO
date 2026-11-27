import type { HTMLAttributes } from 'react';
import { cx } from './classes.ts';

/** A plain white bordered box for grouping content. */
export function Panel({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cx('border border-gray-200 bg-white p-6', className)} {...props} />;
}
