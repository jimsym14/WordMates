import { GREEK_EXERCISES } from './phrasebook-greek';
import { SPANISH_EXERCISES } from './phrasebook-spanish';
import type { PhraseExercise } from './phrasebook-types';

export * from './phrasebook-types';

export const PHRASEBOOK_EXERCISES: PhraseExercise[] = [
  ...GREEK_EXERCISES,
  ...SPANISH_EXERCISES,
];

export const PHRASEBOOK_BY_ID = new Map<string, PhraseExercise>(
  PHRASEBOOK_EXERCISES.map((ex) => [ex.id, ex])
);

export function phrasebookAudioUrl(id: string): string {
  return `/audio/phrasebook/${id}.mp3`;
}
