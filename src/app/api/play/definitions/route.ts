import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export interface CluePayload {
  word: string;
  pos: string;
  /** Up to 3 progressively helpful definitions (1st primary, 2nd & 3rd unlocked as you go). */
  defs: string[];
}

const CACHE = new Map<string, CluePayload>();
const MAX_CACHE = 800;

function stripHtml(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Mask the target word (and basic plurals/inflections) inside its own clue. */
function redactWord(text: string, word: string): string {
  const esc = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const stem = word.length >= 4 && word.endsWith('e') ? word.slice(0, -1) : word;
  const stemEsc = stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`\\b(${esc}(?:s|es|ed|ing|er|ly)?|${stemEsc}(?:ing|ed|er))\\b`, 'gi');
  return text.replace(re, '____');
}

function cleanClueText(raw: string, word: string): string | null {
  let s = stripHtml(raw);
  // Drop parenthetical domain/usage tags at the very start if overly long, keep concise.
  s = s.replace(/^\s*\([^)]{0,28}\)\s*/g, '').trim();
  // Drop useless cross-reference stubs like "plural of X", "alternative spelling of X".
  if (/^(?:plural|past tense|past participle|present participle|third-person|alternative (?:form|spelling)|simple past|obsolete form|archaic form|misspelling|abbreviation|initialism) of\b/i.test(s)) {
    return null;
  }
  s = redactWord(s, word);
  // Trim trailing examples or overly long clauses at a clean boundary.
  if (s.length > 125) {
    const cut = s.slice(0, 122);
    const semi = cut.lastIndexOf(';');
    const comma = cut.lastIndexOf(',');
    const space = cut.lastIndexOf(' ');
    const idx = semi > 45 ? semi : comma > 55 ? comma : space > 40 ? space : 120;
    s = `${cut.slice(0, idx).replace(/[,;:\s]+$/, '')}…`;
  }
  if (s.length < 6) return null;
  // Capitalize first letter cleanly.
  return s.charAt(0).toUpperCase() + s.slice(1);
}

async function fetchWithTimeout(url: string, ms = 3500): Promise<Response | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'WordMatesCrossword/1.0 (word game dictionary clues)' },
      next: { revalidate: 86400 },
    });
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

async function lookupWord(word: string): Promise<CluePayload> {
  const hit = CACHE.get(word);
  if (hit) return hit;

  let pos = '';
  const defs: string[] = [];
  const seen = new Set<string>();

  const pushDef = (raw: string, part?: string) => {
    if (defs.length >= 3) return;
    const cleaned = cleanClueText(raw, word);
    if (!cleaned) return;
    const key = cleaned.toLowerCase().slice(0, 42);
    if (seen.has(key)) return;
    seen.add(key);
    if (!pos && part) pos = part.toLowerCase();
    defs.push(cleaned);
  };

  // 1. Datamuse (fast, clean WordNet definitions — great concise crossword clues!)
  const dmRes = await fetchWithTimeout(`https://api.datamuse.com/words?sp=${encodeURIComponent(word)}&md=d&max=3`, 2800);
  if (dmRes?.ok) {
    try {
      const dmJson = (await dmRes.json()) as { word?: string; defs?: string[] }[];
      const exact = dmJson.find((it) => it.word?.toLowerCase() === word && Array.isArray(it.defs));
      if (exact?.defs) {
        const posMap: Record<string, string> = { n: 'noun', v: 'verb', adj: 'adj', adv: 'adv' };
        for (const raw of exact.defs) {
          const [tag, ...rest] = raw.split('\t');
          const text = rest.join(' ').trim() || tag;
          pushDef(text, posMap[tag] ?? '');
        }
      }
    } catch {
      // ignore parse errors
    }
  }

  // 2. Wiktionary REST API (if we still want more definitions up to 3, or Datamuse missed it)
  if (defs.length < 3) {
    const wkRes = await fetchWithTimeout(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word)}`, 3000);
    if (wkRes?.ok) {
      try {
        const wkJson = (await wkRes.json()) as {
          en?: { partOfSpeech?: string; definitions?: { definition?: string }[] }[];
        };
        for (const entry of wkJson.en ?? []) {
          for (const d of entry.definitions ?? []) {
            if (d.definition) pushDef(d.definition, entry.partOfSpeech);
            if (defs.length >= 3) break;
          }
          if (defs.length >= 3) break;
        }
      } catch {
        // ignore parse errors
      }
    }
  }

  // 3. Guaranteed fallback if offline / rate-limited so the puzzle is always playable
  if (defs.length === 0) {
    const vowels = [...word].filter((c) => 'aeiou'.includes(c)).length;
    defs.push(`A ${word.length}-letter English word (${vowels} ${vowels === 1 ? 'vowel' : 'vowels'}).`);
  }

  const payload: CluePayload = { word, pos: pos || 'word', defs };
  if (CACHE.size >= MAX_CACHE) {
    const firstKey = CACHE.keys().next().value;
    if (firstKey) CACHE.delete(firstKey);
  }
  CACHE.set(word, payload);
  return payload;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => ({}))) as { words?: unknown };
    const raw = Array.isArray(body.words) ? body.words : [];
    const words = [
      ...new Set(
        raw
          .map((w) => String(w ?? '').toLowerCase().trim())
          .filter((w) => /^[a-z]{3,8}$/.test(w))
      ),
    ].slice(0, 12);

    const results = await Promise.all(words.map(lookupWord));
    const clues = Object.fromEntries(results.map((r) => [r.word, r]));
    return NextResponse.json({ clues });
  } catch {
    return NextResponse.json({ clues: {} }, { status: 200 });
  }
}
