// The garment sorter: no misfiles, every one of the 317 items placed, committed families.json matches a fresh derivation.
const fs = require("fs"), F = require("../scripts/bodega-families"); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL:", m); } };
const cat = JSON.parse(fs.readFileSync(__dirname + "/../bodega/catalog.json", "utf8")), cur = JSON.parse(fs.readFileSync(__dirname + "/../bodega/families.json", "utf8")), fresh = F.build(cat);
ok(cat.length === 317, "317 products"); ok(JSON.stringify(cur) === JSON.stringify(fresh), "families.json matches the catalog (run node scripts/bodega-families.js)");
const by = t => cat.filter(p => p.title === t).map(p => cur[p.handle].family);
ok(by("Contrast Collar Short-Sleeve Polo Shirt").every(f => f === "shirt"), "short-sleeve polo is a shirt, never shorts");
ok(cat.filter(p => /short[ -]?sleeve/i.test(p.title) && !/shorts?\b(?!\w)/i.test(p.title.replace(/short[ -]?sleeve/ig, ""))).every(p => cur[p.handle].family !== "shorts"), "no short-sleeve item sits under shorts");
ok(by("Unisex Vintage Wash Boxy Raw Hem Denim T-Shirt").every(f => f === "tee"), "denim T-shirt is a tee");
ok(cat.filter(p => /ring/i.test(p.title) && /signet/i.test(p.title)).every(p => cur[p.handle].family === "jewelry"), "the signet ring is jewelry");
ok(cat.filter(p => /\bjeans?\b/i.test(p.title)).every(p => cur[p.handle].family === "jeans"), "every 'jeans' title is jeans");
ok(cat.filter(p => /hoodie/i.test(p.title)).every(p => cur[p.handle].family === "hoodie"), "every hoodie title is a hoodie");
ok(cat.filter(p => /\bjersey\b/i.test(p.title) && !/tank/i.test(p.title)).every(p => cur[p.handle].family === "jersey" || p.title === "Unisex Jersey- only 10 made"), "jerseys are jerseys");
ok(!Object.values(cur).some(v => v.family === "unknown"), "nothing left unknown");
ok(cat.filter(p => /\bshorts?\b/i.test(p.title.replace(/short[ -]?(sleeve|brim)/ig, ""))).every(p => cur[p.handle].family === "shorts"), "every real 'shorts' title is shorts");
console.log(fail ? "FAILED " + fail : "PASS"); process.exit(fail ? 1 : 0);
