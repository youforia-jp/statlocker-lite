# Can a Deadlock VPK supply match IDs and salts?

**Build 6965, Windows, 27 December 2026.** The VPK read three distinct IDs correctly. None of the tested UI fields yielded a metadata salt, replay salt, replay group or matching download URL. Direct salt contribution from this UI is unproven.

## What ran

The mod added one local script and diagnostic labels to the replay button layout. It ran in Deadlock without an external helper. Two launches covered three completed Standard matches opened through profile history. No matchmaking, replay downloads, cache scans, process memory reads, tracker requests or uploads were performed by the probe. The temporary VPK was removed after each run. The existing eight add-ons were left in place.

| History entry | Match ID compared with game | Button text binding | Salt or URL |
| --- | --- | --- | --- |
| Most recent | Matched | Populated | None found |
| Next, with Watch Replay available | Matched after refresh | Populated | None found |
| Third, expanded probe | Matched | Populated | None found |

The page reused the previous ID briefly while changing matches. Wait for the display to settle and cross-check the native match label. Opening history does not establish that a new match just ended or that its viewer participated. This test did not cover the instant a live game ends.

## Evidence and limits

- Reviewed 452 Panorama layouts and six compiled script resources from the installed Citadel archive. The post-game layout exposes four `MatchID` labels and a `MatchDetailsReplayButton`. The replay layout delegates the action to `CitadelMatchDetailsReplayClicked()`. Its `ButtonText` binding served as a control.
- The [probe](../probe/probe.js) checked named properties, panel data where available, string and integer attributes, and string and integer label bindings. The two attribute getters worked. The dialog-variable getters did not register a successful call. In the expanded run, the probe counted 215 distinct prefixed member names across the inspected interfaces and six panel positions. None matched its filter. This is a bounded inspection. A missing value, zero, an unexpected encoding or an untested name can all produce a dash.
- The [public message definitions](https://github.com/SteamDatabase/Protobufs/blob/b0fca8fcaa149fefd36969c0437227f67edb00ad/deadlock/citadel_gcmessages_client.proto#L1160-L1185) put the salts and replay group in a separate Game Coordinator response. The [post-game progress message](https://github.com/SteamDatabase/Protobufs/blob/b0fca8fcaa149fefd36969c0437227f67edb00ad/deadlock/citadel_gcmessages_client.proto#L1936-L1981) carries a match ID without those fields. This agrees with the observations but cannot rule out every other game context.

## A potential route without a desktop companion

An ID-only submission to [POST /v1/matches/salts](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/routes/v1/matches/ingest_salts.rs) adds nothing. A different operation, [GET /v1/matches/{match_id}/salts](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/routes/v1/matches/salts.rs#L398-L594), checks stored data and may ask Steam using just the ID. On a successful fallback the server stores eligible results itself. Some misses may be [queued for later retrieval](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/services/pending_matches.rs). The server can disable fallback or decline a request, including when it already has metadata.

The [OpenAPI specification](https://api.deadlock-api.com/openapi.json) lists Steam fallback limits of 2 per hour per IP, 20 per hour per Deadlock API key and 300 per hour globally. These limits make automatic community-wide lookup unreliable. A Statlocker key does not increase them.

The next experiment would be a visible, opt-in lookup for one genuinely missing match through a supported web interface. Disclose the destination and match ID, deduplicate requests and honor rate limits. Verify downstream appearance separately. No player IDs or match IDs were sent to third-party trackers in this study. No server-side lookup or downstream publication was tested. The [browser cache upload](https://deadlock-api.com/ingest-cache#upload) remains the existing manual option.

## Reproduce locally

Use Node.js 24 and [Modlock](https://docs.hyperline.gg/reference/cli) 0.1.163 as development tools. The generated VPK is the only runtime file. In PowerShell from the project root, with the original game archive and the Modlock executable available, run

```powershell
node --test probe/test.mjs
node probe/build.mjs "C:\Program Files (x86)\Steam\steamapps\common\Deadlock\game\citadel\pak01_dir.vpk" "C:\path\to\modlock.exe"
```

The builder reads the matching local layout, compiles to `build/pak98_dir.vpk`, then unpacks and checks both entries. It does not install anything. Generated Valve layout assets stay out of version control.

For a local diagnostic session only, with the game closed and add-ons already enabled, check that the destination name is free and no other mod replaces the replay layout. Copy the generated file to `game/citadel/addons`. Open a recent match from your profile and compare the top banner to the game's ID. Checks run at 0.1, 1, 3, 8, 16 and 30 seconds after panel creation. Hover the replay button to refresh after panel reuse. No click is required. Close the game and remove only the temporary file. Rebuild after updates.
