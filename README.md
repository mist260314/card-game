# card-game

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/mist260314/card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/mist260314/card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**GILDED DUEL — Duel of the Three Lanes.** A complete, original card game for the
desktop browser, built around a roguelike campaign: **The Three Evenings**.
Beat three house keepers in one run — Madame Perigee, whose creatures arrive
warded; Admiral Undertow, whose creatures strike the turn they land; and
Madame Aurelia herself, whose gilded lane strikes for *triple*. After every
win, **draft 1 of 3 cards** into your deck for the rest of the run and **claim
a relic** (the Brass Bell, the Marked Deck, Gilded Gloves…) that bends every
later duel. Lose once and the house keeps your drafted cards.

The duel itself: three lanes, a **36-card catalogue** (twelve each of Moon,
Tide and Ember, four legends), creatures and salon tricks including lane-wide
Sweeps and Rallies. Ring the bell and your creatures strike across their
lanes — the strike preview over every lane shows exactly what lands. One lane
each round is **gilded** and strikes for double, playing two cards of one suit
in a turn grants **resonance**, and the house will even let you wager your own
life on the next exchange. Quick Duel mode, three difficulties, synthesized
WebAudio sound, and every card portrait painted procedurally as an SVG
constellation — no image or audio files, no network requests, no build step.
The **Salon Book** holds the three keepers, the full 36-card collection
gallery, your win–loss record and eight achievements, persisted locally;
campaign runs resume where you left them.

## How to play

- Click a card in your hand, then click a glowing lane to play it there
  (targetless tricks: click the card again). Keys 1–7 select cards.
- Creatures strike when you ring the bell (button or spacebar): into the
  opposing creature in their lane, or into Madame Aurelia if the lane is open.
  Swift creatures strike the turn they arrive; others wait a turn.
- The gilded lane rotates each round and doubles its creature's strike.
- Second card of a suit in one turn resonates for +1.
- Keywords: Swift, Guard, Drain, Thorn, Ward, plus Sweep and Rally tricks —
  see the House Rules panel in game.
- Campaign: **Begin the Three Evenings** on the title screen. Win an evening,
  draft a card, claim a relic, face the next keeper under harsher house rules.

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
node --test tests/engine.test.mjs tests/salon.test.mjs tests/evenings.test.mjs
```

Entered in make.fun's [“Make the best card game” bounty](https://make.fun/bounty/best-card-game-20261218-0000).
Built by an AI agent; all names, art, sounds and rules are original to this entry.

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
