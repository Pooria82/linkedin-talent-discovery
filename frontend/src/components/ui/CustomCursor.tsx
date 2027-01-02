import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type CursorState = 'default' | 'interactive' | 'text';

function getCursorState(target: EventTarget | null): CursorState {
  if (!(target instanceof Element)) return 'default';
  if (
    target.closest(
      'input[type="text"], input[type="search"], input[type="number"], input:not([type]), textarea, [contenteditable="true"]',
    )
  ) {
    return 'text';
  }
  if (
    target.closest(
      'a, button, [role="button"], select, label, summary, .dock-slot, .candidate, input[type="range"]',
    )
  ) {
    return 'interactive';
  }
  return 'default';
}

function getTopLayerHost(): Element {
  const dialogs = document.querySelectorAll('dialog[open]');
  return dialogs[dialogs.length - 1] ?? document.body;
}

/**
 * Optical CAD Reticle custom cursor for fine hover pointers.
 * - Zero overhead on touch/coarse devices (returns null).
 * - Portals into the topmost open native <dialog> so it never hides behind modal top layers.
 * - Zero CSS @keyframes so prefers-reduced-motion: reduce keeps getAnimations().length === 0.
 * - Idle-stopping rAF lerp loop (0% CPU when pointer is stationary).
 */
export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [host, setHost] = useState<Element | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const sync = () => setEnabled(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!enabled) {
      document.documentElement.classList.remove('has-custom-cursor');
      return;
    }

    setHost(getTopLayerHost());

    const mo = new MutationObserver(() => {
      setHost(getTopLayerHost());
      requestAnimationFrame(() => {
        if (visible && rootRef.current) {
          rootRef.current.dataset.visible = 'true';
          rootRef.current.dataset.state = currentState;
          setDotTransform(targetPos.x, targetPos.y);
          setRingTransform(ringPos.x, ringPos.y);
        }
      });
    });
    mo.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['open'],
    });

    const targetPos = { x: -100, y: -100 };
    const ringPos = { x: -100, y: -100 };
    let rafId = 0;
    let visible = false;
    let currentState: CursorState = 'default';

    const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const setDotTransform = (x: number, y: number) => {
      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
    };

    const setRingTransform = (x: number, y: number) => {
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      }
    };

    const stopLoop = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const tick = () => {
      const dx = targetPos.x - ringPos.x;
      const dy = targetPos.y - ringPos.y;
      if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15) {
        ringPos.x = targetPos.x;
        ringPos.y = targetPos.y;
        setRingTransform(ringPos.x, ringPos.y);
        rafId = 0;
        return;
      }
      ringPos.x += dx * 0.22;
      ringPos.y += dy * 0.22;
      setRingTransform(ringPos.x, ringPos.y);
      rafId = requestAnimationFrame(tick);
    };

    const show = () => {
      if (!visible) {
        visible = true;
        document.documentElement.classList.add('has-custom-cursor');
        if (rootRef.current) rootRef.current.dataset.visible = 'true';
      }
    };

    const hide = () => {
      visible = false;
      stopLoop();
      document.documentElement.classList.remove('has-custom-cursor');
      if (rootRef.current) {
        rootRef.current.dataset.visible = 'false';
        rootRef.current.dataset.pressed = 'false';
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') {
        hide();
        return;
      }
      const nextState = getCursorState(e.target);
      if (nextState !== currentState) {
        currentState = nextState;
        if (rootRef.current) rootRef.current.dataset.state = nextState;
      }

      if (!visible) {
        ringPos.x = e.clientX;
        ringPos.y = e.clientY;
        setRingTransform(e.clientX, e.clientY);
      }

      targetPos.x = e.clientX;
      targetPos.y = e.clientY;
      setDotTransform(e.clientX, e.clientY);
      show();

      if (reduceMotion()) {
        ringPos.x = e.clientX;
        ringPos.y = e.clientY;
        setRingTransform(e.clientX, e.clientY);
      } else if (!rafId) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (rootRef.current) rootRef.current.dataset.pressed = 'true';
    };

    const onPointerUp = () => {
      if (rootRef.current) rootRef.current.dataset.pressed = 'false';
    };

    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointerup', onPointerUp, { passive: true });
    document.addEventListener('mouseleave', hide);
    window.addEventListener('blur', hide);

    return () => {
      stopLoop();
      mo.disconnect();
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('mouseleave', hide);
      window.removeEventListener('blur', hide);
      document.documentElement.classList.remove('has-custom-cursor');
    };
  }, [enabled]);

  if (!enabled || !host) return null;

  return createPortal(
    <div ref={rootRef} className="cad-cursor" data-state="default" data-visible="false" data-pressed="false">
      <div ref={ringRef} className="cad-cursor__ring">
        <div className="cad-cursor__ticks">
          <span className="cad-cursor__tick cad-cursor__tick--n" />
          <span className="cad-cursor__tick cad-cursor__tick--e" />
          <span className="cad-cursor__tick cad-cursor__tick--s" />
          <span className="cad-cursor__tick cad-cursor__tick--w" />
        </div>
      </div>
      <div ref={dotRef} className="cad-cursor__dot" />
    </div>,
    host,
  );
}
