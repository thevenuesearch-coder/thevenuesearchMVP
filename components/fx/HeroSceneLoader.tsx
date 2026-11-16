'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';

const HeroScene = dynamic(() => import('./HeroScene'), { ssr: false });

/*
 * Decides whether the WebGL hero is worth its cost on this device, and
 * only then downloads it. It is skipped on touch screens, narrow screens,
 * with reduced motion, and when the browser reports data saver -- those
 * visitors get the same hero with its static lighting.
 * The check waits for the browser to be idle so it never competes with
 * the first paint of the headline and the search bar.
 */
export function HeroSceneLoader() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(
      '(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
    );
    const connection = (
      navigator as Navigator & { connection?: { saveData?: boolean } }
    ).connection;

    const decide = () => setShow(mq.matches && !connection?.saveData);

    /* requestIdleCallback is missing in older Safari: fall back to a timer. */
    const hasIdle = typeof window.requestIdleCallback === 'function';
    const handle = hasIdle
      ? window.requestIdleCallback(decide, { timeout: 1500 })
      : setTimeout(decide, 600);

    mq.addEventListener('change', decide);

    return () => {
      mq.removeEventListener('change', decide);
      if (hasIdle) {
        window.cancelIdleCallback(handle as number);
      } else {
        clearTimeout(handle as ReturnType<typeof setTimeout>);
      }
    };
  }, []);

  return show ? <HeroScene /> : null;
}
