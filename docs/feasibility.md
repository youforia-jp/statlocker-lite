# Can we contribute matches without the full Companion?

Initial desk research on 27 December 2026 used public documentation and source code. The [subsequent in-game tests](vpk-test.md) established that a VPK can ask Deadlock API to look up a match by ID. That option is now implemented in the [automatic edition](../README.md).

## The route that reaches Statlocker

[Statlocker Companion](https://www.statlocker.gg/deadlock-companion-app) combines match uploads with clips and live analysis. [Statlocker's feature guide](https://www.statlocker.gg/features) distinguishes shared Deadlock API data from extra details its native client contributes. Shared coverage is the relevant goal here. Companion-exclusive details may remain unavailable.

[Deadlock API's ingestion FAQ](https://deadlock-api.com/ingest-cache) explicitly lists Statlocker as a downstream tracker. A player can contribute the information needed to find a match for the whole lobby. Neither publication time nor inclusion of every match is guaranteed.

The [Statlocker developer API](https://statlocker.gg/api) documents match retrieval, including a batch lookup that accepts match IDs. I found no documented public match submission operation there. Keep the developer key private. It might be useful later for an optional lookup, but it should never ship inside a VPK or client.

## Why direct salt submission needs more than an ID

1. Steam can cache the addresses of Deadlock metadata and replay downloads. These include a match ID, a server cluster and a value called a salt that helps locate a particular file. The [browser scanner](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/website/src/lib/ingest-cache-scanner.ts) extracts these locally. It does not need to send the replay itself.
2. Deadlock API lists `POST /v1/matches/salts` under Internal in its [OpenAPI specification](https://api.deadlock-api.com/openapi.json). The schema only requires `match_id`. The [server implementation](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/routes/v1/matches/ingest_salts.rs) filters out entries unless they contribute a previously missing metadata or replay salt. An ID alone can return HTTP 200 with `salts_ingested: 0`. A duplicate can too. A positive count indicates new information, not confirmed publication.
3. [Statlocker Integration](https://gamebanana.com/mods/675877) advertises profile links and lookup features. [Custom Match History](https://gamebanana.com/mods/737391) demonstrates saving custom match IDs and performing lookups through a web page. Neither demonstrates extracting salts. The [Panorama storage guide](https://gamebanana.com/tuts/20545) reports no general local file API in the game's UI scripting environment. A web panel alone would still lack automatic access to Steam's cache.

The automatic VPK uses the [server-side GET lookup](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/routes/v1/matches/salts.rs#L369-L555). This lets the server retrieve eligible salts from Steam. The options below remain useful when server-side retrieval is unavailable.

## Options for a Windows pilot

| Option | What the player does | Trade-off |
| --- | --- | --- |
| [One-time browser upload](https://deadlock-api.com/ingest-cache#upload) | Select Steam's `appcache\httpcache` folder after playing. | No install or resident process. Repeat for later sessions. Can include other cached matches. |
| [Ingest v0.5.1](https://github.com/deadlock-api/deadlock-api-ingest/tree/v0.5.1) in Steam launch mode | Run the separate executable with the game and disable memory reading. | Automatic while playing. Adds a launch dependency and can miss uncached games. |
| New cache-only helper | Watch for new cache entries during play or scan once after exit. | Control over scope and resource usage. Still a separate program. Justified only if the existing choices fall short. |

For a future pilot, the upstream [command-line implementation](https://github.com/deadlock-api/deadlock-api-ingest/blob/v0.5.1/src/main.rs) supports `--once --no-memory --no-gc` for a one-time cache pass. A Steam launch template for a standalone copy is `"C:\path\to\deadlock-api-ingest.exe" --no-memory --no-gc -- %command%`. These are source-reviewed options, untested here. The wrapper skips Game Coordinator recovery and exits with the game. Keep a copy of existing launch options before testing.

The normal installer enables autostart. An independently running default instance can read game memory and use saved Steam sessions for friend and missing-match lookups. Wrapper flags do not change another process. Even cache-only Ingest can send the Steam account ID for attribution. The browser option sends match IDs and salts without the account ID, according to the FAQ. Neither cache scan proves that the player participated in each cached match.

## How to decide whether to build

1. With consent, pick a recently completed match missing from Statlocker. Record its ID privately and check its initial status on both services. Open its post-match details in Deadlock so Steam has a chance to cache metadata.
2. Try the browser upload once. Record the number found and newly accepted. Check that specific match on both services after processing. A batch count alone cannot identify which match was new. Other players can contribute the same match independently.
3. Across several sessions, compare automatic cache-only detection with the in-game match history. Include a case where the player exits immediately. Measure CPU time, peak working set, disk reads, launch delay and whether a process remains after exit. Compare against the game alone and the full Companion with clipping disabled. No performance figures have been measured yet.
4. If building a helper, first validate detection offline using synthetic data. Limit reads to relevant cache entries, merge duplicate references, avoid raw cache logs, and disclose exactly what is sent before enabling uploads. Confirm third-party use of the Internal route with Deadlock API before public distribution.
