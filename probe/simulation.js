// Inserted by the simulation build only. No ID is compiled into the release.
var harness = (function () {
    var target = "TEST_MATCH_ID", started = 0, banner, calls = 0, marker;
    var phase = "Observing", blocked = 0;
    return {
        // Modify only temporary Panorama controls. The real detector reads them normally.
        prepare: function (host, id) {
            if (id !== target) return;
            if (!started) started = Date.now();
            var elapsed = Date.now() - started;
            host.SetHasClass("ProgressState_None", false);
            host.SetHasClass("ProgressState_Loading", elapsed < 2500);
            phase = "Simulated loading";
            if (elapsed >= 2500) {
                phase = "Simulated personal progress";
                if (!marker) {
                    marker = $.CreatePanel("Panel", host.FindChildTraverse("Team1Screen"), "HeroLevelProgressBar");
                    marker.visible = false;
                }
            }
        },
        report: function (host, state, id) {
            if (!banner) {
                banner = $.CreatePanel("Label", host, "SLTest");
                banner.hittest = false;
                banner.style.horizontalAlign = "center";
                banner.style.verticalAlign = "top";
                banner.style.marginTop = "72px";
                banner.style.padding = "9px";
                banner.style.color = "#afffeb";
                banner.style.backgroundColor = "#0a1e28ff";
                banner.style.fontSize = "19px";
                banner.style.zIndex = "999";
            }
            var info = "None " + Number(state.none) + "   Loading " + Number(state.loading) +
                "   Completed " + Number(state.complete) + "   Play again " + Number(state.again) +
                "   Personal " + Number(state.personal);
            banner.text = "SL test   " + (id || "Waiting") + "   " + phase + "   Requests " + calls +
                "   Blocked " + blocked + "\n" + info + "   " + host.paneltype;
        },
        observe: function (id) {
            if (id !== target || calls > 0) {
                blocked++;
                throw Error("Test restricted to one known match");
            }
            calls++;
        }
    };
})();
