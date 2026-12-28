// Historical prototype only — do NOT distribute publicly (omits ?disable_steam=true).
// A deliberate lookup from the post-game screen. No background network calls.
(function () {
    var root = $.GetContextPanel();
    var page, button, label, response, active = "", pending = "", recent = [];
    var generation = 0, opened = false;
    function matchId() {
        var box = page.FindChildTraverse("MatchID");
        var found = box && String(box.text).match(/[0-9]+/g);
        if (!found || found.length !== 1 || !/^[1-9][0-9]{5,9}$/.test(found[0]) ||
            Number(found[0]) >= 4294967295) return "";
        return found[0];
    }
    function reset() {
        if (response && response.IsValid()) response.DeleteAsync(0);
        response = null;
        generation++;
        opened = false;
        pending = active = "";
        label.text = "Statlocker Lite   •   Request missing match";
        button.style.backgroundColor = "#133830fa";
    }
    function notice(text) {
        reset();
        var current = generation;
        label.text = text;
        $.Schedule(6, function () { if (button.IsValid() && current === generation) reset(); });
    }
    function activate() {
        var id = matchId();
        if (response) {
            if (active !== id || opened) { reset(); return; }
            response.style.opacity = "1";
            opened = true;
            label.text = "Deadlock API   •   Match " + id + "   •   Close response";
            return;
        }
        if (!id) { notice("Waiting for a valid match ID"); return; }
        var now = Date.now();
        recent = recent.filter(function (entry) { return now - entry.at < 3600000; });
        if (recent.some(function (entry) { return entry.id === id; })) {
            notice("Already requested this match   •   Check Statlocker in a few minutes");
            return;
        }
        if (recent.length >= 2) {
            var minutes = Math.ceil((recent[0].at + 3600000 - now) / 60000);
            notice("Two requests this hour   •   Try again in " + minutes + " min");
            return;
        }
        if (pending !== id) {
            reset();
            var current = generation;
            pending = id;
            label.text = "Send match " + id + " to api.deadlock-api.com?   Click to confirm";
            button.style.backgroundColor = "#674018ff";
            $.Schedule(10, function () { if (button.IsValid() && current === generation && pending === id) reset(); });
            return;
        }
        generation++;
        pending = "";
        active = id;
        try {
            response = $.CreatePanel("CitadelHTMLPanel", page, "SLLookupResponse" + id);
            response.hittest = false;
            response.style.horizontalAlign = "center";
            response.style.verticalAlign = "top";
            response.style.marginTop = "132px";
            response.style.width = "1080px";
            response.style.height = "265px";
            response.style.backgroundColor = "#10202aff";
            response.style.zIndex = "998";
            response.style.opacity = "0";
            response.SetURL("https://api.deadlock-api.com/v1/matches/" + id + "/salts");
            recent.push({id:id, at:now});
            label.text = "Requested " + id + "   •   Check Statlocker in a few minutes   •   View API response";
            button.style.backgroundColor = "#133830fa";
            watch(id, generation, 40);
        } catch (_) {
            notice("Could not open the API panel");
        }
    }
    function watch(id, current, checksLeft) {
        if (!page.IsValid() || !button.IsValid() || active !== id || current !== generation) return;
        if (!checksLeft || matchId() !== id) { reset(); return; }
        $.Schedule(0.75, function () { watch(id, current, checksLeft - 1); });
    }
    $.Schedule(0.1, function () {
        if (!root.IsValid()) return;
        page = root;
        for (var n = 0; n < 10 && page; n++) {
            if (page.paneltype === "CitadelPostGameNew" || page.id === "CitadelPostGameNew" ||
                page.FindChildTraverse("ScreensCarousel")) break;
            page = page.GetParent();
        }
        if (!page || page.FindChildTraverse("SLLookup")) return;
        button = $.CreatePanel("Button", page, "SLLookup");
        button.style.horizontalAlign = "center";
        button.style.verticalAlign = "top";
        button.style.marginTop = "76px";
        button.style.zIndex = "999";
        button.style.padding = "10px 18px";
        button.style.borderRadius = "6px";
        label = $.CreatePanel("Label", button, "SLAction");
        label.hittest = false;
        label.style.fontSize = "20px";
        label.style.color = "#f1ffed";
        reset();
        button.SetPanelEvent("onactivate", activate);
    });
})();
