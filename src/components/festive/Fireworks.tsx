'use client';

import { useEffect, useRef } from 'react';
import { useFestive } from '@/lib/festive';

/**
 * New Year's Eve over the footer bridge (31 Dec from 18:00 Lagos to the end of 1 Jan, or `?nye=1`): rockets climb
 * from behind the deck and burst in the sky above the city. Additive light on a transparent canvas, with fading
 * trails, in the engraving's white plus warm gold and the one festive red. Runs only while the footer is on screen;
 * reduced motion gets nothing.
 */

type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; hue: string; size: number; tw: number };
type Rocket = { x: number; y: number; vx: number; vy: number; ty: number; hue: string };

const PALETTE = ['255,255,255', '255,214,150', '255,236,200', '255,92,92', '255,190,120'];

export function Fireworks() {
  const festive = useFestive();
  const ref = useRef<HTMLCanvasElement>(null);
  const nye = !!festive?.nye;

  useEffect(() => {
    const canvas = ref.current;
    if (!nye || !canvas || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let w = 0;
    let h = 0;
    let dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const sparks: Spark[] = [];
    const rockets: Rocket[] = [];
    const flashes: { x: number; y: number; life: number; hue: string }[] = [];
    let nextLaunch = 0.3;

    const launch = () => {
      const x = w * (0.18 + Math.random() * 0.7);
      const ty = h * (0.1 + Math.random() * 0.3);
      rockets.push({
        x,
        y: h * 0.7,
        vx: (Math.random() - 0.5) * 30,
        vy: -(h * 0.55 + Math.random() * h * 0.2),
        ty,
        hue: PALETTE[Math.floor(Math.random() * PALETTE.length)],
      });
    };

    const burst = (r: Rocket) => {
      flashes.push({ x: r.x, y: r.y, life: 0.5, hue: r.hue });
      const ring = Math.random() < 0.3;
      const n = ring ? 80 : 110 + Math.floor(Math.random() * 60);
      const speed = Math.min(w, 1600) * (0.26 + Math.random() * 0.14);
      const second = Math.random() < 0.35 ? PALETTE[Math.floor(Math.random() * PALETTE.length)] : r.hue;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.08;
        const s = ring ? speed : speed * Math.sqrt(Math.random());
        const max = 1.8 + Math.random() * 1.2;
        sparks.push({
          x: r.x,
          y: r.y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: max,
          max,
          hue: i % 3 === 0 ? second : r.hue,
          size: 1.2 + Math.random() * 1.4,
          tw: Math.random() < 0.4 ? 8 + Math.random() * 10 : 0,
        });
      }
    };

    let raf = 0;
    let prev = 0;
    let visible = false;

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, prev ? (now - prev) / 1000 : 0.016);
      prev = now;

      // Fade what is there (keeps the canvas transparent, so the engraving shows through the trails).
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = `rgba(0,0,0,${Math.min(1, dt * 4.5)})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = 'lighter';

      nextLaunch -= dt;
      if (nextLaunch <= 0) {
        launch();
        if (Math.random() < 0.35) launch();
        nextLaunch = 0.45 + Math.random() * 1.1;
      }

      // The burst lights the sky around it for a moment.
      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.life -= dt;
        if (f.life <= 0) {
          flashes.splice(i, 1);
          continue;
        }
        const rad = Math.min(w, 1600) * 0.16 * dpr;
        const g = ctx.createRadialGradient(f.x * dpr, f.y * dpr, 0, f.x * dpr, f.y * dpr, rad);
        g.addColorStop(0, `rgba(${f.hue},${(f.life * 0.22).toFixed(3)})`);
        g.addColorStop(1, `rgba(${f.hue},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(f.x * dpr - rad, f.y * dpr - rad, rad * 2, rad * 2);
      }

      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.vy += h * 0.35 * dt;
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        ctx.fillStyle = `rgba(${r.hue},0.9)`;
        ctx.beginPath();
        ctx.arc(r.x * dpr, r.y * dpr, 1.3 * dpr, 0, Math.PI * 2);
        ctx.fill();
        if (r.y <= r.ty || r.vy >= 0) {
          burst(r);
          rockets.splice(i, 1);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life -= dt;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        const drag = Math.pow(0.38, dt);
        s.vx *= drag;
        s.vy = s.vy * drag + 70 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const k = s.life / s.max;
        const flick = s.tw ? 0.55 + 0.45 * Math.sin(now / 1000 * s.tw + i) : 1;
        ctx.fillStyle = `rgba(${s.hue},${(k * k * flick).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * dpr, s.y * dpr, s.size * dpr * (0.6 + k * 0.6), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !raf) {
        prev = 0;
        raf = requestAnimationFrame(frame);
      } else if (!visible && raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    });
    io.observe(canvas);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
  }, [nye]);

  if (!nye) return null;
  return <canvas ref={ref} className="bridge-fireworks" aria-hidden />;
}
