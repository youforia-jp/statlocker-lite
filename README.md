# Statlocker Lite

I wanted my Deadlock matches to show up on [Statlocker](https://statlocker.gg/) without keeping a companion app open. This mod sends the match ID to [Deadlock API](https://deadlock-api.com/ingest-cache) when the post-game screen loads. If the service recovers the match from Steam, the whole lobby can find it on public trackers.

**[Download the Windows alpha](https://github.com/youforia-jp/statlocker-lite/releases/download/v0.1.0-alpha.1/Statlocker-Lite-Auto-0.1.0-alpha.1.zip)** · [Release notes](https://github.com/youforia-jp/statlocker-lite/releases/tag/v0.1.0-alpha.1) · [Test results](docs/vpk-test.md)

**Work in progress.** Tested on Windows with Deadlock build 6965, saved matches and simulated finishes. A fresh live finish still needs verification.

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

The UI gave us the ID but didn’t expose the *salts*, the values Steam uses to locate match files. A hidden web panel calls `GET /v1/matches/{id}/salts` so the [server can retrieve them](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/routes/v1/matches/salts.rs#L369-L425). The panel closes after about 25 seconds.

## What worked, and what can fail

An early lookup for a missing game returned HTTP 404. An hour later, a separate in-game test simulated a fast finish using the exact release script. Both salts appeared at the time of the request, followed by all 12 players about 80 seconds later. [The test log](docs/vpk-test.md) tracks that game through to the public scoreboard.

The mod can’t read the response or retry failed lookups. Leaving early can also cost a match. The first two requests per rolling hour in a loaded panel allow Steam retrieval. Later requests use `disable_steam=true`, which can still queue eligible misses. Rebuilding the panel resets local counters. [Server limits](https://api.deadlock-api.com/openapi.json) apply independently.

The VPK is 9,368 bytes. It needs no separate process or API key. CPU and memory savings haven’t been measured.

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

[Earlier approaches](docs/feasibility.md) · Independent of Valve, Statlocker and Deadlock API. OpenAI Codex assisted with implementation and testing.
