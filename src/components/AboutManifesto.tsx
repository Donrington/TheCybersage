'use client';

import { Fragment, useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import './about-manifesto.css';

gsap.registerPlugin(ScrollTrigger);

const QUOTE =
  'I architect systems that don\u2019t just work. They scale, survive failure, and stay clean under pressure.';

interface Segment {
  words: string[];
  /** A marked phrase stays on one line so the hand-drawn underline can span it. */
  mark?: boolean;
}

const SEGMENTS: Segment[] = [
  { words: ['I'] },
  { words: ['architect'] },
  { words: ['systems'] },
  { words: ['that'] },
  { words: ['don\u2019t'] },
  { words: ['just'] },
  { words: ['work.'] },
  { words: ['They'] },
  { words: ['scale,'], mark: true },
  { words: ['survive', 'failure,'], mark: true },
  { words: ['and'] },
  { words: ['stay', 'clean'], mark: true },
  { words: ['under'] },
  { words: ['pressure.'] },
];

/** One slightly uneven stroke, reused under each marked phrase. */
const UNDERLINE = 'M1 6.1 C 15 4.3, 29 6.7, 45 5.2 S 76 3.9, 99 5.5';

function Words() {
  const nodes: ReactNode[] = [];
  let index = 0;

  SEGMENTS.forEach((segment, si) => {
    if (segment.mark) {
      const last = index + segment.words.length - 1;
      nodes.push(
        <span className="am-g" key={`g${si}`}>
          {segment.words.map((word, wi) => (
            <Fragment key={wi}>
              <span className="am-w">{word}</span>
              {wi < segment.words.length - 1 ? ' ' : ''}
            </Fragment>
          ))}
          <svg className="am-u" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden focusable="false">
            <path
              className="am-u-path"
              data-after={last}
              pathLength={1}
              d={UNDERLINE}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </span>,
      );
      index = last + 1;
    } else {
      segment.words.forEach((word) => {
        nodes.push(
          <span className="am-w" key={`w${index}`}>
            {word}
          </span>,
        );
        index += 1;
      });
    }
    nodes.push(' ');
  });

  return <>{nodes}</>;
}

/**
 * Opening for About: the manifesto held on screen for one and a bit viewports while the words soak from ghost to ink,
 * then the block lifts away. Server HTML, no JS, phones and reduced motion get the fully inked block in normal flow.
 * The pin and the ghost state are only applied inside a matchMedia check, right before the ScrollTrigger is built.
 */
export function AboutManifesto() {
  const root = useRef<HTMLDivElement>(null);
  const ink = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current;
    const inkEl = ink.current;
    if (!el) return;

    let cancelled = false;
    const mm = gsap.matchMedia();

    mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
      const q = gsap.utils.selector(el);
      const words = q('.am-w') as unknown as HTMLElement[];
      // Underlines draw by unclipping left to right (a dash offset breaks on a non-scaling stroke).
      const lines = q('.am-u') as unknown as SVGSVGElement[];
      const stage = q('.am-stage')[0] as HTMLElement;
      const meta = q('.am-meta')[0] as HTMLElement;
      const last = words.length - 1;

      // Ghost state goes on just before the trigger exists, so nothing is hidden without JS.
      el.dataset.pin = '';
      gsap.set(words, { '--fill': 0 });
      gsap.set(lines, { clipPath: 'inset(0 100% 0 0)' });

      const FILL_END = 0.64;
      const STEP = 0.036;
      const WORD = 0.1;

      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: el,
          start: 'top top',
          end: '+=120%',
          pin: true,
          scrub: 0.6,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const p = Math.min(1, self.progress / FILL_END);
            if (inkEl) inkEl.textContent = String(Math.round(p * 100)).padStart(3, '0');
          },
        },
      });

      // Ink runs through the words in reading order.
      words.forEach((word, i) => {
        tl.to(word, { '--fill': 1, duration: WORD }, i * STEP);
      });

      // Each underline draws once its last word is full.
      lines.forEach((line) => {
        const after = Number(line.querySelector<SVGPathElement>('.am-u-path')?.dataset.after ?? last);
        tl.to(line, { clipPath: 'inset(0 0% 0 0)', duration: 0.08 }, Math.min(after * STEP + WORD - 0.02, FILL_END));
      });

      // Last 15 percent: the quote drifts up, the readout gets out of the way.
      tl.to(
        stage,
        {
          y: () => -window.innerHeight * 0.06,
          duration: 0.15,
          ease: 'power2.in',
        },
        0.85,
      ).to(meta, { autoAlpha: 0, duration: 0.15 }, 0.85);

      return () => {
        delete el.dataset.pin;
        if (inkEl) inkEl.textContent = '100';
      };
    });

    const refresh = () => ScrollTrigger.refresh();
    if (document.fonts?.ready) document.fonts.ready.then(() => !cancelled && refresh()).catch(() => {});

    return () => {
      cancelled = true;
      mm.revert();
    };
  }, []);

  return (
    <div ref={root} className="am">
      <div className="am-inner">
        <div className="am-meta t-mono">
          <span>SHEET 04 / MANIFESTO</span>
          <span className="am-pct" aria-hidden>
            INK <span ref={ink}>000</span>%
          </span>
        </div>
        <div className="am-stage">
          <blockquote className="am-quote">
            <span className="sr-only">{QUOTE}</span>
            <span aria-hidden>
              <Words />
            </span>
          </blockquote>
        </div>
      </div>
    </div>
  );
}
