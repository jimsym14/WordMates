'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { MessageCircle, Send, X } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { cn } from '@/lib/utils';
import type { CrosswordChatMsg } from '@/lib/play/server';

const QUICK_QUIPS = ['Stuck 😅', 'Almost done!', 'Speedrun ⚡', 'Nice one!', 'GG!'];

export function CrosswordChatControl({
  messages,
  me,
  names,
  onSend,
  buttonClassName,
  label = 'Chat',
}: {
  messages: CrosswordChatMsg[];
  me: string;
  names: Record<string, string>;
  onSend: (text: string, kind?: 'text' | 'quip') => Promise<unknown>;
  buttonClassName?: string;
  label?: string;
}) {
  const { playSound } = useSound();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [seenCount, setSeenCount] = useState(messages.length);
  const [peek, setPeek] = useState<CrosswordChatMsg | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const unread = open ? 0 : Math.max(0, messages.slice(seenCount).filter((m) => m.uid !== me).length);

  // Float a brief preview toast when a rival messages while the drawer is closed.
  const prevLenRef = useRef(messages.length);
  useEffect(() => {
    if (messages.length > prevLenRef.current) {
      const latest = messages[messages.length - 1];
      if (!open && latest && latest.uid !== me) {
        setPeek(latest);
        playSound('pop_tap');
        const t = window.setTimeout(() => setPeek(null), 3600);
        prevLenRef.current = messages.length;
        return () => window.clearTimeout(t);
      }
    }
    prevLenRef.current = messages.length;
  }, [messages, open, me, playSound]);

  useEffect(() => {
    if (open) {
      setSeenCount(messages.length);
      setPeek(null);
      window.setTimeout(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
      }, 40);
    }
  }, [open, messages.length]);

  const send = async (raw: string, kind: 'text' | 'quip' = 'text') => {
    const text = raw.trim().slice(0, 240);
    if (!text || busy) return;
    setBusy(true);
    playSound('pop_tap');
    try {
      await onSend(text, kind);
      if (kind === 'text') setDraft('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          playSound('click_pallo');
          setOpen(true);
        }}
        className={cn(
          'btn-bubble relative h-8 shrink-0 gap-1 rounded-full bg-card px-2.5 text-xs font-extrabold text-ink',
          buttonClassName
        )}
        aria-label={unread > 0 ? `${label}, ${unread} unread` : label}
      >
        <MessageCircle className="h-3.5 w-3.5 text-cobalt" strokeWidth={2.75} />
        <span>{label}</span>
        {unread > 0 && (
          <span className="numeral absolute -right-1.5 -top-1.5 grid h-4 min-w-[1rem] place-items-center rounded-full border-[1.5px] border-ink bg-pink px-1 text-[0.6rem] font-black leading-none text-on-pink">
            {unread}
          </span>
        )}
      </button>

      {/* Non-blocking incoming message toast pill */}
      <AnimatePresence>
        {peek && !open && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: -12, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.94 }}
            onClick={() => setOpen(true)}
            className="fixed inset-x-4 top-16 z-40 mx-auto flex max-w-sm items-center gap-2 rounded-2xl border-2 border-ink bg-cobalt px-3.5 py-2 text-left text-xs font-bold text-on-cobalt shadow-print"
          >
            <MessageCircle className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 truncate">
              <strong className="mr-1">{names[peek.uid] ?? 'Rival'}:</strong>
              {peek.text}
            </span>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Slide-up Crossword Chat Drawer */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 backdrop-blur-[2px] sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ y: 120, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 120, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 420, damping: 32 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-label="Crossword chat"
              className="flex max-h-[72dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border-2 border-ink bg-paper shadow-[0_-6px_0_var(--shadow-ink)] sm:rounded-3xl sm:shadow-print"
            >
              <div className="flex shrink-0 items-center justify-between border-b-2 border-ink bg-cobalt px-4 py-3 text-on-cobalt">
                <div className="flex items-center gap-2">
                  <MessageCircle className="h-4 w-4" strokeWidth={2.75} />
                  <span className="font-display text-lg font-black leading-none">Duel chat</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="grid h-8 w-8 place-items-center rounded-full hover:bg-black/15"
                  aria-label="Close chat"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div ref={listRef} className="min-h-[10rem] flex-1 space-y-2 overflow-y-auto px-3.5 py-3">
                {messages.length === 0 ? (
                  <p className="py-8 text-center text-sm font-semibold text-ink-soft">
                    Trade banter, brag about your pace, or drop a quick quip below.
                  </p>
                ) : (
                  messages.map((m) => {
                    const mine = m.uid === me;
                    return (
                      <div key={m.id} className={cn('flex flex-col', mine ? 'items-end' : 'items-start')}>
                        <span className="px-1 text-[0.68rem] font-bold text-ink-soft">{mine ? 'You' : (names[m.uid] ?? 'Rival')}</span>
                        <span
                          className={cn(
                            'mt-0.5 max-w-[85%] whitespace-pre-wrap break-words rounded-2xl border-2 border-ink px-3 py-1.5 text-sm font-semibold leading-snug [overflow-wrap:anywhere]',
                            mine ? 'rounded-br-sm bg-cobalt text-on-cobalt' : 'rounded-bl-sm bg-card text-ink',
                            m.kind === 'quip' ? 'border-dashed font-display font-black' : 'select-text'
                          )}
                        >
                          {m.text}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              {/* 1-tap quick quips */}
              <div className="scrollbar-none flex shrink-0 gap-1.5 overflow-x-auto border-t border-ink/15 bg-paper-sunk/60 px-3 py-2">
                {QUICK_QUIPS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={busy}
                    onClick={() => void send(q, 'quip')}
                    className="btn-bubble h-7 shrink-0 rounded-full bg-card px-2.5 text-[0.72rem] font-extrabold text-ink"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <form
                className="flex shrink-0 gap-2 border-t-2 border-ink bg-paper p-2.5 pb-[max(env(safe-area-inset-bottom),0.65rem)]"
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(draft, 'text');
                }}
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.slice(0, 240))}
                  placeholder="Say something…"
                  className="h-10 min-w-0 flex-1 rounded-full border-2 border-ink bg-card px-3.5 text-sm font-semibold text-ink outline-none focus-visible:border-cobalt"
                  autoComplete="off"
                />
                <button
                  type="submit"
                  disabled={busy || !draft.trim()}
                  className="btn-bubble h-10 w-10 shrink-0 rounded-full bg-cobalt text-on-cobalt"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
