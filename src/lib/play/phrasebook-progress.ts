'use client';

import { useEffect, useState } from 'react';

import type { PhraseExercise, PhraseLang, PhraseTier } from './phrasebook-types';
import { phrasebookAudioUrl } from './phrasebook-data';

const PROGRESS_KEY = 'wm:phrasebook-mastery-v1';
const PROGRESS_EVENT = 'wm:phrasebook-progress-change';

export interface WordbookEntry {
  id: string;
  lang: PhraseLang;
  tier: PhraseTier;
  topic: string;
  vocabWord: string;
  vocabMeaning: string;
  phonetic?: string;
  audioUrl: string;
  seen: number;
  correct: number;
  mastery: 0 | 1 | 2 | 3;
  lastSeenAt: number;
}

export interface PhrasebookProgressState {
  words: Record<string, WordbookEntry>;
  streakDays: number;
  lastPracticeDate: string | null;
  lessonsCompleted: number;
}

const EMPTY_PROGRESS: PhrasebookProgressState = {
  words: {},
  streakDays: 0,
  lastPracticeDate: null,
  lessonsCompleted: 0,
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayIso(): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function readPhrasebookProgress(): PhrasebookProgressState {
  if (typeof window === 'undefined') return EMPTY_PROGRESS;
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return EMPTY_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<PhrasebookProgressState>;
    return {
      words: parsed.words && typeof parsed.words === 'object' ? parsed.words : {},
      streakDays: typeof parsed.streakDays === 'number' ? parsed.streakDays : 0,
      lastPracticeDate: typeof parsed.lastPracticeDate === 'string' ? parsed.lastPracticeDate : null,
      lessonsCompleted: typeof parsed.lessonsCompleted === 'number' ? parsed.lessonsCompleted : 0,
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

function writeProgress(next: PhrasebookProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(PROGRESS_EVENT));
  } catch {
    /* storage blocked */
  }
}

export function recordPhrasebookResult(exercise: PhraseExercise, correct: boolean): void {
  if (typeof window === 'undefined') return;
  const state = readPhrasebookProgress();
  const prev = state.words[exercise.id];
  const seen = (prev?.seen ?? 0) + 1;
  const right = (prev?.correct ?? 0) + (correct ? 1 : 0);
  const prevMastery = prev?.mastery ?? 0;
  const nextMastery = (
    correct ? Math.min(3, prevMastery + 1) : Math.max(0, prevMastery - 1)
  ) as 0 | 1 | 2 | 3;

  const today = todayIso();
  let streakDays = state.streakDays;
  if (state.lastPracticeDate !== today) {
    streakDays = state.lastPracticeDate === yesterdayIso() ? Math.max(1, streakDays + 1) : 1;
  }

  state.words[exercise.id] = {
    id: exercise.id,
    lang: exercise.lang,
    tier: exercise.tier,
    topic: exercise.topic,
    vocabWord: exercise.vocabWord,
    vocabMeaning: exercise.vocabMeaning,
    ...(exercise.phonetic ? { phonetic: exercise.phonetic } : {}),
    audioUrl: phrasebookAudioUrl(exercise.id),
    seen,
    correct: right,
    mastery: nextMastery,
    lastSeenAt: Date.now(),
  };
  state.streakDays = streakDays;
  state.lastPracticeDate = today;
  writeProgress(state);
}

export function recordPhrasebookLessonDone(): void {
  if (typeof window === 'undefined') return;
  const state = readPhrasebookProgress();
  const today = todayIso();
  if (state.lastPracticeDate !== today) {
    state.streakDays = state.lastPracticeDate === yesterdayIso() ? Math.max(1, state.streakDays + 1) : 1;
    state.lastPracticeDate = today;
  }
  state.lessonsCompleted += 1;
  writeProgress(state);
}

export function usePhrasebookProgress(): PhrasebookProgressState {
  const [state, setState] = useState<PhrasebookProgressState>(EMPTY_PROGRESS);

  useEffect(() => {
    const sync = () => setState(readPhrasebookProgress());
    const raf = window.requestAnimationFrame(sync);
    window.addEventListener(PROGRESS_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener(PROGRESS_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  return state;
}
