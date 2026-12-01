'use client';

import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

/*
 * The custom cursor is a desktop-only effect. It hides the native
 * pointer, which hurts usability on form-heavy screens (booking,
 * payment, profile, admin), so it is now limited to the homepage.
 * The `vsCursor` class on <html> is what makes globals.css hide the
 * native cursor; it is only set while the custom cursor is mounted,
 * so the two can never get out of step.
 *
 * Touch devices and reduced-motion users never load the cursor code.
 */
const Cursor = dynamic(() => import('./Cursor'), {
  ssr: false,
});

export default function CursorLoader() {
  const pathname = usePathname();
  const [capable, setCapable] = useState(false);

  useEffect(() => {
    const query = window.matchMedia(
      '(pointer: fine) and (prefers-reduced-motion: no-preference)'
    );

    setCapable(query.matches);

    const onChange = (event: MediaQueryListEvent) =>
      setCapable(event.matches);

    query.addEventListener('change', onChange);

    return () =>
      query.removeEventListener('change', onChange);
  }, []);

  const enabled = capable && pathname === '/';

  useEffect(() => {
    if (!enabled) return;

    document.documentElement.classList.add('vsCursor');

    return () =>
      document.documentElement.classList.remove('vsCursor');
  }, [enabled]);

  return enabled ? <Cursor /> : null;
}
