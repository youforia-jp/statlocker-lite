import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {simulationScript,finishObserver} from "./simulation.mjs";
const js=readFileSync(new URL("../src/auto.js",import.meta.url),"utf8");
const url=id=>"https://api.deadlock-api.com/v1/matches/"+id+"/salts";
function fixture(source=js,observer=""){
    let time=0;
    const state={id:"12345678",other:"",none:true,loading:false,complete:false,again:false,
        personal:false,valid:true,boxValid:true,urls:[],open:0,tasks:[],logs:[],
        labels:4,revision:0,finds:0,browsers:[],
        playButton:{visible:true,IsValid:()=>state.valid}};
    const classes={ProgressState_None:"none",ProgressState_Loading:"loading",
        ProgressState_Completed:"complete",CanPlayAgain:"again"};
    const page=state.page={paneltype:"CitadelPostGameNew",visible:true,IsValid:()=>state.valid,
        BHasClass:key=>state[classes[key]],
        SetHasClass:(key,value)=>{state[classes[key]]=value;},
        FindChildTraverse:key=>{
            if(key==="PlayAgainButton")return state.playButton;
            if(key.startsWith("SLRequest"))return state.browsers.find(b=>b.id===key&&b.IsValid());
            if(key==="ScreensCarousel") return {FindChildTraverse:marker=>
                (marker==="HeroLevelProgressBar"&&state.personal)||(marker==="RankEffects"&&state.rank)?{}:null};
            const slot=["Team1Screen","Team2Screen","ScoreboardScreen","GraphsScreen"].indexOf(key);
            if(slot>=0 && slot<state.labels) return {FindChildTraverse:name=>{
                assert.equal(name,"MatchID");state.finds++;
                const rev=state.revision;
                return state.boxValid?{IsValid:()=>rev===state.revision&&state.valid&&state.boxValid,
                    get text(){return "Match "+(slot===0&&state.other||state.id);}}:null;
            }};
        }};
    const container={GetParent:()=>page,IsValid:()=>state.valid,BHasClass:()=>false,FindChildTraverse:page.FindChildTraverse};
    const root={GetParent:()=>container,IsValid:()=>state.valid,BHasClass:()=>false};
    const $={GetContextPanel:()=>root,Schedule:(delay,fn)=>state.tasks.push({at:time+delay,fn}),
        Msg:message=>state.logs.push(message),
        CreatePanel:(type,host,key)=>{
            if(type==="Label"&&(source!==js||observer)){state.banner={style:{}};return state.banner;}
            if(type==="Panel"&&source!==js){assert.equal(key,"HeroLevelProgressBar");state.personal=true;return {};}
            assert.equal(host,page);
            assert.equal(type,"CitadelHTMLPanel");state.open++;
            const browser={style:{},id:key,IsValid:()=>state.valid&&!browser.removed,
                DeleteAsync:()=>{state.open--;browser.removed=true;},
                SetURL:u=>{if(state.fail)throw Error("offline");state.urls.push(u);}};
            state.browsers.push(browser);return browser;
        }};
    const env={Date:{now:()=>time*1000},$};
    runInNewContext(source,env);
    if(observer)runInNewContext(observer,env);
    state.advance=seconds=>{
        const end=time+seconds;
        while(state.tasks.length){
            state.tasks.sort((a,b)=>a.at-b.at);
            if(state.tasks[0].at>end)break;
            const task=state.tasks.shift();time=task.at;task.fn();
        }
        time=end;
    };
    state.start=id=>{state.id=id; state.none=false; state.loading=true; state.advance(1.2);
        state.loading=false;state.personal=true;state.advance(1.2);};
    return state;
}
test("ordinary history and stale controls cause no traffic",()=>{
    const s=fixture(); s.advance(4);s.id="12345679";s.personal=s.again=true;s.advance(6);
    assert.deepEqual(s.urls,[]);
});
test("post-game progression fires without clicks and releases the browser",()=>{
    const s=fixture();s.start("12345678");assert.deepEqual(s.urls,[url(s.id)]);
    assert.equal(s.open,1);s.advance(30);assert.equal(s.open,0);assert.equal(s.urls.length,1);
    s.valid=false;s.advance(3);assert.equal(s.tasks.length,0);
});
test("fast skip with completed state and play again is recognized",()=>{
    const s=fixture();s.none=false;s.complete=true;s.advance(2);
    assert.equal(s.urls.length,0);s.id="12345679";s.again=true;s.advance(2);assert.deepEqual(s.urls,[url(s.id)]);
});
test("waits through old, conflicting, missing and invalid labels",()=>{
    const s=fixture();s.advance(2);s.start(s.id);
    s.other="12345678";s.id="12345679";s.advance(2);s.other="";
    for(const id of ["","0","123456 789","4294967295"]){s.id=id;s.advance(2);}
    assert.deepEqual(s.urls,[]);s.id="12345680";s.advance(1);assert.deepEqual(s.urls,[url(s.id)]);
});
test("changed match resets stability, and leaving for history cancels pending send",()=>{
    const s=fixture(); s.none=false;s.personal=true;s.advance(0.2);
    s.id="12345679";s.advance(0.3);s.none=true;s.advance(6);assert.equal(s.urls.length,0);
});
test("two Steam fallback attempts per hour, database-only at the limit, no duplicate after expiry",()=>{
    const s=fixture();s.start("12345678");s.start("12345679");s.start("12345678");s.start("12345680");
    assert.deepEqual(s.urls,[url("12345678"),url("12345679"),url("12345680")+"?disable_steam=true"]);
    s.advance(3601);s.start("12345678");s.start("12345681");
    assert.equal(s.urls.length,4);assert.equal(s.urls[3],url("12345681"));
});
test("an unavailable browser never spins or retries the same result",()=>{
    const s=fixture();s.fail=true;s.start("12345678");s.advance(60);
    assert.equal(s.logs.length,1);assert.equal(s.open,0);assert.deepEqual(s.urls,[]);
});
test("hidden page resets pending match, and invalid label cache re-queries",()=>{
    const s=fixture();s.none=false;s.personal=true;s.advance(0.2);
    s.page.visible=false;s.advance(1.5);assert.deepEqual(s.urls,[]);
    s.page.visible=true;s.id="12345679";s.boxValid=false;s.advance(0.2);s.boxValid=true;s.advance(1.2);
    assert.deepEqual(s.urls,[url("12345679")]);
});
test("a real history page can be Completed with no play-again or progress",()=>{
    const s=fixture();s.none=false;s.complete=true;s.advance(8);
    assert.equal(s.finds,4);assert.deepEqual(s.urls,[]);
    s.loading=true;s.advance(2);s.loading=false;s.rank=true;s.advance(2);
    assert.deepEqual(s.urls,[]);
    s.revision++;s.id="12345679";s.advance(2);
    assert.deepEqual(s.urls,[url(s.id)]);assert.equal(s.finds,8);
});
test("needs two labels and a visible page, then only one request in this progression",()=>{
    const s=fixture();s.none=false;s.page.visible=false;s.personal=true;s.advance(3);
    assert.equal(s.finds,0);s.page.visible=true;s.labels=1;s.advance(3);assert.equal(s.urls.length,0);
    s.labels=2;s.advance(2);assert.deepEqual(s.urls,[url(s.id)]);
    s.id="12345679";s.advance(10);assert.equal(s.urls.length,1);
    assert.equal(s.browsers[0].hittest,false);assert.equal(s.browsers[0].style.opacity,"0");
});
test("simulation changes only UI signals and restricts the request to the saved match",()=>{
    const target="12345679";const s=fixture(simulationScript(js,target));
    s.complete=true;s.none=false;s.advance(5);assert.equal(s.urls.length,0);
    s.id=target;s.advance(2);assert.equal(s.loading,true);assert.equal(s.urls.length,0);
    s.advance(5);assert.deepEqual(s.urls,[url(target)]);assert.equal(s.browsers[0].style.opacity,"0");
    assert.match(s.banner.text,/Requests 1 +Blocked 0/);
    s.start("12345680");s.advance(30);
    assert.equal(s.open,0);assert.deepEqual(s.urls,[url(target)]);assert.match(s.banner.text,/Blocked 1/);
});
test("rejects unsafe test targets and keeps test UI out of the release",()=>{
    for(const id of [undefined,12345678,"0","12345678/xyz","4294967295","12345678?foo=bar"]){
        assert.throws(()=>simulationScript(js,id));
        assert.throws(()=>finishObserver(id));
    }
    assert.doesNotMatch(js,/harness|TEST_MATCH_ID|SetHasClass|SLTest|SetPanelEvent/);
});

test("independent fast-finish observer exercises the release, restores the UI and sees removal",()=>{
    const id="12345679", s=fixture(js,finishObserver(id));
    s.complete=true;s.none=false;s.advance(4);
    assert.deepEqual(s.urls,[]);assert.equal(s.playButton.visible,true);
    s.id=id;s.advance(0.3);
    assert.equal(s.again,true);assert.equal(s.playButton.visible,false);
    s.advance(2);assert.deepEqual(s.urls,[url(id)]);
    assert.match(s.banner.text,/Request panel open/);
    assert.equal(s.again,false);assert.equal(s.playButton.visible,true);
    s.advance(30);assert.equal(s.open,0);assert.equal(s.urls.length,1);
    assert.match(s.banner.text,/removed after 25\.\ds/);
});

test("observer abandons an interrupted signal without enabling Play Again",()=>{
    const s=fixture(js,finishObserver("12345678"));
    s.complete=true;s.none=false;s.advance(0.2);
    assert.equal(s.again,true);s.id="12345679";s.advance(5);
    assert.deepEqual(s.urls,[]);assert.equal(s.again,false);
    assert.equal(s.playButton.visible,true);assert.match(s.banner.text,/Stopped/);
});

test("observer leaves native controls alone and restores after a missing panel",()=>{
    const observer=finishObserver("12345678");
    const active=fixture(js,observer);
    active.none=false;active.complete=true;active.again=true;active.advance(4);
    assert.equal(active.again,true);assert.equal(active.playButton.visible,true);
    const inactive=fixture("(function(){})();",observer);
    inactive.none=false;inactive.complete=true;inactive.advance(9);
    assert.equal(inactive.again,false);assert.equal(inactive.playButton.visible,true);
    assert.match(inactive.banner.text,/Stopped/);
});
