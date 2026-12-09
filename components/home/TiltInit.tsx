'use client';

import { useEffect } from 'react';

/*
 * Gives any [data-tilt] element a slight pointer-driven 3D tilt by setting
 * --tilt-x / --tilt-y CSS variables (CSS does the rendering). Desktop mouse
 * only, and never for reduced-motion visitors. One delegated listener, no
 * per-card JavaScript.
 */
export function TiltInit() {
  useEffect(() => {
    const fine = window.matchMedia('(hover: hover) and (pointer: fine)');
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!fine.matches || calm.matches) return;

    let current: HTMLElement | null = null;
    let frame = 0;

    const reset = (el: HTMLElement | null) => {
      if (!el) return;
      el.style.setProperty('--tilt-x', '0deg');
      el.style.setProperty('--tilt-y', '0deg');
    };

    const onMove = (e: PointerEvent) => {
      const target = (e.target as Element | null)?.closest<HTMLElement>('[data-tilt]') ?? null;
      if (target !== current) {
        reset(current);
        current = target;
      }
      if (!target) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const r = target.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        target.style.setProperty('--tilt-y', `${(px * 6).toFixed(2)}deg`);
        target.style.setProperty('--tilt-x', `${(-py * 5).toFixed(2)}deg`);
      });
    };

    const onLeave = () => {
      reset(current);
      current = null;
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return null;
}
