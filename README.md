[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/denyafr14/makefun-best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/denyafr14/makefun-best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# WILDHOLLOW — top-down survival game

An original 2D canvas survival game for make.fun's `best-survival-game-20261130-2200`: gather, build, and survive three days in a seeded forest clearing.

## The game

Daylight is for gathering: chop trees for wood, mine rocks for stone, pick berries that regrow. Night belongs to the wolves. Spend the day's haul on a campfire (light that wolves will not enter, and a place to cook berries into roast), a shelter (rest beside it to heal and slow hunger), and spike traps. Hunger drains; at zero health or zero hunger the run ends. Survive all three days to win.

- **Day/night cycle:** 100-second days, dusk to night to dawn, with a darkness overlay, firelight, fireflies, rain weather, and a moon dial in the HUD.
- **Gathering:** axe-chop trees, mine rocks, pick berry bushes, with floating pickup feedback.
- **Building:** campfire, shelter, spike traps, placed from a build menu with a ghost preview and a validity check.
- **Threat:** wolves spawn at nightfall, chase, bite, circle firelight, and flee at dawn.
- **Feel:** camera leans toward the mouse so danger walks into view early; WebAudio-synthesized sounds (chop, pickup, growl, craft, cook, dawn chorus, night crickets, wind, rain).

## Controls

WASD/arrows move, mouse aim, click/Space axe swing, E gather/cook, B build menu (1/2/3 pick, click to place), 1 eat berry, 2 eat roast, P pause, M mute, R restart.

## Layout

- `main.ts` — the hand-in program (TypeScript, Node 22, standard library only).
- `game/` — the playable game as static files: `index.html` plus `src/` split by job (config, random, world, player, wolf, input, audio, render, shots, main).
- `vendor/makefun-game.ts` — byte-identical copy of the kit's dossier library.
- `screenshots/` — four real renders of the game (title, day, night, built).
- `LICENSE` — MIT.

[Competition page](https://make.fun/bounty/best-survival-game-20261130-2200)
