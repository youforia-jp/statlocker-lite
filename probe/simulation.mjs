import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

// Instrument an isolated test build. No change to the detector, URL or web panel.
export function simulationScript(source, id) {
    assert(/^[1-9]\d{5,9}$/.test(id) && Number(id) < 4294967295, "Pass one saved match ID");
    const fixture = readFileSync(new URL("./simulation.js", import.meta.url), "utf8")
        .replace("TEST_MATCH_ID", id);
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
