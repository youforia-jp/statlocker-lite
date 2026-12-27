// Runs inside the post-game replay control. No live HUD or manual upload control.
(function () {
    "use strict";
    var root = $.GetContextPanel();
    var page, pending = "", previous = "", historySample = "", handled = false;
    var attempted = {}, direct = [], labels = [];
    var screens = ["Team1Screen", "Team2Screen", "ScoreboardScreen", "GraphsScreen"];

    function readID() {
        // The carousel can reuse controls while another match is loading.
        var id = "", count = 0;
        for (var i = 0; i < screens.length; i++) {
            var box = labels[i];
            if (!box || !box.IsValid()) {
                var section = page.FindChildTraverse(screens[i]);
                box = labels[i] = section && section.FindChildTraverse("MatchID");
            }
            if (!box) continue;
            var parts = String(box.text || "").match(/[0-9]+/g);
            if (!parts) continue;
            if (parts.length !== 1 || !/^[1-9][0-9]{5,9}$/.test(parts[0]) ||
                Number(parts[0]) >= 4294967295 || (id && id !== parts[0])) return "";
            id = parts[0];
            count++;
        }
        return count >= 2 ? id : "";
    }

    function inspect() {
        var state = {
            none: page.BHasClass("ProgressState_None"),
            loading: page.BHasClass("ProgressState_Loading"),
            complete: page.BHasClass("ProgressState_Completed"),
            again: page.BHasClass("CanPlayAgain"),
            personal: false
        };
        if (!state.none && !state.loading && !(state.complete && state.again)) {
            var carousel = page.FindChildTraverse("ScreensCarousel");
            state.personal = !!(carousel && (carousel.FindChildTraverse("HeroLevelProgressBar") ||
                carousel.FindChildTraverse("RankEffects")));
        }
        return state;
    }

    function request(id) {
        if (attempted[id]) return;
        attempted[id] = true;
        var now = Date.now();
        direct = direct.filter(function (at) { return now - at < 3600000; });
        // Only two attempts per hour may ask for a Steam fallback. Additional games
        // use the database-only option, which can queue eligible missing matches.
        var suffix = direct.length < 2 ? "" : "?disable_steam=true";
        var browser;
        try {
            browser = $.CreatePanel("CitadelHTMLPanel", page, "SLRequest" + id);
            browser.hittest = false;
            browser.style.width = "1px";
            browser.style.height = "1px";
            browser.style.opacity = "0";
            browser.SetURL("https://api.deadlock-api.com/v1/matches/" + id + "/salts" + suffix);
            if (!suffix) direct.push(now);
        } catch (_) {
            $.Msg("Statlocker Lite: unable to start lookup");
        } finally {
            if (browser) $.Schedule(25, function () {
                if (browser.IsValid()) browser.DeleteAsync(0);
            });
        }
    }

    function tick() {
        if (!root.IsValid() || !page.IsValid()) return;
        if (page.visible === false) {
            pending = historySample = "";
            handled = false;
            $.Schedule(1, tick);
            return;
        }
        var state = inspect();
        var delay = 1;
        if (state.none || state.loading || !(state.personal || (state.complete && state.again))) {
            // Saved scoreboards can also be Completed. Ignore their IDs when
            // the next post-game progression appears before its labels refresh.
            handled = false;
            if (!state.loading && (state.none || state.complete)) {
                var old = readID();
                if (old && old === historySample) previous = old;
                historySample = old;
            } else {
                historySample = "";
            }
            if (state.loading) delay = 0.25;
            pending = "";
        } else if (!handled) {
            historySample = "";
            var id = readID();
            if (id && id !== previous && id === pending) {
                handled = true;
                previous = id;
                request(id);
            } else if (id !== previous) {
                delay = 0.35;
            }
            pending = id;
        }
        $.Schedule(delay, tick);
    }

    $.Schedule(0.1, function () {
        if (!root.IsValid()) return;
        page = root;
        for (var n = 0; page && n < 10; n++) {
            if (page.paneltype === "CitadelPostGameNew" || page.id === "CitadelPostGameNew" ||
                (page.BHasClass("DashboardPage") && page.FindChildTraverse("ScreensCarousel"))) {
                tick();
                return;
            }
            page = page.GetParent();
        }
    });
})();
