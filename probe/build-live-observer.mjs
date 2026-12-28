// node probe/build-live-observer.mjs <citadel/pak01_dir.vpk> <modlock executable>
// Builds build/live-test/pak98_dir.vpk with the unmodified compiled auto script
// plus the read-only probe/live-observer.js banner.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";

const [, , archive, modlock] = process.argv;
if (!archive || !modlock) throw Error("Supply <citadel/pak01_dir.vpk> <modlock executable>");

const releaseVpk = resolve("build/auto/pak98_dir.vpk");
const output = resolve("build/live-test/pak98_dir.vpk");
const resource = "panorama/layout/match_details_replay_button";
const temp = mkdtempSync(join(tmpdir(), "sl-live-"));
const run = (...args) => execFileSync(modlock, args, { encoding: "utf8" });

try {
    const source = join(temp, "source");
    const content = join(temp, "content");
    mkdirSync(resolve(output, ".."), { recursive: true });
    mkdirSync(join(content, "panorama/layout"), { recursive: true });
    mkdirSync(join(content, "panorama/scripts"), { recursive: true });

    run("vpk", "unpack", "--decompile", archive, source, resource + ".vxml_c");
    const xml = readFileSync(join(source, resource + ".xml"), "utf8");
    assert(xml.includes('id="ReplayButtonBody"') && xml.includes("{s:ButtonText}"));
    assert(!xml.includes("<scripts>"), "Review new game layout");

    const autoJs = readFileSync(new URL("../src/auto.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
    const obsJs = readFileSync(new URL("./live-observer.js", import.meta.url), "utf8").replace(/\r\n/g, "\n");
    assert(autoJs.includes("/salts?disable_steam=true"), "Release must always pass disable_steam=true");
    assert(!/SetHasClass|SetURL|CreatePanel\("CitadelHTMLPanel"/.test(obsJs), "Observer must be read-only");

    const modified = xml.replace(
        "</styles>",
        '</styles>\n<scripts><include src="s2r://panorama/scripts/sl_probe.vjs_c" /><include src="s2r://panorama/scripts/sl_live_observer.vjs_c" /></scripts>'
    );
    assert.notEqual(modified, xml, "No insertion point in replay control");

    writeFileSync(join(content, resource + ".xml"), modified);
    writeFileSync(join(content, "panorama/scripts/sl_probe.js"), autoJs);
    writeFileSync(join(content, "panorama/scripts/sl_live_observer.js"), obsJs);

    const candidate = join(temp, "pak98_dir.vpk");
    run("panorama", "compile", content, "--output", candidate, "--addon", "sl_probe");
    const listing = run("vpk", "list", candidate);
    assert.equal(listing.trim().split(/\r?\n/).length, 3);

    const verify = join(temp, "verify");
    run("vpk", "unpack", "--decompile", candidate, verify);
    const checked = readFileSync(join(verify, resource + ".xml"), "utf8");
    for (const token of ["CitadelMatchDetailsReplayClicked()", "CitadelMatchDetailsDeleteReplay()", "sl_probe.vjs", "sl_live_observer.vjs"]) {
        assert(checked.includes(token), token);
    }

    const script = "panorama/scripts/sl_probe.vjs_c";
    const compiled = (vpk, dir) => {
        run("vpk", "unpack", vpk, join(temp, dir), script);
        return readFileSync(join(temp, dir, script));
    };
    assert.deepEqual(compiled(candidate, "test"), compiled(releaseVpk, "release"),
        "Compiled sl_probe.vjs_c differs from build/auto/pak98_dir.vpk");

    copyFileSync(candidate, output);
    console.log(output, listing);
} finally {
    rmSync(temp, { recursive: true, force: true });
}
