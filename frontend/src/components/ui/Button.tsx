import type { ButtonHTMLAttributes } from 'react';
import { cx } from './classes.ts';

const VARIANTS = {
  primary: 'bg-brand text-white shadow-sm hover:bg-brand-dark',
  secondary: 'bg-white text-brand border border-brand/40 shadow-sm hover:border-brand hover:bg-green-50',
  danger: 'bg-red-700 text-white shadow-sm hover:bg-red-800',
  ghost: 'text-brand hover:bg-green-50',
};

// Every button has a fixed height and never wraps its label, so buttons side by side always line up.
const SIZES = {
  md: 'h-10 px-4 text-sm',
  lg: 'h-12 px-6 text-sm uppercase tracking-widest',
  /** Square, for a button that shows only an icon (give it an `aria-label`). */
  icon: 'h-10 w-10',
};

/** Props for `Button`: any native button prop plus a visual variant and size. */
export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof VARIANTS; size?: keyof typeof SIZES };

/** The classes of a button, for elements that must look like one but can't be a `<button>` (e.g. a file-picker label). */
export function buttonClass(variant: keyof typeof VARIANTS = 'primary', size: keyof typeof SIZES = 'md'): string {
  return cx(
    'inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap rounded-sm font-semibold transition-colors',
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2',
    'disabled:cursor-not-allowed disabled:opacity-50 [&>svg]:size-4 [&>svg]:shrink-0',
    VARIANTS[variant],
    SIZES[size],
  );
}

/** The app's standard button. Defaults to `type="button"` so it never submits a form by accident. */
export function Button({ variant = 'primary', size = 'md', className, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cx(buttonClass(variant, size), className)} {...props} />;
}
