'use client';

import { useEffect } from 'react';

/*
 * Pointer-follow 3D tilt for any element marked with `data-tilt`.
 *
 * One delegated listener for the whole page (not one per card). It only
 * writes CSS custom properties; the transform itself lives in CSS
 * (styles/system.css), so the browser composites it on the GPU:
 *   --tilt-x / --tilt-y   rotation in degrees
 *   --tilt-gx / --tilt-gy position of the light glare, in percent
 * Mouse only, and off entirely with reduced motion. Renders nothing.
 */
const MAX_DEG = 5;

export function DepthTilt() {
  useEffect(() => {
    const mq = window.matchMedia(
      '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
    );
    if (!mq.matches) return;

    let active: HTMLElement | null = null;
    let raf = 0;
    let lastX = 0;
    let lastY = 0;

    const reset = (el: HTMLElement) => {
      el.removeAttribute('data-tilt-on');
      el.style.removeProperty('--tilt-x');
      el.style.removeProperty('--tilt-y');
    };

    const flush = () => {
      raf = 0;
      if (!active) return;
      const r = active.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (lastX - r.left) / r.width));
      const ny = Math.max(0, Math.min(1, (lastY - r.top) / r.height));
      active.style.setProperty('--tilt-y', `${((nx - 0.5) * 2 * MAX_DEG).toFixed(2)}deg`);
      active.style.setProperty('--tilt-x', `${((0.5 - ny) * 2 * MAX_DEG).toFixed(2)}deg`);
      active.style.setProperty('--tilt-gx', `${(nx * 100).toFixed(1)}%`);
      active.style.setProperty('--tilt-gy', `${(ny * 100).toFixed(1)}%`);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const target =
        e.target instanceof Element
          ? e.target.closest<HTMLElement>('[data-tilt]')
          : null;

      if (target !== active) {
        if (active) reset(active);
        active = target;
        if (active) active.setAttribute('data-tilt-on', '');
      }
      if (!active) return;

      lastX = e.clientX;
      lastY = e.clientY;
      if (!raf) raf = requestAnimationFrame(flush);
    };

    const onLeave = () => {
      if (active) reset(active);
      active = null;
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);

    return () => {
      document.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      if (raf) cancelAnimationFrame(raf);
      if (active) reset(active);
    };
  }, []);

  return null;
}
