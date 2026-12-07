import Image from 'next/image';
import { SceneFooter } from '@/components/ui/SceneFooter';
import { SOCIAL_LINKS } from '@/components/ui/SocialIcons';
import { POSITIONING } from '@/content/site';
import { FOOTER_COLUMNS, FOOTER_COPYRIGHT, FOOTER_CREDIT, FOOTER_SCENE } from '@/content/footer';

/** The site's closing scene. Content is in src/content/footer.ts, the layout in ui/SceneFooter.tsx. */
export function SiteFooter() {
  return (
    <SceneFooter
      brand={
        <Image
          src="/sage/sage_horiz1_white.png"
          alt="Cybersage"
          width={200}
          height={88}
          className="block object-contain"
          style={{ height: 44, width: 'auto' }}
        />
      }
      tagline={POSITIONING}
      columns={FOOTER_COLUMNS}
      socials={SOCIAL_LINKS}
      scene={FOOTER_SCENE}
      copyright={FOOTER_COPYRIGHT}
      credit={FOOTER_CREDIT}
    />
  );
}
