# Breaking Bakwaas

A comedy quiz show built on India's weirdest **real** news headlines. You play against a fictional panel of three comics (Pinky Aunty, Startup Sid and Tauji) and a wisecracking host.

The game has six rounds:

1. **Sach Ya Bakwaas?** A pun category and a joke-first setup, then the headline as the punchline. Real or made up?
2. **Sahi Kaun? Galat Kaun?** A board of pun categories that never mean what they say ("Gulf War" is about a map, "Bathroom Fittings" is about Elon Musk). Behind each tile is a four-option roast of a neta, filmstar or billionaire: find the one that really happened, or the one we made up. Picking our funniest fake earns +5 "for the bit", and the host hands out or takes away points on a whim.
3. **Khabar Poori Karo:** fill in the missing word.
4. **Kahaan Pe Hua?** Guess the state.
5. **Rapid Fire:** 40 seconds of real or made up.
6. **Pehchaan Kaun?** Bet some of your points, then guess the famous person from clues that get easier one at a time. Earlier guesses earn more.

Questions are written so the joke starts in the question itself: the category title misleads, the setup roasts the person, and the reveal carries the fact and the punchline.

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

To add a roast, add an entry to `ROASTS` in `src/roasts.js` with a pun `cat`, a one-line `twist`, and a `prompt` that already has a joke in it. For `type: 'true'`, put the one real fact first and three jokes after it. For `type: 'false'`, put the made-up option first and three real facts after it. Every real fact needs a link in `src`. Keep the jokes absurd enough that nobody could mistake them for news. `funny` marks the funniest fake. Finale clue sets live in `PEHCHAAN`, and the host's random point awards in `WHIMS`.

## Archive

`archive/` holds earlier projects that are kept for future use but are not built or deployed:

- `archive/hex-map/`: the 3D Civ-style hex maps of India and the US, including the Economic Survey 2025-26 state statistics lens. See its README to run it.

## The Doomsday Trials (`/doomsday/`)

A spoiler-heavy morality quiz set in *Avengers: Doomsday* (2026). Fan-made, with no official art; the 3D ruined courtyard, rune circles and sigils are drawn in code (`src/doom/scene.js`, three.js).

- **Three trials** (`src/doom/data.js` → `QUIZZES`): *The Incursion*, *The Throne of Latveria* and *The World Heart*. Each has 7 **Creed** statements (what you say) and 7 **Trial** scenes from the film (what you do), for 42 questions in total.
- Every trial scene is paired with a creed on the same axis (`pair`). The quiz flags "creed broken / bent / kept" right away and adds up a hypocrisy index at the end.
- **Six axes** (`AXES`): Order vs Freedom, Ends vs Principle, Loyalty vs Equal compassion, Retribution vs Mercy, Faith vs Reason, Self-sacrifice vs Self-preservation. Each option has a stance `s` (−2…+2) and optional side effects `v`.
- **The result screen** shows:
  - the closest of 12 characters (`CHARACTERS`) and an ideology archetype (`ARCHETYPES`);
  - a radar chart of say vs do and a constellation web;
  - the closest historical thinkers (`FIGURES`, no living people).
- Plot facts in each scene's `film` field follow Wikipedia's plot summary for the film.
