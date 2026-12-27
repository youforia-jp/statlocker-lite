import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { test } from "node:test";
import assert from "node:assert/strict";
const js=readFileSync(new URL("./probe.js",import.meta.url),"utf8");
function simulate(values={}, bindings={}, id="Match ID 12345678") {
    const result={}, tasks=[];
    const button={ SetPanelEvent(name,fn) { assert.equal(name,"onmouseover"); this.hover=fn; } };
    const parent={paneltype:"CitadelPostGameNew", FindChildTraverse(key) {
        return key==="MatchID" ? {text:id} : null;
    }};
    const root={
        IsValid:()=>true, GetParent:()=>parent, Data:()=>values,
        GetAttributeInt:(key,fallback)=>fallback, GetAttributeString:()=>"",
        FindChildTraverse(key) {
            if (key==="ReplayButtonBody") return button;
            if (key==="SL_control") return {text:"Download"};
            if (Object.hasOwn(bindings,key)) return {text:bindings[key]};
        }
    };
    runInNewContext(js,{$:{GetContextPanel:()=>root,Schedule:(t,fn)=>tasks.push(fn),
        CreatePanel:(type,host)=>{assert.equal(host,parent);result.style={};return result;},
        Msg:assert.fail}});
    assert.equal(tasks.length,6);
    tasks.forEach(fn=>fn());
    button.hover();
    return result.text;
}
test("ID only is a negative result",()=>{
    assert.match(simulate(),/ID 12345678 +UI OK +meta - +replay - +group - +URL -/);
});
test("reports sources without exposing raw salts",()=>{
    const report=simulate({metadata_salt:4294967295},{SL_sreplay_salt:"1239876"});
    assert.match(report,/meta data .*replay binding/);
    assert.doesNotMatch(report,/4294967295|1239876/);
});
test("rejects wrong match, overflow and placeholders",()=>{
    const report=simulate({metadata_salt:4294967296,replay_url:"http://replay1.valve.net/1422450/12345679_24.dem.bz2"},{SL_dreplay_salt:"{d:replay_salt}"});
    assert.match(report,/meta - +replay - +group - +URL -/);
});
test("matching Valve file reference implies a candidate",()=>{
    assert.match(simulate({url:"http://replay1.valve.net/1422450/12345678_24.dem.bz2"}),/replay data .*group data .*URL data/);
});
