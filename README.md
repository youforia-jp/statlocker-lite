# Statlocker Lite

An independent feasibility study for a Deadlock match uploader. The goal is to improve community match coverage without recording gameplay, drawing an overlay or running live analysis.

**Research only · 27 December 2026.** No installer or mod is included. This project is unaffiliated with Statlocker, Deadlock API and Valve.

## What works today

[Deadlock API's upload page](https://deadlock-api.com/ingest-cache#upload) lets a player contribute cached matches in a browser. The service names Statlocker among the trackers it supplies. No Statlocker API key is needed for that route.

For automatic uploads, [Deadlock API Ingest](https://github.com/deadlock-api/deadlock-api-ingest/tree/v0.5.1) can run only during a Steam game session. Its default installation has broader access than this project needs. See the [research and test plan](docs/feasibility.md) before trying it.

## Decision

Keep a GameBanana `.vpk` as the preferred format if a supported way to access match download details emerges. A mod can surface a match ID, but the community ingestion service also needs a new metadata or replay salt. No verified VPK-only source for those values turned up.

Start by testing the existing browser upload on a missing match. If automatic contribution is needed, compare a cache-only session with the browser result before writing a new client.
