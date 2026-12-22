# lantern-harbor-kart-cup

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/liujing9178/lantern-harbor-kart-cup/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/liujing9178/lantern-harbor-kart-cup/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Lantern Harbor Kart Cup** — an original kart racer around a dusk fishing
harbor. Eight karts line up on a painted grid under the start gantry, then
race three laps past lantern-lit quays, harbour houses, pine stands and
bobbing boats. The racing line is worth learning: drift the hairpins and
release SHIFT for a blue-then-gold boost, chain the chevron boost pads, and
decide whether the narrow pier shortcut — crates and all — is worth the
seconds it saves across the harbour mouth.

Glowing ? crates hand out four harbour items, with odds that favour whoever
is losing, so comebacks are always live: a Turbo Lantern kick, a Bubble Shot
that spins a rival exactly once, an Umbrella that blocks one hit, and Star
Sugar for a glowing, untouchable rush. The HUD keeps the lap counter,
position, live standings, item slot, drift charge and a minimap (shortcut
dashed in gold) in view at all times, and crossing the chequered finish
first takes the cup, confetti included.

Every kart, house, lantern and wave is drawn by the game's own canvas code;
the engine hum, countdown, pickups and harbour jig are synthesized with
WebAudio. No network requests, no external assets, no build step: static
files under `game/`, playable offline in desktop Chrome.

Controls: W/↑ drive, A/D or ←/→ steer, SHIFT drift (release for boost),
SPACE/E or click use item, S/↓ brake/reverse, M sound, R restart, ENTER race.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
