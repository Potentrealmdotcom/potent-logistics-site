const fs = require("fs"), assert = require("assert"), d = __dirname + "/../bodega/";
const strip = s => s.replace(/voice\.potentworld\.online|potentworld\.online|potent-bodega[-\w]*|potentmulticity/gi, "");
// 1) the POTENT wordmark is off the room and shop surfaces: header, hero, title, footer, placeholders, room mark (product names/data are Tony's call and not checked here)
const idx = fs.readFileSync(d + "index.html", "utf8"), room = fs.readFileSync(d + "room.html", "utf8"), live = fs.readFileSync(d + "live.html", "utf8");
["<title>", 'class="brand-word"', 'class="hero-title"', 'class="kicker"', 'class="footer-brand"'].forEach(k => { (idx.split(k).slice(1)).forEach(t => assert(!/POTENT/.test(t.slice(0, 120).split("</")[0]), "no POTENT wordmark at " + k)); });
assert(!/POTENT/.test(strip(room)), "room page has no POTENT");
assert(!/<span>POTENT<\/span>/.test(live + fs.readFileSync(d + "bodega.js", "utf8")), "grey POTENT placeholder block is gone");
assert(/PRÄDƏKT/.test(idx) && /PRÄDƏKT/.test(room) && /eye-gold\.png/.test(room + idx), "public brand is the gold eye + ['PRÄDƏKT]®");
// 2) palette: black / white / electric yellow #FFFF00 only; the drifted amber/muted gold is gone; room is dark
const css = ["bodega.css", "room.css", "vault.css"].map(f => fs.readFileSync(d + f, "utf8")).join("\n") + fs.readFileSync(d + "vault.js", "utf8") + fs.readFileSync(d + "room.js", "utf8");
assert(!/f5b301|c9a24a|b98d5a|8a6f4a|201,162,74/i.test(css), "no amber / muted gold");
assert(/--yellow:#FFFF00/.test(css), "yellow is #FFFF00");
assert(/html,body\{[^}]*background:#000/.test(fs.readFileSync(d + "room.css", "utf8")), "room page is dark (no white void)");
assert(!fs.existsSync(d + "studio.css"), "light studio sheet removed");
const fsx = require("fs"), root = __dirname + "/../";
["world/world.css", "world/back.js", "world/room3d.js", "world/world.js", "noir/noir.css", "aegis/drive.css", "aceheals/aceheals.css", "aceheals/aceheals.js"].forEach(f => assert(!/f5b301|ffe600|c9a24a|ffe27a|d9b13b|ffe08a|217,177,59|255,226,122/i.test(fsx.readFileSync(root + f, "utf8")), "canon yellow only in " + f));
console.log("bodega-brand-palette: PASS");
