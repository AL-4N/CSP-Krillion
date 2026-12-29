<div align="center">

<a href="https://rarebit.alan-ht-wang.workers.dev/"><img src="docs/home.png" alt="rarebit's home screen: a pixel-art city at night, built out of computers. On a rooftop, a hooded rabbit works at five glowing screens. Python scores 14 points and Haskell scores 97." width="100%"></a>

# rarebit

**A daily computer science trivia game for AP CSP.**<br>
Every right answer scores. The fewer people who say it, the more it's worth.

### [▶ Play it now](https://rarebit.alan-ht-wang.workers.dev/)

</div>

## See it in action

<img src="docs/gameplay.gif" alt="A round being played: a wrong answer bounces back, a rare answer flips over a gold chip, and the view climbs from the city to the moon." width="100%">

## How it plays

Five prompts a day, one from each AP CSP Big Idea, 20 seconds each. Every Big Idea has its own animated scene.

| Answer the prompt | See how rare it was |
| :---: | :---: |
| <img src="docs/prompt.png" alt="The prompt “Name an HTML tag” in a terminal window, next to a pixel-art workbench. The guess “sandwich” was rejected."> | <img src="docs/reveal.png" alt="Dreamcast scores 98 points as a gold Legendary chip plugged into a circuit board, with a study note beside it."> |

### Rarer answers score more

<img src="docs/chips.png" alt="Four computer chips for the same question: Python, Common, 14 points. C, Uncommon, 69. Rust, Rare, 89. Haskell, Legendary, 97." width="100%">

All four are right answers to "Name a programming language". Points depend on how many players we *estimate* would say it.

### Finish the round

<img src="docs/results.png" alt="A finished round: 366 out of 500. The rabbit sits at five screens, one for each answer, above five chips." width="100%">

### It works on phones too

| Home | Prompt | Reveal |
| :---: | :---: | :---: |
| <img src="docs/phone-home.png" alt="The home screen on a phone" width="250"> | <img src="docs/phone-prompt.png" alt="A Data prompt on a phone" width="250"> | <img src="docs/phone-reveal.png" alt="Altair 8800 scoring 89 points as a blue Rare chip on a phone" width="250"> |

## Features

- **Daily round:** the same five prompts for everyone that day. Your first try is the one that counts, and refreshing picks up where you left off.
- **Replay:** play today's five again as often as you like, just for fun. Your score, streak and averages stay the same.
- **Practice:** a mix of all five Big Ideas, or five prompts from just one. It counts toward your Big Idea averages, not your streak.
- **Study notes:** every answer comes with a short fact from the course and the full answer list, grouped by rarity.
- **Challenge links:** after a practice round, copy a link that gives a friend the same five prompts and your score to beat.
- **Wrong answers bounce back:** if it isn't on the list, try again until time runs out, or skip.
- **Autocorrect:** "JS" counts as JavaScript, and so does "javscript". Very short answers must be exact, and a word that is a right answer to another prompt is never treated as a typo ("Meta" is not "fixed" to "MEGA").
- **Stats, streaks and score history** are saved in the player's own browser.

## The look

A hacker rabbit's rooftop at night, in pixel art. The colors are midnight blue and one bright green, with gold saved for the rarest answers. The rarer your answer, the higher the view climbs: rooftops, clouds, satellites, then the moon.

<img src="docs/scenes.gif" alt="The five Big Idea scenes: a workbench with code on a screen, tape drives, a maze being solved, an aisle of servers, and a spinning Earth." width="100%">

| Big Idea | Its scene |
| --- | --- |
| 1. Creative Development | A workbench where a program is being typed |
| 2. Data | A wall of spinning tape drives |
| 3. Algorithms and Programming | A maze, really solved with a breadth-first search |
| 4. Computer Systems and Networks | A walk down an aisle of servers |
| 5. Impact of Computing | The Earth at night, with messages crossing it |

The game itself uses no image files. All the art is drawn by code in `art.js` and `scene.js`. On the results screen, each of the rabbit's five monitors shows how rare one of your answers was. People who turn on "reduce motion" get a still version.

## Run it yourself

It's plain HTML, CSS and JavaScript, with nothing to install or build. Download the repo and open `public/index.html`.

## Files

```
public/        everything the website serves
  index.html   the screens and dialogs
  style.css    colors, type, layout
  prompts.js   the question bank (69 prompts, ~3,700 answers)
  art.js       the pictures: the rabbit, its hideout, the Big Idea scenes (looks only)
  scene.js     the city behind the game (looks only)
  game.js      matching, scoring, rounds, stats, sound
  og.png       the picture shown when the site is shared
docs/          the pictures in this README (not part of the website)
```

## Adding a prompt

Add an entry to the **end** of `PROMPTS` in `public/prompts.js`. Saved rounds and challenge links remember prompts by position, so don't reorder or delete old ones.

```js
{
  text: "Name a sorting algorithm",
  topic: "algorithms",                    // create, data, algorithms, systems or impact
  note: "Binary search only works on sorted data.",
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
- Shorter procedure to explain: `dailyPrompts(day)`, which uses MOD to deal one prompt per Big Idea
- Input: the typed answer. Output: the reveal and results screens.
- Check the current College Board handout before submitting.

## Acknowledgment

The code and question bank were written with AI (Claude). Cite this if you submit the project, and make sure you can explain `scoreAnswer` and the list code yourself.
