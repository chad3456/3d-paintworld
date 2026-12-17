# Breaking Bakwaas

A comedy quiz show built on India's weirdest **real** news headlines. You play against a fictional panel of three comics (Pinky Aunty, Startup Sid and Tauji) and a wisecracking host.

The game has five rounds:

1. **Sach Ya Bakwaas?** Real headline or made up?
2. **Sahi Kaun? Galat Kaun?** Four-option roasts of netas, filmstars, billionaires and world news. Some ask which option really happened, others which one we made up.
3. **Khabar Poori Karo:** fill in the missing word.
4. **Kahaan Pe Hua?** Guess the state.
5. **Rapid Fire:** 40 seconds of real or made up.

Every real story links to the news report it came from. Made-up headlines are always stamped **BAKWAAS** when revealed.

## Running it

```bash
npm install
npm run dev
```

`npm run build` writes the static site to `dist/`. Vercel builds and deploys it on every push.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | The page shell: top bar, stage, ticker |
| `src/game.js` | Rounds, scoring, lifelines, panel behaviour, sounds, results |
| `src/stories.js` | The real stories and their sources, the made-up headlines, and the panel's lines |
| `src/roasts.js` | The multiple-choice celebrity and world-news roasts, with sources |
| `src/quiz.css` | The studio look |

To add a story, add an entry to `STORIES` in `src/stories.js` with these fields:

- headline
- fill-in-the-blank text, with the right answer first
- state
- year
- fact
- host joke
- source link

To add a roast, add an entry to `ROASTS` in `src/roasts.js`. For `type: 'true'`, put the one real fact first and three jokes after it. For `type: 'false'`, put the made-up option first and three real facts after it. Every real fact needs a link in `src`. Keep the jokes absurd enough that nobody could mistake them for news.

## Archive

`archive/` holds earlier projects that are kept for future use but are not built or deployed:

- `archive/hex-map/`: the 3D Civ-style hex maps of India and the US, including the Economic Survey 2025-26 state statistics lens. See its README to run it.
