'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';

/* The three.js bundle is only fetched when this actually mounts. */
const GoldFrameScene = dynamic(() => import('./GoldFrameScene'), { ssr: false });

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

function canRender3d() {
  if (typeof window === 'undefined') return false;
  const nav = navigator as NavigatorHints;
  if (!window.matchMedia('(min-width: 900px)').matches) return false;
  if (nav.connection?.saveData) return false;
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory < 4) return false;
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/*
 * Decorative only (aria-hidden, no pointer events). Mobile, low-memory,
 * data-saver and no-WebGL visitors get the CSS fallback glow instead.
 * Reduced-motion visitors get a still frame, not an animation.
 */
export function HeroGoldFrame() {
  const ref = useRef<HTMLDivElement>(null);
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(true);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);

    /* Wait until the browser is idle so the hero's LCP is never delayed. */
    const start = () => setEnabled(canRender3d());
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number })
      .requestIdleCallback;
    const handle = idle ? idle(start) : window.setTimeout(start, 1200);

    return () => {
      mq.removeEventListener('change', onChange);
      if (!idle) window.clearTimeout(handle);
    };
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="heroGold" aria-hidden="true">
      {enabled && <GoldFrameScene active={visible} reduced={reduced} />}
    </div>
  );
}
