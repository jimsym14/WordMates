'use client';

import React, { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';
import { Compass, Loader2 } from 'lucide-react';
import { WordInfoTabs } from '@/components/play/word-inspector-modal';

interface DictionaryDefinitionProps {
    word: string;
    isWinState: boolean;
}

interface DictionaryDef {
    definition: string;
    example?: string;
}

interface Meaning {
    partOfSpeech: string;
    definitions: DictionaryDef[];
}

interface Phonetic {
    text?: string;
    audio?: string;
}

interface DictionaryResponse {
    word: string;
    phonetic?: string;
    phonetics?: Phonetic[];
    meanings: Meaning[];
}

const stripHtml = (html: string) => {
    if (typeof window === 'undefined') return html;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.body.textContent || "";
};

/**
 * Detects if a definition is just a pointer to another word 
 * (e.g. "plural of swot"). Returns the base word if found.
 */
const extractBaseWord = (html: string): string | null => {
    if (typeof window === 'undefined') return null;
    const doc = new DOMParser().parseFromString(html, 'text/html');
    
    // Wiktionary specific class for "Form of" links
    const link = doc.querySelector('.form-of-definition-link');
    if (link && link.textContent) {
        return link.textContent.trim();
    }
    
    // Heuristic fallback for plain text / definition-only blobs
    const text = doc.body.textContent || "";
    const formOfMatch = text.match(/^(?:plural|past tense|past participle|present participle|third-person|indicative form|alternative form|plural|archaic form) of\s+([a-z-]+)/i);
    if (formOfMatch) {
        return formOfMatch[1];
    }
    
    return null;
};

const formatPronunciation = (arpabetStr?: string) => {
    if (!arpabetStr) return '';
    const map: Record<string, string> = {
        'AA': 'ɑ', 'AE': 'æ', 'AH': 'ə', 'AO': 'ɔ', 'AW': 'aʊ', 'AY': 'aɪ',
        'B': 'b', 'CH': 'tʃ', 'D': 'd', 'DH': 'ð', 'EH': 'ɛ', 'ER': 'ɝ',
        'EY': 'eɪ', 'F': 'f', 'G': 'ɡ', 'HH': 'h', 'IH': 'ɪ', 'IY': 'i',
        'JH': 'dʒ', 'K': 'k', 'L': 'l', 'M': 'm', 'N': 'n', 'NG': 'ŋ',
        'OW': 'oʊ', 'OY': 'ɔɪ', 'P': 'p', 'R': 'r', 'S': 's', 'SH': 'ʃ',
        'T': 't', 'TH': 'θ', 'UH': 'ʊ', 'UW': 'u', 'V': 'v', 'W': 'w',
        'Y': 'j', 'Z': 'z', 'ZH': 'ʒ'
    };
    try {
        const parts = arpabetStr.trim().split(' ');
        let result = '';
        for (const p of parts) {
            const stripped = p.replace(/[0-9]/g, '');
            result += map[stripped] || stripped.toLowerCase();
        }
        return `/${result}/`;
    } catch {
        return '';
    }
};

export function DictionaryDefinition({ word, isWinState }: DictionaryDefinitionProps) {
    const [data, setData] = useState<DictionaryResponse | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [showEtymology, setShowEtymology] = useState(false);

    useEffect(() => {
        setShowEtymology(false);
    }, [word]);
    

    useEffect(() => {
        let mounted = true;

        async function fetchWiktionary(wordToFetch: string) {
            try {
                let currentWord = wordToFetch;
                let wkRes = await fetch(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(currentWord)}`);
                
                if (!wkRes.ok) {
                    const sumRes = await fetch(`https://en.wiktionary.org/api/rest_v1/page/summary/${encodeURIComponent(currentWord)}`);
                    if (sumRes.ok) {
                        const sumJson = await sumRes.json();
                        if (sumJson.title && sumJson.title.toLowerCase() !== currentWord.toLowerCase()) {
                            currentWord = sumJson.title;
                            wkRes = await fetch(`https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(currentWord)}`);
                        }
                    }
                }

                if (wkRes.ok) {
                    const wkJson = await wkRes.json();
                    return { word: currentWord, entries: wkJson.en || [] };
                }
            } catch (err) {
                console.error('Wiktionary fetch error', err);
            }
            return null;
        }

        async function fetchAggregatedDef() {
            setLoading(true);
            setError(false);

            try {
                // 1. Fetch Primary Word
                const primary = await fetchWiktionary(word);
                if (!mounted) return;

                if (!primary || primary.entries.length === 0) {
                    // Fallback to Datamuse if Wiktionary completely fails
                    const dmRes = await fetch(`https://api.datamuse.com/words?sp=${encodeURIComponent(word)}&md=dr`);
                    if (dmRes.ok) {
                        const dmJson = await dmRes.json();
                        const match = dmJson.find((item: any) => item.word.toLowerCase() === word.toLowerCase() && item.defs);
                        if (match && match.defs && match.defs.length > 0 && mounted) {
                            const mappedMeanings: Meaning[] = match.defs.map((defStr: string) => {
                                const parts = defStr.split('\t');
                                let pos = parts.length > 1 ? parts[0] : '';
                                if (pos === 'n') pos = 'noun';
                                else if (pos === 'v') pos = 'verb';
                                else if (pos === 'adj') pos = 'adjective';
                                else if (pos === 'adv') pos = 'adverb';
                                return { partOfSpeech: pos, definitions: [{ definition: parts.length > 1 ? parts[1] : defStr }] };
                            });
                            setData({ word: match.word, meanings: mappedMeanings });
                            setLoading(false);
                            return;
                        }
                    }
                    setError(true);
                    setLoading(false);
                    return;
                }

                // 2. Scan for "Form of" to find base word
                let baseWord: string | null = null;
                for (const entry of primary.entries) {
                    for (const def of entry.definitions) {
                        baseWord = extractBaseWord(def.definition);
                        if (baseWord) break;
                    }
                    if (baseWord) break;
                }

                // 3. Fetch Base Word if found and distinct
                let secondary: { word: string, entries: any[] } | null = null;
                if (baseWord && baseWord.toLowerCase() !== primary.word.toLowerCase()) {
                    secondary = await fetchWiktionary(baseWord);
                }
                if (!mounted) return;

                // 4. Merge Meanings
                const allMeanings: Meaning[] = [];
                
                // Helper to map Wiktionary entries to our internal Meaning type
                const mapEntries = (entries: any[]) => entries.map((entry: any) => ({
                    partOfSpeech: entry.partOfSpeech.toLowerCase(),
                    definitions: entry.definitions.map((def: any) => ({
                        definition: stripHtml(def.definition),
                        example: def.examples?.[0] ? stripHtml(def.examples[0]) : undefined
                    }))
                }));

                const primaryMeanings = mapEntries(primary.entries);
                const secondaryMeanings = secondary ? mapEntries(secondary.entries) : [];

                // Filter out "Form of" boilerplate from primary if we have secondary meanings
                const filteredPrimary = primaryMeanings.map(m => ({
                    ...m,
                    definitions: m.definitions.filter((d: { definition: string }) => !extractBaseWord(d.definition) || !secondary)
                })).filter(m => m.definitions.length > 0);

                // Combine them
                // Prioritize primary substantive meanings first, then secondary base meanings
                allMeanings.push(...filteredPrimary);
                allMeanings.push(...secondaryMeanings);

                // Dedup by Part of Speech if they match exactly (merge definition lists)
                const mergedMeanings: Meaning[] = [];
                allMeanings.forEach(m => {
                    const existing = mergedMeanings.find(em => em.partOfSpeech === m.partOfSpeech);
                    if (existing) {
                        existing.definitions.push(...m.definitions);
                    } else {
                        mergedMeanings.push(m);
                    }
                });

                // Final cleanup: Limit to top N definitions and unique definitions
                mergedMeanings.forEach(m => {
                    const seen = new Set();
                    m.definitions = m.definitions.filter(d => {
                        const key = d.definition.toLowerCase().trim();
                        if (seen.has(key)) return false;
                        seen.add(key);
                        return true;
                    }).slice(0, 3); // Max 3 per part of speech
                });

                setData({
                    word: primary.word,
                    meanings: mergedMeanings.slice(0, 2) // Max 2 parts of speech to save space
                });

                // 5. Fetch Phonetics (use the simpler word for better results)
                const phoneticWord = secondary?.word || primary.word;
                const dmRes = await fetch(`https://api.datamuse.com/words?sp=${encodeURIComponent(phoneticWord)}&md=r`);
                if (dmRes.ok && mounted) {
                    const dmJson = await dmRes.json();
                    const match = dmJson.find((item: any) => item.word.toLowerCase() === phoneticWord.toLowerCase() && item.tags);
                    if (match) {
                        const pronTag = match.tags.find((t: string) => t.startsWith('pron:'));
                        const parsedPhonetic = pronTag ? formatPronunciation(pronTag.slice(5)) : '';
                        setData(prev => prev ? { ...prev, phonetic: parsedPhonetic } : null);
                    }
                }

                setLoading(false);
            } catch (err) {
                console.error('Fetch error', err);
                if (mounted) {
                    setError(true);
                    setLoading(false);
                }
            }
        }

        fetchAggregatedDef();

        return () => { mounted = false; };
    }, [word]);

    // Theme logic for the dictionary
    // Win = Green hues, Lose = Red hues
    // Palomichi light = #FEEAF0 / #7F1D3C
    // Palomichi dark = #F598B8 / #3E0A1E
    // Normal light = #f4ebd0 / #2b1409
    // Normal dark = #e0d6b9 / black
    
    if (loading) {
        return (
            <div className="flex min-h-[88px] items-center justify-center gap-2 text-ink-soft">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="font-display text-sm italic">Consulting the dictionary…</span>
            </div>
        );
    }

    if (error || !data) {
        return (
            <p className="text-center font-display text-sm italic text-ink-soft">
                No dictionary entry on file for “{word}”.
            </p>
        );
    }

    const { phonetic, phonetics, meanings } = data;
    const displayPhonetic = phonetic || phonetics?.find((p) => p.text)?.text || '';
    const primaryMeaning = meanings[0];
    const definitionsToShow = primaryMeaning?.definitions.slice(0, 2) || [];

    return (
        <div className="select-text text-left">
            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                <h4 className={cn('font-display text-2xl font-extrabold lowercase leading-none', isWinState ? 'text-kelly' : 'text-tomato')}>{word}</h4>
                {displayPhonetic && <span className="text-sm text-ink-soft">{displayPhonetic}</span>}
                {primaryMeaning && !showEtymology && <span className="ml-auto font-display text-sm italic text-ink-soft">{primaryMeaning.partOfSpeech}</span>}
                <button
                    type="button"
                    onClick={() => setShowEtymology((s) => !s)}
                    className={cn(
                        'inline-flex h-6 items-center gap-1 rounded-full border-[1.5px] border-ink px-2 text-[0.65rem] font-extrabold transition-colors',
                        !primaryMeaning || showEtymology ? 'ml-auto' : '',
                        showEtymology ? 'bg-pink text-on-pink' : 'bg-card text-ink hover:bg-sun/35'
                    )}
                >
                    <Compass className="h-3 w-3" />
                    {showEtymology ? 'Definition' : 'Etymology'}
                </button>
            </div>
            {showEtymology ? (
                <div className="mt-2">
                    <WordInfoTabs word={word} initialTab="etym" compact />
                </div>
            ) : (
                <ol className="mt-2 space-y-2">
                    {definitionsToShow.map((def, idx) => (
                        <li key={idx} className="flex gap-2">
                            <span className="numeral shrink-0 font-bold">{idx + 1}.</span>
                            <div>
                                <p className="font-display text-[0.98rem] leading-snug">{def.definition}</p>
                                {def.example && <p className="mt-0.5 font-display text-sm italic text-ink-soft">“{def.example}”</p>}
                            </div>
                        </li>
                    ))}
                </ol>
            )}
        </div>
    );
}
