'use client';

import { useMemo, useState } from 'react';
import { Send } from 'lucide-react';

import { useSound } from '@/components/sound-provider';
import { ASK_POOL, askText, remaining, type Ask, type AskAnswer } from '@/lib/play/engine';
import { ASK_BUDGET } from '@/lib/play/modes';
import { cn } from '@/lib/utils';

const ALPHA = 'abcdefghijklmnopqrstuvwxyz'.split('');
type Kind = Ask['kind'];
const KINDS: { id: Kind; label: string }[] = [
  { id: 'has', label: 'Has letter' },
  { id: 'at', label: 'Letter at' },
  { id: 'before', label: 'Before' },
  { id: 'guess', label: 'Guess' },
];

/**
 * Twenty-One: build a yes/no question, ask, and narrow it down.
 * What's known so far is shown as a five-slot word and a marked alphabet.
 */
export function AsksBoard({
  log,
  names,
  disabled,
  showCount,
  onAsk,
}: {
  log: AskAnswer[];
  names: Record<string, string>;
  disabled: boolean;
  /** Show how many common words still fit (off when a friend picked the word). */
  showCount: boolean;
  onAsk: (a: Ask) => Promise<{ ok: boolean; reason?: string }>;
}) {
  const { playSound, playCue } = useSound();
  const [kind, setKind] = useState<Kind>('has');
  const [letter, setLetter] = useState<string | null>(null);
  const [pos, setPos] = useState(0);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const left = ASK_BUDGET - log.length;
  const known = useMemo(() => {
    const slots: (string | null)[] = [null, null, null, null, null];
    const notAt: Set<string>[] = slots.map(() => new Set());
    const inWord = new Set<string>();
    const out = new Set<string>();
    for (const { ask, yes } of log) {
      if (ask.kind === 'has') (yes ? inWord : out).add(ask.letter);
      if (ask.kind === 'at') {
        if (yes) {
          slots[ask.index] = ask.letter;
          inWord.add(ask.letter);
        } else notAt[ask.index].add(ask.letter);
      }
    }
    return { slots, notAt, inWord, out };
  }, [log]);
  const fits = useMemo(() => (showCount ? remaining(ASK_POOL, log).length : null), [log, showCount]);

  const ask: Ask | null =
    kind === 'has' && letter
      ? { kind, letter }
      : kind === 'at' && letter
        ? { kind, index: pos, letter }
        : kind === 'before' && /^[a-z]{1,8}$/.test(text)
          ? { kind, word: text }
          : kind === 'guess' && /^[a-z]{5}$/.test(text)
            ? { kind, word: text }
            : null;

  const send = async () => {
    if (!ask || busy || disabled) return;
    setBusy(true);
    setNote(null);
    try {
      const r = await onAsk(ask);
      if (!r.ok) {
        playCue({ kind: 'invalid' });
        setNote(r.reason === 'not_word' ? 'That isn’t a word we know. It didn’t count.' : 'Couldn’t ask that.');
      } else {
        playSound('pop_tap');
        setLetter(null);
        setText('');
      }
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Couldn’t ask that.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      {/* Budget */}
      <div className="flex items-center gap-3">
        <p className="numeral text-4xl font-black leading-none">{left}</p>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{left === 1 ? 'question left' : 'questions left'}</p>
          <div className="mt-1 flex gap-[3px]" aria-hidden>
            {Array.from({ length: ASK_BUDGET }, (_, i) => (
              <span key={i} className={cn('h-2.5 flex-1 rounded-[2px] border border-ink/40', i < log.length ? 'bg-ink/15' : 'bg-pink')} />
            ))}
          </div>
        </div>
        {fits !== null && (
          <p className="text-right text-xs text-ink-soft">
            <span className="numeral block text-xl font-bold text-ink">{fits.toLocaleString()}</span>
            words fit
          </p>
        )}
      </div>

      {/* What's known */}
      <div className="flex justify-center gap-1.5" aria-label="Known letters by position">
        {known.slots.map((ch, i) => (
          <span key={i} className="tile w-12 text-2xl" data-state={ch ? 'correct' : undefined} data-filled={ch ? 'true' : undefined}>
            {ch ?? ''}
          </span>
        ))}
      </div>

      {/* Question builder */}
      <div className="sheet p-3">
        <div role="tablist" aria-label="Kind of question" className="grid grid-cols-4 gap-1 rounded-md bg-paper-sunk p-1">
          {KINDS.map((k) => (
            <button
              key={k.id}
              role="tab"
              type="button"
              aria-selected={kind === k.id}
              onClick={() => {
                setKind(k.id);
                setText('');
                playSound('click_pallo');
              }}
              className={cn('h-9 rounded text-[0.82rem] font-bold transition-colors', kind === k.id ? 'bg-ink text-paper' : 'text-ink-soft hover:text-ink')}
            >
              {k.label}
            </button>
          ))}
        </div>

        {kind === 'at' && (
          <div className="mt-3 flex items-center justify-center gap-1.5" role="radiogroup" aria-label="Position">
            {[0, 1, 2, 3, 4].map((i) => (
              <button
                key={i}
                type="button"
                role="radio"
                aria-checked={pos === i}
                onClick={() => setPos(i)}
                className={cn('h-9 w-9 rounded-md border-2 border-ink font-bold', pos === i ? 'bg-cobalt text-on-cobalt' : 'bg-card')}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}

        {(kind === 'has' || kind === 'at') && (
          <div className="mt-3 grid grid-cols-9 gap-1" role="radiogroup" aria-label="Letter">
            {ALPHA.map((l) => {
              const isIn = known.inWord.has(l);
              const isOut = known.out.has(l) || (kind === 'at' && known.notAt[pos].has(l));
              return (
                <button
                  key={l}
                  type="button"
                  role="radio"
                  aria-checked={letter === l}
                  aria-label={`${l.toUpperCase()}${isIn ? ', in the word' : isOut ? ', ruled out' : ''}`}
                  onClick={() => setLetter(l)}
                  className={cn(
                    'key h-9 min-w-0 text-[0.95rem]',
                    letter === l && 'ring-2 ring-pink ring-offset-1'
                  )}
                  data-state={isIn ? 'correct' : isOut ? 'absent' : undefined}
                >
                  {l}
                </button>
              );
            })}
          </div>
        )}

        {(kind === 'before' || kind === 'guess') && (
          <input
            value={text}
            onChange={(e) => setText(e.target.value.toLowerCase().replace(/[^a-z]/g, '').slice(0, kind === 'guess' ? 5 : 8))}
            onKeyDown={(e) => e.key === 'Enter' && void send()}
            placeholder={kind === 'guess' ? 'Five letters' : 'A word or letters, e.g. m'}
            aria-label={kind === 'guess' ? 'Your guess' : 'Compare with'}
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            className="mt-3 h-12 w-full rounded-md border-2 border-ink bg-card px-3 font-display text-xl font-bold uppercase tracking-widest outline-none focus-visible:ring-2 focus-visible:ring-cobalt"
          />
        )}

        <button
          type="button"
          onClick={() => void send()}
          disabled={!ask || busy || disabled}
          className="btn-press mt-3 h-12 w-full bg-pink text-on-pink [--press:3px]"
        >
          <Send className="h-4 w-4" /> {ask ? askText(ask) : 'Pick a question'}
        </button>
        {note && <p className="mt-2 text-center text-sm text-tomato">{note}</p>}
      </div>

      {/* Log */}
      {log.length > 0 && (
        <ol className="space-y-1.5" aria-label="Questions asked">
          {[...log].reverse().map((e, k) => {
            const n = log.length - k;
            return (
              <li key={n} className="flex items-center gap-3 border-b border-ink/15 pb-1.5 animate-press-in">
                <span className="numeral w-6 text-right text-sm text-ink-soft">{n}</span>
                <span className="min-w-0 flex-1 font-semibold">
                  {askText(e.ask)}
                  {e.by && names[e.by] && Object.keys(names).length > 1 && <span className="ml-1.5 text-xs font-normal text-ink-soft">{names[e.by]}</span>}
                </span>
                <span className={cn('stamp text-xs', e.yes ? 'text-kelly' : 'text-tomato')}>{e.yes ? 'Yes' : 'No'}</span>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
