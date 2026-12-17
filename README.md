# CSP-Krillion (working title: rarebit)

A daily computer science trivia game for AP CSP. Any right answer scores, and rare answers score more.

## Files

```
public/        everything the website serves
  index.html   the screens
  style.css    colors, fonts, layout
  game.js      the game (prompts list + scoreAnswer are mine to write)
```

## Run it on your computer

Open `public/index.html` in a browser. (The streak needs a real web address, so it may not save when opened as a file.)

## Deploy on Cloudflare Pages

Workers & Pages → Create → Pages → Connect to Git → pick this repo, then:

| Setting | Value |
|---|---|
| Production branch | `main` |
| Framework preset | None |
| Build command | `exit 0` |
| Build output directory | `public` |

Every push to `main` updates the live site.

## Create task to-do

- [ ] Fill in `prompts` with real questions and class-poll percentages
- [ ] Write `scoreAnswer(guess, prompt)`: sequencing, selection, iteration, and use the parameter
- [ ] Test: empty answer, `"  PYTHON "`, aliases (`js`), timer running out, phone keyboard
- [ ] Video: 1 minute or less, captions instead of voice narration
- [ ] Personalized Project Reference screenshots (no comments in the code)

## Acknowledgment

The starter screens, timer, streak and results code were generated with AI (Claude). The prompts list and `scoreAnswer` are my own work.
