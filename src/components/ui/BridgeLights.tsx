'use client';

import { useEffect, useState } from 'react';
import { useFestive, msToNewYear, type Festive } from '@/lib/festive';
import './bridge-lights.css';

/**
 * The footer bridge keeps Lagos time. After dusk the deck lamps and the town's windows come on (with their
 * reflections), at dawn and dusk a pale haze sits on the horizon, and a small readout says what time it is there.
 * The picture is an engraving, so everything stays in white light; the sky is never touched, so it still meets the
 * page's #0A0A0A.
 *
 * Positions are fractions of the picture (2688 x 1152). The picture only shows at its natural ratio from 640px up,
 * so the lamps are drawn there; phones (where it is wider than the screen and pans) get the haze and the readout.
 * `?lagos=21` pins the hour, for checking the look.
 */

type Phase = 'night' | 'dawn' | 'day' | 'dusk';

const phaseOf = (h: number): Phase => (h >= 19 || h < 6 ? 'night' : h < 7 ? 'dawn' : h < 18 ? 'day' : 'dusk');

// Deck lamps along the main span and the far span: x, y.
const DECK: [number, number][] = [];
for (let i = 0; i < 18; i++) {
  const x = 0.4 + i * 0.031;
  DECK.push([x, 0.719 + (x - 0.4) * 0.042]);
}
// Lit windows along the waterfront terraces.
const TOWN: [number, number][] = [
  0.395, 0.41, 0.428, 0.447, 0.462, 0.481, 0.5, 0.517, 0.534, 0.556, 0.571, 0.676, 0.692, 0.71, 0.727, 0.744, 0.76, 0.781, 0.8, 0.818, 0.836, 0.853,
].map((x, i) => [x, 0.846 + ((i * 7) % 5) * 0.0035]);

function lagosNow(pin: number | null) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  const h = pin ?? Number(parts.find((p) => p.type === 'hour')?.value ?? 12);
  const m = pin !== null ? '00' : (parts.find((p) => p.type === 'minute')?.value ?? '00');
  return { h, label: `${String(h).padStart(2, '0')}:${m}` };
}

function festiveGreeting(f: Festive | null): string | null {
  if (!f?.on) return null;
  if (f.month === 12 && f.day === 31) {
    const ms = msToNewYear(f.nextYear);
    if (ms <= 0) return `HAPPY ${f.nextYear}`;
    const s = Math.floor(ms / 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${f.nextYear} IN ${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
  }
  if (f.month === 1) return `HAPPY NEW YEAR ${f.nextYear}`;
  if (f.day === 24) return 'CHRISTMAS EVE';
  if (f.day === 25) return 'MERRY CHRISTMAS';
  if (f.day === 26) return 'BOXING DAY';
  if (f.day >= 20) return 'SEASON’S GREETINGS';
  return null;
}

export function BridgeLights() {
  const [now, setNow] = useState<{ h: number; label: string } | null>(null);

  useEffect(() => {
    const raw = new URLSearchParams(location.search).get('lagos');
    const pin = raw !== null && /^\d{1,2}$/.test(raw) && Number(raw) < 24 ? Number(raw) : null;
    const tick = () => setNow(lagosNow(pin));
    tick();
    const id = window.setInterval(tick, 30_000);
    return () => window.clearInterval(id);
  }, []);

  // Festive season: the readout trades its status for the day's greeting, and on 31 December counts down to midnight.
  const festive = useFestive();
  const [, setTick] = useState(0);
  const countdown = !!festive?.on && festive.month === 12 && festive.day === 31;
  useEffect(() => {
    if (!countdown) return;
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, [countdown]);
  const greeting = festiveGreeting(festive);

  // Server render and first paint: nothing, so there is no hydration mismatch and no wrong guess at the hour.
  if (!now) return null;
  const phase = phaseOf(now.h);
  const lit = phase === 'night' || phase === 'dusk';
  const status = greeting ?? { night: 'LIGHTS ON', dusk: 'LIGHTS COMING ON', dawn: 'FIRST LIGHT', day: 'DAYLIGHT' }[phase];

  return (
    <>
      <div className="bridge-lights" data-phase={phase} aria-hidden>
        <span className="bridge-lights__haze" />
        {lit &&
          [...DECK.map((p) => ['deck', p] as const), ...TOWN.map((p) => ['town', p] as const)].map(([kind, [x, y]], i) => (
            <span
              key={i}
              className={`bridge-lamp bridge-lamp--${kind}`}
              style={{ left: `${x * 100}%`, top: `${y * 100}%`, '--i': i } as React.CSSProperties}
            />
          ))}
      </div>
      <p className="bridge-clock t-mono" aria-label={`Lagos time ${now.label}, ${status.toLowerCase()}`}>
        <span className="bridge-clock__dot" data-lit={lit ? '' : undefined} aria-hidden />
        LAGOS {now.label} · {greeting ? <span className="bridge-clock__greeting">{greeting}</span> : status}
      </p>
    </>
  );
}
