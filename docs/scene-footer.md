# Scene footer

A footer whose lower half is a full-bleed illustrated scene. Component: `src/components/ui/SceneFooter.tsx`.
Cybersage's copy, links and picture: `src/content/footer.ts`, wrapper `src/components/SiteFooter.tsx`.

## Reuse it

```tsx
<SceneFooter
  brand={<Logo />}
  tagline="One line about the studio."
  columns={[{ title: 'Work', links: [{ label: 'Services', href: '#services' }] }]}
  socials={[{ label: 'GitHub', href: 'https://github.com/…', icon: <svg … /> }]}
  scene={{ src: '/footer/scene.webp', width: 2688, height: 1152 }}
  credit="Designed & developed by …"
  copyright="© 2026 …"
  tone="dark" // or "light" (white footer, ink type, light picture)
/>
```

New footer = new config + new picture. Styles are the `.scene-footer` block at the end of `globals.css`
and follow the site tokens (ink/white, `--ease-sig`, 200/600/1000ms, 12px minimum type).

Links: `/path` uses next/link, `#hash` stays a plain anchor (Lenis scrolls it), `http(s)` opens a new tab.
The scene is decorative (empty alt) and the footer still reads if the file is missing.

## Picture brief

- 21:9, around 2688×1152, WebP, under ~300 KB (convert with `cwebp -q 82` or Squoosh).
- Subject in the bottom 45%. The top 55% is calm and close to the footer colour: text sits on it.
- Monochrome to match the site. Line work reads better than photos on this footer.
- Set `scene.focus` (`mobile`, `desktop` object-position) so the subject stays in frame when cropped on phones.
- The scene draws in left to right once when it scrolls into view; reduced motion shows it straight away.

## The Cybersage scene

"Drawn first. Then built." as a place: a suspension bridge over still water at dusk, wireframe on the left and
finished on the right, one figure on the bank holding rolled plans. Engraved white line on #0A0A0A.
Save as `public/footer/cybersage-bridge.webp`.

Prompt used (Higgsfield, gpt_image_2_6, 21:9, 2k, high): fine copperplate engraving, pure white and pale grey ink linework
on near-black, strictly monochrome; long suspension bridge across a still lagoon at dusk, left half architect's
wireframe, right half fully realised with cross-hatching; lone figure in a long coat on the near embankment holding
rolled plans; low distant skyline with cranes; upper 55% empty near-black sky with a very faint dotted drafting grid;
no text, logos, watermark, particles, glowing orbs, crystals or colour.
