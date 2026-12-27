// A deliberate lookup from the post-game screen. No background network calls.
(function () {
    var root = $.GetContextPanel();
    var page, button, label, response, active = "", pending = "", sent = {};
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
        pending = active = "";
        label.text = "Check match on Deadlock API";
        button.style.backgroundColor = "#133830fa";
    }
    function activate() {
        var id = matchId();
        if (response) { reset(); return; }
        if (!id) { label.text = "Waiting for a valid match ID"; return; }
        if (sent[id]) { label.text = "Already requested " + id + " this session"; return; }
        if (pending !== id) {
            pending = id;
            label.text = "Send match " + id + " to api.deadlock-api.com?   Click to confirm";
            button.style.backgroundColor = "#674018ff";
            $.Schedule(10, function () { if (button.IsValid() && pending === id) reset(); });
            return;
        }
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
            response.style.backgroundColor = "#ffffffff";
            response.style.zIndex = "998";
            sent[id] = true;
            response.SetURL("https://api.deadlock-api.com/v1/matches/" + id + "/salts");
            label.text = "Deadlock API  •  Match " + id + "  •  Close response";
            button.style.backgroundColor = "#133830fa";
            watch(id);
        } catch (_) {
            reset();
            label.text = "Could not open the API panel";
        }
    }
    function watch(id) {
        if (!page.IsValid() || !button.IsValid() || active !== id) return;
        if (matchId() !== id) { reset(); return; }
        $.Schedule(0.75, function () { watch(id); });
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
