# Harbor Cup

A 5v5 soccer game in the browser: **Azure FC vs Crimson Rovers**, 2-minute
matches, built for the make.fun bounty
“[Make the best soccer game](https://make.fun/bounty/best-soccer-game-20261207-1600)”.

## Play it

Open `game/index.html` in a desktop browser. No build step, no network
requests — the game runs entirely from static files.

- **Move:** arrow keys / WASD (or click to move)
- **Pass:** Space (or click a teammate)
- **Shoot:** hold a direction and press Space near the goal
- **Sprint:** Shift (uses stamina)

## Features

- 5-a-side with passing, pressing, dribbling and shooting AI
- Stamina and sprint, support runs, keeper rush-and-clear
- Scoreboard, match clock, goal banner, full-time screen
- Roaring crowd and WebAudio bleeps/cheer
- Menu, kick-off, play, goal and full-time screens

## Structure

- `game/` — the game itself (`index.html` + `src/` modules)
- `main.ts` — the make.fun entrypoint (Node 22, standard library only)
- `vendor/` — the vendored make.fun board library
- `screenshots/` — real renders of kick-off, play, goal and full-time

## License

MIT — see `LICENSE`.
