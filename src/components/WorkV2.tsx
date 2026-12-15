'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, ArrowRight } from 'lucide-react';
import { SECTIONS } from '@/content/site';
import { SplitHeading } from '@/components/ui/SplitHeading';
import { FEATURED, PROJECTS, projectById, type FeaturedScene, type Project } from '@/content/projects';
import { sfx } from '@/lib/sound';
import { ProjectVideo } from '@/components/ProjectVideo';
import { Corners } from '@/components/ui/Corners';
import { lenisInstance } from '@/lib/SmoothScroll';
import { architectureById } from '@/content/architecture';
import { ArchDiagramView } from '@/components/ui/ArchDiagram';
import { prefersReducedMotion } from '@/lib/motion';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * The spread rhythm. Copy and media swap sides on every plate, and the copy
 * column widens in a 5 → 6 → 7 → 5 cycle, so no two neighbours share a
 * silhouette. Kept as data so the markup stays one predictable branch.
 */
const SPREADS = [
  { side: 'left', copy: 5 },
  { side: 'right', copy: 5 },
  { side: 'left', copy: 6 },
  { side: 'right', copy: 6 },
  { side: 'left', copy: 7 },
  { side: 'right', copy: 7 },
  { side: 'left', copy: 5 },
] as const;

/** True once the element is within about one viewport. Images switch to eager then, not before. */
function useNear<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: '100% 0px 100% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, near] as const;
}

/**
 * A screenshot in a print-plate frame: a mono caption bar, a sharp hairline
 * border, corner ticks, and a fixed aspect ratio so nothing shifts when the
 * image arrives. The image itself is always in the DOM (native lazy loading
 * defers the request) so the GSAP tweens always have a target.
 * When the project has a link the whole frame is a mouse-only link.
 */
function Shot({
  src,
  alt,
  near,
  sizes,
  plate,
  meta,
  aspect,
  link,
  className = '',
  bar = true,
}: {
  src: string;
  alt: string;
  near: boolean;
  sizes: string;
  plate: string;
  meta?: string;
  aspect: string;
  link?: string;
  className?: string;
  bar?: boolean;
}) {
  return (
    <div className={`work-frame ${className}`}>
      {bar && (
        <div aria-hidden className="work-frame-bar">
          <span>{plate}</span>
          <span className="work-frame-meta">{meta ?? 'LIVE'}</span>
        </div>
      )}
      <div className="work-shot work-frame-body" style={{ '--aspect': aspect } as React.CSSProperties}>
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          quality={78}
          loading={near ? 'eager' : 'lazy'}
          className="work-frame-img"
        />
      </div>
      {link && (
        <a
          className="work-media-link"
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          aria-hidden="true"
          tabIndex={-1}
          data-cursor="view"
        />
      )}
      <Corners />
    </div>
  );
}

/**
 * X-ray: "Skin" is the screenshot, "Skeleton" is the system behind it, drawn as a sheet that scans in over the same
 * box. The drawing mounts only while open, so it redraws each time. Plates without a diagram show no switch.
 */
function useXray(project: Project) {
  const diagram = architectureById(project.id);
  const [on, setOn] = useState(false);
  const set = (next: boolean) => {
    if (next === on) return;
    setOn(next);
    if (next) {
      sfx.play('swap');
      sfx.play('pencil');
    } else {
      sfx.play('toggleOff');
    }
  };
  return { diagram, on, set };
}

function XrayToggle({ on, set, name }: { on: boolean; set: (v: boolean) => void; name: string }) {
  return (
    <span className="xray-toggle" role="group" aria-label={`${name}: interface or system view`}>
      <button type="button" data-sound="off" aria-pressed={!on} onClick={() => set(false)}>SKIN</button>
      <button type="button" data-sound="off" aria-pressed={on} onClick={() => set(true)}>SKELETON</button>
    </span>
  );
}

function XrayPanel({ project, index, diagram }: { project: Project; index: number; diagram: NonNullable<ReturnType<typeof architectureById>> }) {
  const [run, setRun] = useState(false);
  const [animate] = useState(() => !prefersReducedMotion());
  useEffect(() => {
    // Let the scan open the sheet before the lines start.
    const t = setTimeout(() => setRun(true), animate ? 260 : 0);
    return () => clearTimeout(t);
  }, [animate]);
  return (
    <div className="xray-panel" data-state="open">
      {animate && <span aria-hidden className="xray-scan" />}
      <div className="xray-bar">
        <span>FIG. {pad(index + 1)}-X / SYSTEM</span>
        <span>{project.name}</span>
      </div>
      <div className="xray-body">
        <ArchDiagramView diagram={diagram} run={run} animate={animate} label={`System diagram of ${project.name}`} />
      </div>
      <ul className="xray-notes">
        {diagram.notes.map((n, i) => (
          <li key={n}>
            <span>NOTE {i + 1}</span>
            {n}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SceneMedia({
  scene,
  project,
  index,
  near,
}: {
  scene: FeaturedScene;
  project: Project;
  index: number;
  near: boolean;
}) {
  const alt = `${project.name}: ${project.category}`;
  const plate = `PLATE ${pad(index + 1)}`;
  const host = project.link ? new URL(project.link).host.replace(/^www\./, '').toUpperCase() : 'PRIVATE BUILD';
  const xray = useXray(project);
  const panel = xray.diagram && xray.on ? <XrayPanel project={project} index={index} diagram={xray.diagram} /> : null;
  const toggle = xray.diagram ? <XrayToggle on={xray.on} set={xray.set} name={project.name} /> : null;

  if (scene.template === 'pair') {
    return (
      <figure className="work-media work-media-pair">
        <div className="work-pair-stage xray-host" data-xray={xray.on ? 'on' : 'off'}>
          <Shot
            className="work-pair-a"
            src={scene.shots[0]}
            alt={alt}
            near={near}
            sizes="(min-width: 1600px) 50vw, (min-width: 900px) 40vw, 82vw"
            plate={plate}
            meta={host}
            aspect="16 / 10"
            link={project.link}
          />
          <Shot
            className="work-pair-b"
            src={scene.shots[1] ?? scene.shots[0]}
            alt=""
            near={near}
            sizes="(min-width: 1600px) 34vw, (min-width: 900px) 28vw, 54vw"
            plate={plate}
            aspect="16 / 10"
            bar={false}
          />
          {panel}
        </div>
        <figcaption className="work-media-cap">
          <span>FIG. {pad(index + 1)} / {project.name}</span>
          {toggle ?? <span>TWO VIEWS</span>}
        </figcaption>
      </figure>
    );
  }

  return (
    <figure className="work-media work-media-single">
      <div className="xray-host" data-xray={xray.on ? 'on' : 'off'}>
      <Shot
        className="work-media-frame"
        src={scene.shots[0]}
        alt={alt}
        near={near}
        sizes="(min-width: 1600px) 66vw, (min-width: 900px) 58vw, 100vw"
        plate={plate}
        meta={host}
        aspect={scene.template === 'device' ? '4 / 3' : '16 / 10'}
        link={project.link}
      />
      {panel}
      </div>
      <figcaption className="work-media-cap">
        <span>FIG. {pad(index + 1)} / {project.name}</span>
        {toggle ?? <span>{scene.template === 'device' ? 'PRODUCT SURFACE' : 'LIVE INTERFACE'}</span>}
      </figcaption>
    </figure>
  );
}

function SceneCopy({ scene, project, index }: { scene: FeaturedScene; project: Project; index: number }) {
  const words = project.name.split(/\s+/).filter(Boolean);
  return (
    <div className="work-copy">
      <h3 className="work-name" aria-label={project.name}>
        {words.map((word, i) => (
          <Fragment key={`${word}-${i}`}>
            <span className="work-word" aria-hidden="true">
              <span>{word}</span>
            </span>
            {i < words.length - 1 ? ' ' : null}
          </Fragment>
        ))}
      </h3>
      <p className="work-outcome">{scene.outcome}</p>

      <div className="work-facts">
        {scene.metric ? (
          <p className="work-metric">
            <span className="work-metric-value">{scene.metric.value}</span>
            <span className="work-metric-label">{scene.metric.label}</span>
          </p>
        ) : (
          <p className="work-plate-mark" aria-hidden="true">
            <span>{pad(index + 1)}</span>
            <small>Plate</small>
          </p>
        )}

        <dl className="work-spec">
          <div>
            <dt>Role</dt>
            <dd>{scene.role}</dd>
          </div>
          <div>
            <dt>Stack</dt>
            <dd>{scene.tags.join(' / ')}</dd>
          </div>
        </dl>
      </div>

      <div className="work-actions">
        {project.link && (
          <a
            href={project.link}
            target="_blank"
            rel="noopener noreferrer"
            className="work-link"
          >
            <span>Visit site</span>
            <ArrowUpRight size={14} aria-hidden />
            <span className="sr-only">(opens {project.name} in a new tab)</span>
          </a>
        )}
        {project.video && (
          <ProjectVideo src={project.video} poster={project.videoPoster} title={project.name} compact />
        )}
      </div>
    </div>
  );
}

function Scene({ scene, index, total }: { scene: FeaturedScene; index: number; total: number }) {
  const project = projectById(scene.id);
  const [ref, near] = useNear<HTMLLIElement>();

  if (!project) return null;

  const spread = SPREADS[index % SPREADS.length];
  const nextProject = FEATURED[index + 1] ? projectById(FEATURED[index + 1].id) : null;
  const host = project.link ? new URL(project.link).host.replace(/^www\./, '').toUpperCase() : 'PRIVATE BUILD';

  return (
    <li
      ref={ref}
      data-side={spread.side}
      data-copy={spread.copy}
      className="work-case"
      aria-label={`${project.name}, ${index + 1} of ${total}`}
    >
      <article className="work-case-inner">
        <div aria-hidden className="work-case-dim" />
        <div className="work-case-rail">
          <span className="work-rail-index">
            {pad(index + 1)}
            <i>/{pad(total)}</i>
          </span>
          <span className="work-rail-cat">{project.category}</span>
          <span className="work-rail-end">
            <span>{project.year}</span>
            <span>{host}</span>
          </span>
          <span aria-hidden className="work-rail-line" />
        </div>

        <div className="work-case-grid">
          <div className="work-case-copy">
            <SceneCopy scene={scene} project={project} index={index} />
          </div>
          <div className="work-case-media">
            <SceneMedia scene={scene} project={project} index={index} near={near} />
          </div>
        </div>

        <div className="work-case-foot">
          <span className="work-foot-label">Next</span>
          <span className="work-foot-name">{nextProject ? nextProject.name : 'End of set'}</span>
          <span aria-hidden className="work-foot-rule" />
          <span className="work-foot-note">
            {project.link ? 'LIVE BUILD' : 'PRIVATE BUILD'} / {pad(index + 1)}
          </span>
        </div>
      </article>
    </li>
  );
}

/**
 * Selected Work, v3. Seven full-height editorial plates with alternating sides
 * and column ratios. On desktop each plate pins at the top and the next rises
 * over it. GSAP owns the choreography there: the incoming frame wipes open
 * while its shot settles, the name rises word by word, the copy staggers up,
 * the outgoing plate recedes and dims, and the media tilts toward a fine
 * pointer. Phones, tablets and short laptops get the same stack, pinned by the
 * plate's bottom instead of its top, with one entrance per stacked block.
 * Under reduced motion it is the plain readable list it has always been.
 * Everything beyond the shortlist lives on /work.
 */
export function WorkV2() {
  const sectionRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const progressRef = useRef<HTMLElement>(null);
  const total = FEATURED.length;

  // Desktop stack choreography. CSS makes every plate sticky at the top (see
  // the matching media query in globals.css), so each one holds the screen
  // while the next rises over it. Everything below is scrubbed by ScrollTrigger
  // and only touches transform, opacity, clip-path and custom properties.
  // Lenis drives ScrollTrigger from SmoothScroll, so the scrub stays in sync.
  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    gsap.registerPlugin(ScrollTrigger);

    // Header ledger: count the big total up once, then restore the exact text.
    const lead = sectionRef.current?.querySelector<HTMLElement>('.work-ledger-lead dd');
    let leadText = '';
    let countTrigger: ScrollTrigger | null = null;
    let countTween: gsap.core.Tween | null = null;
    if (lead) {
      leadText = lead.textContent ?? '';
      const value = Number(leadText.replace(/[^0-9.]/g, ''));
      if (Number.isFinite(value) && value > 0) {
        const counter = { value: 0 };
        countTrigger = ScrollTrigger.create({
          trigger: lead,
          start: 'top 80%',
          once: true,
          onEnter: () => {
            countTween = gsap.to(counter, {
              value,
              duration: 1.4,
              ease: 'power3.out',
              onUpdate: () => {
                lead.textContent = String(Math.round(counter.value));
              },
              onComplete: () => {
                lead.textContent = leadText;
              },
            });
          },
        });
      }
    }

    const mm = gsap.matchMedia();

    mm.add('(min-width: 1024px) and (min-height: 720px)', () => {
      const cases = gsap.utils.toArray<HTMLElement>('.work-case', list);

      cases.forEach((el, i) => {
        const frame = el.querySelector<HTMLElement>('.work-frame');
        const img = el.querySelector<HTMLElement>('.work-frame-img');
        const words = gsap.utils.toArray<HTMLElement>('.work-word > span', el);
        const items = gsap.utils.toArray<HTMLElement>(
          '.work-outcome, .work-facts, .work-spec > div, .work-actions',
          el,
        );
        const railLine = el.querySelector<HTMLElement>('.work-rail-line');

        // Entrance: scrubbed from "top at 88%" to "top at 12%", so the plate is
        // fully composed by the time it locks to the top of the screen.
        const entrance = gsap.timeline({
          scrollTrigger: { trigger: el, start: 'top 88%', end: 'top 12%', scrub: 0.9 },
        });
        if (frame) {
          entrance.fromTo(
            frame,
            // px both ends so the tween interpolates cleanly; the -24px bleed at rest keeps the pair plate's offset
            // shadow and the corner ticks from being sliced off by the clip.
            { clipPath: 'inset(120px -24px -24px -24px)' },
            { clipPath: 'inset(-24px -24px -24px -24px)', ease: 'power3.out', duration: 1 },
            0,
          );
        }
        // Pair plates: the second screenshot slides in a beat after the first, from the side it overlaps.
        const pairB = el.querySelector<HTMLElement>('.work-pair-b');
        if (pairB) {
          const fromRight = el.getAttribute('data-side') !== 'right';
          entrance.fromTo(
            pairB,
            { x: fromRight ? 90 : -90, y: 60, opacity: 0 },
            { x: 0, y: 0, opacity: 1, ease: 'power3.out', duration: 1 },
            0.28,
          );
        }
        if (img) {
          entrance.fromTo(
            img,
            { scale: 1.22, yPercent: 6 },
            { scale: 1, yPercent: 0, ease: 'power2.out', duration: 1 },
            0,
          );
        }
        if (words.length) {
          entrance.fromTo(
            words,
            { yPercent: 115 },
            { yPercent: 0, ease: 'power4.out', duration: 0.9, stagger: 0.08 },
            0.08,
          );
        }
        if (items.length) {
          entrance.fromTo(
            items,
            { y: 32, opacity: 0 },
            { y: 0, opacity: 1, ease: 'power3.out', duration: 0.8, stagger: 0.07 },
            0.12,
          );
        }
        if (railLine) {
          entrance.fromTo(
            railLine,
            { scaleX: 0 },
            { scaleX: 1, ease: 'power3.out', duration: 0.9 },
            0,
          );
        }

        // Exit: the next plate is the timer. Its top travels from the bottom of
        // the viewport to the top, exactly one plate of scroll. The inner recedes
        // and the dim overlay darkens it; no filter, no opacity on the inner.
        const next = cases[i + 1];
        const inner = el.querySelector<HTMLElement>('.work-case-inner');
        const dim = el.querySelector<HTMLElement>('.work-case-dim');
        if (next && inner) {
          const exit = gsap.timeline({
            scrollTrigger: { trigger: next, start: 'top bottom', end: 'top top', scrub: 0.9 },
          });
          exit.to(inner, { scale: 0.9, yPercent: -3, transformOrigin: '50% 0%', ease: 'none' }, 0);
          if (dim) exit.to(dim, { opacity: 0.7, ease: 'none' }, 0);
        }
      });
    });

    // Phones, tablets and short laptops: the same reveals, but each one plays ONCE on a timer when its block comes
    // into view. Nothing here is pinned or tied to the scroll position: on touch screens scroll runs off the main
    // thread, so scroll-scrubbed transforms and JS-measured sticky pins lag behind the finger and judder (the first
    // phone version did exactly that). An IntersectionObserver starts each timeline; nothing is measured.
    mm.add('(max-width: 1023px), (max-height: 719px)', () => {
      const cases = gsap.utils.toArray<HTMLElement>('.work-case', list);
      const play = new Map<Element, gsap.core.Timeline>();
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            io.unobserve(entry.target);
            play.get(entry.target)?.play();
          });
        },
        { rootMargin: '0px 0px -12% 0px' },
      );
      const watch = (el: Element | null, tl: gsap.core.Timeline) => {
        if (!el) return;
        play.set(el, tl);
        io.observe(el);
      };

      cases.forEach((el) => {
        const railLine = el.querySelector<HTMLElement>('.work-rail-line');
        const frame = el.querySelector<HTMLElement>('.work-frame');
        const img = el.querySelector<HTMLElement>('.work-frame-img');
        const pairB = el.querySelector<HTMLElement>('.work-pair-b');
        const words = gsap.utils.toArray<HTMLElement>('.work-word > span', el);
        const items = gsap.utils.toArray<HTMLElement>('.work-outcome, .work-facts, .work-spec > div, .work-actions', el);

        const rail = gsap.timeline({ paused: true });
        if (railLine) rail.fromTo(railLine, { scaleX: 0 }, { scaleX: 1, transformOrigin: 'left center', duration: 0.9, ease: 'power3.out' });
        watch(el.querySelector('.work-case-rail'), rail);

        const copy = gsap.timeline({ paused: true });
        if (words.length) copy.fromTo(words, { yPercent: 115 }, { yPercent: 0, duration: 0.9, ease: 'power4.out', stagger: 0.07 }, 0);
        if (items.length) copy.fromTo(items, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.75, ease: 'power3.out', stagger: 0.06 }, 0.15);
        watch(el.querySelector('.work-case-copy'), copy);

        const media = gsap.timeline({ paused: true });
        if (frame) media.fromTo(frame, { clipPath: 'inset(80px -24px -24px -24px)' }, { clipPath: 'inset(-24px -24px -24px -24px)', duration: 1, ease: 'power3.out' }, 0);
        if (img) media.fromTo(img, { scale: 1.15, yPercent: 4 }, { scale: 1, yPercent: 0, duration: 1.2, ease: 'power2.out' }, 0);
        if (pairB) {
          const fromRight = el.getAttribute('data-side') !== 'right';
          media.fromTo(pairB, { x: fromRight ? 50 : -50, y: 30, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 0.9, ease: 'power3.out' }, 0.25);
        }
        watch(el.querySelector('.work-case-media'), media);
      });

      return () => io.disconnect();
    });

    // Pointer parallax: fine pointers only. quickTo keeps the tilt on a short
    // eased spring; the image drifts the opposite way and --mx/--my drive the
    // radial glare painted by .work-frame::after.
    mm.add('(min-width: 1024px) and (min-height: 720px) and (hover: hover) and (pointer: fine)', () => {
      const clamp = gsap.utils.clamp(-1, 1);
      const cleanups: Array<() => void> = [];

      gsap.utils.toArray<HTMLElement>('.work-case', list).forEach((el) => {
        const media = el.querySelector<HTMLElement>('.work-media');
        const frame = el.querySelector<HTMLElement>('.work-frame');
        const img = el.querySelector<HTMLElement>('.work-frame-img');
        if (!media || !frame) return;

        const rotY = gsap.quickTo(frame, 'rotationY', { duration: 0.7, ease: 'power3.out' });
        const rotX = gsap.quickTo(frame, 'rotationX', { duration: 0.7, ease: 'power3.out' });
        const imgX = img ? gsap.quickTo(img, 'x', { duration: 0.7, ease: 'power3.out' }) : null;
        const imgY = img ? gsap.quickTo(img, 'y', { duration: 0.7, ease: 'power3.out' }) : null;

        const onMove = (e: PointerEvent) => {
          if (e.pointerType !== 'mouse') return;
          const r = media.getBoundingClientRect();
          if (!r.width || !r.height) return;
          const nx = clamp(((e.clientX - r.left) / r.width) * 2 - 1);
          const ny = clamp(((e.clientY - r.top) / r.height) * 2 - 1);
          rotY(-nx * 3);
          rotX(-ny * 2);
          imgX?.(-nx * 14);
          imgY?.(-ny * 14);
          frame.style.setProperty('--mx', `${(nx + 1) * 50}%`);
          frame.style.setProperty('--my', `${(ny + 1) * 50}%`);
        };
        const onLeave = () => {
          rotY(0);
          rotX(0);
          imgX?.(0);
          imgY?.(0);
          frame.style.setProperty('--mx', '50%');
          frame.style.setProperty('--my', '50%');
        };

        media.addEventListener('pointermove', onMove, { passive: true });
        media.addEventListener('pointerleave', onLeave);
        cleanups.push(() => {
          media.removeEventListener('pointermove', onMove);
          media.removeEventListener('pointerleave', onLeave);
          gsap.killTweensOf(frame, 'rotationY,rotationX');
          gsap.set(frame, { rotationY: 0, rotationX: 0 });
        });
      });

      return () => cleanups.forEach((fn) => fn());
    });

    return () => {
      countTween?.kill();
      countTrigger?.kill();
      if (lead) lead.textContent = leadText;
      mm.revert();
    };
  }, []);

  // Progress rail. It only appears while the section is on screen and marks the
  // plate crossing the middle of the viewport. Attribute writes only, so no
  // React re-renders; reduced-motion visitors get it static (CSS drops the
  // transitions) and the click still lands on the right plate. The triggers run
  // at every size: below 1280px the rail is a passive tick indicator (see
  // globals.css), so the click handler simply cannot fire there.
  useEffect(() => {
    const list = listRef.current;
    const nav = progressRef.current;
    const section = sectionRef.current;
    if (!list || !nav || !section) return;

    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();

    mm.add('(min-width: 0px)', () => {
      const plates = gsap.utils.toArray<HTMLElement>('.work-case', list);
      const buttons = gsap.utils.toArray<HTMLButtonElement>('.work-progress-btn', nav);
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      const show = (on: boolean) => nav.setAttribute('data-visible', on ? 'true' : 'false');
      const box = section.getBoundingClientRect();
      show(box.top <= window.innerHeight * 0.55 && box.bottom >= window.innerHeight * 0.45);

      ScrollTrigger.create({
        trigger: section,
        start: 'top 55%',
        end: 'bottom 45%',
        onToggle: (self) => show(self.isActive),
        onRefresh: (self) => show(self.isActive),
      });

      // Which plate is current: watch a thin band at 55% of the screen. Stacked plates stay pinned behind the one
      // covering them, so several can cross the band at once; the highest index is always the one on top. This does
      // not depend on trigger windows measured on sticky elements (those drifted on tall, phone-height plates).
      const crossing = new Set<number>();
      let current = -1;
      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const i = plates.indexOf(entry.target as HTMLElement);
            if (i < 0) return;
            if (entry.isIntersecting) crossing.add(i);
            else crossing.delete(i);
          });
          const next = crossing.size ? Math.max(...crossing) : -1;
          if (next === current) return;
          const previous = current;
          current = next;
          buttons.forEach((btn, i) => {
            btn.toggleAttribute('data-active', i === next);
            if (i === next) btn.setAttribute('aria-current', 'true');
            else btn.removeAttribute('aria-current');
          });
          // A sheet turns over as a new plate takes the screen: plate to plate only (silent on load and when the
          // section is entered), and quiet during the rail's own long jumps. The engine rate-limits it as well.
          if (previous >= 0 && next >= 0 && !sfx.isQuiet()) sfx.play('section');
        },
        { rootMargin: '-55% 0px -44% 0px' },
      );
      plates.forEach((plate) => io.observe(plate));

      const onClick = (e: MouseEvent) => {
        const btn = (e.target as Element | null)?.closest<HTMLButtonElement>('.work-progress-btn');
        if (!btn) return;
        const index = Number(btn.dataset.index);
        const plate = plates[index];
        if (!plate) return;
        // Every plate is sticky, so once it has been passed its own rect says top 0 and scrolling "to" it goes
        // nowhere. Work from the list instead: plate i sits below the plates above it, from the top of the list.
        const above = plates.slice(0, index).reduce((sum, el) => sum + el.offsetHeight, 0);
        const top = list.getBoundingClientRect().top + window.scrollY + above;
        sfx.quiet(1900);
        if (lenisInstance) lenisInstance.scrollTo(top, { duration: 1.5 });
        else window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
      };
      nav.addEventListener('click', onClick);

      return () => {
        io.disconnect();
        nav.removeEventListener('click', onClick);
        nav.removeAttribute('data-visible');
        buttons.forEach((b) => {
          b.removeAttribute('data-active');
          b.removeAttribute('aria-current');
        });
      };
    });

    return () => mm.revert();
  }, []);

  const stats: [string, string][] = [
    [String(PROJECTS.length), 'PROJECTS SHIPPED'],
    [pad(total), 'FEATURED BELOW'],
    ['06', 'INDUSTRIES'],
    ['08', 'COUNTRIES SERVED'],
  ];

  return (
    <section ref={sectionRef} id="work" aria-labelledby="work-heading" data-theme="dark" className="work-section">
      <header className="work-head">
        <div className="work-head-top">
          <span className="work-head-label">
            <i aria-hidden />
            {SECTIONS.work.label}
          </span>
          <span aria-hidden className="work-head-line" />
          <span className="work-head-count">
            {pad(total)} plates / {PROJECTS.length} projects
          </span>
        </div>

        <div className="work-head-main">
          <SplitHeading id="work-heading" className="t-h2 work-heading" text={SECTIONS.work.heading} />

          <dl className="work-ledger">
            <div className="work-ledger-lead">
              <dt>{stats[0][1]}</dt>
              <dd>{stats[0][0]}</dd>
            </div>
            <div className="work-ledger-rows">
              {stats.slice(1).map(([n, l]) => (
                <div key={l} className="work-ledger-row">
                  <dt>{l}</dt>
                  <dd>{n}</dd>
                </div>
              ))}
            </div>
          </dl>
        </div>
      </header>

      <ol ref={listRef} className="work-cases">
        {FEATURED.map((scene, i) => (
          <Scene key={scene.id} scene={scene} index={i} total={total} />
        ))}
      </ol>

      <nav ref={progressRef} className="work-progress" aria-label="Selected work" data-visible="false">
        {FEATURED.map((scene, i) => {
          const project = projectById(scene.id);
          return (
            <button
              key={scene.id}
              type="button"
              className="work-progress-btn"
              data-index={i}
              aria-label={`Plate ${pad(i + 1)}: ${project?.name ?? scene.id}`}
            >
              <span aria-hidden className="work-progress-name">
                {project?.name}
              </span>
              <span aria-hidden className="work-progress-num">
                {pad(i + 1)}
              </span>
              <span aria-hidden className="work-progress-tick" />
            </button>
          );
        })}
      </nav>

      <footer className="work-tail">
        <p className="work-tail-copy">
          The latest builds are above. Every project, from fintech to oil &amp; gas, is in the index.
        </p>
        {/* Plain <a>: a document navigation, so the cross-document View Transition (globals.css) runs. */}
        <a href="/work" className="work-tail-link">
          <span>See all {PROJECTS.length}</span>
          <ArrowRight size={15} aria-hidden />
        </a>
      </footer>
    </section>
  );
}
