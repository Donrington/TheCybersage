'use client';

import { useEffect, useRef, useState } from 'react';
import './live-systems.css';

/**
 * A footer strip that reads /api/heartbeat: every shipped featured site, up or down, and how long it took to answer.
 * Fetched once the footer is near, never before. Says nothing until there is real data, and hides itself on error,
 * so it can never show a made-up number.
 */
type Beat = { id: string; name: string; host: string; ok: boolean; ms: number | null };
type Data = { checkedAt: string; beats: Beat[] };

const ago = (iso: string) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  return m < 1 ? 'just now' : `${m} min ago`;
};

export function LiveSystems() {
  const ref = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancelled = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        fetch('/api/heartbeat')
          .then((r) => (r.ok ? (r.json() as Promise<Data>) : null))
          .then((d) => !cancelled && d?.beats?.length && setData(d))
          .catch(() => {});
      },
      { rootMargin: '400px 0px' },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
    };
  }, []);

  const up = data?.beats.filter((b) => b.ok).length ?? 0;

  return (
    <div ref={ref} className="live-systems" data-ready={data ? '' : undefined}>
      {data && (
        <>
          <p className="live-systems__head t-mono">
            <span className="live-systems__pulse" aria-hidden />
            Live systems · {up}/{data.beats.length} up · checked {ago(data.checkedAt)}
          </p>
          <ul className="live-systems__list" aria-label="Status of shipped projects">
            {data.beats.map((b) => (
              <li key={b.id} className="t-mono" data-ok={b.ok ? '' : undefined}>
                <i aria-hidden />
                <span>{b.host}</span>
                <b>{b.ok && b.ms !== null ? `${b.ms} ms` : 'down'}</b>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
