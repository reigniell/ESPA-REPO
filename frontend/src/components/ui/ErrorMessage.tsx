/** An inline error box; renders nothing when there's no message. */
export function ErrorMessage({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="border border-red-300 bg-red-50 p-3 text-sm font-medium text-red-800">
      {message}
    </p>
  );
}
