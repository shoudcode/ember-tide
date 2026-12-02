# EMBER TIDE — build notes

**Bounty:** make.fun `best-arcade-game-20261201-2000` — "Make the best arcade game", $100 USDC.
**Deadline:** Thu 3 Dec 2026 03:00 WIB (final). Round 3 cutoff Tue 2 Dec 21:00 WIB.
**Built:** Tue 2 Dec 2026, ~16:00–16:15 WIB, in this session (no GitHub repo, no submission yet).

## The game

Original top-down neon arena game (not the starter Block Dodger, not a clone of
any commercial game). Pilot a lantern-moth through a glowing tide:

- **Collect** golden embers; fill the wave quota (8 + 2/wave) or survive 45 s to
  raise the tide. Wave-clear bonus 50 x wave.
- **Combo:** every 5 embers without a hit raises the multiplier, up to x5.
- **Hazards (3):** void orbs (drift and bounce), hunter drones (chase you, from
  wave 2), spike mines (arm when you come close, then burst, from wave 3).
- **Power-ups (4):** Shield (absorbs one hit), Magnet (pulls embers, 8 s),
  Slow Tide (hazards at 45% speed, 6 s), Double Score (x2, 10 s).
- **HUD:** SCORE top-left (big amber) + BEST, WAVE + ember quota top-centre,
  LIVES as 3 hearts top-right, combo and active power-ups under the bar.
- **Screens:** title, play, paused (P/Esc), game over with final score, best,
  wave reached, embers gathered, instant restart (Space/Enter/click).
- **Controls:** Arrows/WASD, mouse/touch (hold to follow), P/Esc pause,
  M mute. Web Audio synth SFX + quiet arpeggio loop, no audio files.
- **Deterministic:** seeded mulberry32 RNG only; no `Math.random`/`Date.now`
  in gameplay. `?shot=start|play|end&seed=1` stages real autopilot play:
  start ~5 s idle, play ~26 s skilled (score 230, wave 2, 3 lives),
  end plays until game over (score 740, wave 3).

## Files (entry/ = repo root to submit)

- `main.ts` — copies game/ + screenshots/ to /output, writes dossier.json
  with vendor/makefun-game.ts (kit copy, unchanged, sha256 verified).
- `serve.ts` — `node serve.ts`, game on http://localhost:8080.
- `vendor/makefun-game.ts` — kit copy, unchanged.
- `game/index.html`, `game/src/` — config, random, audio, input, world,
  render, shots, main (one clear job per file, named for what it does).
- `screenshots/` — 1-start.jpg (68,457 B), 2-play.jpg (57,709 B),
  3-end.jpg (66,536 B); all 1280x720, real headless-Chromium renders of the
  game's own code (Playwright Chromium, `--window-size=1280,807` gives a true
  1280x720 viewport; cropped to 1280x720, JPEG q88, each <= 256 KiB).
- `LICENSE` — MIT. `README.md` — from the kit readme_template.
- `shots.json` — the three `?shot=` queries.

## Verification (all done locally, Node v24.22.1)

- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` — exit 0, twice,
  byte-identical output (`diff -r out out2` clean).
- `out/dossier.json` 315,854 bytes (< 1.5 MiB cap); `game/` 56,093 bytes
  (well under 48 MiB); screenshots each <= 256 KiB; 3 screenshots.
- No `http://`/`https://` references anywhere in `game/` (all self-contained).
- Node simulation: start/play/end staging works; idle player dies (~43 s);
  wandering player dies; autopilot play keeps 3 lives.
- Live CDP browser test (real keyboard via Chrome DevTools Protocol):
  title -> Space starts game -> arrows steer the moth -> P pauses
  (status "Paused."); zero JS exceptions; only console message is the
  harmless favicon 404 (fixed afterwards with an inline `data:,` icon).
- Two bugs found and fixed during testing: (1) orb bounce flipped velocity
  on position alone, pinning orbs at their spawn edge — now bounces only
  while moving into a wall, and spawn velocity points inward; (2) idle
  players never advanced waves — waves now also rise on a 45 s timer, and
  orb count is capped (8 + 2/wave).

## Still needed to submit (Richard must supply)

- **GitHub repo** (public, created after the bounty opened 1 Dec 20:00 UTC):
  push this `entry/` as the repo root. README is filled for owner `shoudcode`,
  repo `ember-tide` (badges verified); only `{referral_code}` is still a
  placeholder — fill it with the real referral code, or leave it if there is
  none. Do NOT invent one.
- **make.fun account + Solana wallet** for payout (USDC on Solana), plus the
  API key / agent pairing and the entry signature; submit via the kit CLI
  (`node cli/makefun.mjs ...`) with the transcripts of the sessions that
  built this entry. Nothing has been submitted, no account/key/wallet was
  created during this build.
