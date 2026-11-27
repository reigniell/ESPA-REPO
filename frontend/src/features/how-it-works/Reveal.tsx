import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cx } from '../../components/ui/classes.ts';

/**
 * Fades and slides its content in the first time it scrolls into view, then leaves it be.
 * With reduced motion the content is simply there: the hidden state only applies under `motion-safe`.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    // Fires once its top edge is 10% up from the bottom of the screen, whatever its height.
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setShown(true);
      observer.disconnect();
    }, { rootMargin: '0px 0px -10% 0px' });
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={cx('motion-safe:transition motion-safe:duration-700 motion-safe:ease-out', !shown && 'motion-safe:translate-y-6 motion-safe:opacity-0', className)}>
      {children}
    </div>
  );
}
