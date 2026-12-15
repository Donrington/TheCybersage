/**
 * Ink-bleed edge for the hero split portrait. Draws both registered images
 * (draft line study and built photograph) in one WebGL2 canvas so the boundary
 * can be an organic bleed instead of a straight CSS clip.
 *
 * The canvas registers with the DOM images: same cover fit, centred, same box.
 * It only turns on (`data-ink="on"`) after the first frame has been drawn with
 * both textures uploaded, so the DOM layers stay visible until then. No WebGL,
 * a failed shader or reduced motion leaves the DOM layers exactly as they are.
 */

export interface HeroInkOptions {
  canvas: HTMLCanvasElement;
  /** The figure box, used for sizing, registration and pointer position. */
  box: HTMLElement;
  /** The element that owns `--split`; only used if `getSplit` is omitted. */
  root: HTMLElement;
  reduced: boolean;
  /** Latest split, 0..1. Read every frame. */
  getSplit?: () => number;
}

export interface HeroInk {
  dispose(): void;
}

const DRAFT_SRC = '/hero/portrait-draft.webp';
const BUILT_SRC = '/hero/portrait-built.jpg';

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

const INK_VS = /* glsl */ `#version 300 es
out vec2 vUv;
void main() {
  // One full-screen triangle, no buffers needed.
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  vUv = p;
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const INK_FS = /* glsl */ `#version 300 es
precision highp float;

in vec2 vUv;
uniform sampler2D uDraft;
uniform sampler2D uBuilt;
uniform float uSplit;
uniform float uTime;
uniform float uAspect;
uniform float uWidth;
uniform float uHeight;
uniform float uDraftAspect;
uniform float uBuiltAspect;
uniform vec2 uPointer;
uniform float uPointerAmt;
uniform float uDraftMask;

out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Two octaves, weighted to roughly -1..1. Stretched along the rule so the
// boundary frays like wet ink fibres rather than a smooth wave.
float fibres(vec2 p) {
  float a = vnoise(p);
  float b = vnoise(p * 2.13 + vec2(19.7, 7.3));
  return (a - 0.5) * 1.3 + (b - 0.5) * 0.7;
}

vec2 coverUv(vec2 uv, float imgAspect) {
  vec2 s = vec2(min(1.0, uAspect / imgAspect), min(1.0, imgAspect / uAspect));
  return clamp((uv - 0.5) * s + 0.5, 0.0, 1.0);
}

void main() {
  vec2 np = vec2(vUv.x * uAspect, vUv.y) * vec2(8.0, 15.0);
  np += vec2(uTime * 0.05, -uTime * 0.035);
  float n = fibres(np);

  // Widen the bleed near the pointer, fading out within roughly 120px of its y.
  float dyPx = (vUv.y - uPointer.y) * uHeight;
  float near = (1.0 - smoothstep(0.0, 120.0, abs(dyPx))) * uPointerAmt;
  float amp = mix(0.018, 0.035, near);

  float d = vUv.x - (uSplit + n * amp);
  float feather = max(0.0018, 1.4 / uWidth);
  float m = smoothstep(-feather, feather, d);

  vec3 draft = texture(uDraft, coverUv(vUv, uDraftAspect)).rgb;
  // The small-screen rule thins the drawing under the two-line name. Replicate
  // the same mask here so the canvas matches the DOM layers.
  float top = 1.0 - vUv.y;
  float fade = clamp((top - 0.47) / (0.70 - 0.47), 0.0, 1.0);
  float draftAlpha = mix(1.0, mix(1.0, 0.14, fade), uDraftMask);
  draft = mix(vec3(1.0), draft, draftAlpha);

  vec3 built = texture(uBuilt, coverUv(vUv, uBuiltAspect)).rgb;
  vec3 col = mix(draft, built, m);

  // Feathered wet edge on the boundary, a multiply-friendly darkening.
  float wet = 1.0 - smoothstep(0.0, 4.5, abs(d * uWidth));
  col *= 1.0 - wet * 0.42;

  outColor = vec4(col, 1.0);
}`;

function compile(gl: WebGL2RenderingContext, vs: string, fs: string) {
  const make = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader');
    return s;
  };
  const v = make(gl.VERTEX_SHADER, vs);
  const f = make(gl.FRAGMENT_SHADER, fs);
  const p = gl.createProgram()!;
  gl.attachShader(p, v);
  gl.attachShader(p, f);
  gl.linkProgram(p);
  gl.deleteShader(v);
  gl.deleteShader(f);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link');
  return p;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`failed to load ${src}`));
    img.src = src;
  });
}

export function createHeroInk({ canvas, box, root, reduced, getSplit }: HeroInkOptions): HeroInk {
  const noop: HeroInk = { dispose() {} };
  if (reduced) return noop;

  const figure = box.querySelector<HTMLElement>('.hero-figure');
  if (!figure) return noop;

  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: false,
  });
  if (!gl) return noop;

  let prog: WebGLProgram;
  try {
    prog = compile(gl, INK_VS, INK_FS);
  } catch (error) {
    console.warn('[hero-ink] shader unavailable', error);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return noop;
  }

  const u = {
    draft: gl.getUniformLocation(prog, 'uDraft'),
    built: gl.getUniformLocation(prog, 'uBuilt'),
    split: gl.getUniformLocation(prog, 'uSplit'),
    time: gl.getUniformLocation(prog, 'uTime'),
    aspect: gl.getUniformLocation(prog, 'uAspect'),
    width: gl.getUniformLocation(prog, 'uWidth'),
    height: gl.getUniformLocation(prog, 'uHeight'),
    draftAspect: gl.getUniformLocation(prog, 'uDraftAspect'),
    builtAspect: gl.getUniformLocation(prog, 'uBuiltAspect'),
    pointer: gl.getUniformLocation(prog, 'uPointer'),
    pointerAmt: gl.getUniformLocation(prog, 'uPointerAmt'),
    draftMask: gl.getUniformLocation(prog, 'uDraftMask'),
  };

  gl.disable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.useProgram(prog);
  gl.uniform1i(u.draft, 0);
  gl.uniform1i(u.built, 1);

  let draftTex: WebGLTexture | null = null;
  let builtTex: WebGLTexture | null = null;
  let draftAspect = 1;
  let builtAspect = 1;

  let disposed = false;
  let ready = false;
  let raf = 0;
  let last = 0;
  let time = 0;
  let cssW = 1;
  let cssH = 1;
  let aspect = 1;
  let draftMask = 0;
  let boxVisible = true;

  const pointerTarget = [0.5, 0.5];
  const pointer = [0.5, 0.5];
  let pointerAmt = 0;
  let pointerAmtTarget = 0;

  const readSplit = () => {
    if (getSplit) return clamp(getSplit(), 0, 1);
    const raw = parseFloat(getComputedStyle(root).getPropertyValue('--split'));
    return Number.isFinite(raw) ? clamp(raw, 0, 1) : 0.5;
  };

  const draw = () => {
    if (!ready || !draftTex || !builtTex) return;
    gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, draftTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, builtTex);
    gl.uniform1f(u.split, readSplit());
    gl.uniform1f(u.time, time);
    gl.uniform1f(u.aspect, aspect);
    gl.uniform1f(u.width, cssW);
    gl.uniform1f(u.height, cssH);
    gl.uniform1f(u.draftAspect, draftAspect);
    gl.uniform1f(u.builtAspect, builtAspect);
    gl.uniform2f(u.pointer, pointer[0], pointer[1]);
    gl.uniform1f(u.pointerAmt, pointerAmt);
    gl.uniform1f(u.draftMask, draftMask);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const resize = () => {
    if (disposed) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cssW = Math.max(1, box.clientWidth || canvas.clientWidth);
    cssH = Math.max(1, box.clientHeight || canvas.clientHeight);
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    aspect = cssW / cssH;
    draftMask = window.matchMedia('(max-width: 959px)').matches ? 1 : 0;
    if (ready) draw();
  };

  const canRun = () => ready && boxVisible && !document.hidden;

  const stop = () => {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  const frame = (now: number) => {
    raf = 0;
    if (!canRun()) return;
    const dt = last ? Math.min(0.064, (now - last) / 1000) : 0.016;
    last = now;
    time += dt;

    const k = 1 - Math.exp(-dt * 8);
    pointer[0] += (pointerTarget[0] - pointer[0]) * k;
    pointer[1] += (pointerTarget[1] - pointer[1]) * k;
    pointerAmt += (pointerAmtTarget - pointerAmt) * (1 - Math.exp(-dt * 6));

    draw();
    raf = requestAnimationFrame(frame);
  };

  const wake = () => {
    if (!raf && canRun()) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };

  const onPointerMove = (event: PointerEvent) => {
    const rect = box.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    if (inside) {
      pointerTarget[0] = (event.clientX - rect.left) / rect.width;
      pointerTarget[1] = 1 - (event.clientY - rect.top) / rect.height;
      pointerAmtTarget = 1;
    } else {
      pointerAmtTarget = 0;
    }
  };

  const onPointerEnd = () => {
    pointerAmtTarget = 0;
  };

  const onVisibility = () => {
    if (document.hidden) stop();
    else wake();
  };

  const makeTexture = (img: HTMLImageElement) => {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    return tex;
  };

  const observer = new ResizeObserver(resize);
  observer.observe(box);

  const intersection = new IntersectionObserver(([entry]) => {
    boxVisible = entry.isIntersecting;
    if (boxVisible) wake();
    else stop();
  });
  intersection.observe(box);

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerEnd, { passive: true });
  window.addEventListener('pointercancel', onPointerEnd, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  // Reuse what the page already downloaded (the optimizer's sized AVIF/WebP), so the shader costs no extra bytes.
  const domSrc = (sel: string, fallback: string) => {
    const img = figure.querySelector<HTMLImageElement>(sel);
    return img?.currentSrc || img?.src || fallback;
  };
  Promise.all([loadImage(domSrc('.hero-figure-draft img', DRAFT_SRC)), loadImage(domSrc('.hero-figure-built img', BUILT_SRC))])
    .then(async ([draftImg, builtImg]) => {
      try {
        await Promise.all([draftImg.decode(), builtImg.decode()]);
      } catch {
        // decode() can reject on an already settled image; onload already resolved.
      }
      if (disposed) return;

      draftTex = makeTexture(draftImg);
      builtTex = makeTexture(builtImg);
      draftAspect = draftImg.naturalWidth / Math.max(1, draftImg.naturalHeight);
      builtAspect = builtImg.naturalWidth / Math.max(1, builtImg.naturalHeight);

      resize();
      ready = true;
      draw();
      figure.setAttribute('data-ink', 'on');
      wake();
    })
    .catch((error) => {
      if (!disposed) console.warn('[hero-ink] textures unavailable', error);
    });

  return {
    dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      observer.disconnect();
      intersection.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      document.removeEventListener('visibilitychange', onVisibility);
      figure.removeAttribute('data-ink');
      if (draftTex) gl.deleteTexture(draftTex);
      if (builtTex) gl.deleteTexture(builtTex);
      gl.deleteProgram(prog);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    },
  };
}
