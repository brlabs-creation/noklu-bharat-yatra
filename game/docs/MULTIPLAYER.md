# Multiplayer and hosting

Colyseus 0.18 (`@colyseus/core` 0.18.30, `@colyseus/schema` 5.0.53, `@colyseus/sdk` 0.18.10). One room holds one crew of four.

## How a room works

`WAITING → READY → COUNTDOWN → PLAYING → RESULTS → WAITING` again if everyone agrees, or `CLOSED`.

- The host can start when four players are connected, seated in different roles and ready.
- With two or three, the host can tick "Fill empty seats with autopilot" (`autofill`). The empty seats belong to autopilot from the first tick. Such a run is marked and never counts for challenges. A room opened from a challenge link always needs four.
- All four count down to the same server time (`startAt`), 3.5 s after the host presses start.
- If someone drops during the countdown, the crew returns to the lobby.
- An idle lobby closes after 10 minutes, a results screen after 2 minutes.
- When the host leaves, the player who has been there longest becomes host.

Before the start the crew also agrees on a place: message `destination`, one vote each, counted by the server. See `INDIA.md`.

## Who decides what

| | Server | Browser |
| --- | --- | --- |
| Movement, hits, abilities, score, finish | Decides, 30 steps a second | Shows |
| Controls | Checks role, shape, order and rate | Sends |
| Own auto between updates | | Predicts, then corrects to the server |
| Jelly wobble, particles, camera, sound | | Local only |

State goes out 20 times a second. A held control returns to neutral after 0.7 s of silence, and autopilot takes the seat after 2.5 s. The server refuses inputs for another role, old sequence numbers, malformed messages, more than 40 inputs a second, and inputs outside a run.

**The Navigator's map is a hint, not a secret.** Every browser has the whole road, because it moves the auto itself between two updates. Someone who changes their own browser could see the map in another seat. The server still decides every hit and point.

## Losing the connection

The seat is kept for 15 s (`RECONNECT_SECONDS`) and autopilot drives it. Coming back in time, also after reloading the page, returns the same seat. After that the seat stays with autopilot until the run ends. The player can join again from the lobby.

## Results and challenges

`finalizer.finalizeMatch` stores one record per match: match ID, ruleset, map, seed, score, duration, per-role statistics, and whether autopilot helped. A second call returns the first record. Each record is sent to the website with a signature (`game/server/src/website.ts`), and tried again until it arrives. The website compares it with the challenge once. No message lets a browser send a score. The inputs are stored too, and `replayRun` turns them back into the same score.

## Settings

See [`game/server/.env.example`](../server/.env.example) and [`.env.example`](../../.env.example).

## Hosting

- **Website:** any Next.js host. Set `NEXT_PUBLIC_GAME_SERVER_URL` before building.
- **Game server:** a machine that keeps running, with WebSocket support and HTTPS in front. Serverless functions do not work, because rooms live in memory. Run `npm run build -w @auto-chaos/game-server`, then `npm start -w @auto-chaos/game-server`.
- Set `NODE_ENV=production`, `ALLOWED_ORIGINS`, `TRUSTED_PROXIES` and `METRICS_TOKEN`.
- Point `DATA_DIR` at a persistent disk. Many hosts erase the normal disk on every deploy, and the results with it.
- See [OPERATIONS.md](OPERATIONS.md) for the whole deployment.
- Use one process. Two processes would not know about each other's rooms.
- A restart ends the rooms that are running. Players see "The game server restarted".
- `/healthz` is for health checks. `/metrics` gives rooms, players, step time, messages, disconnects and errors. Logs are one JSON object per line, with room codes hashed.

## Capacity

`MAX_ROOMS` is 100 (400 players). Measured with `game/tools/load.mts` on the development laptop: 100 full rooms used 48% of one CPU core, 200 used 104%. The server uses one core, so 200 is the end of the road on that machine. A small cloud server is slower. Run the tool there before raising the limit.

## Known limits

- Your own controls feel immediate. What friends do arrives one network trip later, plus up to 50 ms.
- With a slow connection a hit can appear slightly after the auto touched something, because only the server decides hits.
- Prediction was tested with simulated delays of up to 200 ms each way. The auto never moved backwards, and the worst uneven frame was 12 cm.
- Not tested on mobile data, or between cities. Place the server near the players, for example in Mumbai for India.
- A browser tab in the background stops sending, so autopilot takes that seat until the player returns.
