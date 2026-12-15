'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useRouter } from 'next/navigation';
import { FOOTER_LINKS } from '@/content/site';
import { FEATURED, projectById } from '@/content/projects';
import { Corners } from '@/components/ui/Corners';
import { lenisInstance } from '@/lib/SmoothScroll';
import { sfx } from '@/lib/sound';
import { useReducedMotion } from '@/lib/useReducedMotion';

const EMAIL = 'hello@cybersage.dev';
const HINT_KEY = 'cs-palette-hint';
const LISTBOX_ID = 'cs-palette-listbox';
const OPTION_ID = 'cs-palette-option-';

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const DURATION = 0.2;

const GROUP_ORDER = ['NAVIGATE', 'WORK', 'ACTIONS'] as const;
type GroupName = (typeof GROUP_ORDER)[number];

const TERMINAL_COMMANDS = new Set([
  'help',
  'whoami',
  'ls',
  'sudo hire',
  'stack',
  'coffee',
  'rm -rf /',
  'clear',
  'exit',
]);

interface PaletteItem {
  id: string;
  group: GroupName;
  label: string;
  hint: string;
  keywords: string;
  run: () => void;
}

interface TerminalLine {
  cmd: string;
  reply: string;
}

/**
 * Case-insensitive subsequence score. Higher is better; -1 means no match.
 * Prefix and word-start hits outrank matches buried inside a word.
 */
function fuzzyScore(text: string, query: string): number {
  const haystack = text.toLowerCase();
  if (!query) return 1;
  let cursor = 0;
  let score = 0;
  let last = -2;
  for (let i = 0; i < query.length; i += 1) {
    const ch = query.charAt(i);
    if (ch === ' ') continue;
    const at = haystack.indexOf(ch, cursor);
    if (at === -1) return -1;
    const before = haystack.charAt(at - 1);
    const wordStart = at === 0 || /[\s\-/&.,]/.test(before);
    if (at === 0) score += 6;
    else if (wordStart) score += 4;
    else score += 1;
    if (at === last + 1) score += 1;
    cursor = at + 1;
    last = at;
  }
  // Shorter labels are better matches for the same query.
  score -= Math.min(6, Math.floor(haystack.length / 12));
  return score;
}

function matchScore(item: PaletteItem, query: string): number | null {
  const labelScore = fuzzyScore(item.label, query);
  // Keywords count only as whole-word prefixes ("cv" finds the resume); a loose subsequence across a long keyword
  // string matches nearly anything.
  const words = query.split(/\s+/).filter(Boolean);
  const keys = item.keywords.toLowerCase().split(/[\s#/]+/);
  const keywordHit = words.length > 0 && words.every((w) => keys.some((k) => k.startsWith(w)));
  if (labelScore < 0 && !keywordHit) return null;
  return Math.max(labelScore, keywordHit ? 2 + words.join('').length : -1);
}

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  if (!el || typeof el.tagName !== 'string') return false;
  const tag = el.tagName.toLowerCase();
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable === true;
}

function readHintSeen(): boolean {
  try {
    return window.localStorage.getItem(HINT_KEY) !== null;
  } catch {
    // Storage blocked (private mode, hardened browser): do not nag on every load.
    return true;
  }
}

function markHintSeen(): void {
  try {
    window.localStorage.setItem(HINT_KEY, '1');
  } catch {
    /* the hint simply reappears next visit */
  }
}

const getServerSoundStatus = () => 'locked' as const;

export function CommandPalette() {
  const router = useRouter();
  const reduced = useReducedMotion();

  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [lines, setLines] = useState<TerminalLine[]>([]);
  const [hintVisible, setHintVisible] = useState(false);
  const [isMac, setIsMac] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const hireTimerRef = useRef<number | null>(null);

  const soundStatus = useSyncExternalStore(sfx.subscribe, sfx.getStatus, getServerSoundStatus);

  const openPalette = useCallback(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent));
    setIsOpen(true);
    setQuery('');
    setActiveIndex(0);
    setHintVisible(false);
    markHintSeen();
    sfx.play('open');
  }, []);

  const closePalette = useCallback(() => {
    setIsOpen(false);
    setQuery('');
    setActiveIndex(0);
    setLines([]);
    lenisInstance?.start();
    sfx.play('close');
  }, []);

  const runAfterClose = useCallback(
    (action: () => void) => {
      closePalette();
      window.requestAnimationFrame(() => action());
    },
    [closePalette]
  );

  const printExchange = useCallback((cmd: string, reply: string) => {
    setLines((prev) => [...prev, { cmd, reply }].slice(-3));
    setQuery('');
    setActiveIndex(0);
  }, []);

  /* ── Items ─────────────────────────────────────────────────────────────── */

  const items = useMemo<PaletteItem[]>(() => {
    const navigateTo = (href: string) => {
      if (href.startsWith('#')) {
        if (window.location.pathname === '/') {
          if (lenisInstance) lenisInstance.scrollTo(href, { offset: 0 });
          else document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
        } else {
          router.push(`/${href}`);
        }
        return;
      }
      if (/^https?:\/\//i.test(href)) {
        window.location.assign(href);
        return;
      }
      router.push(href);
    };

    const nav: PaletteItem[] = FOOTER_LINKS.map((link) => ({
      id: `nav-${link.href}`,
      group: 'NAVIGATE',
      label: link.label,
      hint: 'SECTION',
      keywords: `${link.label} ${link.href} section navigate jump go`,
      run: () => runAfterClose(() => navigateTo(link.href)),
    }));

    const work: PaletteItem[] = [
      ...FEATURED.map((f) => {
        const project = projectById(f.id);
        return {
          id: `work-${f.id}`,
          group: 'WORK' as const,
          label: project?.name ?? f.id,
          hint: project?.year ?? 'WORK',
          keywords: `${project?.name ?? f.id} ${project?.category ?? ''} ${project?.stack.join(' ') ?? ''} case study work project`,
          run: () => runAfterClose(() => router.push(`/work/${f.id}`)),
        };
      }),
      {
        id: 'work-all',
        group: 'WORK',
        label: 'All work',
        hint: 'INDEX',
        keywords: 'all work projects index archive list',
        run: () => runAfterClose(() => router.push('/work')),
      },
    ];

    const actions: PaletteItem[] = [
      {
        id: 'action-hire',
        group: 'ACTIONS',
        label: 'Hire me',
        hint: 'CONTACT',
        keywords: 'contact work email brief project hire',
        run: () => runAfterClose(() => window.dispatchEvent(new CustomEvent('open-contact-modal'))),
      },
      {
        id: 'action-call',
        group: 'ACTIONS',
        label: 'Book a call',
        hint: 'CALL',
        keywords: 'contact call schedule meeting book calendar',
        run: () =>
          runAfterClose(() =>
            window.dispatchEvent(new CustomEvent('open-contact-modal', { detail: 'call' }))
          ),
      },
      {
        id: 'action-ai',
        group: 'ACTIONS',
        label: 'Ask the AI',
        hint: 'AI',
        keywords: 'assistant chat ai ask question',
        run: () => runAfterClose(() => window.dispatchEvent(new CustomEvent('open-ai-assistant'))),
      },
      {
        id: 'action-sketch',
        group: 'ACTIONS',
        label: 'Sketch my project idea',
        hint: 'ARCHITECT',
        keywords: 'assistant ai architect idea project sketch plan',
        run: () =>
          runAfterClose(() =>
            window.dispatchEvent(
              new CustomEvent('open-ai-assistant', { detail: { mode: 'architect' } })
            )
          ),
      },
      {
        id: 'action-sound',
        group: 'ACTIONS',
        label: 'Toggle sound',
        hint: soundStatus !== 'off' ? 'ON' : 'OFF',
        keywords: 'audio mute unmute sfx sound toggle',
        run: () => runAfterClose(() => sfx.toggle()),
      },
      {
        id: 'action-copy',
        group: 'ACTIONS',
        label: 'Copy email',
        hint: 'COPY',
        keywords: 'email clipboard contact copy address',
        run: () => {
          const copy = async () => {
            try {
              await navigator.clipboard.writeText(EMAIL);
            } catch {
              /* clipboard blocked: the line still names the address */
            }
            sfx.play('copy');
            printExchange('copy email', `copied ${EMAIL}`);
          };
          void copy();
        },
      },
      {
        id: 'action-resume',
        group: 'ACTIONS',
        label: 'Download resume',
        hint: 'PDF',
        keywords: 'cv pdf resume file download',
        run: () =>
          runAfterClose(() =>
            window.open('/resume/Abakwe%20Carrington.pdf', '_blank', 'noopener')
          ),
      },
      {
        id: 'action-top',
        group: 'ACTIONS',
        label: 'Back to top',
        hint: 'TOP',
        keywords: 'scroll up top start home',
        run: () =>
          runAfterClose(() => {
            if (lenisInstance) lenisInstance.scrollTo(0);
            else window.scrollTo({ top: 0, behavior: 'smooth' });
          }),
      },
    ];

    return [...nav, ...work, ...actions];
  }, [router, soundStatus, runAfterClose, printExchange]);

  /* ── Filtering ─────────────────────────────────────────────────────────── */

  const trimmed = query.trim().toLowerCase();
  const isTerminalQuery = TERMINAL_COMMANDS.has(trimmed);

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GROUP_ORDER.map((name) => {
      const groupItems = items.filter((item) => item.group === name);
      if (!q) return { name, items: groupItems, best: 0 };
      const ranked = groupItems
        .map((item) => ({ item, score: matchScore(item, q) }))
        .filter((entry): entry is { item: PaletteItem; score: number } => entry.score !== null)
        .sort((a, b) => b.score - a.score)
        .map((entry) => entry.item);
      return { name, items: ranked, best: ranked.length ? matchScore(ranked[0], q) ?? -1 : -1 };
    })
      .filter((group) => group.items.length > 0)
      // While searching, the group holding the best match comes first.
      .sort((a, b) => (q ? (b.best ?? -1) - (a.best ?? -1) : 0));
  }, [items, query]);

  const flat = useMemo(() => filteredGroups.flatMap((group) => group.items), [filteredGroups]);

  const indexMap = useMemo(() => {
    const map = new Map<string, number>();
    flat.forEach((item, index) => map.set(item.id, index));
    return map;
  }, [flat]);

  const active = flat.length === 0 ? -1 : Math.min(activeIndex, flat.length - 1);

  useEffect(() => {
    if (!isOpen || active < 0) return;
    const el = listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [active, isOpen]);

  /* ── Open / close plumbing ─────────────────────────────────────────────── */

  useEffect(() => {
    if (!isOpen) return;
    lenisInstance?.stop();
    return () => {
      lenisInstance?.start();
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const previous = document.activeElement;
    inputRef.current?.focus({ preventScroll: true });
    return () => {
      if (previous instanceof HTMLElement && document.contains(previous)) {
        previous.focus({ preventScroll: true });
      }
    };
  }, [isOpen]);

  useEffect(() => {
    const handler = () => openPalette();
    window.addEventListener('open-command-palette', handler);
    return () => window.removeEventListener('open-command-palette', handler);
  }, [openPalette]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const meta = event.metaKey || event.ctrlKey;
      if (meta && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (isOpen) closePalette();
        else openPalette();
        return;
      }
      if (!isOpen) {
        if (event.key === '/' && !meta && !event.altKey && !isTypingTarget(event.target)) {
          event.preventDefault();
          openPalette();
        }
        return;
      }
      if (event.key === 'Escape') {
        event.preventDefault();
        closePalette();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, openPalette, closePalette]);

  useEffect(() => {
    if (!window.matchMedia('(pointer: fine)').matches) return;
    if (readHintSeen()) return;

    let hideTimer: number | undefined;
    const showTimer = window.setTimeout(() => {
      // The palette may already have been opened by keyboard before the delay ran out.
      if (readHintSeen()) return;
      setIsMac(/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent));
      setHintVisible(true);
      hideTimer = window.setTimeout(() => {
        setHintVisible(false);
        markHintSeen();
      }, 6000);
    }, 25000);

    return () => {
      window.clearTimeout(showTimer);
      if (hideTimer) window.clearTimeout(hideTimer);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (hireTimerRef.current) window.clearTimeout(hireTimerRef.current);
    };
  }, []);

  /* ── Interaction ───────────────────────────────────────────────────────── */

  const move = useCallback(
    (direction: 1 | -1) => {
      if (flat.length === 0) return;
      setActiveIndex((current) => {
        const safe = Math.min(Math.max(current, 0), flat.length - 1);
        return (safe + direction + flat.length) % flat.length;
      });
      sfx.play('swap');
    },
    [flat.length]
  );

  const runItem = useCallback((item: PaletteItem) => {
    sfx.play('pressPrimary');
    item.run();
  }, []);

  const handleEnter = useCallback(() => {
    const cmd = query.trim().toLowerCase();
    if (cmd) {
      switch (cmd) {
        case 'help':
          printExchange('help', 'commands: whoami, ls, sudo hire, stack, coffee, clear, exit');
          return;
        case 'whoami':
          printExchange(
            'whoami',
            'abakwe carrington. infrastructure and systems architect, lagos. drawn first, then built.'
          );
          return;
        case 'ls':
          printExchange('ls', 'work/  services/  systems/  process/  faq/  contact/');
          return;
        case 'stack':
          printExchange(
            'stack',
            'go, python, typescript, postgres, redis, docker, kubernetes, terraform, aws, next.js'
          );
          return;
        case 'coffee':
          printExchange('coffee', 'brewing... the build is still faster.');
          return;
        case 'sudo hire':
          printExchange('sudo hire', 'permission granted. opening the brief.');
          sfx.play('success');
          hireTimerRef.current = window.setTimeout(() => {
            closePalette();
            window.dispatchEvent(new CustomEvent('open-contact-modal'));
          }, 700);
          return;
        case 'rm -rf /':
          printExchange('rm -rf /', 'nice try. this sheet is read only.');
          sfx.play('error');
          return;
        case 'clear':
          setLines([]);
          setQuery('');
          setActiveIndex(0);
          return;
        case 'exit':
          closePalette();
          return;
        default:
          break;
      }
    }
    const item = active >= 0 ? flat[active] : undefined;
    if (item) runItem(item);
  }, [query, printExchange, closePalette, active, flat, runItem]);

  const onInputKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        move(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        move(-1);
        break;
      case 'Home':
        event.preventDefault();
        if (flat.length > 0) {
          setActiveIndex(0);
          sfx.play('swap');
        }
        break;
      case 'End':
        event.preventDefault();
        if (flat.length > 0) {
          setActiveIndex(flat.length - 1);
          sfx.play('swap');
        }
        break;
      case 'Enter':
        event.preventDefault();
        handleEnter();
        break;
      case 'Tab':
        event.preventDefault();
        inputRef.current?.focus();
        break;
      default:
        break;
    }
  };

  const dialogMotion = reduced
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        exit: { opacity: 0, y: 12 },
      };

  return (
    <>
      <AnimatePresence>
        {isOpen && (
          <motion.div
            key="cs-palette-backdrop"
            aria-hidden="true"
            className="backdrop-blur-sm"
            style={{ position: 'fixed', inset: 0, zIndex: 10050, background: 'rgba(0,0,0,0.6)' }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION, ease: EASE }}
            onClick={closePalette}
          />
        )}
        {isOpen && (
          <motion.div
            key="cs-palette-shell"
            className="pointer-events-none fixed inset-x-0 flex justify-center px-4"
            style={{ top: '14vh', zIndex: 10050 }}
            {...dialogMotion}
            transition={{ duration: DURATION, ease: EASE }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Command palette"
              className="pointer-events-auto relative border border-white/15 bg-[#0A0A0A] text-white"
              style={{
                width: 'min(640px, 100vw - 32px)',
                fontFamily: 'Satoshi, system-ui, sans-serif',
                boxShadow: '0 32px 80px rgba(0,0,0,0.6)',
              }}
            >
              <Corners />

              {/* Header */}
              <div className="t-mono flex items-center justify-between gap-4 border-b border-white/15 px-4 py-2 text-white/50 uppercase">
                <span>Cybersage / Command Sheet</span>
                <span>Esc to close</span>
              </div>

              {/* Input */}
              <div className="flex items-center gap-3 border-b border-white/15 px-4 py-3">
                <span aria-hidden="true" className="t-mono shrink-0 text-white/40">
                  &gt;
                </span>
                <input
                  ref={inputRef}
                  value={query}
                  onChange={(event) => {
                    setQuery(event.target.value);
                    setActiveIndex(0);
                    sfx.play('key');
                  }}
                  onKeyDown={onInputKeyDown}
                  role="combobox"
                  aria-expanded={true}
                  aria-controls={LISTBOX_ID}
                  aria-activedescendant={active >= 0 ? `${OPTION_ID}${active}` : undefined}
                  aria-autocomplete="list"
                  aria-label="Jump to a section, a project, or a command"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  placeholder="Jump to a section, a project, or type help"
                  className="w-full border-0 bg-transparent text-white outline-none placeholder:text-white/30"
                  style={{ fontSize: '16px', fontFamily: 'Satoshi, system-ui, sans-serif' }}
                />
              </div>

              {/* Terminal replies */}
              {lines.length > 0 && (
                <div className="border-b border-white/15 px-4 py-2">
                  {lines.map((line, index) => (
                    <div key={`${line.cmd}-${index}`} className="t-mono py-0.5">
                      <div className="whitespace-pre-wrap text-white/40">{`$ ${line.cmd}`}</div>
                      <div className="whitespace-pre-wrap text-white/70">{line.reply}</div>
                    </div>
                  ))}
                </div>
              )}

              {/* Results */}
              <div
                ref={listRef}
                data-lenis-prevent
                className="overflow-y-auto overscroll-contain"
                style={{ maxHeight: '52vh' }}
              >
                <div role="listbox" id={LISTBOX_ID} aria-label="Command results" className="py-1">
                  {flat.length === 0
                    ? !isTerminalQuery && (
                        <div
                          role="option"
                          aria-selected={false}
                          aria-disabled={true}
                          className="t-mono px-4 py-3 text-white/40"
                        >
                          No match. Type help for commands.
                        </div>
                      )
                    : filteredGroups.map((group) => (
                        <div key={group.name} role="group" aria-label={group.name}>
                          <div className="t-mono px-4 pb-1 pt-2 text-white/40 uppercase">
                            {group.name}
                          </div>
                          {group.items.map((item) => {
                            const index = indexMap.get(item.id) ?? -1;
                            const isActive = index === active;
                            return (
                              <div
                                key={item.id}
                                id={`${OPTION_ID}${index}`}
                                role="option"
                                aria-selected={isActive}
                                data-index={index}
                                onMouseEnter={() => {
                                  if (index !== active) setActiveIndex(index);
                                }}
                                onMouseDown={(event) => event.preventDefault()}
                                onClick={() => runItem(item)}
                                className={
                                  isActive
                                    ? 'flex cursor-pointer items-center justify-between gap-4 bg-white px-4 py-2 text-[#0A0A0A]'
                                    : 'flex cursor-pointer items-center justify-between gap-4 px-4 py-2 text-white hover:bg-white/10'
                                }
                                style={{ fontFamily: 'Satoshi, system-ui, sans-serif' }}
                              >
                                <span style={{ fontSize: '15px', fontWeight: 600 }}>
                                  {item.label}
                                </span>
                                <span
                                  className="t-mono shrink-0 uppercase"
                                  style={{
                                    color: isActive ? '#0A0A0A' : 'rgba(255,255,255,0.4)',
                                    opacity: isActive ? 0.6 : 1,
                                  }}
                                >
                                  {item.hint}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      ))}
                </div>
              </div>

              {/* Footer */}
              <div className="t-mono flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-white/15 px-4 py-2 text-white/40 uppercase">
                <span>↑↓ Move</span>
                <span>Enter open</span>
                <span>{isMac ? '⌘ K' : 'Ctrl K'} toggle</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {hintVisible && !isOpen && (
          <motion.div
            key="cs-palette-hint"
            className="pointer-events-none fixed inset-x-0 flex justify-center px-4"
            style={{ bottom: 24, zIndex: 10040 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: DURATION, ease: EASE }}
          >
            <button
              type="button"
              onClick={openPalette}
              className="t-mono pointer-events-auto border border-white/15 bg-[#0A0A0A] px-3 py-2 text-white/70 uppercase"
            >
              {`Press ${isMac ? '⌘ K' : 'Ctrl K'} to jump anywhere`}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
