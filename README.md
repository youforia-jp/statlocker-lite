# Statlocker Lite

An unofficial Deadlock mod that sends a match ID to [Deadlock API](https://deadlock-api.com/ingest-cache) automatically when it recognizes the player's post-game progress. Deadlock API can recover match data from Steam and make it available to trackers including Statlocker. The mod runs inside Deadlock as a single VPK. It has no companion process, upload button, on-screen stats or API key.

**Experimental · Windows · Deadlock build 6965 · 27 December 2026.** We tested the unmodified release script in Deadlock with a simulated finish on a real saved match missing from Statlocker. Both salts appeared at the time of the request, followed by 12 player records and a public Statlocker scoreboard. An earlier lookup for that game returned HTTP 404. A freshly completed live game remains untested. This project is independent of Statlocker, Valve and Deadlock API.

## Install or remove

1. Close Deadlock. Use a setup that already loads mods from `Deadlock\game\citadel\addons`.
2. Copy **only** `build\auto\pak98_dir.vpk` or the VPK from the automatic release ZIP to that folder. Leave other mods intact. If that name is taken, choose a free `pakNN_dir.vpk` name. Two mods replacing `panorama/layout/match_details_replay_button.vxml_c` can conflict even with different filenames.
3. Launch Deadlock normally. Let the end-of-game screen load. No upload click is needed. There is no success notification. Check the match on [Statlocker](https://statlocker.gg/) later.
4. To uninstall, close Deadlock and remove just this VPK. Removing it stops future requests. Previously indexed match data can remain available.

## What gets shared

Installing the automatic edition enables a request to `https://api.deadlock-api.com/v1/matches/<match_id>/salts` for each detected finish. The script includes the numeric match ID and sometimes the `disable_steam=true` option. As with any HTTPS request, the service can see the client's IP address and browser headers. A successful lookup can make lobby results available to public trackers. The mod never reads your Steam cache, credentials, replay files, clipboard or process memory. It sends no player list or recording.

## How it works and what can fail

- The [Panorama script](src/auto.js) watches the post-game page for hero or rank progress, or completed progress with Play Again available. It waits for at least two separate match ID labels to agree across two samples. Ordinary history browsing should stay quiet. Game updates, skipped progress, unsupported modes, reused UI elements or quitting early can cause a missed or misclassified game.
- Deadlock's embedded web panel sends one request and is scheduled for removal after 25 seconds. The release hides that panel. It cannot inspect the HTTP result or guarantee publication. The mod does not retry or keep a disk queue.
- The first two requests per rolling hour in the loaded panel allow the API to ask Steam for missing data. Additional games use the database-only option. The [server can queue an eligible miss](https://github.com/deadlock-api/deadlock-api/blob/76e87e49bdfabde835ba0fc1e01b0708054d4eba/api/src/routes/v1/matches/salts.rs#L376-L425) even when it returns an error. This is best effort. The [server's limits](https://api.deadlock-api.com/openapi.json) apply independently across users and shared IPs. Local duplicate and rate counters reset if the panel is rebuilt.
- The mod requests shared match data. Companion-specific analytics and video features are outside its scope. No resource usage comparison has been measured.

## Build from source

Use Node.js 24 and [Modlock](https://docs.hyperline.gg/reference/cli) 0.1.163 for development only. In PowerShell from the repository root, provide the installed game archive and path to the executable.

```powershell
node --test probe/test.mjs probe/lookup.test.mjs probe/auto.test.mjs probe/check-match.test.mjs
$pak = "C:\Program Files (x86)\Steam\steamapps\common\Deadlock\game\citadel\pak01_dir.vpk"
node probe/build.mjs $pak "C:\path\to\modlock.exe" auto
```

The builder checks the local post-game layouts and style flags, adds the script to the replay control, compiles the archive and verifies the two files by unpacking them again. It never installs a mod. Rebuild and retest after game updates. Generated game assets stay outside Git.

To run the tests, rebuild the automatic edition and package it for distribution in a fresh checkout, use the PowerShell release script. It checks both files inside the ZIP against their SHA-256 hashes and refuses to replace an existing release.

```powershell
.\probe\release.ps1 -Archive $pak -Modlock "C:\path\to\modlock.exe" -Version "0.1.0-alpha.1"
```

Developers can run `node probe/check-match.mjs <match_id>` to check stored salt availability and player counts before and after a test. It reads the public database without requesting Steam retrieval. The checker is optional and stays outside the VPK.

See the [in-game tests](docs/vpk-test.md) for evidence, test-only builds and limitations. The [original feasibility study](docs/feasibility.md) explains the other ways to contribute match data.
