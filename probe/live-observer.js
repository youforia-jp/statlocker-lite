// Developer-only read-only observer for live post-game verification.
// Never modifies game controls, classes, buttons, or makes network requests.
(function () {
    "use strict";
    var root = $.GetContextPanel();
    var screens = ["Team1Screen", "Team2Screen", "ScoreboardScreen", "GraphsScreen"];
    var page, banner, start = Date.now(), lastSig = "", log = [];
    var reqId = "", reqFirst = 0, reqRemoved = 0;

    function readLabels() {
        var counts = {}, found = 0, distinct = 0, chosen = "";
        for (var i = 0; i < screens.length; i++) {
            var section = page.FindChildTraverse(screens[i]);
            var box = section && section.FindChildTraverse("MatchID");
            if (!box) continue;
            var parts = String(box.text || "").match(/[0-9]+/g);
            if (!parts) continue;
            found++;
            if (parts.length !== 1 || !/^[1-9][0-9]{5,9}$/.test(parts[0]) || Number(parts[0]) >= 4294967295) {
                return { id: "", note: "bad:" + parts.join("/") };
            }
            var id = parts[0];
            if (!counts[id]) {
                counts[id] = 0;
                distinct++;
                chosen = id;
            }
            counts[id]++;
        }
        if (distinct > 1) return { id: "", note: "conflict(" + found + ")" };
        if (!distinct) return { id: "", note: "0/4" };
        return { id: chosen, note: found + "/4" };
    }

    function tick() {
        if (!root.IsValid() || !page.IsValid()) return;
        var now = Date.now();
        var elapsed = ((now - start) / 1000).toFixed(1);
        var carousel = page.FindChildTraverse("ScreensCarousel");
        var N = Number(page.BHasClass("ProgressState_None"));
        var L = Number(page.BHasClass("ProgressState_Loading"));
        var C = Number(page.BHasClass("ProgressState_Completed"));
        var A = Number(page.BHasClass("CanPlayAgain"));
        var H = Number(!!(carousel && carousel.FindChildTraverse("HeroLevelProgressBar")));
        var R = Number(!!(carousel && carousel.FindChildTraverse("RankEffects")));
        var V = Number(page.visible !== false);
        var lbl = readLabels();

        var checkId = reqId || lbl.id;
        var web = checkId ? page.FindChildTraverse("SLRequest" + checkId) : null;
        if (web && !reqFirst) {
            reqId = checkId;
            reqFirst = now;
        } else if (reqFirst && !web && !reqRemoved) {
            reqRemoved = now;
        }

        var flags = "N" + N + " L" + L + " C" + C + " A" + A + " H" + H + " R" + R + " V" + V;
        var sig = (lbl.id || lbl.note) + "|" + flags + "|" + (web ? "REQ1" : "REQ0");
        if (sig !== lastSig) {
            lastSig = sig;
            log.push("t=" + elapsed + "s " + (lbl.id || "-") + "(" + lbl.note + ") " + flags + (web ? " REQ" : ""));
            if (log.length > 4) log.shift();
        }

        var reqText = "REQ: none";
        if (reqFirst && web) {
            reqText = "REQ: OPEN " + reqId + " (" + ((now - reqFirst) / 1000).toFixed(1) + "s)";
        } else if (reqFirst && reqRemoved) {
            reqText = "REQ: DONE " + reqId + " (" + ((reqRemoved - reqFirst) / 1000).toFixed(1) + "s)";
        }

        if (banner && banner.IsValid()) {
            banner.text = "SL live diag  |  " + (lbl.id || "waiting") + " (" + lbl.note + ")  |  " +
                flags + "  |  " + reqText + "  |  " + page.paneltype + "\n" + log.join("\n");
        }
        $.Schedule(0.2, tick);
    }

    $.Schedule(0.1, function () {
        if (!root.IsValid()) return;
        page = root;
        for (var n = 0; page && n < 10; n++) {
            if (page.paneltype === "CitadelPostGameNew" || page.id === "CitadelPostGameNew" ||
                (page.BHasClass("DashboardPage") && page.FindChildTraverse("ScreensCarousel"))) {
                banner = $.CreatePanel("Label", page, "SLLiveDiag");
                banner.hittest = false;
                banner.style.horizontalAlign = "center";
                banner.style.verticalAlign = "top";
                banner.style.marginTop = "72px";
                banner.style.padding = "8px 12px";
                banner.style.color = "#afffeb";
                banner.style.backgroundColor = "#0a1e28ee";
                banner.style.fontSize = "17px";
                banner.style.zIndex = "999";
                tick();
                return;
            }
            page = page.GetParent();
        }
    });
})();
