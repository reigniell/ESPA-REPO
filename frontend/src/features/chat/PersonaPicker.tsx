import type { Program } from '../../../../backend/modules/auth/types.ts';
import { PERSONAS, type PersonaId } from '../../../../backend/modules/chat/types.ts';
import { cx } from '../../components/ui/classes.ts';

/** Chooses the role the AI plays for the next message. Shows what that role focuses on. */
export function PersonaPicker({ program, value, onChange, disabled }: {
  program: Program;
  value: PersonaId;
  onChange: (persona: PersonaId) => void;
  disabled?: boolean;
}) {
  const selected = PERSONAS.find((p) => p.id === value)!;
  return (
    <fieldset disabled={disabled}>
      <legend className="sr-only">Role the AI plays</legend>
      <div className="flex flex-wrap gap-2">
        {PERSONAS.map((p) => (
          <label
            key={p.id}
            className={cx(
              'cursor-pointer border px-3 py-1.5 text-sm font-bold uppercase tracking-wide transition-colors focus-within:ring-2 focus-within:ring-brand',
              p.id === value ? 'border-brand bg-brand text-white' : 'border-gray-300 bg-white text-brand hover:border-brand',
            )}
          >
            <input type="radio" name="persona" value={p.id} checked={p.id === value} onChange={() => onChange(p.id)} className="sr-only" />
            {p.label[program]}
          </label>
        ))}
      </div>
      <p className="mt-2 text-xs text-gray-500">The AI plays the {selected.role.toLowerCase()}. {selected.blurb}</p>
    </fieldset>
  );
}
