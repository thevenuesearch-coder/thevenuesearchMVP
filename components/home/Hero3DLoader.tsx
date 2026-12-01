'use client';

import dynamic from 'next/dynamic';
import { Component, useEffect, useState, type ReactNode } from 'react';

/*
 * Gate for the 3D hero layer. three.js and react-three-fiber are only
 * downloaded when ALL of these hold, so phones, low-end laptops and
 * reduced-motion users never pay for them and simply see the CSS hero:
 *   - desktop-class viewport with a real mouse
 *   - prefers-reduced-motion: no-preference
 *   - Save-Data off, and at least 4 CPU cores / 4 GB RAM when reported
 *   - WebGL actually available
 * The import happens during browser idle time, after the hero has
 * painted, so it cannot affect LCP.
 */
const Hero3D = dynamic(() => import('./Hero3D'), { ssr: false });

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
};

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

function deviceCanHandle3D() {
  const nav = navigator as NavigatorHints;
  if (nav.connection?.saveData) return false;
  if (nav.deviceMemory !== undefined && nav.deviceMemory < 4) return false;
  if (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency < 4) {
    return false;
  }
  return webglAvailable();
}

export function Hero3DLoader() {
  const [run, setRun] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia(
      '(min-width: 900px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
    );

    let idle = 0;
    let timer = 0;

    const evaluate = () => {
      window.cancelIdleCallback?.(idle);
      window.clearTimeout(timer);

      if (!mq.matches) {
        setRun(false);
        return;
      }

      const go = () => setRun(deviceCanHandle3D());

      if (typeof window.requestIdleCallback === 'function') {
        idle = window.requestIdleCallback(go, { timeout: 2500 });
      } else {
        timer = window.setTimeout(go, 1200);
      }
    };

    evaluate();
    mq.addEventListener('change', evaluate);

    return () => {
      mq.removeEventListener('change', evaluate);
      window.cancelIdleCallback?.(idle);
      window.clearTimeout(timer);
    };
  }, []);

  if (!run) return null;

  return (
    <div className={`heroV3d${ready ? ' ready' : ''}`} aria-hidden="true">
      <Boundary>
        <Hero3D onReady={() => setReady(true)} />
      </Boundary>
    </div>
  );
}
