import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

function testSource(file, id) {
    assert(typeof id === "string" && /^[1-9]\d{5,9}$/.test(id) && Number(id) < 4294967295,
        "Pass one saved match ID");
    const raw = readFileSync(new URL(file, import.meta.url), "utf8").replace(/\r\n/g,"\n");
    assert.equal(raw.split("TEST_MATCH_ID").length, 2);
    return raw.replace("TEST_MATCH_ID",id);
}

export function finishObserver(id) {
    const observer = testSource("./finish-observer.js", id);
    assert.doesNotMatch(observer, /SetURL|CitadelHTMLPanel|https?:|DispatchEvent|CitadelPostGamePlayAgain/);
    return observer;
}

// Instrument an isolated test build. No change to the detector, URL or web panel.
export function simulationScript(source, id) {
    const fixture = testSource("./simulation.js", id);
    const before = (anchor, injection) => {
        assert.equal(source.split(anchor).length, 2, "Review simulation hook " + anchor);
        source = source.replace(anchor, () => injection + "\n        " + anchor);
    };
    before("var root = $.GetContextPanel();", fixture);
    before("var state = inspect();", "harness.prepare(page, readID());");
    before("return state;", "harness.report(page, state, readID());");
    before("browser.SetURL(", "harness.observe(id);");
    return source;
}
