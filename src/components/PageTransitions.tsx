'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { sfx } from '@/lib/sound';

/**
 * In-app navigation in ink. Next's <Link> moves between pages without a document load, so the cross-document
 * `@view-transition` rule never sees it. This listens for clicks on internal links (capture phase, before Link's own
 * handler), cancels the default and runs the route change inside `document.startViewTransition`, so the CSS in
 * globals.css (`::view-transition-new(root)` under an ink mask) can play.
 *
 * Shared element: a link holding `[data-vt-shot]` (a Work card's picture) lends that picture the name `case-shot`
 * for the old snapshot; the new page's case study hero takes the name for the new one, so the browser flies one
 * into the other.
 *
 * Skipped for modified clicks, new tabs, downloads, hash jumps on the same page, browsers without the API and
 * reduced motion. In all of those Link (or the browser) navigates as it always did.
 */
type Doc = Document & { startViewTransition?: (cb: () => Promise<void>) => { finished: Promise<void> } };

export function PageTransitions() {
  const router = useRouter();
  const pathname = usePathname();
  const pending = useRef<(() => void) | null>(null);

  // The new route has committed: let the transition take its "after" snapshot once the hero picture can paint.
  useEffect(() => {
    const done = pending.current;
    if (!done) return;
    pending.current = null;
    // The hero only takes the shared name now, after the old page's snapshot, so the name is never on two elements
    // at once (a case study linking to another case study has a hero on both sides).
    const hero = document.querySelector<HTMLElement>('.case-hero');
    if (hero && document.documentElement.dataset.vt === 'shot') {
      document.querySelectorAll<HTMLElement>('[data-vt-shot]').forEach((el) => (el.style.viewTransitionName = ''));
      hero.style.viewTransitionName = 'case-shot';
    }
    const img = hero?.querySelector('img');
    const ready = img && !img.complete ? Promise.race([img.decode().catch(() => {}), wait(450)]) : Promise.resolve();
    // Not requestAnimationFrame: rendering (and so rAF) is paused while a transition waits on its DOM update.
    ready.then(() => window.setTimeout(done, 0));
  }, [pathname]);

  useEffect(() => {
    const doc = document as Doc;
    if (!doc.startViewTransition) return;
    // Warm the ink mask (17 KB) so the first transition does not wait on it.
    const warm = window.setTimeout(() => {
      new Image().src = window.innerWidth < 640 ? '/footer/ink-front-phone.webp' : '/footer/ink-front.webp';
    }, 2500);

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const a = (e.target as Element | null)?.closest?.('a');
      if (!a || a.target === '_blank' || a.hasAttribute('download') || a.dataset.vt === 'off') return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname) return; // same page: hash jumps and reloads stay native
      if (/\.(pdf|png|jpe?g|webp|zip|txt|xml)$/i.test(url.pathname) || url.pathname.startsWith('/api/')) return;

      e.preventDefault();
      const shot = a.querySelector<HTMLElement>('[data-vt-shot]');
      if (shot) shot.style.viewTransitionName = 'case-shot';
      document.documentElement.dataset.vt = shot ? 'shot' : 'ink';
      sfx.play('swap');

      const t = doc.startViewTransition!(
        () =>
          new Promise<void>((resolve) => {
            pending.current = resolve;
            router.push(url.pathname + url.search + url.hash);
            // Never hold the page hostage: the snapshot is taken after at most 1.6 s.
            window.setTimeout(() => {
              if (pending.current === resolve) pending.current = null;
              resolve(); // a no-op if the route already resolved it
            }, 1600);
          }),
      );
      t.finished.finally(() => {
        if (shot) shot.style.viewTransitionName = '';
        const hero = document.querySelector<HTMLElement>('.case-hero');
        if (hero) hero.style.viewTransitionName = '';
        delete document.documentElement.dataset.vt;
      });
    };

    window.addEventListener('click', onClick, true);
    return () => {
      window.clearTimeout(warm);
      window.removeEventListener('click', onClick, true);
    };
  }, [router]);

  return null;
}

const wait = (ms: number) => new Promise<void>((r) => window.setTimeout(r, ms));
