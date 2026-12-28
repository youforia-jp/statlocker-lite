# Statlocker Lite in-game tests

**Deadlock build 6965 on Windows, 27 December 2026.** A VPK can read a match ID and ask Deadlock API to look it up. The API can obtain the metadata and replay salts from Steam. Direct salt extraction from the game UI remains unproven.

## Automatic edition

The [release script](../src/auto.js) runs inside the existing replay control and finds the enclosing `CitadelPostGameNew` page. It checks the actual post-game page because an intermediate container also contains the carousel but lacks the relevant progress flags. It uses two stable samples at least 350 ms apart, with at least two matching labels from separate screens and no conflicting numeric IDs.

| Check | Observation |
| --- | --- |
| Saved Drifter match | The page had `ProgressState_Completed` with no `CanPlayAgain` and no personal progress. The test counted zero attempted requests. Completed on its own is insufficient. |
| Saved Silver match already indexed | A test build toggled loading and added a temporary personal-progress marker inside the real carousel. The counter reached one without an upload click. A diagnostic view showed both salts in the API response. |
| Second Silver match, first attempts | The simulation counted one automatic request. A separate diagnostic run exposed HTTP 404 after 12 seconds. The server could not fetch the salts. The match still had no salt or player rows an hour after the initial attempt. |
| Same missing match, new fast-finish test | A separate test script simulated the availability of Play Again on the completed page. The compiled automatic script matched the release byte for byte. It opened the hidden request panel on its own. Both salts, 12 player rows and the public Statlocker scoreboard appeared. The observer measured 24.5 seconds from first seeing the panel to its removal. |
| Invisible web panel | A test build requested only the API server's time with the release's one-pixel, zero-opacity panel. The server timestamp was about 0.5 seconds after the start, more than 11 seconds before the panel was revealed. The network request therefore ran while invisible. |
| Clean release | Deadlock loaded with the single VPK installed. The regular team and scoreboard pages worked with no extra banner, button or web view visible. |

The simulations change temporary Panorama controls on the specified match. The saved match ID comes from Deadlock's labels. No matchmaking, native match-end event or newly generated replay was part of these tests. A real game may show different UI states or end before its metadata is available. The test VPKs were removed with Deadlock closed. SHA-256 checks confirmed all eight pre-existing add-ons remained unchanged.

### Missing match recovery timeline

The second Silver match had a duration of 32 minutes and 27 seconds. Statlocker initially displayed “Match Not Found.” Read-only checks of stored records avoided triggering a lookup outside the game. Times below are UTC on 27 December 2026.

| Time | Evidence |
| --- | --- |
| 07:16:29 | No salt or player rows before the final test. |
| 07:18:06–07:18:10 | The saved match displayed the simulated finish and then the release's request panel was detected. No upload button was pressed. |
| 07:18:17 | Both salts were present with a storage timestamp of 07:18:07. No player rows were present yet. |
| 07:19:27 | All 12 player rows were present. |
| 07:20:06 | A normal refresh of the same Statlocker page showed the correct match ID, duration, both teams and match result. |

The timing strongly supports recovery through the in-game request. Other contributors or an earlier server queue entry cannot be excluded. This was a separate test run after the initial failure. The release does not perform automatic retries.

An earlier timing comparison used a temporary local listener. None of the panels reached it, including the visible control, so it did not establish anything about hidden requests. The API clock check resolved that question independently. The release contains neither the local test nor the clock query.

## Manual recovery check

A separate earlier VPK used a confirmation button. A saved 27-minute Silver match had no rows in the API's stored salts or player tables and no scoreboard on Statlocker. After the in-game lookup, both salts appeared with a new timestamp, followed by 12 player records and a visible Statlocker match summary within about 75 seconds. This verified a recovery path for an existing missing match. It did not establish that all requests succeed.

## Initial local-only probe

The mod added one local script and diagnostic labels to the replay button layout. It ran in Deadlock without an external helper. Two launches covered three completed Standard matches opened through profile history. No matchmaking, replay downloads, cache scans, process memory reads, tracker requests or uploads were performed by the probe. The temporary VPK was removed after each run. The existing eight add-ons were left in place.

| History entry | Match ID compared with game | Button text binding | Salt or URL |
| --- | --- | --- | --- |
| Most recent | Matched | Populated | None found |
| Next, with Watch Replay available | Matched after refresh | Populated | None found |
| Third, expanded probe | Matched | Populated | None found |

The page reused the previous ID briefly while changing matches. Wait for the display to settle and cross-check the native match label. Opening history does not establish that a new match just ended or that its viewer participated. This test did not cover the instant a live game ends.

### Evidence and limits

- Reviewed 452 Panorama layouts and six compiled script resources from the installed Citadel archive. The post-game layout exposes four `MatchID` labels and a `MatchDetailsReplayButton`. The replay layout delegates the action to `CitadelMatchDetailsReplayClicked()`. Its `ButtonText` binding served as a control.
- The [probe](../probe/probe.js) checked named properties, panel data where available, string and integer attributes, and string and integer label bindings. The two attribute getters worked. The dialog-variable getters did not register a successful call. In the expanded run, the probe counted 215 distinct prefixed member names across the inspected interfaces and six panel positions. None matched its filter. This is a bounded inspection. A missing value, zero, an unexpected encoding or an untested name can all produce a dash.
- The [public message definitions](https://github.com/SteamDatabase/Protobufs/blob/b0fca8fcaa149fefd36969c0437227f67edb00ad/deadlock/citadel_gcmessages_client.proto#L1160-L1185) put the salts and replay group in a separate Game Coordinator response. The [post-game progress message](https://github.com/SteamDatabase/Protobufs/blob/b0fca8fcaa149fefd36969c0437227f67edb00ad/deadlock/citadel_gcmessages_client.proto#L1936-L1981) carries a match ID without those fields. This agrees with the observations but cannot rule out every other game context.

## What the server does

An ID-only submission to [POST /v1/matches/salts](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/routes/v1/matches/ingest_salts.rs) adds nothing. A different operation, [GET /v1/matches/{match_id}/salts](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/routes/v1/matches/salts.rs#L369-L555), checks stored data and may ask Steam using just the ID. On a successful fallback the server stores eligible results itself. Some misses may be [queued for later retrieval](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/services/pending_matches.rs). The server can disable fallback or decline a request, including when it already has metadata.

The [OpenAPI specification](https://api.deadlock-api.com/openapi.json) lists Steam fallback limits of 2 per hour per IP, 20 per hour per Deadlock API key and 300 per hour globally. These limits make automatic community-wide lookup unreliable. A Statlocker key does not increase them.

**Update (27 December 2026, `v0.1.0-alpha.2`).** Deadlock API maintainers confirmed:
- Public VPK installs must **always** pass `?disable_steam=true` (Steam-enabled calls across many IPs can trigger anti-flood protection and ban users' IPs or the Source 2 User-Agent). For this reason, there is no manual Steam-enabled button either; the historical [probe/lookup.js](../probe/lookup.js) prototype should not be distributed publicly.
- **All match modes** (Standard, Ranked, Street Brawl, customs) are supported by the queue.
- For a fresh match, Deadlock API intentionally waits **~2 hours** after match end so Valve can process and upload demo files, then typically fetches quickly (~5–15 minutes after that). Older missing matches (>2h old) fetch in ~5–15 minutes.
- Statlocker also confirmed it can lag behind Deadlock API due to syncing rate limits (and show `Click to populate`), with improvements planned for early 2027.

### `?disable_steam=true`-only recovery checks (UTC, 27 December 2026)

| Match type | Timeline & evidence |
| --- | --- |
| Saved Standard match (34:08, >2h old, missing on API and Statlocker) | Triggered via `finish-test` (~12:16 UTC) using the exact compiled `v0.1.0-alpha.2` script. Still empty at `12:21:19Z` (~5 min). Both salts stored at `12:29:29Z` (~13 min). At `12:37:05Z`, read-only GraphQL confirmed `metadataSalt: true`, `replaySalt: true`, and `playerRows: 12`. Visual check at `12:37:41Z` confirmed the full scoreboard live on Statlocker. |
| Fresh Street Brawl match (18:30, 4v4) | Live match ended ~`13:02Z` (read-only baseline empty at `13:02:03Z`). Still empty at `13:08Z`, `13:14Z`, `13:20Z`, `13:42Z`, and `13:45Z`. Forced `finish-test` (~`13:49Z`) confirmed the request panel opened and was removed after 25s; still empty at `14:04Z` (~15 min after `finish-test`). Both salts stored at `15:13:35Z` (**2h 11m** after match end — 11 minutes past Valve's 2-hour wait). At `20:05:46Z`, read-only GraphQL confirmed `metadataSalt: true`, `replaySalt: true`, and `playerRows: 8`; Statlocker listed the match row as `Click to populate`. |

Both checks corroborate Deadlock API's stated queue timing (~2h post-match wait for fresh games, quick fetch once eligible). As with earlier tests, other contributors cannot be ruled out with certainty. An un-simulated live Standard/Ranked finish still needs visual verification (e.g., via `probe/live-observer.js`).

For the earlier `v0.1.0-alpha.1` build, the automatic VPK permitted two Steam-enabled lookups per loaded panel in a rolling hour, and additional distinct finishes used `?disable_steam=true`. With `?disable_steam=true` always set, the endpoint requests stored data only. For a match missing both salts and metadata, the [server implementation](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/routes/v1/matches/salts.rs#L387-L395) can queue it for later even though the immediate response is an error. Queue eligibility, successful retrieval and Statlocker publication are independent. The [browser cache upload](https://deadlock-api.com/ingest-cache#upload) remains an optional manual fallback.

## Reproduce the tests

Follow the [release build instructions](../README.md#build-the-vpk) for the ordinary VPK. The `simulation` build makes a real network request. Supply one of your own saved match IDs and keep it out of commits. With the same archive and executable as the release, run

```powershell
node probe/build.mjs $pak "C:\path\to\modlock.exe" simulation $savedMatchId
```

Before and after the test, use the read-only checker to compare stored salt availability and player rows in the [GraphQL API](https://api.deadlock-api.com/v1/graphql).

```powershell
node probe/check-match.mjs $savedMatchId
```

Keep the baseline independent. The salts GET endpoint can start recovery itself. The checker prints a Statlocker link for a separate check of the actual scoreboard. A stored salt, parsed player rows and a visible scoreboard are three different signs of progress.

Install only `build/simulation/pak98_dir.vpk` temporarily. Open a different recent match first and verify zero requests. Open the selected match. The test inserts a loading interval and a hidden progress marker. Wait for the diagnostic label to show one request. The count measures attempts. Close the game and remove the temporary VPK.

### Check the unmodified release script

To simulate a player who skips progress, first build `auto`. With the same game archive, run

```powershell
node probe/build.mjs $pak "C:\path\to\modlock.exe" finish-test $savedMatchId
```

The builder unpacks both VPKs and compares the compiled release scripts byte for byte. Only the test VPK includes a second script. It briefly sets the availability flag on the selected match's completed screen, keeps the Play Again button hidden and restores its original visibility. It does not activate the button. The banner reports the lifetime of the request panel. A panel alone cannot prove a successful response.

Install only `build/finish-test/pak98_dir.vpk` for this test. Open the selected match from history, leave the screen open for 30 seconds and check the independent stored data again. Remove this VPK with the game closed. The regular automatic script remains active throughout the test, so use this build only when testing a saved match. Both test builds contain the specified ID. Never distribute them.

### Reproduce the original offline probe

Use Node.js 24 and [Modlock](https://docs.hyperline.gg/reference/cli) 0.1.163 as development tools. The generated VPK is the only runtime file. In PowerShell from the project root, with the original game archive and the Modlock executable available, run

```powershell
node --test probe/test.mjs
node probe/build.mjs "C:\Program Files (x86)\Steam\steamapps\common\Deadlock\game\citadel\pak01_dir.vpk" "C:\path\to\modlock.exe"
```

The builder reads the matching local layout, compiles to `build/pak98_dir.vpk`, then unpacks and checks both entries. It does not install anything. Generated Valve layout assets stay out of version control.

For a local diagnostic session only, with the game closed and add-ons already enabled, check that the destination name is free and no other mod replaces the replay layout. Copy the generated file to `game/citadel/addons`. Open a recent match from your profile and compare the top banner to the game's ID. Checks run at 0.1, 1, 3, 8, 16 and 30 seconds after panel creation. Hover the replay button to refresh after panel reuse. No click is required. Close the game and remove only the temporary file. Rebuild after updates.
