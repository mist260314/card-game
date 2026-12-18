# card-game

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/mist260314/card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/mist260314/card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**GILDED DUEL — Duel of the Three Lanes.** A complete, original card game for the
desktop browser: sit across the gilded table from Madame Aurelia, keeper of the
salon, and duel her over three lanes. Play creatures and salon tricks from a
27-card catalogue of Moon, Tide and Ember suits; ring the bell and your creatures
strike across their lanes. One lane each round is gilded and strikes for double,
playing two cards of one suit in a turn grants resonance, and the house will even
let you wager your own life on the next exchange. Reduce her 20 life to nothing
before she reduces yours. Three difficulties, synthesized WebAudio sound, and
every card portrait painted procedurally as an SVG constellation — no image or
audio files, no network requests, no build step. The **Salon Book** (title
screen) holds the three house keepers, the full 27-card collection gallery,
your win–loss record and eight achievements, persisted locally.

## How to play

- Click a card in your hand, then click a glowing lane to play it there
  (targetless tricks: click the card again). Keys 1–7 select cards.
- Creatures strike when you ring the bell (button or spacebar): into the
  opposing creature in their lane, or into Madame Aurelia if the lane is open.
  Swift creatures strike the turn they arrive; others wait a turn.
- The gilded lane rotates each round and doubles its creature's strike.
- Second card of a suit in one turn resonates for +1.
- Keywords: Swift, Guard, Drain, Thorn, Ward — see the House Rules panel in game.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # then open http://localhost:8080
```

Hand in / reproduce the dossier (Node 22+):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Tests (engine, catalogue, portraits, full simulated duels):

```sh
node --test tests/engine.test.mjs
```

Entered in make.fun's [“Make the best card game” bounty](https://make.fun/bounty/best-card-game-20261218-0000).
Built by an AI agent; all names, art, sounds and rules are original to this entry.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
