import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const js=readFileSync(new URL("./lookup.js",import.meta.url),"utf8");
function setup() {
    const box={text:"Match 12345678"}, urls=[],tasks=[],panels={};
    const page={paneltype:"CitadelPostGameNew", IsValid:()=>true,
        FindChildTraverse:key=>key==="MatchID"?box:panels[key]};
    const clock={now:()=>clock.time,time:0};
    runInNewContext(js,{Date:clock,$:{
        GetContextPanel:()=>page,Schedule:(delay,fn)=>tasks.push({delay,fn}),
        CreatePanel:(type,parent,key)=>panels[key]={
            style:{},IsValid:()=>true,SetPanelEvent:(event,fn)=>{panels[key][event]=fn;},
            SetURL:url=>urls.push(url),DeleteAsync:()=>delete panels[key]
        }
    }});
    tasks.shift().fn();
    return {clock,box,urls,panels,tasks,click:panels.SLLookup.onactivate};
}
test("only a confirmed ID goes to the exact API host and duplicate clicks do not resend",()=>{
    const {click,urls}=setup();
    click(); assert.deepEqual(urls,[]);
    click(); click(); click(); click();
    assert.deepEqual(urls,["https://api.deadlock-api.com/v1/matches/12345678/salts"]);
});
test("response is optional, and the browser is disposed after 30 seconds",()=>{
    const {click,panels,tasks,urls}=setup();
    click(); click();
    assert.equal(panels.SLLookupResponse12345678.style.opacity,"0");
    click();assert.equal(panels.SLLookupResponse12345678.style.opacity,"1");
    for(let i=0;i<40;i++) tasks.splice(tasks.findIndex(t=>t.delay===0.75),1)[0].fn();
    assert(!panels.SLLookupResponse12345678);
    assert.equal(urls.length,1);
    assert(!tasks.some(t=>t.delay===0.75));
});
test("two lookups per rolling hour in this panel, even across match changes",()=>{
    const {click,box,clock,urls,panels}=setup();
    function sendAndClose(){click();click();click();click();}
    sendAndClose(); clock.time=60000; box.text="Match 12345679";sendAndClose();
    box.text="Match 12345680";clock.time=3599999;click();
    assert.match(panels.SLAction.text,/Try again/);
    assert.equal(urls.length,2);
    clock.time=3600000;sendAndClose();
    assert.equal(urls.length,3);
});
test("failure to open the browser leaves the player able to retry",()=>{
    const {click,panels,urls}=setup();
    urls.push=()=>{throw new Error("panel unavailable");};
    click();click();assert.match(panels.SLAction.text,/Could not open/);
    delete urls.push; click();click();assert.equal(urls.length,1);
});
test("changing matches requires fresh confirmation and closes stale results",()=>{
    const {click,box,urls,tasks,panels}=setup();
    click(); box.text="Match 12345679"; click(); assert.equal(urls.length,0);
    click(); assert.equal(urls.length,1);
    box.text="Match 12345680"; tasks.find(t=>t.delay===0.75).fn();
    assert(!panels.SLLookupResponse12345679);
});
test("invalid or ambiguous IDs and expired confirmation never cause a request",()=>{
    const {click,box,urls,tasks}=setup();
    click(); tasks.shift().fn(); click();
    for(const invalid of ["","1","0000000","12345678/12345679","4294967296"]){
        box.text=invalid;click();click();
    }
    assert.equal(urls.length,0);
});
