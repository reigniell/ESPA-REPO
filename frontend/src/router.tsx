import { useEffect, useState, type AnchorHTMLAttributes } from 'react';

// A minimal router on the History API: the app has a dozen routes, which doesn't justify a dependency.

/** Goes to `path` without reloading the page. `replace` swaps the history entry instead of adding one. */
export function navigate(path: string, { replace = false } = {}) {
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
  dispatchEvent(new PopStateEvent('popstate'));
}

/** Goes back one page, like the browser's Back button; opened directly (nothing to go back to), it goes to `fallback`. */
export function goBack(fallback: string) {
  if (history.length > 1) history.back();
  else navigate(fallback, { replace: true });
}

/** The current URL path, re-rendering when it changes. */
export function usePath(): string {
  const [path, setPath] = useState(location.pathname);
  useEffect(() => {
    const update = () => setPath(location.pathname);
    addEventListener('popstate', update);
    return () => removeEventListener('popstate', update);
  }, []);
  return path;
}

/**
 * Matches `path` against a pattern like "/proposals/:id".
 * Returns the named parameters, or null if it doesn't match.
 */
export function matchPath(pattern: string, path: string): Record<string, string> | null {
  const patternParts = pattern.split('/');
  const pathParts = path.replace(/\/$/, '').split('/');
  if (patternParts.length !== pathParts.length) return null;

  const params: Record<string, string> = {};
  for (const [i, part] of patternParts.entries()) {
    if (part.startsWith(':')) params[part.slice(1)] = decodeURIComponent(pathParts[i]);
    else if (part !== pathParts[i]) return null;
  }
  return params;
}

/** A link within the app: a plain click navigates without reloading; Ctrl/Cmd/Shift or middle click still opens a new tab. */
export function Link({ to, ...props }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  return (
    <a
      href={to}
      onClick={(e) => {
        if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        navigate(to);
      }}
      {...props}
    />
  );
}

/** Redirects to `to` after rendering (navigating during render would update state mid-render). */
export function Redirect({ to }: { to: string }) {
  useEffect(() => {
    navigate(to, { replace: true });
  }, [to]);
  return null;
}
