'use client';

import { useState } from 'react';
import { Eye, HelpCircle, Send, Target } from 'lucide-react';

import { PlayerName } from '@/components/profile/player-name';
import { useSound } from '@/components/sound-provider';
import { ASK_BUDGET, GUESS_ANSWERS, OPEN_ANSWER_LABEL, OPEN_ANSWERS, openSolved, type OpenAnswer, type OpenQ } from '@/lib/play/modes';
import { cn } from '@/lib/utils';

const TONE: Record<OpenAnswer, 'yes' | 'no' | 'mid'> = {
  yes: 'yes',
  got: 'yes',
  no: 'no',
  miss: 'no',
  sometimes: 'mid',
  partly: 'mid',
  depends: 'mid',
  unsure: 'mid',
};

const toneClass = (t: 'yes' | 'no' | 'mid') =>
  t === 'yes' ? 'bg-kelly text-on-kelly' : t === 'no' ? 'bg-tomato text-on-tomato' : 'bg-sun text-on-sun';

/**
 * Twenty-One, open round. Both players ask and answer at once:
 * the top card is whatever needs you (their question waiting for an answer),
 * then your own questions, then theirs.
 */
export function OpenAsksBoard({
  me,
  other,
  names,
  qa,
  iWrote,
  finished,
  otherHere,
  onAsk,
  onAnswer,
}: {
  me: string;
  other: string | null;
  names: Record<string, string>;
  qa: Record<string, OpenQ[]>;
  iWrote: string | null;
  finished: boolean;
  otherHere: boolean;
  onAsk: (text: string, guess: boolean) => Promise<string | null>;
  onAnswer: (index: number, answer: OpenAnswer, note: string) => Promise<string | null>;
}) {
  const mine = qa[me] ?? [];
  const theirs = other ? qa[other] ?? [] : [];
  const pendingTheirs = theirs.findIndex((q) => !q.a);
  const waitingMine = mine.some((q) => !q.a);
  const solved = openSolved(mine);
  const them = other ? names[other] ?? 'Your friend' : 'Your friend';

  return (
    <div className="mx-auto w-full max-w-lg space-y-5">
      {pendingTheirs >= 0 && other && (
        <AnswerCard key={pendingTheirs} index={pendingTheirs} q={theirs[pendingTheirs]} from={them} iWrote={iWrote} onAnswer={onAnswer} />
      )}

      <section className="sheet p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold">Your questions</h2>
          <span className="numeral text-sm font-bold text-ink-soft">
            {ASK_BUDGET - mine.length} of {ASK_BUDGET} left
          </span>
        </div>
        <Pips used={mine.length} />

        {finished || solved ? (
          <p className={cn('mt-3 rounded-md border-2 border-ink p-3 font-display text-lg font-bold', solved ? 'bg-kelly text-on-kelly' : 'bg-card')}>
            {solved ? `You got it in ${mine.length}.` : 'You’re out of questions.'} Keep answering {them} until they’re done too.
          </p>
        ) : (
          <Composer waiting={waitingMine} them={them} otherHere={otherHere} disabled={!other} onAsk={onAsk} />
        )}

        <Log entries={mine} empty="Ask anything with a yes or no answer." />
      </section>

      {other && (
        <section className="rounded-md border-2 border-dashed border-ink/40 p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">
              <PlayerName uid={other} name={them} />
              ’s questions
            </h2>
            {iWrote && (
              <span className="inline-flex max-w-[55%] items-center gap-1 truncate rounded-full border-[1.5px] border-ink/40 px-2 py-0.5 text-xs">
                <Eye className="h-3 w-3 shrink-0" /> <span className="truncate">You picked {iWrote}</span>
              </span>
            )}
          </div>
          <Log entries={theirs.filter((q) => q.a)} empty={`Nothing from ${them} yet.`} />
        </section>
      )}
    </div>
  );
}

function Pips({ used }: { used: number }) {
  return (
    <div className="mt-2 flex gap-[3px]" aria-hidden>
      {Array.from({ length: ASK_BUDGET }, (_, i) => (
        <span key={i} className={cn('h-2 flex-1 rounded-full border border-ink/50', i < used ? 'bg-ink' : 'bg-card')} />
      ))}
    </div>
  );
}

function Composer({
  waiting,
  them,
  otherHere,
  disabled,
  onAsk,
}: {
  waiting: boolean;
  them: string;
  otherHere: boolean;
  disabled: boolean;
  onAsk: (text: string, guess: boolean) => Promise<string | null>;
}) {
  const { playSound } = useSound();
  const [text, setText] = useState('');
  const [guess, setGuess] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (waiting) {
    return (
      <p className="mt-3 flex items-center gap-2 rounded-md bg-paper-sunk px-3 py-3 text-sm" aria-live="polite">
        <span className="flex gap-1" aria-hidden>
          {[0, 1, 2].map((i) => (
            <span key={i} className="h-1.5 w-1.5 animate-bounce rounded-full bg-ink" style={{ animationDelay: `${i * 120}ms` }} />
          ))}
        </span>
        Waiting for {them} to answer.{' '}
        <span className="text-ink-soft">{otherHere ? 'They’re here.' : 'They’ll see it when they open the game.'}</span>
      </p>
    );
  }

  const send = async () => {
    const t = text.trim();
    if (t.length < 2 || busy) return;
    setBusy(true);
    setErr(null);
    playSound('pop_tap');
    const e = await onAsk(t, guess);
    setBusy(false);
    if (e) setErr(e);
    else {
      setText('');
      setGuess(false);
    }
  };

  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      <div role="radiogroup" aria-label="Kind" className="grid grid-cols-2 gap-1 rounded-md border-2 border-ink p-1">
        {[
          { g: false, label: 'Question', Icon: HelpCircle },
          { g: true, label: 'Guess', Icon: Target },
        ].map(({ g, label, Icon }) => (
          <button
            key={label}
            type="button"
            role="radio"
            aria-checked={guess === g}
            onClick={() => setGuess(g)}
            className={cn('flex h-9 items-center justify-center gap-1.5 rounded text-sm font-bold', guess === g ? 'bg-ink text-paper' : 'hover:bg-ink/5')}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 140))}
          placeholder={guess ? 'What is it?' : 'Is it alive?'}
          aria-label={guess ? 'Your guess' : 'Your question'}
          disabled={disabled}
          className="h-12 min-w-0 flex-1 rounded-md border-2 border-ink bg-card px-3 text-base"
          enterKeyHint="send"
        />
        <button type="submit" disabled={disabled || busy || text.trim().length < 2} className="btn-press h-12 shrink-0 bg-pink px-4 text-on-pink [--press:3px]">
          <Send className="h-4 w-4" /> {guess ? 'Guess' : 'Ask'}
        </button>
      </div>
      {err && <p className="text-sm text-tomato">{err}</p>}
    </form>
  );
}

function AnswerCard({
  index,
  q,
  from,
  iWrote,
  onAnswer,
}: {
  index: number;
  q: OpenQ;
  from: string;
  iWrote: string | null;
  onAnswer: (index: number, answer: OpenAnswer, note: string) => Promise<string | null>;
}) {
  const { playSound } = useSound();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<OpenAnswer | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const options = q.guess ? GUESS_ANSWERS : OPEN_ANSWERS;

  const answer = async (a: OpenAnswer) => {
    if (busy) return;
    setBusy(a);
    setErr(null);
    playSound('pop_tap');
    const e = await onAnswer(index, a, note);
    if (e) {
      setErr(e);
      setBusy(null);
    }
  };

  return (
    <section className="sheet animate-press-in border-pink p-4 shadow-[5px_5px_0_hsl(var(--pink))]" aria-live="polite">
      <p className="text-sm font-semibold text-ink-soft">
        {from} {q.guess ? 'guesses' : 'asks'}, question {index + 1}
      </p>
      <p className="mt-1 font-display text-2xl font-extrabold leading-snug">{q.q}</p>
      {iWrote && (
        <p className="mt-1 text-sm text-ink-soft">
          You picked <span className="font-bold text-ink">{iWrote}</span>
        </p>
      )}
      <div className={cn('mt-3 grid gap-2', q.guess ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3')}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            disabled={Boolean(busy)}
            onClick={() => void answer(o.id)}
            className={cn('btn-press h-12 text-base [--press:3px]', o.tone === 'mid' ? 'bg-card' : toneClass(o.tone), busy === o.id && 'opacity-70')}
          >
            {o.label}
          </button>
        ))}
      </div>
      {!q.guess && (
        <input
          value={note}
          onChange={(e) => setNote(e.target.value.slice(0, 80))}
          placeholder="Add a note (optional), e.g. only in winter"
          aria-label="Note with your answer"
          className="mt-2 h-10 w-full rounded-md border-[1.5px] border-ink/50 bg-card px-3 text-sm"
        />
      )}
      {err && <p className="mt-2 text-sm text-tomato">{err}</p>}
    </section>
  );
}

function Log({ entries, empty }: { entries: OpenQ[]; empty: string }) {
  if (!entries.length) return <p className="mt-3 text-sm text-ink-soft">{empty}</p>;
  return (
    <ol className="mt-3 space-y-2">
      {entries.map((e, i) => (
        <li key={i} className="flex items-start gap-2.5">
          <span className="numeral mt-0.5 w-5 shrink-0 text-right text-xs font-bold text-ink-soft">{i + 1}</span>
          <div className="min-w-0 flex-1">
            <p className={cn('leading-snug', e.guess && 'font-semibold')}>
              {e.guess && <Target className="mr-1 inline h-3.5 w-3.5 -translate-y-px" aria-label="Guess" />}
              {e.q}
            </p>
            {e.note && <p className="text-sm italic text-ink-soft">“{e.note}”</p>}
          </div>
          {e.a ? (
            <span className={cn('shrink-0 animate-stamp-in rounded border-2 border-ink px-1.5 py-0.5 text-xs font-black', toneClass(TONE[e.a]))}>
              {OPEN_ANSWER_LABEL[e.a]}
            </span>
          ) : (
            <span className="shrink-0 rounded border-[1.5px] border-dashed border-ink/50 px-1.5 py-0.5 text-xs text-ink-soft">Waiting</span>
          )}
        </li>
      ))}
    </ol>
  );
}
