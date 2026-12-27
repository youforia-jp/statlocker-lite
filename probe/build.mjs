// node probe/build.mjs <path to citadel/pak01_dir.vpk> [path to modlock executable]
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
const [, , archive, modlock = "modlock", mode = "probe"] = process.argv;
assert(["probe","lookup"].includes(mode));
if (!archive) throw Error("Supply the original citadel/pak01_dir.vpk");
const temp = mkdtempSync(join(tmpdir(), "sl-probe-"));
const run = (...args) => execFileSync(modlock, args, {encoding:"utf8"});
const resource = "panorama/layout/match_details_replay_button";
const output = resolve(mode==="lookup" ? "build/lookup/pak98_dir.vpk" : "build/pak98_dir.vpk");
try {
    const source = join(temp,"source");
    const content = join(temp,"content");
    mkdirSync(resolve(output,".."),{recursive:true});
    mkdirSync(join(content,"panorama/layout"),{recursive:true});
    mkdirSync(join(content,"panorama/scripts"),{recursive:true});
    run("vpk","unpack","--decompile",archive,source,resource+".vxml_c");
    const xml = readFileSync(join(source,resource+".xml"),"utf8");
    assert(xml.includes('id="ReplayButtonBody"') && xml.includes("{s:ButtonText}"));
    assert(!xml.includes("<scripts>") && !xml.includes("onmouseover="), "Review new game layout");
    const js = readFileSync(new URL("./"+mode+".js",import.meta.url),"utf8");
    const keys = mode==="probe" ? js.match(/var fields = \{([\s\S]*?)\};/)[1].match(/"\w+"/g).map(s=>JSON.parse(s)) : [];
    const labels = keys.flatMap(k => ["s","d"].map(f =>
        '<Label id="SL_'+f+k+'" text="{'+f+':'+k+'}" />'));
    const scripts = xml.replace("</styles>", '</styles>\n<scripts><include src="s2r://panorama/scripts/sl_probe.vjs_c" /></scripts>');
    const modified = mode==="lookup" ? scripts : scripts.replace("</MatchDetailsReplayButton>", '<Panel visible="false" hittest="false"><Label id="SL_control" text="{s:ButtonText}" />'+labels.join("")+'</Panel></MatchDetailsReplayButton>');
    writeFileSync(join(content,resource+".xml"),modified);
    writeFileSync(join(content,"panorama/scripts/sl_probe.js"),js);
    run("panorama","compile",content,"--output",output,"--addon","sl_probe");
    const listing = run("vpk","list",output);
    assert.equal(listing.trim().split(/\r?\n/).length,2);
    const verify = join(temp,"verify");
    run("vpk","unpack","--decompile",output,verify);
    const checked = readFileSync(join(verify,resource+".xml"),"utf8");
    for (const token of ["CitadelMatchDetailsReplayClicked()", "CitadelMatchDetailsDeleteReplay()", "sl_probe.vjs", ...(mode==="probe"?["SL_control","SL_dmetadata_salt"]:[])]) assert(checked.includes(token),token);
    assert.equal(readFileSync(join(verify,"panorama/scripts/sl_probe.js"),"utf8").trim(),js.trim());
    console.log(output,listing);
} finally {
    rmSync(temp,{recursive:true,force:true});
}
