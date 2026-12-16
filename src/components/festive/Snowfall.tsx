'use client';

import { useEffect, useRef, useState } from 'react';
import { useFestive } from '@/lib/festive';
import { createSnow } from './snowEngine';
import './festive.css';

const KEY = 'cs-snow';

/**
 * Site-wide snow for the festive season (see lib/festive.ts), with an off switch that is remembered per visitor.
 * Nothing renders on the server, outside the season, or for visitors who ask for reduced motion.
 */
export function Snowfall() {
  const festive = useFestive();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [enabled, setEnabled] = useState(true);
  const [reduced, setReduced] = useState(true);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setReduced(mq.matches);
    const restore = () => {
      try {
        if (localStorage.getItem(KEY) === 'off') setEnabled(false);
      } catch {}
      read();
    };
    restore();
    mq.addEventListener('change', read);
    return () => mq.removeEventListener('change', read);
  }, []);

  const active = !!festive?.on && !reduced;

  useEffect(() => {
    if (!active || !enabled || !canvas.current) return;
    return createSnow(canvas.current);
  }, [active, enabled]);

  if (!active) return null;

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    try {
      localStorage.setItem(KEY, next ? 'on' : 'off');
    } catch {}
  };

  return (
    <>
      {enabled && <canvas ref={canvas} className="snowfall" aria-hidden />}
      <button type="button" className="snow-toggle t-mono" aria-pressed={enabled} onClick={toggle} data-cursor="hover">
        <svg viewBox="0 0 16 16" aria-hidden focusable="false">
          <path d="M8 1v14M1.9 4.5l12.2 7M1.9 11.5l12.2-7M8 1 6.4 2.6M8 1l1.6 1.6M8 15l-1.6-1.6M8 15l1.6-1.6" />
        </svg>
        Snow {enabled ? 'on' : 'off'}
      </button>
    </>
  );
}
