import { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from './Button.tsx';

type Question = { title: string; message: string; confirmLabel: string };

/**
 * A confirmation modal in place of the browser's `confirm()`. Render `dialog` somewhere in the component, then
 * `if (!(await confirm({ ... }))) return;`. Built on the native `<dialog>`, which traps focus and closes on Escape.
 */
export function useConfirm() {
  const [question, setQuestion] = useState<(Question & { resolve: (ok: boolean) => void }) | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (question) ref.current?.showModal();
  }, [question]);

  const confirm = (q: Question) => new Promise<boolean>((resolve) => setQuestion({ ...q, resolve }));

  function answer(ok: boolean) {
    ref.current?.close();
    question?.resolve(ok);
    setQuestion(null);
  }

  const dialog = question && (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      // Escape, or a click on the backdrop (outside the inner box), cancels.
      onCancel={(e) => { e.preventDefault(); answer(false); }}
      onClick={(e) => { if (e.target === e.currentTarget) answer(false); }}
      className="m-auto w-[calc(100%-2rem)] max-w-md border border-gray-200 bg-white p-0 shadow-xl backdrop:bg-black/40"
    >
      <div className="p-6">
        <h2 id={titleId} className="flex items-center gap-2 text-lg font-bold text-gray-900">
          <AlertTriangle size={20} className="shrink-0 text-red-700" aria-hidden /> {question.title}
        </h2>
        <p className="mt-3 text-sm text-gray-700">{question.message}</p>
        <div className="mt-6 flex justify-end gap-3">
          {/* Cancel has focus first, so Enter never confirms a destructive action by accident. */}
          <Button variant="secondary" autoFocus onClick={() => answer(false)}>Cancel</Button>
          <Button variant="danger" onClick={() => answer(true)}>{question.confirmLabel}</Button>
        </div>
      </div>
    </dialog>
  );

  return { confirm, dialog };
}
