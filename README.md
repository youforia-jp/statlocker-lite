# Statlocker Lite

I wanted my Deadlock matches to show up on [Statlocker](https://statlocker.gg/) without keeping a companion app open. This mod sends the match ID to [Deadlock API](https://deadlock-api.com/ingest-cache) when the post-game screen loads. If the service recovers the match from Steam, the whole lobby can find it on public trackers.

**Work in progress.** Approved in concept by Statlocker as an alternative for low-end PCs and players who don’t want the full desktop app. If your PC handles it smoothly, use the official [Statlocker Companion](https://www.statlocker.gg/deadlock-companion-app) for the full feature set and best reliability.

**Previous alpha:** [Statlocker-Lite-Auto-0.1.0-alpha.1.zip](https://github.com/youforia-jp/statlocker-lite/releases/download/v0.1.0-alpha.1/Statlocker-Lite-Auto-0.1.0-alpha.1.zip) ([release notes](https://github.com/youforia-jp/statlocker-lite/releases/tag/v0.1.0-alpha.1)) was built *before* switching to `?disable_steam=true` always. Rebuild from `main` (or wait for the next alpha release) before sharing widely.

Tested on Windows with Deadlock build 6965 across saved/simulated matches and a fresh Street Brawl match. Supports **all match modes** (Standard, Ranked, Street Brawl, customs). An un-simulated live Standard/Ranked finish still needs verification. · [Test results](docs/vpk-test.md)

## Install

1. Close Deadlock. You need a mod setup that loads files from `Deadlock\game\citadel\addons`.
2. Extract `pak98_dir.vpk` into that folder. If the name is taken, use a free `pakNN_dir.vpk` number. Keep the existing file.
3. Let the post-game screen load. There’s no button or notification. Check Statlocker a few minutes later.

To uninstall, close Deadlock and remove that file. Mods that replace `panorama/layout/match_details_replay_button.vxml_c` can conflict even with different filenames.

**Privacy.** The mod sends a numeric match ID. The service also sees your IP address and browser headers. The mod never reads Steam’s cache, credentials, replay files or process memory. Uninstalling won’t remove public match data.

## How it decides when to send

Opening an old scoreboard sets `ProgressState_Completed`, just like finishing a game. Deadlock also reuses the page, so the previous ID can linger while the next match loads.

The [Panorama script](src/auto.js) checks two things before sending.

- **Did a match just end?** Look for personal hero or rank progress, or a completed screen with Play Again available. Ignore hidden and loading screens.
- **Which match?** Read up to four labels. At least two must agree across two samples, with no conflicts. Ignore the last known history ID and any ID already attempted in this panel.

The UI gave us the ID but didn’t expose the *salts*, the values Steam uses to locate match files. A hidden web panel calls `GET /v1/matches/{id}/salts?disable_steam=true` so the [server can check stored data and queue eligible misses](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/routes/v1/matches/salts.rs#L369-L425) without consuming the Steam fallback quota (per Deadlock API maintainer guidance). The panel closes after about 25 seconds.

## What worked, and what can fail

Per Deadlock API maintainers (27 December 2026), public VPK installs must **always** pass `?disable_steam=true` — Steam-enabled requests across many IPs can trigger anti-flood protection (IP or Source 2 User-Agent bans). For that reason, there is no manual "fetch now" button either. (The historical [probe/lookup.js](probe/lookup.js) prototype predates this rule and should not be distributed.)

- **Timing (all modes — Standard, Ranked, Street Brawl, customs):** Deadlock API waits **~2 hours** after a fresh match ends so Valve can finish processing and uploading demo files, then typically fetches it within **~5–15 minutes**. Older missing matches (>2h old) typically fetch within **~5–15 minutes**.
- **Statlocker sync lag:** Statlocker is separately rate-limited when syncing from Deadlock API (sync improvements are planned for early 2027). A match can appear on Deadlock API first, or show **Click to populate** on Statlocker while waiting to sync.
- **Verified `?disable_steam=true` results:**
  - *Saved Standard match (34:08, >2h old, missing everywhere):* Triggered with the unmodified `v0.1.0-alpha.2` script (`finish-test`) → both salts stored ~13 minutes later, all 12 player rows, and full Statlocker scoreboard live.
  - *Fresh Street Brawl match (18:30, 4v4):* Confirmed request panel fired and closed after 25s → both salts and all 8 player rows stored **2h 11m** after match end (11 minutes after the 2-hour Valve wait); appeared on Statlocker as `Click to populate`.
  - Earlier tests on `v0.1.0-alpha.1` (before `?disable_steam=true` always) are kept in [the test log](docs/vpk-test.md).

The mod can’t read the response or retry failed lookups. Leaving early can also cost a match. Duplicate IDs are skipped within a loaded panel, and rebuilding the panel resets that deduplication set.

The VPK is 9,154 bytes (9,368 bytes in `v0.1.0-alpha.1`). It needs no separate process or API key. CPU and memory savings haven’t been measured.

## Run the tests

Use Node.js 24. The offline tests need no packages or game installation.

```sh
node --test
```

For a read-only check, run `node probe/check-match.mjs <match_id>`. It queries stored records through GraphQL. Calling the salts endpoint to check a baseline could trigger the recovery you’re trying to measure.

## Build the VPK

Use [Modlock](https://docs.hyperline.gg/reference/cli) 0.1.163 and your local copy of Deadlock. Adjust both paths in PowerShell.

```powershell
$pak = "C:\Program Files (x86)\Steam\steamapps\common\Deadlock\game\citadel\pak01_dir.vpk"
$modlock = "C:\path\to\modlock.exe"
node probe/build.mjs $pak $modlock auto
```

The [builder](probe/build.mjs) checks the game’s UI layout, compiles the mod and unpacks it for verification. The output is `build/auto/pak98_dir.vpk`. To build and verify the ZIP too, see the [packaging script](probe/release.ps1).

## Feedback

[Report a missed match](https://github.com/youforia-jp/statlocker-lite/issues/new) with the game build, mode, whether you skipped progress and any other post-game mods. Only share an ID if you’re comfortable linking a public scoreboard.

[Earlier approaches](docs/feasibility.md) · Approved in concept by Statlocker for low-end PCs; otherwise unaffiliated with Valve, Statlocker and Deadlock API. OpenAI Codex assisted with implementation and testing.
