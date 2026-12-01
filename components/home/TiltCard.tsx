'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/*
 * Wraps any card in a subtle pointer-driven 3D tilt. It only adds a wrapper
 * element; the card inside (VenueCard, with its wishlist and link logic) is
 * untouched. Inactive on touch devices and for reduced-motion users.
 */
export function TiltCard({
  children,
  max = 5,
}: {
  children: ReactNode;
  max?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const mq = window.matchMedia(
      '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
    );
    if (!mq.matches) return;

    let raf = 0;
    let rx = 0;
    let ry = 0;

    const apply = () => {
      raf = 0;
      el.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      el.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const r = el.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      ry = px * 2 * max;
      rx = -py * 2 * max;
      schedule();
    };
    const onEnter = () => {
      el.dataset.tilt = 'on';
    };
    const onLeave = () => {
      el.dataset.tilt = 'off';
      rx = 0;
      ry = 0;
      schedule();
    };

    el.addEventListener('pointerenter', onEnter);
    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave);

    return () => {
      el.removeEventListener('pointerenter', onEnter);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [max]);

  return (
    <div ref={ref} className="vsTilt">
      <div className="vsTiltInner">{children}</div>
    </div>
  );
}
