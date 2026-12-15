'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Send, Sparkles, ArrowUpRight } from 'lucide-react';
import { ThinkingOrb } from 'thinking-orbs';
import { useReducedMotion } from '@/lib/useReducedMotion';
import { sfx } from '@/lib/sound';
import { ArchDiagramView } from '@/components/ui/ArchDiagram';
import type { ArchDiagram } from '@/content/architecture';

const EASE = [0.22, 1, 0.36, 1] as const;

interface Suggestion { label: string; query: string; }

/* Pool of client-intent prompts — a fresh set of 4 is shuffled in over time */
const SUGGESTION_POOL: Suggestion[] = [
  { label: 'Available right now?',     query: 'Is Carrington available to start a new project right now?' },
  { label: 'How do you engage?',       query: 'How does Carrington structure engagements, including contract, rates, and timelines?' },
  { label: 'Work in my timezone?',     query: 'Can he work remotely across my timezone, and how does he communicate?' },
  { label: 'Built something like X?',  query: 'Has he built something similar to what I need? What are his most relevant projects?' },
  { label: 'AI & computer vision?',    query: 'Has Carrington built AI, computer vision, or embedded systems?' },
  { label: 'Regulated industries?',    query: 'Does he have experience with HIPAA or other regulated, compliance-heavy industries?' },
  { label: 'How fast can you ship?',   query: 'How quickly can Carrington deliver a typical project?' },
  { label: 'His strongest work?',      query: 'What are Carrington’s strongest, most impressive projects?' },
  { label: 'What’s his stack?',        query: 'What technologies and stack does Carrington specialise in?' },
];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* Pick 4 fresh suggestions that don't overlap the currently shown set */
function freshSuggestions(prev: Suggestion[]): Suggestion[] {
  const shown = new Set(prev.map((s) => s.query));
  const rest = shuffle(SUGGESTION_POOL.filter((s) => !shown.has(s.query)));
  const picked = rest.slice(0, 4);
  return picked.length === 4 ? picked : shuffle(SUGGESTION_POOL).slice(0, 4);
}

interface Sketch {
  title: string;
  summary: string;
  diagram: ArchDiagram;
  stack: string[];
  phases: { name: string; detail: string }[];
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  /** Set on an "Architect your idea" reply; content then holds a plain summary for the chat history. */
  sketch?: Sketch;
}

type Mode = 'chat' | 'architect';

const MONO: React.CSSProperties = {
  fontFamily: 'var(--font-mono), ui-monospace, monospace',
  fontSize: '0.75rem',
  fontWeight: 600,
  letterSpacing: '0.12em',
  textTransform: 'uppercase',
};

/** A first-pass system sketch: the drawing, three decisions, the stack and the build order, then a way to talk about it. */
function SketchCard({ sketch }: { sketch: Sketch }) {
  const [run, setRun] = useState(false);
  const reduced = useReducedMotion();
  useEffect(() => {
    const t = setTimeout(() => setRun(true), 120);
    return () => clearTimeout(t);
  }, []);
  const rule = '1px solid rgba(255,255,255,0.1)';
  return (
    <div style={{ border: '1px solid rgba(255,255,255,0.14)', background: '#0a0a0a' }}>
      <div style={{ ...MONO, display: 'flex', justifyContent: 'space-between', gap: '0.75rem', padding: '0.5rem 0.75rem', borderBottom: rule, color: 'rgba(255,255,255,0.5)' }}>
        <span>SKETCH / FIRST PASS</span>
        <span>NOT A QUOTE</span>
      </div>
      <div style={{ padding: '0.85rem 0.85rem 0.25rem' }}>
        <p style={{ fontFamily: 'Satoshi, system-ui, sans-serif', fontWeight: 800, fontSize: '1.05rem', color: '#fff', margin: 0 }}>{sketch.title}</p>
        <p style={{ fontFamily: 'Satoshi, system-ui, sans-serif', fontSize: '0.82rem', lineHeight: 1.6, color: 'rgba(255,255,255,0.68)', margin: '0.35rem 0 0' }}>{sketch.summary}</p>
      </div>
      <div
        style={{
          padding: '0.5rem',
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}
      >
        <ArchDiagramView diagram={sketch.diagram} run={run} animate={!reduced} label={`System sketch: ${sketch.title}`} />
      </div>
      {sketch.diagram.notes.length > 0 && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: rule }}>
          {sketch.diagram.notes.map((n, i) => (
            <li key={n} style={{ padding: '0.55rem 0.85rem', borderTop: i ? rule : undefined, fontFamily: 'Satoshi, system-ui, sans-serif', fontSize: '0.8rem', lineHeight: 1.45, color: 'rgba(255,255,255,0.72)' }}>
              <span style={{ ...MONO, display: 'block', color: 'rgba(255,255,255,0.4)', marginBottom: '0.15rem' }}>DECISION {i + 1}</span>
              {n}
            </li>
          ))}
        </ul>
      )}
      {sketch.stack.length > 0 && (
        <div style={{ borderTop: rule, padding: '0.6rem 0.85rem', display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
          {sketch.stack.map((t) => (
            <span key={t} style={{ ...MONO, letterSpacing: '0.06em', color: 'rgba(255,255,255,0.75)', border: '1px solid rgba(255,255,255,0.16)', padding: '0.2rem 0.45rem' }}>{t}</span>
          ))}
        </div>
      )}
      {sketch.phases.length > 0 && (
        <ol style={{ listStyle: 'none', margin: 0, padding: 0, borderTop: rule }}>
          {sketch.phases.map((ph, i) => (
            <li key={ph.name + i} style={{ display: 'grid', gridTemplateColumns: '2rem 1fr', padding: '0.5rem 0.85rem', borderTop: i ? rule : undefined }}>
              <span style={{ ...MONO, color: 'rgba(255,255,255,0.4)' }}>{String(i + 1).padStart(2, '0')}</span>
              <span style={{ fontFamily: 'Satoshi, system-ui, sans-serif', fontSize: '0.8rem', lineHeight: 1.45, color: 'rgba(255,255,255,0.72)' }}>
                <strong style={{ color: '#fff', fontWeight: 700 }}>{ph.name}.</strong> {ph.detail}
              </span>
            </li>
          ))}
        </ol>
      )}
      <button
        type="button"
        data-sound="primary"
        onClick={() => window.dispatchEvent(new CustomEvent('open-contact-modal', { detail: 'call' }))}
        style={{ ...MONO, width: '100%', minHeight: 44, background: '#fff', color: '#0a0a0a', border: 0, cursor: 'pointer' }}
      >
        Book a call about this
      </button>
    </div>
  );
}

/* Sound for one streamed reply: a single "receive" when the first chunk lands,
   then a key tick throttled to ~45 ms for the first 60 chunks only, so long
   answers never become a typewriter. Call the returned fn once per chunk. */
function createReplySound() {
  let chunks = 0;
  let lastTick = 0;
  return () => {
    chunks += 1;
    const now = performance.now();
    if (chunks === 1) {
      sfx.play('receive');
      lastTick = now;
    } else if (chunks <= 60 && now - lastTick >= 45) {
      lastTick = now;
      sfx.play('key');
    }
  };
}

function MessageContent({ content }: { content: string }) {
  const paragraphs = content.split(/\n\n+/).filter(Boolean);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
      {paragraphs.map((p, i) => (
        <p
          key={i}
          style={{
            fontFamily: 'Satoshi, system-ui, sans-serif',
            fontSize: '0.82rem',
            lineHeight: 1.8,
            color: 'rgba(255,255,255,0.58)',
            margin: 0,
          }}
        >
          {p}
        </p>
      ))}
    </div>
  );
}

/* Goo-merged blobs (SVG feGaussianBlur + feColorMatrix, the standard metaball
   recipe) drifting inside a soft halo — the in-thread "AI is replying" cue.
   Named MessageOrb (not ThinkingOrb) to avoid colliding with the thinking-orbs
   package import used for the header avatar below — kept as its own
   implementation rather than swapped for the package, since this spot's
   animation predates this turn's request and wasn't asked to change.
   Reduced-motion swaps the drifting blobs for a single static circle rather
   than removing the indicator outright. */
function MessageOrb() {
  const reduced = useReducedMotion();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', padding: '0.3rem 0' }}>
      <div style={{ position: 'relative', width: 22, height: 22, flexShrink: 0 }}>
        <motion.div
          aria-hidden
          style={{
            position: 'absolute',
            inset: -6,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255,255,255,0.28), transparent 70%)',
            filter: 'blur(4px)',
          }}
          animate={reduced ? undefined : { opacity: [0.4, 0.85, 0.4], scale: [0.9, 1.15, 0.9] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
        />
        <svg width="22" height="22" viewBox="0 0 22 22" style={{ position: 'relative' }}>
          <defs>
            <filter id="orb-goo">
              <feGaussianBlur in="SourceGraphic" stdDeviation="2.2" result="blur" />
              <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 19 -9" result="goo" />
            </filter>
            <radialGradient id="orb-fill" cx="35%" cy="30%" r="75%">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="55%" stopColor="rgba(255,255,255,0.75)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.25)" />
            </radialGradient>
          </defs>
          <g filter="url(#orb-goo)">
            {reduced ? (
              <circle cx="11" cy="11" r="5" fill="url(#orb-fill)" />
            ) : (
              <>
                <motion.circle
                  cx="11" cy="11" r="4.6" fill="url(#orb-fill)"
                  animate={{ cx: [9, 13, 8, 11], cy: [9, 12, 13, 9] }}
                  transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                />
                <motion.circle
                  cx="11" cy="11" r="3.2" fill="url(#orb-fill)"
                  animate={{ cx: [13, 8, 12, 13], cy: [12, 13, 8, 12] }}
                  transition={{ duration: 4.1, repeat: Infinity, ease: 'easeInOut' }}
                />
              </>
            )}
          </g>
        </svg>
      </div>
      <span
        style={{
          fontFamily: 'Satoshi, system-ui, sans-serif',
          fontSize: '0.75rem',
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
          color: 'rgba(255,255,255,0.56)',
        }}
      >
        thinking
      </span>
    </div>
  );
}

function CornerAccents() {
  const line = 'rgba(255,255,255,0.18)';
  const size = 14;
  return (
    <>
      {/* top-left */}
      <div style={{ position: 'absolute', top: 0, left: 0, pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', top: 0, left: 0, width: 1, height: size, background: line }} />
        <div style={{ position: 'absolute', top: 0, left: 0, width: size, height: 1, background: line }} />
      </div>
      {/* top-right */}
      <div style={{ position: 'absolute', top: 0, right: 0, pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', top: 0, right: 0, width: 1, height: size, background: line }} />
        <div style={{ position: 'absolute', top: 0, right: 0, width: size, height: 1, background: line }} />
      </div>
      {/* bottom-left */}
      <div style={{ position: 'absolute', bottom: 0, left: 0, pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', bottom: 0, left: 0, width: 1, height: size, background: line }} />
        <div style={{ position: 'absolute', bottom: 0, left: 0, width: size, height: 1, background: line }} />
      </div>
      {/* bottom-right */}
      <div style={{ position: 'absolute', bottom: 0, right: 0, pointerEvents: 'none' }}>
        <div style={{ position: 'absolute', bottom: 0, right: 0, width: 1, height: size, background: line }} />
        <div style={{ position: 'absolute', bottom: 0, right: 0, width: size, height: 1, background: line }} />
      </div>
    </>
  );
}

export function AIAssistant() {
  const [open, setOpen]           = useState(false);
  const [messages, setMessages]   = useState<Message[]>([]);
  const [input, setInput]         = useState('');
  const [streaming, setStreaming] = useState(false);
  const [showSugg, setShowSugg]   = useState(true);
  const [suggestions, setSuggestions] = useState<Suggestion[]>(() => SUGGESTION_POOL.slice(0, 4));
  const [mode, setMode]           = useState<Mode>('chat');
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef  = useRef<HTMLInputElement>(null);
  const abortRef  = useRef<AbortController | null>(null);
  const reduced   = useReducedMotion();
  const canSend   = input.trim().length > 0 && !streaming;

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 350);
  }, [open, mode]);

  /* Other UI (the command palette) can open the assistant, optionally straight into sketch mode. */
  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ mode?: Mode } | undefined>).detail;
      if (detail?.mode === 'architect') setMode('architect');
      setOpen(true);
      sfx.play('open');
    };
    window.addEventListener('open-ai-assistant', onOpen);
    return () => window.removeEventListener('open-ai-assistant', onOpen);
  }, []);

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    setMode(next);
    sfx.play('swap');
  };

  /* One sketch request. The reply keeps a plain-text summary as its content so later chat turns still have context. */
  const sketch = async (idea: string, history: Message[]) => {
    const abort = new AbortController();
    abortRef.current = abort;
    setMessages([...history, { role: 'assistant', content: '' }]);
    sfx.play('pencil');
    try {
      const res = await fetch('/api/architect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idea }),
        signal: abort.signal,
      });
      const data = (await res.json().catch(() => null)) as (Sketch & { error?: string }) | null;
      if (!res.ok || !data || data.error || !data.diagram) {
        sfx.play('error');
        const msg = data?.error ?? 'I could not sketch that one. Try describing it in a sentence.';
        setMessages((prev) => [...prev.slice(0, -1), { role: 'assistant', content: msg }]);
        return;
      }
      sfx.play('develop');
      setMessages((prev) => [
        ...prev.slice(0, -1),
        { role: 'assistant', content: `Here is a first-pass sketch: ${data.title}. ${data.summary}`, sketch: data },
      ]);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        sfx.play('error');
        setMessages((prev) => [...prev.slice(0, -1), { role: 'assistant', content: 'Something went wrong on my end. Please try again.' }]);
      } else {
        setMessages((prev) => prev.slice(0, -1));
      }
    }
  };

  /* Shuffle a fresh set of suggestions on open, then rotate every 5s while idle */
  useEffect(() => {
    if (!open || messages.length > 0 || !showSugg) return;
    const shuffle = () => setSuggestions((prev) => freshSuggestions(prev));
    const first = setTimeout(shuffle, 0);
    const id = setInterval(shuffle, 5000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [open, messages.length, showSugg]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streaming]);

  const close = () => {
    sfx.play('close');
    setOpen(false);
    abortRef.current?.abort();
  };

  const send = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || streaming) return;

    setShowSugg(false);
    setInput('');

    const next: Message[] = [...messages, { role: 'user', content: trimmed }];
    setMessages(next);
    setStreaming(true);
    sfx.play('send');

    if (mode === 'architect') {
      try {
        await sketch(trimmed, next);
      } finally {
        setStreaming(false);
        abortRef.current = null;
      }
      return;
    }

    const abort = new AbortController();
    abortRef.current = abort;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next.map(({ role, content }) => ({ role, content })) }),
        signal: abort.signal,
      });

      if (!res.ok || !res.body) throw new Error('Request failed');

      const reader  = res.body.getReader();
      const decoder = new TextDecoder();
      let reply = '';
      const replySound = createReplySound();

      setMessages((prev) => [...prev, { role: 'assistant', content: '' }]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        reply += decoder.decode(value, { stream: true });
        const content = reply;
        if (content !== '') replySound();
        setMessages((prev) => {
          const updated = [...prev];
          updated[updated.length - 1] = { role: 'assistant', content };
          return updated;
        });
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        sfx.play('error');
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: "Something went wrong on my end. Please try again." },
        ]);
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  return (
    <>
      {/* ── Trigger button ──────────────────────────────────────────────────── */}
      <motion.button
        data-cursor="ask"
        onClick={() => setOpen(true)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mx', `${((e.clientX - r.left) / r.width) * 100}%`);
          e.currentTarget.style.setProperty('--my', `${((e.clientY - r.top) / r.height) * 100}%`);
        }}
        onPointerEnter={(e) => e.currentTarget.style.setProperty('--mh', '1')}
        onPointerLeave={(e) => e.currentTarget.style.setProperty('--mh', '0')}
        className="fixed bottom-6 left-6 z-50 flex items-center justify-center text-white"
        style={{
          background: '#0a0a0a',
          border: '1px solid rgba(255,255,255,0.18)',
          height: 48,
          paddingLeft: 14,
          paddingRight: 18,
        }}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 4.5, duration: 0.6, ease: EASE }}
        whileHover={{ borderColor: 'rgba(255,255,255,0.28)' }}
        whileTap={{ scale: 0.96 }}
        aria-label="Ask the AI assistant about my work"
        aria-expanded={open}
      >
        {/* Liquid-metal edge + cursor-following sheen — decorative, inert to
            pointer/AT. Skipped under reduced-motion; the static 1px border
            above already fully defines the button's edge on its own. */}
        {!reduced && (
          <>
            <span aria-hidden className="metal-edge" style={{ position: 'absolute', inset: 0, padding: 1.5, pointerEvents: 'none', animationDuration: '7s' }} />
            <span aria-hidden className="metal-sheen" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.6, animationDuration: '5.5s' }} />
          </>
        )}
        <span aria-hidden className="metal-highlight" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} />

        <span style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {/* The same animated orb as the chat header, small, in place of the old icon. */}
          <span aria-hidden style={{ width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <ThinkingOrb state="solving" size={20} />
          </span>
          <span className="t-mono" style={{ color: 'rgba(255,255,255,0.9)', letterSpacing: '0.14em', textTransform: 'uppercase', fontSize: '0.8rem', fontWeight: 600 }}>
            Ask AI
          </span>
        </span>
      </motion.button>

      {/* ── Chat panel ──────────────────────────────────────────────────────── */}
      <AnimatePresence>
        {open && (
          <>
            {/* Backdrop */}
            <motion.div
              style={{ position: 'fixed', inset: 0, zIndex: 60, background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(4px)' }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={close}
            />

            {/* Panel */}
            <motion.div
              data-theme="dark"
              style={{
                position: 'fixed',
                bottom: 0,
                left: 0,
                zIndex: 70,
                width: '100%',
                display: 'flex',
                flexDirection: 'column',
                height: 'min(640px, 88dvh)',
                background: '#090909',
                border: '1px solid rgba(255,255,255,0.09)',
              }}
              className="sm:bottom-8 sm:left-8 sm:w-112.5"
              initial={{ opacity: 0, y: 40, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 28, scale: 0.97 }}
              transition={{ type: 'spring', bounce: 0, duration: 0.5 }}
            >
              <CornerAccents />

              {/* Beam — a bright arc tracing the panel's perimeter, mostly
                  transparent the rest of the way round (see .beam-ring in
                  globals.css). Runs continuously while open as an ambient
                  presence; speeds up and brightens while the AI is actively
                  streaming a reply, so the effect also reads as live status,
                  not just decoration. */}
              {!reduced && (
                <span
                  aria-hidden
                  className="beam-ring"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    padding: 1,
                    pointerEvents: 'none',
                    opacity: streaming ? 1 : 0.55,
                    animationDuration: streaming ? '2s' : '5s',
                    transition: 'opacity 0.6s ease',
                  }}
                />
              )}

              {/* Subtle top highlight */}
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 1, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1) 40%, rgba(255,255,255,0.1) 60%, transparent)', pointerEvents: 'none' }} />

              {/* ── Header ────────────────────────────────────────────────── */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '1rem 1.25rem',
                  borderBottom: '1px solid rgba(255,255,255,0.06)',
                  flexShrink: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  {/* Solving orb — the assistant's avatar. thinking-orbs is
                      strictly monochrome and auto-detects dark/light from
                      the nearest data-theme attribute (this panel sets
                      data-theme="dark" above), so no theme prop is needed.
                      64px is the package's own "chat-avatar" preset — left
                      unframed (no border/chip) since it's a complete visual
                      unit on its own, unlike the flat Sparkles glyph it
                      replaces. */}
                  <div style={{ width: 64, height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <ThinkingOrb state="solving" size={64} />
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <p
                        style={{
                          fontFamily: 'Satoshi, system-ui, sans-serif',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          letterSpacing: '0.18em',
                          textTransform: 'uppercase',
                          color: 'rgba(255,255,255,0.82)',
                          margin: 0,
                        }}
                      >
                        Cybersage AI
                      </p>
                      {/* Live dot */}
                      <span style={{ position: 'relative', display: 'inline-flex', width: 5, height: 5 }}>
                        <motion.span
                          style={{
                            position: 'absolute',
                            inset: 0,
                            borderRadius: '50%',
                            background: 'rgba(160,255,160,0.4)',
                          }}
                          animate={{ scale: [1, 2, 1], opacity: [0.5, 0, 0.5] }}
                          transition={{ duration: 2, repeat: Infinity }}
                        />
                        <span style={{ width: 5, height: 5, borderRadius: '50%', background: '#7dff7d', display: 'block' }} />
                      </span>
                    </div>
                    <p
                      style={{
                        fontFamily: 'Satoshi, system-ui, sans-serif',
                        fontSize: '0.75rem',
                        letterSpacing: '0.14em',
                        textTransform: 'uppercase',
                        color: 'rgba(255,255,255,0.56)',
                        margin: 0,
                        marginTop: 2,
                      }}
                    >
                      Ask anything about Carrington
                    </p>
                  </div>
                </div>

                <button
                  onClick={close}
                  data-sound="off"
                  style={{
                    width: 28,
                    height: 28,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px solid rgba(255,255,255,0.09)',
                    background: 'transparent',
                    color: 'rgba(255,255,255,0.56)',
                    cursor: 'pointer',
                    transition: 'color 0.2s, border-color 0.2s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.color = 'rgba(255,255,255,0.75)';
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.25)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.color = 'rgba(255,255,255,0.28)';
                    e.currentTarget.style.borderColor = 'rgba(255,255,255,0.09)';
                  }}
                >
                  <X size={11} />
                </button>
              </div>

              {/* ── Messages ──────────────────────────────────────────────── */}
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  padding: '1.25rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1.5rem',
                  minHeight: 0,
                }}
              >
                {/* Welcome state */}
                {messages.length === 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45 }}
                  >
                    {/* Welcome message */}
                    <div style={{ marginBottom: '1.5rem' }}>
                      <p
                        style={{
                          fontFamily: 'Satoshi, system-ui, sans-serif',
                          fontSize: '0.95rem',
                          lineHeight: 1.65,
                          color: 'rgba(255,255,255,0.55)',
                          margin: 0,
                        }}
                      >
                        Hi, I&rsquo;m Carrington&rsquo;s assistant. I know his work well: what he&rsquo;s built, how he works, and whether he has room for a new project. Ask me anything.
                      </p>
                      <p
                        style={{
                          fontFamily: 'Satoshi, system-ui, sans-serif',
                          fontSize: '0.95rem',
                          lineHeight: 1.65,
                          color: 'rgba(255,255,255,0.56)',
                          margin: '0.6rem 0 0',
                        }}
                      >
                        What would you like to know?
                      </p>
                    </div>

                    {/* Suggestion grid */}
                    <AnimatePresence>
                      {showSugg && (
                        <motion.div
                          style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0 }}
                          transition={{ delay: 0.15, duration: 0.35 }}
                        >
                          <AnimatePresence mode="popLayout" initial={false}>
                            {suggestions.map((s, i) => (
                              <motion.button
                                key={s.query}
                                layout
                                onClick={() => send(s.query)}
                                initial={{ opacity: 0, y: 8, filter: 'blur(4px)' }}
                                animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                                exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
                                transition={{ duration: 0.35, delay: i * 0.04, ease: EASE }}
                                style={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  gap: '0.5rem',
                                  border: '1px solid rgba(255,255,255,0.08)',
                                  background: 'rgba(255,255,255,0.02)',
                                  padding: '0.65rem 0.75rem',
                                  textAlign: 'left',
                                  cursor: 'pointer',
                                }}
                                onMouseEnter={(e) => {
                                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.2)';
                                  e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
                                }}
                                onMouseLeave={(e) => {
                                  e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)';
                                  e.currentTarget.style.background = 'rgba(255,255,255,0.02)';
                                }}
                              >
                                <span
                                  style={{
                                    fontFamily: 'Satoshi, system-ui, sans-serif',
                                    fontSize: '0.75rem',
                                    letterSpacing: '0.03em',
                                    color: 'rgba(255,255,255,0.56)',
                                    lineHeight: 1.4,
                                  }}
                                >
                                  {s.label}
                                </span>
                                <ArrowUpRight size={9} style={{ color: 'rgba(255,255,255,0.56)', flexShrink: 0 }} />
                              </motion.button>
                            ))}
                          </AnimatePresence>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                )}

                {/* Message thread */}
                {messages.map((msg, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    style={{
                      display: 'flex',
                      flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
                      gap: '0.65rem',
                      alignItems: 'flex-start',
                    }}
                  >
                    {msg.role === 'assistant' && (
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          border: '1px solid rgba(255,255,255,0.09)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          marginTop: 2,
                          background: 'rgba(255,255,255,0.02)',
                        }}
                      >
                        <Sparkles size={9} style={{ color: 'rgba(255,255,255,0.56)' }} />
                      </div>
                    )}

                    <div
                      style={{
                        maxWidth: msg.sketch ? '100%' : '88%',
                        flex: msg.sketch ? 1 : undefined,
                        minWidth: 0,
                        ...(msg.role === 'user'
                          ? {
                              background: 'rgba(255,255,255,0.06)',
                              border: '1px solid rgba(255,255,255,0.09)',
                              padding: '0.6rem 0.9rem',
                              fontFamily: 'Satoshi, system-ui, sans-serif',
                              fontSize: '0.8rem',
                              lineHeight: 1.65,
                              color: 'rgba(255,255,255,0.75)',
                            }
                          : {}),
                      }}
                    >
                      {msg.role === 'assistant' && msg.sketch ? (
                        <SketchCard sketch={msg.sketch} />
                      ) : msg.role === 'assistant' ? (
                        msg.content === '' ? (
                          <MessageOrb />
                        ) : (
                          <MessageContent content={msg.content} />
                        )
                      ) : (
                        msg.content
                      )}
                    </div>
                  </motion.div>
                ))}

                <div ref={bottomRef} />
              </div>

              {/* ── Input ─────────────────────────────────────────────────── */}
              <div
                style={{
                  padding: '0.85rem 1.25rem 1rem',
                  borderTop: '1px solid rgba(255,255,255,0.06)',
                  flexShrink: 0,
                }}
              >
                <div role="group" aria-label="Assistant mode" style={{ display: 'flex', marginBottom: '0.6rem', border: '1px solid rgba(255,255,255,0.09)' }}>
                  {([['chat', 'Ask'], ['architect', 'Sketch my idea']] as const).map(([m, label]) => (
                    <button
                      key={m}
                      type="button"
                      data-sound="off"
                      aria-pressed={mode === m}
                      onClick={() => switchMode(m)}
                      style={{
                        ...MONO,
                        flex: 1,
                        minHeight: 34,
                        border: 0,
                        cursor: 'pointer',
                        background: mode === m ? '#fff' : 'transparent',
                        color: mode === m ? '#0a0a0a' : 'rgba(255,255,255,0.5)',
                        transition: 'background-color 0.2s, color 0.2s',
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    border: '1px solid rgba(255,255,255,0.09)',
                    background: 'rgba(255,255,255,0.02)',
                    transition: 'border-color 0.2s',
                  }}
                  onFocus={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.24)'; }}
                  onBlur={(e) => { e.currentTarget.style.borderColor = 'rgba(255,255,255,0.09)'; }}
                >
                  <input
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter') send(input); }}
                    placeholder={mode === 'architect' ? 'Describe your product in a line, I will sketch the system' : 'Ask about skills, projects, availability…'}
                    maxLength={mode === 'architect' ? 400 : 1200}
                    aria-label={mode === 'architect' ? 'Describe your product idea' : 'Ask the assistant'}
                    disabled={streaming}
                    style={{
                      flex: 1,
                      background: 'transparent',
                      border: 'none',
                      outline: 'none',
                      padding: '0.75rem 1rem',
                      fontFamily: 'Satoshi, system-ui, sans-serif',
                      fontSize: '0.78rem',
                      color: 'rgba(255,255,255,0.7)',
                      letterSpacing: '0.01em',
                    }}
                  />
                  <motion.button
                    onClick={() => send(input)}
                    disabled={!canSend}
                    whileTap={canSend ? { scale: 0.9 } : undefined}
                    style={{
                      position: 'relative',
                      width: 38,
                      height: 38,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: 'transparent',
                      border: 'none',
                      color: canSend ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.18)',
                      cursor: canSend ? 'pointer' : 'default',
                      flexShrink: 0,
                      transition: 'color 0.2s',
                    }}
                  >
                    {/* Same liquid-metal material as the trigger button, but
                        only animated while the message is actually sendable
                        — ties it to real affordance instead of idling on a
                        disabled control. */}
                    {!reduced && canSend && (
                      <>
                        <span aria-hidden className="metal-edge" style={{ position: 'absolute', inset: 0, padding: 1, pointerEvents: 'none', animationDuration: '6s' }} />
                        <span aria-hidden className="metal-sheen" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: 0.5, animationDuration: '4.5s' }} />
                      </>
                    )}
                    <span style={{ position: 'relative', zIndex: 1, display: 'flex' }}>
                      <Send size={12} />
                    </span>
                  </motion.button>
                </div>

                <p
                  style={{
                    fontFamily: 'Satoshi, system-ui, sans-serif',
                    fontSize: '0.75rem',
                    letterSpacing: '0.16em',
                    textTransform: 'uppercase',
                    color: 'rgba(255,255,255,0.12)',
                    textAlign: 'center',
                    marginTop: '0.5rem',
                  }}
                >
                  Powered by Claude · Anthropic
                </p>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
