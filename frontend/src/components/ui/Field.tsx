import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { cx } from './classes.ts';

const CONTROL =
  'w-full border border-gray-300 bg-white p-3 outline-none focus:border-brand focus:ring-1 focus:ring-brand';

/** A labelled form control. The label is linked to the control for screen readers. */
function Labelled({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1 block text-xs font-bold uppercase tracking-wider text-brand">
        {label}
      </label>
      {children(id)}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

/** A labelled text input. */
export function TextField({ label, hint, className, ...props }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return <Labelled label={label} hint={hint}>{(id) => <input id={id} className={cx(CONTROL, className)} {...props} />}</Labelled>;
}

/** A labelled multi-line text area. */
export function TextAreaField({ label, hint, className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  return <Labelled label={label} hint={hint}>{(id) => <textarea id={id} rows={6} className={cx(CONTROL, className)} {...props} />}</Labelled>;
}

/** A labelled dropdown. */
export function SelectField({ label, hint, options, placeholder = 'Select an option', className, ...props }: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  hint?: string;
  options: readonly string[];
  placeholder?: string;
}) {
  return (
    <Labelled label={label} hint={hint}>
      {(id) => (
        <select id={id} className={cx(CONTROL, className)} {...props}>
          <option value="">{placeholder}</option>
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      )}
    </Labelled>
  );
}
