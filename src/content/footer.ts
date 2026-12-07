// Footer content in one place. Edit wording and links here, not in the component.
// Section links come from FOOTER_LINKS so the anchors can never drift from the page.

import type { SceneFooterColumn, SceneFooterLink, SceneFooterScene } from '@/components/ui/SceneFooter';
import { FOOTER_LINKS } from '@/content/site';

const fromIndex = (...labels: string[]): SceneFooterLink[] =>
  labels.map((label) => {
    const link = FOOTER_LINKS.find((l) => l.label === label);
    if (!link) throw new Error(`footer: no "${label}" in FOOTER_LINKS`);
    // Pricing is a same-site absolute URL (a rewrite to the pricing app), so it opens in the same tab.
    return { label: link.label, href: link.href, external: false };
  });

export const FOOTER_COLUMNS: readonly SceneFooterColumn[] = [
  { title: 'Work', links: fromIndex('Work', 'Services', 'Systems', 'Pricing') },
  { title: 'Studio', links: fromIndex('About', 'Process', 'Reviews', 'FAQ') },
  {
    title: 'Connect',
    links: [
      ...fromIndex('Contact'),
      { label: 'hello@cybersage.dev', href: 'mailto:hello@cybersage.dev' },
      { label: 'Resume', href: '/resume/Abakwe%20Carrington.pdf', external: true },
    ],
  },
];

/**
 * "Drawn first. Then built." as a place: a suspension bridge that is a wireframe on the left and finished on the
 * right, a figure with the plans on the bank. Engraved line on ink, 21:9, quiet sky above (see docs/scene-footer.md).
 */
export const FOOTER_SCENE: SceneFooterScene = {
  src: '/footer/cybersage-bridge.webp',
  width: 2688,
  height: 1152,
  focus: { mobile: '22% 100%', desktop: '30% 100%' },
};

export const FOOTER_COPYRIGHT = '© 2026 Abakwe Carrington · Cybersage';
export const FOOTER_CREDIT = 'Designed & developed by Carrington';
