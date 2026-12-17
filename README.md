# CSP-Krillion (working title: rarebit)

A daily computer science trivia game for AP CSP. Every right answer scores, and the rarer it is, the more it's worth.

Live: https://csp-krillion.alan-ht-wang.workers.dev/

## How it plays

- **Daily round:** 5 prompts, 20 seconds each, the same for everyone that day. One try per day.
- **Practice round:** 5 random prompts, as many times as you like. Doesn't count toward stats.
- **Scoring:** points depend on how many players give that answer (`pointsFor` in `game.js`). Python ≈ 14, Haskell ≈ 97.
- **Wrong answers bounce back:** if it isn't on the list, try again until time runs out.
- **Autocorrect:** ignores case, spaces and punctuation, accepts other spellings ("JS" → JavaScript) and fixes typos ("javscript" → JavaScript). Short answers must be exact.
- **Stats and streaks** are saved in the player's own browser.

## Files

```
public/        everything the website serves
  index.html   the screens and dialogs
  style.css    colors, type, layout
  prompts.js   the question bank (39 prompts, ~1,100 answers)
  game.js      matching, scoring, rounds, stats, sound
```

## Adding a prompt

Add an entry to `PROMPTS` in `public/prompts.js`:

```js
{
  text: "Name a sorting algorithm",
  ignore: ["sort"],                       // optional: words that don't matter
  answers: [
    ["Bubble sort", 30],                  // [name, percent of players]
    ["Quicksort", 15, "quick sort, quick"], // other spellings, comma separated
  ],
},
```

Add `exact: true` for prompts with very short answers (like file extensions) so typo fixing doesn't guess wrong.

The percentages are rough estimates for now. Replace them with class-poll results or real player counts.

## Deploying

The repo is connected to Cloudflare. Every push to `main` updates the live site.

## AP CSP Create task notes

- Procedure with a parameter: `scoreAnswer(guess, prompt)` (sequencing, selection, iteration over `prompt.answers`)
- List: `PROMPTS` / `prompt.answers`
- Input: the typed answer. Output: the reveal and results screens.
- Check the current College Board handout before submitting.

## Acknowledgment

The code and question bank were written with AI (Claude). Cite this if you submit the project, and make sure you can explain `scoreAnswer` and the list code yourself.
