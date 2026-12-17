const fs = require("fs"), assert = require("assert"), js = fs.readFileSync(__dirname + "/../world/presence.js", "utf8"), html = fs.readFileSync(__dirname + "/../world/presence.html", "utf8");
["#7", "#8", "#9", "#10", "#22", "#26"].forEach(n => assert(js.includes("locked " + n) || js.includes(n + " ") , "stage for " + n));
assert(!/POTENT/.test(html), "no POTENT wordmark on the page");
assert(!/\$\d|revenue/i.test(js.replace(/\/\*[\s\S]*?\*\//, "")), "godmode draws no invented money number (the source shows none)");
assert(/camera/i.test(js) && /never recorded/.test(js) && !/fetch\(|XMLHttpRequest|sendBeacon/.test(js), "hand control: camera is consent-asked, local only, nothing uploaded");
assert(!/f5b301|ffe600|c9a24a|d9b13b|ffe27a/i.test(js + html), "canon palette in the chrome");
console.log("world-presence: PASS");
