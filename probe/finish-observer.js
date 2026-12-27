// Developer-only second script. Observe the unmodified release on one saved
// game's Completed screen. Simulate the availability flag without pressing a button.
(function () {
    "use strict";
    var target = "TEST_MATCH_ID", page = $.GetContextPanel(), banner;
    var started = 0, seen = 0, button, originalVisibility;
    var changed = false, finished = false;

    function match() {
        var screens = ["Team1Screen", "Team2Screen", "ScoreboardScreen", "GraphsScreen"];
        var id = "", count = 0;
        for (var n = 0; n < screens.length; n++) {
            var area = page.FindChildTraverse(screens[n]);
            var box = area && area.FindChildTraverse("MatchID");
            var digits = box && String(box.text || "").match(/[0-9]+/g);
            if (!digits) continue;
            if (digits.length !== 1 || (id && id !== digits[0])) return "";
            id = digits[0];
            count++;
        }
        return count >= 2 ? id : "";
    }

    function restore() {
        if (!changed) return;
        page.SetHasClass("CanPlayAgain", false);
        if (button && button.IsValid()) button.visible = originalVisibility;
        changed = false;
    }

    function observe() {
        if (!page || !page.IsValid() || finished) return;
        var id = match(), now = Date.now();
        var web = page.FindChildTraverse("SLRequest" + target);
        var message = "Waiting for saved match";
        if (web && !seen) seen = now;
        if (seen) {
            restore();
            var life = ((now - seen) / 1000).toFixed(1);
            message = (web ? "Request panel open " : "Request panel removed after ") + life + "s";
            finished = !web || now - seen >= 35000;
        } else if (started && (id !== target || now - started >= 7000 || page.visible === false)) {
            restore();
            message = "Stopped without observing a request panel";
            finished = true;
        } else if (id === target && page.visible !== false && page.BHasClass("ProgressState_Completed") &&
            !page.BHasClass("ProgressState_None") && !page.BHasClass("ProgressState_Loading")) {
            if (!started && !page.BHasClass("CanPlayAgain")) {
                button = page.FindChildTraverse("PlayAgainButton");
                if (button) {
                    originalVisibility = button.visible;
                    button.visible = false;
                    started = now;
                    changed = true;
                }
            }
            if (changed) {
                page.SetHasClass("CanPlayAgain", true);
                message = "Simulating fast finish";
            }
        }
        banner.text = "SL test    " + (id || "Loading") + "    " + message;
        if (!finished) $.Schedule(0.15, observe);
    }

    $.Schedule(0.05, function () {
        for (var depth = 0; page && page.IsValid() && depth < 10; depth++) {
            if (page.paneltype === "CitadelPostGameNew") {
                banner = $.CreatePanel("Label", page, "SLFinishTest");
                banner.hittest = false;
                banner.style.horizontalAlign = "center";
                banner.style.verticalAlign = "top";
                banner.style.marginTop = "72px";
                banner.style.padding = "9px";
                banner.style.color = "#afffeb";
                banner.style.backgroundColor = "#0a1e28ff";
                banner.style.fontSize = "19px";
                banner.style.zIndex = "999";
                observe();
                return;
            }
            page = page.GetParent();
        }
    });
})();
