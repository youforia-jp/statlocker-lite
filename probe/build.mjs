// node probe/build.mjs <citadel/pak01_dir.vpk> <modlock executable> <auto|probe|lookup|simulation|finish-test> [test ID]
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import assert from "node:assert/strict";
import { simulationScript, finishObserver } from "./simulation.mjs";
const [, , archive, modlock = "modlock", mode = "probe"] = process.argv;
assert(["probe","lookup","auto","simulation","finish-test"].includes(mode));
if (!archive) throw Error("Supply the original citadel/pak01_dir.vpk");
const extra = mode === "finish-test" ? finishObserver(process.argv[5]) : "";
if (mode === "simulation" || mode === "finish-test") {
    assert.equal(process.argv.length, 6, "Supply one saved match ID");
} else {
    assert(process.argv.length <= 5, "Pass a saved match ID only for a simulation or finish-test");
}
const temp = mkdtempSync(join(tmpdir(), "sl-probe-"));
const run = (...args) => execFileSync(modlock, args, {encoding:"utf8"});
const resource = "panorama/layout/match_details_replay_button";
const output = resolve("build",mode==="probe" ? "" : mode,"pak98_dir.vpk");
const automatic = mode === "auto" || mode === "simulation" || mode === "finish-test";
const page = "citadel_db_page_post_game_new";
const progress = "citadel_db_post_game_progress_";
const layouts = "panorama/layout/post_game/";
const style = "panorama/styles/post_game/"+page;
const dependencies = [
    layouts+page+".vxml_c", layouts+progress+"local_player.vxml_c",
    layouts+progress+"ranked.vxml_c", style+".vcss_c"
];
function checkGameLayout(source) {
    // These elements are consulted by the script. Never pack the extra layouts.
    const read = path => readFileSync(join(source,path),"utf8");
    const dashboard = read(layouts+page+".xml");
    assert.match(dashboard, /<CitadelPostGameNew\b/);
    assert.equal(dashboard.match(/<MatchDetailsReplayButton\b/g)?.length,1,"Review the post-game hook");
    assert.equal(dashboard.match(/id="MatchID"/g)?.length,4,"Review match labels");
    for (const id of ["ScreensCarousel","Team1Screen","Team2Screen","ScoreboardScreen","GraphsScreen"]) {
        assert(dashboard.includes('id="'+id+'"'),"Missing post-game control "+id);
    }
    assert.match(read(layouts+progress+"local_player.xml"),/id="HeroLevelProgressBar"/);
    assert.match(read(layouts+progress+"ranked.xml"),/id="RankEffects"/);
    const css = read(style+".css");
    for (const flag of ["ProgressState_None","ProgressState_Loading","ProgressState_Completed","CanPlayAgain"]) {
        assert(css.includes("."+flag),"Review post-game state "+flag);
    }
}
try {
    const source = join(temp,"source");
    const content = join(temp,"content");
    mkdirSync(resolve(output,".."),{recursive:true});
    mkdirSync(join(content,"panorama/layout"),{recursive:true});
    mkdirSync(join(content,"panorama/scripts"),{recursive:true});
    run("vpk","unpack","--decompile",archive,source,resource+".vxml_c",...(automatic ? dependencies : []));
    if (automatic) checkGameLayout(source);
    const xml = readFileSync(join(source,resource+".xml"),"utf8");
    assert(xml.includes('id="ReplayButtonBody"') && xml.includes("{s:ButtonText}"));
    assert(!xml.includes("<scripts>") && !xml.includes("onmouseover="), "Review new game layout");
    let js = readFileSync(new URL(automatic ? "../src/auto.js" : "./"+mode+".js",import.meta.url),"utf8");
    if (mode === "simulation") js = simulationScript(js, process.argv[5]);
    js = js.replace(/\r\n/g,"\n");
    if (mode === "auto" || extra) {
        assert(!/SLTest|TEST_MATCH_ID|harness|SetHasClass|SetPanelEvent|\b[1-9]\d{7,8}\b/.test(js),
            "Review unexpected test hooks, UI actions or match IDs in the release");
        assert.deepEqual(js.match(/https?:\/\/[^"]+/g),["https://api.deadlock-api.com/v1/matches/"]);
        assert(js.includes("/salts?disable_steam=true"),"Release must always pass disable_steam=true");
    }
    const keys = mode==="probe" ? js.match(/var fields = \{([\s\S]*?)\};/)[1].match(/"\w+"/g).map(s=>JSON.parse(s)) : [];
    const labels = keys.flatMap(k => ["s","d"].map(f =>
        '<Label id="SL_'+f+k+'" text="{'+f+':'+k+'}" />'));
    const observer = extra ? '<include src="s2r://panorama/scripts/sl_finish_test.vjs_c" />' : "";
    const scripts = xml.replace("</styles>", '</styles>\n<scripts><include src="s2r://panorama/scripts/sl_probe.vjs_c" />'+observer+'</scripts>');
    assert.notEqual(scripts,xml,"No insertion point in the replay control");
    const modified = mode!=="probe" ? scripts : scripts.replace("</MatchDetailsReplayButton>", '<Panel visible="false" hittest="false"><Label id="SL_control" text="{s:ButtonText}" />'+labels.join("")+'</Panel></MatchDetailsReplayButton>');
    writeFileSync(join(content,resource+".xml"),modified);
    writeFileSync(join(content,"panorama/scripts/sl_probe.js"),js);
    if (extra) writeFileSync(join(content,"panorama/scripts/sl_finish_test.js"),extra);
    const candidate = join(temp,"pak98_dir.vpk");
    run("panorama","compile",content,"--output",candidate,"--addon","sl_probe");
    const listing = run("vpk","list",candidate);
    assert.equal(listing.trim().split(/\r?\n/).length,extra ? 3 : 2);
    const verify = join(temp,"verify");
    run("vpk","unpack","--decompile",candidate,verify);
    const checked = readFileSync(join(verify,resource+".xml"),"utf8");
    for (const token of ["CitadelMatchDetailsReplayClicked()", "CitadelMatchDetailsDeleteReplay()", "sl_probe.vjs", ...(mode==="probe"?["SL_control","SL_dmetadata_salt"]:[])]) assert(checked.includes(token),token);
    assert.equal(readFileSync(join(verify,"panorama/scripts/sl_probe.js"),"utf8").replace(/\r\n/g,"\n").trim(),js.trim());
    if (extra) {
        assert(checked.includes("sl_finish_test.vjs"));
        assert.equal(readFileSync(join(verify,"panorama/scripts/sl_finish_test.js"),"utf8")
            .replace(/\r\n/g,"\n").trim(),extra.trim());
        const script = "panorama/scripts/sl_probe.vjs_c";
        const compiled = (vpk,dir) => {
            run("vpk","unpack",vpk,join(temp,dir),script);
            return readFileSync(join(temp,dir,script));
        };
        assert.deepEqual(compiled(candidate,"test"),compiled(resolve("build/auto/pak98_dir.vpk"),"release"),
            "Test script differs from release. Rebuild auto first.");
    }
    copyFileSync(candidate,output);
    console.log(output,listing);
} finally {
    rmSync(temp,{recursive:true,force:true});
}
