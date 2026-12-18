# ten little words

A small word game made of letter beads. Ten five-letter words, six tries each:

- a **pink heart** bead means the letter is in the word, in that exact spot
- a **honey** bead means the letter is in the word, but somewhere else
- a **clear** bead means the letter isn't in the word

When all ten are found, they're strung into bracelets on the last screen.

Live at **https://chiraggoyal07.github.io/ten-little-words/**

## changing the words, clues or notes

Everything personal is in [`js/config.js`](js/config.js). Edit it on github.com
(open the file → ✏️ → *Commit changes*) and the site updates in about a minute.

- every word must be exactly 5 letters
- changing the list of words starts progress over on every phone
- `whatsappNumber` makes "send it to me" open a WhatsApp chat directly

## good to know

- progress is saved on each phone separately, so testing on yours doesn't affect hers
- add `?reset` to the link to clear progress on that device
- a guess that isn't in the dictionary is still accepted if Enter is pressed twice,
  so names and nicknames always work
- plain HTML/CSS/JS, no build step; hosted with GitHub Pages from the `main` branch

Word list for checking guesses: the public-domain ENABLE word list (5-letter words only).
Fonts: Fraunces, DM Sans, DM Mono and Kalam from Google Fonts.
