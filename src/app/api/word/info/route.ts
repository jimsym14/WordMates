import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export interface WordMeaning {
  partOfSpeech: string;
  definitions: { definition: string; example?: string }[];
}

export interface EtymologyHop {
  language: string;
  term?: string;
}

export interface WordInfoPayload {
  word: string;
  rootWord: string | null;
  phonetic: string;
  meanings: WordMeaning[];
  etymology: {
    summary: string;
    lineage: EtymologyHop[];
    era: string | null;
  } | null;
}

const CACHE = new Map<string, WordInfoPayload>();
const MAX_CACHE = 600;

const KNOWN_LANGUAGES = [
  'Proto-Indo-European',
  'Proto-Balto-Slavic',
  'Proto-Germanic',
  'Proto-West Germanic',
  'Proto-Italic',
  'Proto-Hellenic',
  'Proto-Celtic',
  'Proto-Semitic',
  'Old Church Slavonic',
  'Medieval Latin',
  'Vulgar Latin',
  'Ecclesiastical Latin',
  'Classical Latin',
  'Late Latin',
  'New Latin',
  'Modern Greek',
  'Ancient Greek',
  'Byzantine Greek',
  'Koine Greek',
  'Middle English',
  'Old English',
  'Anglo-Norman',
  'Middle French',
  'Old French',
  'Middle Dutch',
  'Old Norse',
  'Old High German',
  'Middle High German',
  'Low German',
  'Scottish Gaelic',
  'Old Irish',
  'Middle Irish',
  'Old Spanish',
  'Old Italian',
  'Old Portuguese',
  'Egyptian Arabic',
  'Andalusian Arabic',
  'Classical Arabic',
  'Old Persian',
  'Middle Persian',
  'English',
  'French',
  'Latin',
  'Greek',
  'German',
  'Dutch',
  'Spanish',
  'Italian',
  'Portuguese',
  'Arabic',
  'Persian',
  'Sanskrit',
  'Hebrew',
  'Aramaic',
  'Japanese',
  'Chinese',
  'Mandarin',
  'Cantonese',
  'Korean',
  'Turkish',
  'Russian',
  'Polish',
  'Czech',
  'Irish',
  'Welsh',
  'Nahuatl',
  'Quechua',
  'Taino',
  'Malay',
  'Hindi',
  'Urdu',
  'Tamil',
  'Swahili',
  'Yiddish',
  'Norwegian',
  'Swedish',
  'Danish',
  'Icelandic',
  'Finnish',
  'Hungarian',
  'Romanian',
  'Catalan',
  'Occitan',
  'Scots',
];

const LANG_ALTERNATION = KNOWN_LANGUAGES.map((l) => l.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

function setCache(key: string, val: WordInfoPayload) {
  if (CACHE.has(key)) CACHE.delete(key);
  CACHE.set(key, val);
  if (CACHE.size > MAX_CACHE) {
    const oldest = CACHE.keys().next().value;
    if (oldest) CACHE.delete(oldest);
  }
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function cleanTypography(s: string): string {
  return s
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/([(\[“‘])\s+/g, '$1')
    .replace(/\s+([)\]”’])/g, '$1')
    .replace(/,\s*,+/g, ',')
    .trim();
}

function stripHtml(html: string): string {
  return cleanTypography(
    decodeEntities(
      html
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<sup[\s\S]*?<\/sup>/gi, '')
        .replace(/<[^>]+>/g, ' ')
    ).replace(/\[\d+\]/g, '')
  );
}

function extractBaseWord(html: string): string | null {
  const linkMatch = html.match(/class="[^"]*form-of-definition-link[^"]*"[^>]*>([^<]+)</i);
  if (linkMatch?.[1]) {
    const w = stripHtml(linkMatch[1]).toLowerCase();
    if (/^[a-z-]{2,32}$/.test(w)) return w;
  }
  const text = stripHtml(html);
  const m = text.match(
    /^(?:plural|past tense|past participle|present participle|third-person(?: singular(?: simple present)?)?|simple past(?: tense)?|indicative form|alternative (?:form|spelling)|archaic form|inflection) of\s+([a-z-]{2,32})/i
  );
  return m?.[1] ? m[1].toLowerCase() : null;
}

function formatPronunciation(arpabetStr?: string): string {
  if (!arpabetStr) return '';
  const map: Record<string, string> = {
    AA: 'ɑ', AE: 'æ', AH: 'ə', AO: 'ɔ', AW: 'aʊ', AY: 'aɪ',
    B: 'b', CH: 'tʃ', D: 'd', DH: 'ð', EH: 'ɛ', ER: 'ɝ',
    EY: 'eɪ', F: 'f', G: 'ɡ', HH: 'h', IH: 'ɪ', IY: 'i',
    JH: 'dʒ', K: 'k', L: 'l', M: 'm', N: 'n', NG: 'ŋ',
    OW: 'oʊ', OY: 'ɔɪ', P: 'p', R: 'r', S: 's', SH: 'ʃ',
    T: 't', TH: 'θ', UH: 'ʊ', UW: 'u', V: 'v', W: 'w',
    Y: 'j', Z: 'z', ZH: 'ʒ',
  };
  try {
    const out = arpabetStr
      .trim()
      .split(/\s+/)
      .map((p) => {
        const k = p.replace(/[0-9]/g, '');
        return map[k] ?? k.toLowerCase();
      })
      .join('');
    return out ? `/${out}/` : '';
  } catch {
    return '';
  }
}

async function fetchWithTimeout(url: string, ms = 3500): Promise<Response | null> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, {
      signal: ctrl.signal,
      headers: { 'User-Agent': 'WordMates/1.0 (word game dictionary and etymology inspector)' },
      next: { revalidate: 86400 },
    });
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function parseEtymology(rawSummary: string): { summary: string; lineage: EtymologyHop[]; era: string | null } | null {
  const cleaned = rawSummary.replace(/\s+/g, ' ').trim();
  if (cleaned.length < 10) return null;

  // Truncate cleanly at ~480 chars on a sentence boundary.
  let summary = cleaned;
  if (summary.length > 480) {
    const slice = summary.slice(0, 470);
    const dot = slice.lastIndexOf('. ');
    summary = dot > 180 ? slice.slice(0, dot + 1) : `${slice.trim()}…`;
  }

  // Extract era badge when mentioned explicitly.
  let era: string | null = null;
  const centuryMatch = cleaned.match(/\b(\d{1,2}(?:st|nd|rd|th)\s+c(?:entury|\.)?)\b/i);
  if (centuryMatch?.[1]) era = centuryMatch[1].replace(/\s+c\.$/i, ' c.');
  else if (/\bOld English\b/i.test(cleaned)) era = 'Old English';
  else if (/\bMiddle English\b/i.test(cleaned)) era = 'Middle English';
  else if (/\bProto-Indo-European\b/i.test(cleaned)) era = 'PIE root';

  // Extract chronological language-origin chain ("from Middle English X, from Old French Y, from Latin Z").
  const hopRe = new RegExp(`\\b(?:from|via|ultimately from|borrowed from|inherited from)\\s+(${LANG_ALTERNATION})(?:\\s+([^,.;()]{1,36}))?`, 'gi');
  const seen = new Set<string>();
  const reversed: EtymologyHop[] = [];
  let match: RegExpExecArray | null;
  while ((match = hopRe.exec(cleaned)) !== null && reversed.length < 6) {
    const language = KNOWN_LANGUAGES.find((l) => l.toLowerCase() === match![1].toLowerCase()) ?? match[1];
    if (seen.has(language.toLowerCase())) continue;
    seen.add(language.toLowerCase());
    let term: string | undefined = match[2]?.trim();
    if (term) {
      // Strip leading filler words or trailing clauses.
      term = term
        .replace(/^(?:word|term|verb|noun|adjective|root|prefix|suffix)\s+/i, '')
        .replace(/\s+(?:and|or|meaning|from|compare|cognate|lit\.|literally)\b.*$/i, '')
        .replace(/^[“"'‘]+|[”"'’.,;:]+$/g, '')
        .trim();
      if (term.length > 26 || term.length < 2 || /^(?:the|a|an|in|of|to|as)$/i.test(term)) {
        term = undefined;
      }
    }
    reversed.push({ language, ...(term ? { term } : {}) });
  }

  // Flip so oldest ancestor comes first, ending at English.
  const lineage: EtymologyHop[] = reversed.reverse();
  if (lineage.length > 0 && lineage[lineage.length - 1].language !== 'English') {
    lineage.push({ language: 'English' });
  }

  return { summary, lineage, era };
}

function extractEnglishEtymologyFromHtml(html: string): string | null {
  // Remove tables, edit links, navboxes, and references.
  const trimmed = html
    .replace(/<table[\s\S]*?<\/table>/gi, '')
    .replace(/<div[^>]*class="[^"]*(?:mw-empty-elt|thumb|sister-wikipedia|printfooter|reflist|mw-references-wrap)[^"]*"[\s\S]*?<\/div>/gi, '');

  // Grab the first substantial paragraph(s) inside the etymology block.
  const paragraphs = Array.from(trimmed.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi))
    .map((m) => stripHtml(m[1]))
    .filter((p) => p.length > 18 && !/^see also\b/i.test(p));

  if (!paragraphs.length) {
    const plain = stripHtml(trimmed);
    return plain.length > 18 ? plain : null;
  }
  return paragraphs.slice(0, 2).join(' ');
}

async function fetchWiktionaryDef(wordToFetch: string) {
  let currentWord = wordToFetch;
  let wkRes = await fetchWithTimeout(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(currentWord)}`);
  if (!wkRes?.ok) {
    const sumRes = await fetchWithTimeout(`https://en.wiktionary.org/api/rest_v1/page/summary/${encodeURIComponent(currentWord)}`, 2800);
    if (sumRes?.ok) {
      const sumJson = (await sumRes.json().catch(() => null)) as { title?: string } | null;
      if (sumJson?.title && sumJson.title.toLowerCase() !== currentWord.toLowerCase()) {
        currentWord = sumJson.title.toLowerCase();
        wkRes = await fetchWithTimeout(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(currentWord)}`);
      }
    }
  }
  if (!wkRes?.ok) return null;
  const wkJson = (await wkRes.json().catch(() => null)) as {
    en?: { partOfSpeech?: string; definitions?: { definition?: string; examples?: string[] }[] }[];
  } | null;
  if (!wkJson?.en?.length) return null;
  return { word: currentWord, entries: wkJson.en };
}

async function fetchWiktionaryEtymology(wordToFetch: string): Promise<{ summary: string; lineage: EtymologyHop[]; era: string | null } | null> {
  // Primary: mobile-sections API gives clean structured English sections.
  const msRes = await fetchWithTimeout(`https://en.wiktionary.org/api/rest_v1/page/mobile-sections/${encodeURIComponent(wordToFetch)}`, 3500);
  if (msRes?.ok) {
    const msJson = (await msRes.json().catch(() => null)) as {
      remaining?: { sections?: { id?: number; toclevel?: number; line?: string; text?: string }[] };
    } | null;
    const sections = msJson?.remaining?.sections ?? [];
    let inEnglish = false;
    for (const sec of sections) {
      const line = stripHtml(sec.line ?? '').toLowerCase();
      if (sec.toclevel === 1) {
        inEnglish = line === 'english';
        continue;
      }
      if (inEnglish && /^etymology(?:\s+\d+)?$/.test(line) && sec.text) {
        const text = extractEnglishEtymologyFromHtml(sec.text);
        if (text) {
          const parsed = parseEtymology(text);
          if (parsed) return parsed;
        }
      }
    }
  }

  // Fallback: MediaWiki parse API section 1.
  const apiRes = await fetchWithTimeout(
    `https://en.wiktionary.org/w/api.php?action=parse&page=${encodeURIComponent(wordToFetch)}&prop=text&section=1&format=json`,
    3000
  );
  if (apiRes?.ok) {
    const apiJson = (await apiRes.json().catch(() => null)) as { parse?: { text?: { '*'?: string } } } | null;
    const html = apiJson?.parse?.text?.['*'];
    if (html && /etymology/i.test(html)) {
      const text = extractEnglishEtymologyFromHtml(html);
      if (text) return parseEtymology(text);
    }
  }

  return null;
}

export async function GET(request: NextRequest) {
  const raw = request.nextUrl.searchParams.get('word')?.trim().toLowerCase() ?? '';
  if (!/^[a-z-]{2,32}$/.test(raw)) {
    return NextResponse.json({ error: 'Invalid word' }, { status: 400 });
  }

  const cached = CACHE.get(raw);
  if (cached) {
    return NextResponse.json(cached, {
      headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' },
    });
  }

  const [primaryDef, dmRes, directEtym] = await Promise.all([
    fetchWiktionaryDef(raw),
    fetchWithTimeout(`https://api.datamuse.com/words?sp=${encodeURIComponent(raw)}&md=dr&max=3`, 2800),
    fetchWiktionaryEtymology(raw),
  ]);

  let rootWord: string | null = null;
  if (primaryDef) {
    for (const entry of primaryDef.entries) {
      for (const d of entry.definitions ?? []) {
        if (d.definition) {
          const base = extractBaseWord(d.definition);
          if (base && base !== raw) {
            rootWord = base;
            break;
          }
        }
      }
      if (rootWord) break;
    }
  }

  const [secondaryDef, secondaryEtym] = rootWord
    ? await Promise.all([
        fetchWiktionaryDef(rootWord),
        directEtym ? Promise.resolve(null) : fetchWiktionaryEtymology(rootWord),
      ])
    : [null, null];

  const meanings: WordMeaning[] = [];
  const pushEntries = (entries: NonNullable<typeof primaryDef>['entries'], skipFormOf: boolean) => {
    for (const entry of entries) {
      const pos = (entry.partOfSpeech ?? '').toLowerCase();
      const defs = (entry.definitions ?? [])
        .map((d) => ({
          raw: d.definition ?? '',
          definition: stripHtml(d.definition ?? ''),
          example: d.examples?.[0] ? stripHtml(d.examples[0]) : undefined,
        }))
        .filter((d) => d.definition.length > 2 && (!skipFormOf || !extractBaseWord(d.raw)))
        .map(({ definition, example }) => ({ definition, ...(example ? { example } : {}) }));
      if (!defs.length) continue;
      const existing = meanings.find((m) => m.partOfSpeech === pos);
      if (existing) existing.definitions.push(...defs);
      else meanings.push({ partOfSpeech: pos, definitions: defs });
    }
  };

  if (primaryDef) pushEntries(primaryDef.entries, Boolean(secondaryDef));
  if (secondaryDef) pushEntries(secondaryDef.entries, false);

  let phonetic = '';
  if (dmRes?.ok) {
    const dmJson = (await dmRes.json().catch(() => null)) as { word?: string; defs?: string[]; tags?: string[] }[] | null;
    const match = dmJson?.find((it) => it.word?.toLowerCase() === raw);
    if (match?.tags) {
      const pronTag = match.tags.find((t) => t.startsWith('pron:'));
      if (pronTag) phonetic = formatPronunciation(pronTag.slice(5));
    }
    if (!meanings.length && match?.defs?.length) {
      const posMap: Record<string, string> = { n: 'noun', v: 'verb', adj: 'adjective', adv: 'adverb' };
      for (const rawDef of match.defs) {
        const [tag, ...rest] = rawDef.split('\t');
        const pos = posMap[tag] ?? '';
        const text = rest.join(' ').trim() || tag;
        if (!text) continue;
        const existing = meanings.find((m) => m.partOfSpeech === pos);
        if (existing) existing.definitions.push({ definition: text });
        else meanings.push({ partOfSpeech: pos, definitions: [{ definition: text }] });
      }
    }
  }

  for (const m of meanings) {
    const seen = new Set<string>();
    m.definitions = m.definitions
      .filter((d) => {
        const k = d.definition.toLowerCase().trim();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .slice(0, 3);
  }

  const payload: WordInfoPayload = {
    word: primaryDef?.word ?? raw,
    rootWord,
    phonetic,
    meanings: meanings.slice(0, 2),
    etymology: directEtym ?? secondaryEtym ?? null,
  };

  setCache(raw, payload);

  return NextResponse.json(payload, {
    headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' },
  });
}
