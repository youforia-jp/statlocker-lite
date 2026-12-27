// Read only the post-game panel and its replay controls. No network, disk or clipboard.
(function () {
    var root = $.GetContextPanel();
    var fields = {
        meta: ["metadata_salt", "metadataSalt", "MetadataSalt", "MetaDataSalt", "meta_salt"],
        replay: ["replay_salt", "replaySalt", "ReplaySalt", "demo_salt"],
        group: ["replay_group_id", "replayGroupId", "ReplayGroupID", "cluster_id", "clusterId"],
        url: ["replay_url", "replayUrl", "ReplayURL", "metadata_url", "metadataUrl", "download_url", "url"]
    };
    function read(fn) {
        try { return fn(); } catch (_) { return undefined; }
    }
    function check() {
        if (!root.IsValid()) return;
        var nodes = [root.FindChildTraverse("ReplayButtonBody"), root.FindChildTraverse("ReplayIcon")];
        var page = root, id = "", box;
        for (var depth = 0; page && depth < 10; depth++) {
            nodes.push(page);
            box = page.FindChildTraverse("MatchID");
            if (box) {
                var digits = String(box.text).replace(/[,\s.]/g, "").match(/[1-9][0-9]{5,19}/);
                if (digits) id = digits[0];
            }
            if (page.paneltype === "CitadelPostGameNew" || page.id === "CitadelPostGameNew") break;
            if (box && page.FindChildTraverse("ScreensCarousel")) break;
            page = page.GetParent();
        }
        var hits = {}, methods = {}, hints = [], members = {};
        // Inspect only member names. Never call discovered methods.
        function namesOf(object) {
            var names = [];
            for (var n = 0; object && n < 6 && object !== Object.prototype; n++) {
                names = names.concat(read(function () { return Object.getOwnPropertyNames(object); }) || []);
                object = read(function () { return Object.getPrototypeOf(object); });
            }
            return names;
        }
        function listHints(object, prefix) {
            namesOf(object).forEach(function (name) {
                if (!/^[a-zA-Z_$][a-zA-Z_$0-9]{0,60}$/.test(name)) return;
                members[prefix + name] = true;
                if (/salt|replay|meta_?data|download|match|demoURL|cluster|progressdata/i.test(name) &&
                    hints.indexOf(prefix + name) < 0) hints.push(prefix + name);
            });
        }
        listHints($, "$.");
        if (typeof globalThis !== "undefined") {
            listHints(globalThis, "global.");
            namesOf(globalThis).forEach(function (name) {
                if (!/^(Game|GameUI|GameEvents|Citadel|CitadelUI|[A-Za-z_]+API)$/.test(name)) return;
                var descriptor = read(function () { return Object.getOwnPropertyDescriptor(globalThis, name); });
                if (descriptor && descriptor.value) listHints(descriptor.value, name + ".");
            });
        }
        function examine(type, value, source) {
            if (typeof value !== "number" && typeof value !== "string") return;
            if (type === "url") {
                var url = /^https?:\/\/replay(\d+)\.valve\.net\/1422450\/(\d+)_(\d+)\.(meta|dem)\.bz2$/.exec(value);
                if (url && url[2] === id && Number(url[3]) > 0 && Number(url[3]) <= 4294967295) {
                    hits.url = source;
                    hits[url[4] === "meta" ? "meta" : "replay"] = source;
                    hits.group = source;
                }
            } else if (/^[1-9]\d{0,9}$/.test(String(value)) && Number(value) <= 4294967295) {
                hits[type] = source;
            }
        }
        function inspect(panel, i) {
            if (!panel) return;
            var data = read(function () { return panel.Data(); });
            listHints(panel, "panel.");
            if (data) listHints(data, "data.");
            Object.keys(fields).forEach(function (kind) {
                fields[kind].forEach(function (key) {
                    var src = i + "." + key;
                    examine(kind, read(function () { return panel[key]; }), "property " + src);
                    if (data) examine(kind, read(function () { return data[key]; }), "data " + src);
                    ["GetAttributeString", "GetAttributeInt", "GetDialogVariable", "GetDialogVariableInt"].forEach(function (method) {
                        if (typeof panel[method] !== "function") return;
                        var value = read(function () {
                            var result = method.indexOf("Attribute") > 0 ?
                                panel[method](key, method === "GetAttributeInt" ? -1 : "") : panel[method](key);
                            methods[method] = true;
                            return result;
                        });
                        examine(kind, value, method + " " + src);
                    });
                });
            });
        }
        nodes.forEach(inspect);
        function bound(key) {
            var label = root.FindChildTraverse("SL_" + key);
            return label ? label.text : "";
        }
        Object.keys(fields).forEach(function (type) {
            fields[type].forEach(function (key) {
                ["s", "d"].forEach(function (format) {
                    examine(type, bound(format + key), "binding " + format + key);
                });
            });
        });
        var control = bound("control");
        var status = "SL probe   ID " + (id || "?") + "   UI " + (control && !/[{}]/.test(control) ? "OK" : "?") +
            "   meta " + (hits.meta || "-") + "   replay " + (hits.replay || "-") +
            "   group " + (hits.group || "-") + "   URL " + (hits.url || "-") +
            "\n" + Object.keys(methods).join(" ") + "   members " + Object.keys(members).length +
            "   nodes " + nodes.length + "\n" + (hints.join(" ") || "No related names");
        var host = page || root;
        var label = host.FindChildTraverse("SLProbeResult") || $.CreatePanel("Label", host, "SLProbeResult");
        label.hittest = false;
        label.style.horizontalAlign = "center";
        label.style.verticalAlign = "top";
        label.style.marginTop = "80px";
        label.style.backgroundColor = "#10202aff";
        label.style.color = "#a0ffdb";
        label.style.fontSize = "20px";
        label.style.maxWidth = "1450px";
        label.style.padding = "8px";
        label.style.zIndex = "999";
        label.text = status;
    }
    function sample() {
        try { check(); } catch (_) { $.Msg("SL probe: panel unavailable"); }
    }
    // Finite checks for asynchronous loading. Hover repeats a check for reused panels.
    $.Schedule(0.1, function () {
        if (!root.IsValid()) return;
        var button = root.FindChildTraverse("ReplayButtonBody");
        if (button) button.SetPanelEvent("onmouseover", sample);
        sample();
    });
    [1, 3, 8, 16, 30].forEach(function (delay) { $.Schedule(delay, sample); });
})();
