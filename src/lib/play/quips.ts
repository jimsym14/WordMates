'use client';

import { useMemo } from 'react';

/** One short line of attitude per mode. A new one is drawn each time a popup opens. */
const QUIPS = {
  solo: ['You vs. yourself.', 'No witnesses.', 'Lonely, but unbeaten.'],
  versus: ['Friendship ends here.', 'Smack talk encouraged.', 'One of you will cry.'],
  coop: ['Awwwww.', 'Two brains, one word.', 'Hold hands, guess words.'],
  ranked: ['Now it counts.', 'Your rating is watching.', 'No excuses.'],
  speed: ['Think later.', 'Panic productively.', 'Tick tock, bestie.'],
  rack: ['Six letters, zero chill.', 'Anagram goblin hours.'],
  trail: ['Wiggle that finger.', 'Connect the dots, smartly.'],
  splice: ['Some assembly required.', 'Scalpel, please.'],
  asks: ['Be nosy.', 'Interrogate politely.'],
  crossword: ['Across, down, repeat.', 'Sunday brain on a Tuesday.', 'Endless little grids.'],
  'crossword-clues': ['Real definitions, extra hints on tap', 'Like the Sunday paper, minus the ink stains'],
  'crossword-cipher': ['No clues, just numbers', 'Pure pattern detective work'],
  imposter: ['Blend in. Don’t blink.', 'Someone here is faking it.', 'Trust issues, now a party game.'],
  taboo: ['Five words you can’t touch.', 'Talk fast, don’t slip.', 'Say it without saying it.'],
  flags: ['Name that banner.', 'No cheating with a globe.', 'Chad or Romania? Choose wisely.'],
  outline: ['Name that border.', 'Follow the compass.', 'Cartography, but competitive.'],
  quiz: ['Hot off the press.', 'No dusty textbook trivia.', 'Double down on the final edition.'],
  bomb: ['The slug is sizzling.', 'Type fast or lose a heart.', 'Don’t get caught holding hot metal.'],
  connections: ['Four beats, sixteen leads.', 'Watch out for red herrings.', 'Untangle the front page.'],
  wavelength: ['Read the room.', 'Same wavelength, zero words wasted.', 'Tune the needle, trust your gut.'],
  spymaster: ['One clue, three leads.', 'Do not touch the Retraction.', 'Trust your Chief. Mostly.'],
  atlas: ['Zero borders. All instinct.', 'Hit the capital for ★ +150.', 'Spin it like a cartoon villain.'],
  etymology: ['Goat + song = tragedy.', 'Every word has a plot twist.', 'Catch the false cousin.'],
  language: ['Spot the letters, not the flags.', '36 languages, zero cheating.', 'Cyrillic or Greek? Look closer.'],
  phrasebook: ['Καλημέρα & ¡hola!, no flashcards.', 'Five ways to make words stick.', 'Greek & Spanish, fresh off the press.'],
  greek: ['Καλημέρα, no boring flashcards.', 'From γεια σου to φιλότιμο.', 'Greek words, fresh off the press.'],
  spanish: ['¡Hola!, no boring flashcards.', 'From buenos días to sobremesa.', 'Spanish words, fresh off the press.'],
  wordsearch: ['Straight from the newsstand rack.', 'Highlighter ready.', 'Classic Sopa de Letras vibes.'],
  'style-solo': ['You vs. yourself', 'Me time', 'No witnesses'],
  'style-bot': ['Beat the clanker', 'Humble a toaster', 'Bully the robot'],
  'style-pvp': ['Prove you’re smarter', 'Ruin a friendship', 'For bragging rights'],
  'style-coop': ['Awwwww', 'Shared custody', 'Cute. Useful?'],
  'style-party': ['Pull up a chair', 'Trust nobody'],
  'asks-letters': ['Poke the alphabet', 'Letter by letter'],
  'asks-open': ['Ask weird stuff', 'Is it a goose?'],
} as const;

export type QuipId = keyof typeof QUIPS;

/** Stable while `seed` is; pass something that changes when the popup reopens. */
export function pickQuip(id: QuipId, seed: number) {
  const pool = QUIPS[id];
  return pool[Math.floor(seed * pool.length) % pool.length];
}

export function useQuipSeed(open: unknown) {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => Math.random(), [open]);
}
