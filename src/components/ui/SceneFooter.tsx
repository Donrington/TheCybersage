'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { prefersReducedMotion } from '@/lib/motion';

/**
 * SceneFooter: a footer whose lower half is a full-bleed illustrated scene.
 *
 * Brand, one line of copy and socials sit top left, link columns top right, a hairline bar carries the credit and the
 * copyright, and the scene fills the space below (and behind the empty top of the picture, which is why the art
 * needs a calm upper half). It is data driven so a new footer is a new config plus a new picture:
 *
 *   <SceneFooter
 *     brand={<Logo />} tagline="..." columns={COLUMNS} socials={SOCIALS}
 *     scene={{ src: '/footer/scene.webp', width: 2688, height: 1152 }}
 *     credit="Designed by ..." copyright="© 2026 ..."
 *   />
 *
 * Picture brief: 21:9, subject in the bottom 45%, the top 55% quiet and close to the footer colour so text stays
 * readable. The scene is decorative by default (empty alt) and the footer still reads if the file fails to load.
 * Styles live in globals.css under "Scene footer". Motion: the scene is drawn in left to right once, when the footer
 * comes into view; it is simply visible with no JS or with reduced motion.
 */

export interface SceneFooterLink {
  label: string;
  href: string;
  /** Open in a new tab. Detected from http(s) hrefs when omitted; pass false for a same-site absolute URL. */
  external?: boolean;
}

export interface SceneFooterColumn {
  title: string;
  links: readonly SceneFooterLink[];
}

export interface SceneFooterSocial {
  label: string;
  href: string;
  icon: ReactNode;
}

export interface SceneFooterScene {
  src: string;
  /** Intrinsic size of the file, used to reserve space before it loads. */
  width: number;
  height: number;
  /** Empty (decorative) unless the picture carries meaning. */
  alt?: string;
  /** CSS object-position for the phone layout and the desktop layout. Defaults keep the bottom edge in frame. */
  focus?: { mobile?: string; desktop?: string };
}

export interface SceneFooterProps {
  brand: ReactNode;
  tagline?: string;
  columns: readonly SceneFooterColumn[];
  socials?: readonly SceneFooterSocial[];
  scene: SceneFooterScene;
  copyright?: ReactNode;
  credit?: ReactNode;
  /** dark: ink footer with white type. light: white footer with ink type (use a dark logo and a light picture). */
  tone?: 'dark' | 'light';
  className?: string;
}

function FooterLink({ link }: { link: SceneFooterLink }) {
  const { label, href } = link;
  const external = link.external ?? /^https?:\/\//i.test(href);

  // Site paths go through next/link. Hash links (smooth-scrolled by Lenis), mailto and absolute URLs stay plain anchors.
  if (href.startsWith('/') && !href.startsWith('//') && !external) {
    return (
      <Link href={href} className="sf-link">
        <span>{label}</span>
      </Link>
    );
  }
  return (
    <a href={href} className="sf-link" {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      <span>{label}</span>
      {external && (
        <span aria-hidden className="sf-arrow">
          ↗
        </span>
      )}
    </a>
  );
}

export function SceneFooter({
  brand,
  tagline,
  columns,
  socials,
  scene,
  copyright,
  credit,
  tone = 'dark',
  className,
}: SceneFooterProps) {
  const ref = useRef<HTMLElement>(null);
  const [artFailed, setArtFailed] = useState(false);

  // Draw the scene in once. Visible by default (server HTML, no JS, reduced motion); after mount it is held back only
  // because the footer starts below the fold, and released when the footer's top is in the upper 55% of the screen.
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    el.dataset.scene = 'pending';
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        el.dataset.scene = 'in';
        io.disconnect();
      },
      { rootMargin: '0px 0px -45% 0px', threshold: 0 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Custom properties the stylesheet reads: the picture's aspect ratio (a bare number) and where to crop it.
  const vars = {
    '--sf-ar': (scene.width / scene.height).toFixed(4),
    '--sf-pos-m': scene.focus?.mobile,
    '--sf-pos-d': scene.focus?.desktop,
  } as React.CSSProperties;

  return (
    <footer
      ref={ref}
      data-tone={tone}
      data-art={artFailed ? 'off' : 'on'}
      className={className ? `scene-footer ${className}` : 'scene-footer'}
      style={vars}
    >
      <div className="scene-footer__inner">
        <div className="scene-footer__top">
          <div className="scene-footer__brand">
            <div>{brand}</div>
            {tagline && <p className="scene-footer__tagline">{tagline}</p>}
            {socials && socials.length > 0 && (
              <ul className="scene-footer__socials" aria-label="Social profiles">
                {socials.map((s) => (
                  <li key={s.label}>
                    <a href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.label}>
                      {s.icon}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <nav aria-label="Footer" className="scene-footer__cols">
            {columns.map((col) => (
              <div key={col.title}>
                <h2 className="scene-footer__title t-label">{col.title}</h2>
                <ul>
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <FooterLink link={link} />
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        {(credit || copyright) && (
          <div className="scene-footer__bar">
            {credit && <p>{credit}</p>}
            {copyright && <p>{copyright}</p>}
          </div>
        )}
      </div>

      {!artFailed && (
        <div className="scene-footer__art" aria-hidden={scene.alt ? undefined : true}>
          <Image
            src={scene.src}
            alt={scene.alt ?? ''}
            fill
            sizes="100vw"
            quality={90}
            className="scene-footer__img"
            onError={() => setArtFailed(true)}
          />
        </div>
      )}
    </footer>
  );
}
