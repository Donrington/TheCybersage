/**
 * Snow for the whole site, on one fixed canvas.
 *
 * Two looks, split by where a flake is: over the dark pages it is real snow (soft white points, the nearest ones
 * out of focus), and over the light sections (`section[data-theme='light']`, or anything marked `[data-snow='ink']`)
 * it is drawn snow: grey points and
 * six-armed ink crystals, as if the draughtsman sketched the weather onto the sheet. A flake that falls from the sheet
 * into the dark turns from ink to light as it crosses the edge.
 *
 * Depth: every flake has a z from 0.25 (far, small, slow) to 1 (near, big, fast). Wind gusts on its own, the cursor
 * adds to it when it moves, flakes part around the pointer, and scrolling drags them a little, nearer ones more.
 */

type Flake = { x: number; y: number; z: number; r: number; phase: number; sway: number; rot: number; spin: number; crystal: number };

const TAU = Math.PI * 2;

function dotSprite(rgb: string) {
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  grad.addColorStop(0, `rgba(${rgb},1)`);
  grad.addColorStop(0.32, `rgba(${rgb},0.85)`);
  grad.addColorStop(0.62, `rgba(${rgb},0.22)`);
  grad.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = grad;
  g.fillRect(0, 0, 48, 48);
  return c;
}

/** A dendrite drawn the way the hero's line study is drawn: thin ink, a few branches per arm. */
function crystalSprite(seed: number) {
  const S = 96;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const rnd = (n: number) => {
    const v = Math.sin(seed * 91.7 + n * 47.3) * 43758.5453;
    return v - Math.floor(v);
  };
  g.translate(S / 2, S / 2);
  g.strokeStyle = 'rgba(10,10,10,1)';
  g.lineCap = 'round';
  const arm = S * 0.44;
  const branches = 2 + Math.floor(rnd(1) * 2);
  for (let a = 0; a < 6; a++) {
    g.save();
    g.rotate((a * TAU) / 6);
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -arm);
    g.stroke();
    g.lineWidth = 1.6;
    for (let b = 0; b < branches; b++) {
      const at = arm * (0.32 + (b / branches) * 0.55 + rnd(b + 2) * 0.06);
      const len = arm * (0.34 - b * 0.08) * (0.8 + rnd(b + 7) * 0.4);
      g.beginPath();
      g.moveTo(0, -at);
      g.lineTo(-len * 0.7, -at - len * 0.7);
      g.moveTo(0, -at);
      g.lineTo(len * 0.7, -at - len * 0.7);
      g.stroke();
    }
    g.restore();
  }
  // A small hexagonal plate at the centre.
  g.lineWidth = 1.4;
  g.beginPath();
  for (let a = 0; a <= 6; a++) {
    const x = Math.sin((a * TAU) / 6) * S * 0.07;
    const y = -Math.cos((a * TAU) / 6) * S * 0.07;
    if (a) g.lineTo(x, y);
    else g.moveTo(x, y);
  }
  g.stroke();
  return c;
}

export function createSnow(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return () => {};

  const light = dotSprite('255,255,255');
  const inkDot = dotSprite('10,10,10');
  const crystals = [0, 1, 2].map(crystalSprite);

  let w = 0;
  let h = 0;
  let dpr = 1;
  const flakes: Flake[] = [];

  const spawn = (f: Partial<Flake> = {}): Flake => {
    const z = 0.25 + Math.random() ** 1.6 * 0.75;
    return {
      x: Math.random() * w,
      y: Math.random() * h,
      z,
      r: 0.7 + z * 2.4,
      phase: Math.random() * TAU,
      sway: 0.4 + Math.random() * 0.9,
      rot: Math.random() * TAU,
      spin: (Math.random() - 0.5) * 0.6,
      // About one flake in four is drawn as a crystal when it is on a sheet; the near ones more often.
      crystal: Math.random() < 0.12 + z * 0.22 ? Math.floor(Math.random() * 3) : -1,
      ...f,
    };
  };

  const resize = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = window.innerWidth;
    h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const target = Math.round(Math.min(w < 640 ? 70 : 190, (w * h) / 6800));
    while (flakes.length < target) flakes.push(spawn());
    flakes.length = target;
  };
  resize();

  // Pointer: position for the parting, horizontal speed for the wind.
  let px = -1e4;
  let py = -1e4;
  let lastPx = 0;
  let lastT = 0;
  let pointerWind = 0;
  const onMove = (e: PointerEvent) => {
    const now = performance.now();
    if (lastT && e.pointerType === 'mouse') {
      const v = (e.clientX - lastPx) / Math.max(8, now - lastT);
      pointerWind = Math.max(-70, Math.min(70, pointerWind + v * 6));
    }
    px = e.clientX;
    py = e.clientY;
    lastPx = e.clientX;
    lastT = now;
  };
  const onLeave = () => {
    px = py = -1e4;
  };

  let lastScroll = window.scrollY;

  // The white sheets snow is drawn on, re-found every second (routes change under a persistent canvas).
  let sheets: Element[] = [];
  let sheetsAt = 0;

  let raf = 0;
  let prev = 0;
  let t = 0;
  let fade = 0;

  const drawSet = (mode: 'ink' | 'light', inside: (f: Flake) => boolean) => {
    for (const f of flakes) {
      if (!inside(f)) continue;
      const s = f.r * dpr;
      const x = f.x * dpr;
      const y = f.y * dpr;
      if (mode === 'light') {
        // The nearest flakes are out of focus: larger and fainter.
        const bokeh = f.z > 0.88;
        const size = s * (bokeh ? 7 : 4);
        ctx.globalAlpha = fade * (bokeh ? 0.32 : 0.35 + f.z * 0.55);
        ctx.drawImage(light, x - size / 2, y - size / 2, size, size);
      } else if (f.crystal >= 0 && f.z > 0.45) {
        const size = s * 6.5;
        ctx.globalAlpha = fade * (0.3 + f.z * 0.35);
        ctx.setTransform(Math.cos(f.rot), Math.sin(f.rot), -Math.sin(f.rot), Math.cos(f.rot), x, y);
        ctx.drawImage(crystals[f.crystal], -size / 2, -size / 2, size, size);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      } else {
        const size = s * 2.6;
        ctx.globalAlpha = fade * (0.18 + f.z * 0.3);
        ctx.drawImage(inkDot, x - size / 2, y - size / 2, size, size);
      }
    }
  };

  const frame = (now: number) => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, prev ? (now - prev) / 1000 : 0.016);
    prev = now;
    t += dt;
    fade = Math.min(1, fade + dt / 2.2);

    const scroll = window.scrollY;
    const dScroll = scroll - lastScroll;
    lastScroll = scroll;

    pointerWind *= Math.pow(0.2, dt);
    const gust = Math.sin(t * 0.13) * 14 + Math.sin(t * 0.37 + 1.3) * 7 + Math.sin(t * 0.05) * 10;
    const wind = gust + pointerWind;

    for (const f of flakes) {
      f.y += (14 + f.z * 40) * dt - dScroll * (0.15 + f.z * 0.45);
      f.x += (wind * (0.35 + f.z * 0.85) + Math.sin(t * f.sway + f.phase) * 10 * f.z) * dt;
      f.rot += f.spin * dt;

      const dx = f.x - px;
      const dy = f.y - py;
      const d2 = dx * dx + dy * dy;
      if (d2 < 110 * 110 && d2 > 0.01) {
        const d = Math.sqrt(d2);
        const push = ((110 - d) / 110) ** 2 * 260 * f.z * dt;
        f.x += (dx / d) * push;
        f.y += (dy / d) * push;
      }

      if (f.y > h + 12) Object.assign(f, spawn({ y: -12, x: Math.random() * (w + 200) - 100 }));
      else if (f.y < -40) Object.assign(f, spawn({ y: h + 10 }));
      if (f.x > w + 40) f.x -= w + 80;
      else if (f.x < -40) f.x += w + 80;
    }

    if (now - sheetsAt > 1000) {
      sheets = Array.from(document.querySelectorAll("section[data-theme='light'], [data-snow='ink']"));
      sheetsAt = now;
    }
    const rects = sheets
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.bottom > 0 && r.top < h && r.width > 0);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!rects.length) {
      drawSet('light', () => true);
    } else {
      const inSheet = (f: Flake) => rects.some((r) => f.x >= r.left - 20 && f.x <= r.right + 20 && f.y >= r.top - 20 && f.y <= r.bottom + 20);
      const outSheet = (f: Flake) =>
        !rects.some((r) => f.x >= r.left + 20 && f.x <= r.right - 20 && f.y >= r.top + 20 && f.y <= r.bottom - 20);

      ctx.save();
      ctx.beginPath();
      for (const r of rects) ctx.rect(r.left * dpr, r.top * dpr, r.width * dpr, r.height * dpr);
      ctx.clip();
      drawSet('ink', inSheet);
      ctx.restore();

      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, canvas.width, canvas.height);
      for (const r of rects) ctx.rect(r.left * dpr, r.top * dpr, r.width * dpr, r.height * dpr);
      ctx.clip('evenodd');
      drawSet('light', outSheet);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  };

  const start = () => {
    if (!raf) {
      prev = 0;
      lastScroll = window.scrollY;
      raf = requestAnimationFrame(frame);
    }
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };
  const onVisibility = () => (document.hidden ? stop() : start());

  window.addEventListener('resize', resize);
  window.addEventListener('pointermove', onMove, { passive: true });
  document.documentElement.addEventListener('pointerleave', onLeave);
  document.addEventListener('visibilitychange', onVisibility);
  start();

  return () => {
    stop();
    window.removeEventListener('resize', resize);
    window.removeEventListener('pointermove', onMove);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    document.removeEventListener('visibilitychange', onVisibility);
  };
}
