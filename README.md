# Statlocker Lite

An independent feasibility study for a Deadlock match uploader. The goal is to improve community match coverage without recording gameplay, drawing an overlay or running live analysis.

**Diagnostic prototype · 27 December 2026.** The [VPK probe](docs/vpk-test.md) read the correct ID in three past matches on Deadlock build 6965. It found no salts and sends nothing. This project is unaffiliated with Statlocker, Deadlock API and Valve.

## What works today

[Deadlock API's upload page](https://deadlock-api.com/ingest-cache#upload) lets a player contribute cached matches in a browser. The service names Statlocker among the trackers it supplies. No Statlocker API key is needed for that route.

For automatic uploads, [Deadlock API Ingest](https://github.com/deadlock-api/deadlock-api-ingest/tree/v0.5.1) can run only during a Steam game session. Its default installation has broader access than this project needs. See the [research and test plan](docs/feasibility.md) before trying it.

## Decision

Direct submission needs a new salt. The tested UI surfaces do not supply one. For players who want only a VPK installed, investigate a user-initiated match lookup through Deadlock API. Its server can sometimes retrieve missing salts from Steam. The fallback is rate limited and unverified in-game.

See the [live findings and reproduction steps](docs/vpk-test.md) and the [initial comparison](docs/feasibility.md).
