# Kampung Derby — Street Football Under the Lanterns

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Kamprett92/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Kamprett92/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete, original 5-a-side street football game for the
[best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).
It runs in a desktop browser from its own static files — no network, no
build step — and it is played with keyboard and mouse.

## The game

Two kampung teams meet under strings of lanterns while the crowd watches
from the stands: **Kampung Merah** (red) against **Kampung Biru** (blue).
Three minutes, most goals wins.

You control the red shirt with the white ring — the game always hands you
the red player nearest the ball, so you are never chasing the play from
the wrong end of the pitch. Your teammates hold their shape and offer for
a pass; the blue side presses, tackles and shoots; both goalkeepers guard
their line, rush a close ball and dive for it.

## How to play

| Input | Does |
| --- | --- |
| WASD / arrow keys | Move your player |
| X | Pass to the best open teammate |
| Space, or click | Shoot towards the mouse |
| Shift | Sprint (drains the stamina bar) |
| P | Pause |
| R | Play again after full time |
| Enter / click | Kick off |

## What is in the match

- **Dribbling, passing and shooting** — shots rise off the grass and dip
  back down, with a shadow that tracks the ball's height.
- **Stamina** — sprinting drains the bar; it refills when you ease off.
- **Tackles** — a defender glued to the carrier pokes the ball loose,
  sideways, for either side to chase.
- **Goalkeeper AI** — shuffles along the line with the ball, rushes a
  close ball, dives, and distributes upfield after a catch.
- **A match that ends** — a 3:00 clock counts down on the scoreboard,
  goals bring a banner and a crowd roar, and full time shows the winner
  and offers a rematch.
- **Sound, synthesised live** — kick thumps, the referee's whistle and a
  crowd that roars on a goal, all made with WebAudio. No audio files.

## Playing it

```sh
node serve.ts
```

Then open <http://localhost:8080> in a desktop browser.

## Screenshots

The four frames in `screenshots/` are real renders of this game's own
code, staged with `?shot=start|play|goal|end&seed=1`:

1. `1-start.jpg` — kickoff under the title panel.
2. `2-play.jpg` — live play, 1–0, ball at the feet of the controlled red shirt.
3. `3-goal.jpg` — the GOOOL! banner, Merah 2–1 Biru.
4. `4-end.jpg` — full time, Kampung Merah win.

## Layout

- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  the output and writes `dossier.json`.
- `game/index.html` — the page; everything else is under `game/src/`.
- `game/src/main.js` — boot, the fixed-step loop, match phases and kicks.
- `game/src/config.js` — every tuning number: pitch, teams, ball, players.
- `game/src/players.js` — the ten footballers and their AI.
- `game/src/ball.js` — ball physics, height, walls, nets and goal detection.
- `game/src/pitch.js` — the ground: stripes, chalk, goals, lanterns, crowd.
- `game/src/render.js` — drawing: players, ball, scoreboard, clock, panels.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesised kicks, whistle and crowd.
- `game/src/shots.js` — the four staged screenshot scenes.
- `game/src/random.js` — the seeded generator behind the crowd and shots.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `serve.ts` — a tiny static server for local play.
- `shots.json` — how each screenshot was taken.

## License

MIT — see `LICENSE`.
