import { useEffect, useRef, type RefObject } from 'react';

/** Where a step sits once snapped: 6rem below the top of the screen, under the navbar. */
const STEP_TOP_PX = 96;

/**
 * A vertical bar beside the steps that fills as the reader moves through `section`, and scrolls away with it, so it
 * reads as this section's progress rather than the site's. Hidden from screen readers, which can already tell where
 * they are in the page.
 */
export function ScrollProgress({ section }: { section: RefObject<HTMLElement | null> }) {
  const fill = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Written straight to the element: going through React state would re-render on every scroll event.
    const update = () => {
      const { top, height } = section.current!.getBoundingClientRect();
      // Empty with Step 1 at its place; full once the section's end reaches the bottom of the screen.
      const scrollable = height - (innerHeight - STEP_TOP_PX);
      const progress = scrollable > 0 ? (STEP_TOP_PX - top) / scrollable : 0;
      fill.current!.style.transform = `scaleY(${Math.min(1, Math.max(0, progress))})`;
    };
    update();
    addEventListener('scroll', update, { passive: true });
    // Also when the section's height changes: opening the math section, or resizing the window.
    const resized = new ResizeObserver(update);
    resized.observe(section.current!);
    return () => {
      removeEventListener('scroll', update);
      resized.disconnect();
    };
  }, [section]);
  return (
    // Its margins cancel its width, so it sits in the page's gutter and the steps keep their width and alignment.
    <div className="sticky top-24 -ml-3 mr-2 h-[calc(100svh-8rem)] w-1 shrink-0 self-start bg-gray-200 md:-ml-6 md:mr-5" aria-hidden>
      <div ref={fill} className="h-full origin-top scale-y-0 bg-brand" />
    </div>
  );
}
