import { type RefObject, useEffect, useState } from 'react';

interface LineCoords {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Draws a live diagonal CAD leader line connecting the active [data-cad-active='true']
 * candidate row to the sticky LiveOpticsStudio panel. Zero layout thrashing (rAF batched).
 */
export function CadSelectionLeader({
  containerRef,
  studioRef,
  activeId,
  enabled,
}: {
  containerRef: RefObject<HTMLDivElement>;
  studioRef: RefObject<HTMLElement>;
  activeId?: string;
  enabled: boolean;
}) {
  const [line, setLine] = useState<LineCoords | null>(null);

  useEffect(() => {
    if (!enabled || !activeId) {
      setLine(null);
      return;
    }

    let rafId = 0;
    const measure = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const container = containerRef.current;
        const studio = studioRef.current;
        if (!container || !studio) {
          setLine(null);
          return;
        }
        const activeCard = container.querySelector<HTMLElement>('[data-cad-active="true"]');
        if (!activeCard) {
          setLine(null);
          return;
        }
        const cRect = container.getBoundingClientRect();
        const aRect = activeCard.getBoundingClientRect();
        const sRect = studio.getBoundingClientRect();
        if (sRect.width === 0 || aRect.width === 0) {
          setLine(null);
          return;
        }
        const isDark = document.documentElement.dataset.theme === 'dark';
        const targetOffset = isDark ? 156 : 54;
        setLine({
          x1: aRect.right - cRect.left,
          y1: aRect.top - cRect.top + Math.min(54, aRect.height * 0.45),
          x2: sRect.left - cRect.left,
          y2: sRect.top - cRect.top + Math.min(targetOffset, sRect.height * 0.48),
        });
      });
    };

    measure();
    const ro = new ResizeObserver(measure);
    if (containerRef.current) ro.observe(containerRef.current);
    if (studioRef.current) ro.observe(studioRef.current);
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    const mo = new MutationObserver(measure);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [containerRef, studioRef, activeId, enabled]);

  if (!enabled || !line) return null;

  return (
    <svg className="cad-leader-svg" aria-hidden="true" fill="none">
      <line
        x1={line.x1}
        y1={line.y1}
        x2={line.x2}
        y2={line.y2}
        stroke="var(--cad-callout)"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <circle cx={line.x1} cy={line.y1} r="3" fill="var(--cad-callout)" />
      <circle cx={line.x2} cy={line.y2} r="4" fill="var(--cad-callout)" />
    </svg>
  );
}
