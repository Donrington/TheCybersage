import { NextResponse } from 'next/server';
import { FEATURED, projectById } from '@/content/projects';

/**
 * Live systems: is each featured project's site up, and how fast does it answer? Checked from the server (Vercel's
 * region, not the visitor's), at most once every five minutes however many people load the footer, so the shipped
 * sites never feel it. Only fixed URLs from the project list are fetched; nothing here takes input.
 */

export const dynamic = 'force-static';
export const revalidate = 300;

const TIMEOUT_MS = 5000;

type Beat = { id: string; name: string; host: string; ok: boolean; ms: number | null };

async function check(url: string): Promise<{ ok: boolean; ms: number | null }> {
  const t0 = performance.now();
  try {
    const head = await fetch(url, { method: 'HEAD', redirect: 'follow', cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
    // Some hosts refuse HEAD; ask again properly before calling it down.
    const res =
      head.status === 405 || head.status === 403
        ? await fetch(url, { redirect: 'follow', cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) })
        : head;
    return { ok: res.status < 500, ms: Math.round(performance.now() - t0) };
  } catch {
    return { ok: false, ms: null };
  }
}

export async function GET() {
  const targets = FEATURED.flatMap((f) => {
    const p = projectById(f.id);
    return p?.link && p.link.startsWith('https://') && !p.link.includes('github.com') ? [{ id: p.id, name: p.name, link: p.link }] : [];
  });
  const beats: Beat[] = await Promise.all(
    targets.map(async (p) => ({ id: p.id, name: p.name, host: new URL(p.link).host.replace(/^www\./, ''), ...(await check(p.link)) })),
  );
  return NextResponse.json(
    { checkedAt: new Date().toISOString(), beats },
    { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } },
  );
}
