export type PhraseLang = 'el' | 'es';
export type PhraseLangFilter = 'el' | 'es' | 'both';
export type PhraseTier = 'starter' | 'everyday' | 'fluent';
export type PhraseExerciseKind =
  | 'cloze'
  | 'word_meaning'
  | 'sentence_meaning'
  | 'synonyms'
  | 'translate_type';
export type PhraseFocus = 'all' | PhraseExerciseKind;

export interface PhraseBase {
  id: string;
  lang: PhraseLang;
  tier: PhraseTier;
  kind: PhraseExerciseKind;
  topic: string;
  vocabWord: string;
  vocabMeaning: string;
  phonetic?: string;
  audioText: string;
  note: string;
}

export interface ClozeExercise extends PhraseBase {
  kind: 'cloze';
  /** Must contain exactly one '___'. */
  sentence: string;
  english: string;
  answer: string;
  distractors: [string, string, string];
  hint: string;
}

export interface WordMeaningExercise extends PhraseBase {
  kind: 'word_meaning';
  direction: 'to_en' | 'to_target';
  prompt: string;
  partOfSpeech: string;
  exampleSentence: string;
  exampleEnglish: string;
  answer: string;
  distractors: [string, string, string];
}

export interface WordGloss {
  token: string;
  gloss: string;
}

export interface SentenceMeaningExercise extends PhraseBase {
  kind: 'sentence_meaning';
  style: 'tiles' | 'nuance';
  sentence: string;
  glosses?: WordGloss[];
  answer: string;
  answerTokens?: string[];
  distractorTokens?: string[];
  distractors?: [string, string, string];
}

export interface SynonymPair {
  left: string;
  right: string;
  gloss: string;
  leftPhonetic?: string;
  rightPhonetic?: string;
}

export interface SynonymsExercise extends PhraseBase {
  kind: 'synonyms';
  pairs: [SynonymPair, SynonymPair, SynonymPair, SynonymPair];
}

export interface TranslateTypeExercise extends PhraseBase {
  kind: 'translate_type';
  direction: 'to_target' | 'to_en';
  prompt: string;
  canonical: string;
  accepted: string[];
  acceptedRomanized?: string[];
  hint: string;
}

export type PhraseExercise =
  | ClozeExercise
  | WordMeaningExercise
  | SentenceMeaningExercise
  | SynonymsExercise
  | TranslateTypeExercise;
