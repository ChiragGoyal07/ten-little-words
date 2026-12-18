/* ten little words: everything personal lives in this file.
   change a word, clue or note here and the game follows.
   every word must be exactly 5 letters. changing the words starts her progress over. */

export const config = {
  name: 'janhavi',
  signedBy: 'your dudu',

  // "send it to me" on the last screen. put your number here (country code + number,
  // digits only, e.g. '919812345678') to open your whatsapp chat directly.
  // leave it empty and her phone's share sheet opens instead.
  whatsappNumber: '',

  // the ten words, in order. clue = shown only if she taps "need a clue?".
  // note = the little line after she finds it. photo = optional picture on that card.
  words: [
    { word: 'jaanu', clue: 'what i call you. one of many.', note: 'it’s you. it’s always you.' },
    { word: 'loves', clue: 'a verb. the best one.', note: 'present tense. permanent.' },
    { word: 'large', clue: 'not small. not medium either.', note: 'large… what? keep going.' },
    { word: 'bunty', clue: 'big. beloved. apparently more than me.', note: 'bunty rocks. we all know.' },
    { word: 'chiro', clue: 'rhymes with hero. coincidence? no.', note: 'chiro has entered the chat.' },
    { word: 'bubly', clue: 'bubbly, minus one b.', note: 'fizzy. like you.' },
    { word: 'potty', clue: 'rhymes with hottie.', note: 'i said what i said.' },
    { word: 'audio', clue: 'four vowels walk into a word.', note: 'the classic opener. respect.' },
    { word: 'cutie', clue: 'check the mirror.', note: 'case closed.' },
    { word: 'beach', clue: 'varkala has a good one.', note: 'see you on the sand.', photo: 'assets/bubu-dudu-beach.jpg' },
  ],

  lines: {
    // title on the card after she finds a word, by number of tries (1 to 6)
    solved: [
      'first try?! who told you.',
      'two tries. show-off.',
      'three. very smart girl.',
      'four. solid work.',
      'five. we got there.',
      'six. phew. close one.',
    ],
    missed: 'this one got away.',
    short: 'five letters, bub.',
    repeat: 'you tried that one already.',
    unknown: 'don’t know that one. ours? press enter again.',
    locked: 'no skipping ahead, bubblegum.',
  },

  // the last screen
  finale: ['ten little words.', 'the usual three still apply.'],
};
