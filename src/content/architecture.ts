/**
 * System diagrams for the Work section's X-ray view ("Skeleton") and for the AI assistant's "Architect your idea".
 *
 * A diagram is a small grid: columns run left to right in the order a request travels (who uses it, the app, the
 * services, the data and outside providers), rows stack things side by side. Every node has its own cell. Edges join
 * two nodes; keep them between neighbouring columns or inside one column so the elbow lines stay readable.
 *
 * Content rule: only what the project's own write-up on this site says. No invented hosting, vendors or numbers.
 */

export type ArchKind = 'client' | 'app' | 'service' | 'data' | 'external' | 'ai';

export interface ArchNode {
  id: string;
  label: string;
  sub?: string;
  kind: ArchKind;
  /** 0 to 3, left to right. */
  col: number;
  /** 0 to 2, top to bottom. */
  row: number;
}

export interface ArchEdge {
  from: string;
  to: string;
  label?: string;
  /** Async, background or retired links. */
  dashed?: boolean;
}

export interface ArchDiagram {
  nodes: ArchNode[];
  edges: ArchEdge[];
  /** Two or three decisions worth knowing, one line each. */
  notes: string[];
}

export const ARCH_KIND_LABEL: Record<ArchKind, string> = {
  client: 'USER',
  app: 'APP',
  service: 'SERVICE',
  data: 'DATA',
  external: 'PROVIDER',
  ai: 'AI',
};

export const ARCHITECTURE: Record<string, ArchDiagram> = {
  winsko: {
    nodes: [
      { id: 'v', label: 'Visitors', sub: 'browser and phone', kind: 'client', col: 0, row: 1 },
      { id: 'pages', label: 'Service pages', sub: '9 routes, Next.js', kind: 'app', col: 1, row: 0 },
      { id: 'globe', label: 'Globe', sub: 'scroll-driven, GSAP', kind: 'app', col: 1, row: 1 },
      { id: 'form', label: 'Contact form', sub: 'validated on the server', kind: 'service', col: 1, row: 2 },
      { id: 'gallery', label: 'Gallery', sub: "client's own photos", kind: 'data', col: 2, row: 0 },
      { id: 'mapbox', label: 'Mapbox', sub: 'map tiles', kind: 'external', col: 2, row: 1 },
      { id: 'ts', label: 'Turnstile', sub: 'bot check', kind: 'external', col: 2, row: 2 },
    ],
    edges: [
      { from: 'v', to: 'pages' },
      { from: 'v', to: 'globe' },
      { from: 'v', to: 'form' },
      { from: 'pages', to: 'gallery' },
      { from: 'globe', to: 'mapbox' },
      { from: 'form', to: 'ts', label: 'verify' },
    ],
    notes: [
      'Nine service pages behind one animated mega-menu',
      'The globe of the Nigerian base turns as you scroll',
      'Contact form checked on the server, behind Turnstile',
    ],
  },

  tuffapp: {
    nodes: [
      { id: 'u', label: 'Team members', sub: 'web app', kind: 'client', col: 0, row: 1 },
      { id: 'web', label: 'Next.js', sub: 'App Router', kind: 'app', col: 1, row: 1 },
      { id: 'auth', label: 'Auth', sub: 'dual-cookie JWT', kind: 'service', col: 2, row: 0 },
      { id: 'api', label: 'Express API', sub: 'TypeScript', kind: 'service', col: 2, row: 1 },
      { id: 'stats', label: 'Stats', sub: 'computed on read', kind: 'service', col: 2, row: 2 },
      { id: 'google', label: 'Google OAuth', sub: 'sign-in', kind: 'external', col: 3, row: 0 },
      { id: 'db', label: 'MongoDB', sub: 'activity log', kind: 'data', col: 3, row: 1 },
    ],
    edges: [
      { from: 'u', to: 'web' },
      { from: 'web', to: 'api', label: 'REST' },
      { from: 'api', to: 'auth' },
      { from: 'auth', to: 'google' },
      { from: 'api', to: 'db' },
      { from: 'api', to: 'stats' },
      { from: 'stats', to: 'db', label: 'aggregate' },
    ],
    notes: [
      'Every streak and leaderboard is computed live from logged activity',
      'No stored counters that can drift out of sync',
      'Dual-cookie JWT sessions with Google sign-in',
    ],
  },

  recoverderm: {
    nodes: [
      { id: 'p', label: 'Patients', sub: 'secure portal', kind: 'client', col: 0, row: 0 },
      { id: 's', label: 'Clinic staff', sub: 'treatment tracking', kind: 'client', col: 0, row: 2 },
      { id: 'cms', label: 'Headless CMS', sub: 'site content', kind: 'external', col: 1, row: 0 },
      { id: 'web', label: 'Next.js', sub: 'portals and site', kind: 'app', col: 1, row: 1 },
      { id: 'auth', label: 'Auth', sub: 'JWT, refresh rotation', kind: 'service', col: 2, row: 0 },
      { id: 'api', label: 'Django API', sub: 'REST', kind: 'service', col: 2, row: 1 },
      { id: 'db', label: 'PostgreSQL', sub: 'records, treatments', kind: 'data', col: 3, row: 1 },
    ],
    edges: [
      { from: 'p', to: 'web' },
      { from: 's', to: 'web' },
      { from: 'cms', to: 'web' },
      { from: 'web', to: 'api' },
      { from: 'api', to: 'auth' },
      { from: 'api', to: 'db' },
    ],
    notes: [
      'Short-lived tokens with refresh-token rotation',
      'Separate portals for patients and clinic staff',
      'Built to HIPAA requirements',
    ],
  },

  circlesoflife: {
    nodes: [
      { id: 'f', label: 'Families', sub: 'site and chat', kind: 'client', col: 0, row: 1 },
      { id: 't', label: 'Care team', sub: 'admin CMS', kind: 'client', col: 0, row: 2 },
      { id: 'web', label: 'Next.js', sub: 'site, CMS, API routes', kind: 'app', col: 1, row: 1 },
      { id: 'chat', label: 'Care advisor', sub: 'streaming chat', kind: 'ai', col: 2, row: 0 },
      { id: 'assess', label: 'Care assessment', sub: 'guided intake', kind: 'ai', col: 2, row: 1 },
      { id: 'score', label: 'Applicant scoring', sub: 'automatic', kind: 'ai', col: 2, row: 2 },
      { id: 'claude', label: 'Claude API', sub: 'Anthropic', kind: 'external', col: 3, row: 0 },
      { id: 'db', label: 'Supabase', sub: 'Postgres with RLS', kind: 'data', col: 3, row: 2 },
    ],
    edges: [
      { from: 'f', to: 'web' },
      { from: 't', to: 'web' },
      { from: 'web', to: 'chat' },
      { from: 'web', to: 'assess' },
      { from: 'web', to: 'score' },
      { from: 'chat', to: 'claude', label: 'stream' },
      { from: 'assess', to: 'claude' },
      { from: 'score', to: 'db' },
    ],
    notes: [
      'Four Claude-powered features in production',
      'Answers stream in as they are written',
      'Supabase row-level security on the data',
    ],
  },

  wynscollections: {
    nodes: [
      { id: 'shop', label: 'Shoppers', sub: 'storefront', kind: 'client', col: 0, row: 0 },
      { id: 'ops', label: 'Back office', sub: 'orders, analytics', kind: 'client', col: 0, row: 2 },
      { id: 'store', label: 'Storefront', sub: 'Next.js', kind: 'app', col: 1, row: 0 },
      { id: 'admin', label: 'Admin', sub: 'Recharts analytics', kind: 'app', col: 1, row: 2 },
      { id: 'pay', label: 'Paystack', sub: 'checkout', kind: 'external', col: 2, row: 0 },
      { id: 'orders', label: 'Order lifecycle', sub: 'server routes', kind: 'service', col: 2, row: 1 },
      { id: 'db', label: 'Supabase', sub: 'RLS, 10 migrations', kind: 'data', col: 3, row: 1 },
    ],
    edges: [
      { from: 'shop', to: 'store' },
      { from: 'store', to: 'pay' },
      { from: 'store', to: 'orders' },
      { from: 'pay', to: 'orders', label: 'payment' },
      { from: 'ops', to: 'admin' },
      { from: 'admin', to: 'orders' },
      { from: 'orders', to: 'db' },
    ],
    notes: [
      'Paystack checkout feeds one order lifecycle',
      'Row-level security across ten migrations',
      'Orders and analytics live in the same back office',
    ],
  },

  slotwise: {
    nodes: [
      { id: 'p', label: 'Patients', sub: 'book a slot', kind: 'client', col: 0, row: 0 },
      { id: 's', label: 'Staff', sub: 'run the clinic', kind: 'client', col: 0, row: 2 },
      { id: 'app', label: 'Patient app', sub: 'Next.js', kind: 'app', col: 1, row: 0 },
      { id: 'con', label: 'Staff console', sub: 'Next.js', kind: 'app', col: 1, row: 2 },
      { id: 'api', label: 'Fastify API', sub: 'idempotent writes', kind: 'service', col: 2, row: 1 },
      { id: 'rt', label: 'Neon Realtime', sub: 'live slots', kind: 'external', col: 2, row: 2 },
      { id: 'rl', label: 'Rate limit', sub: 'sliding window', kind: 'data', col: 3, row: 0 },
      { id: 'db', label: 'Postgres', sub: 'partial unique index', kind: 'data', col: 3, row: 1 },
    ],
    edges: [
      { from: 'p', to: 'app' },
      { from: 's', to: 'con' },
      { from: 'app', to: 'api' },
      { from: 'con', to: 'api' },
      { from: 'api', to: 'rl' },
      { from: 'api', to: 'db', label: 'book' },
      { from: 'db', to: 'rt', label: 'changes', dashed: true },
      { from: 'rt', to: 'con', dashed: true },
      { from: 'rt', to: 'app', dashed: true },
    ],
    notes: [
      'A partial unique index makes double booking impossible, even at thirty requests at once',
      'Idempotent retries never book twice',
      'The rate limit lives in Postgres, so it holds across serverless instances',
    ],
  },

  theblacke: {
    nodes: [
      { id: 'v', label: 'Visitors', sub: 'browser and phone', kind: 'client', col: 0, row: 1 },
      { id: 'wp', label: 'WordPress', sub: 'retired', kind: 'external', col: 0, row: 2 },
      { id: 'web', label: 'Next.js', sub: 'editorial build', kind: 'app', col: 1, row: 1 },
      { id: 'routes', label: 'Pages', sub: 'events, archive, venue', kind: 'app', col: 2, row: 0 },
      { id: 'motion', label: 'Motion layer', sub: 'GSAP and Lenis', kind: 'app', col: 2, row: 1 },
      { id: 'ds', label: 'Design system', sub: 'shared tokens', kind: 'app', col: 2, row: 2 },
    ],
    edges: [
      { from: 'v', to: 'web' },
      { from: 'wp', to: 'web', label: 'replaced', dashed: true },
      { from: 'web', to: 'routes' },
      { from: 'web', to: 'motion' },
      { from: 'web', to: 'ds' },
    ],
    notes: [
      'Replaces a legacy WordPress and page-builder stack',
      'ScrollTrigger sequences running on Lenis smooth scroll',
      'One design system behind every page',
    ],
  },

  chronos: {
    nodes: [
      { id: 'd', label: 'Display', sub: 'ambient screen', kind: 'client', col: 0, row: 1 },
      { id: 'cdn', label: 'Cloudinary', sub: 'image storage', kind: 'external', col: 1, row: 0 },
      { id: 'app', label: 'Streamlit app', sub: 'Python', kind: 'app', col: 1, row: 1 },
      { id: 'gem', label: 'Gemini', sub: 'auto-tagging', kind: 'ai', col: 2, row: 0 },
      { id: 'score', label: 'Scoring', sub: 'time, mood, context', kind: 'service', col: 2, row: 1 },
      { id: 'fb', label: 'Feedback', sub: 'user ratings', kind: 'service', col: 2, row: 2 },
      { id: 'db', label: 'PostgreSQL', sub: 'tags and scores', kind: 'data', col: 3, row: 1 },
    ],
    edges: [
      { from: 'app', to: 'd' },
      { from: 'cdn', to: 'app' },
      { from: 'app', to: 'gem', label: 'tag' },
      { from: 'app', to: 'score' },
      { from: 'gem', to: 'db' },
      { from: 'score', to: 'db' },
      { from: 'fb', to: 'score', label: 'learn' },
    ],
    notes: [
      'Gemini tags every image as it arrives',
      'Content is chosen by time of day, mood and context',
      'Ratings from viewers feed back into the scores',
    ],
  },
};

export const architectureById = (id: string): ArchDiagram | undefined => ARCHITECTURE[id];
