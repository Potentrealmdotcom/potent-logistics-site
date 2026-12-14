// G35 (Bodega audit leftovers, Tony Dec 14): supplier side is ADMIN-ONLY. Nothing public may carry supplier fields.
// (Neck labels/tags follow each product's actual supplier and customization only where that supplier allows are rules for the supplier admin build; nothing public exists to leak.)
const fs = require("fs"); let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log("FAIL:", m); } };
const cat = JSON.parse(fs.readFileSync(__dirname + "/../bodega/catalog.json", "utf8"));
const bad = /supplier|vendor|wholesale|cost|source_url|factory|dropship|cj|aliexpress|alibaba/i;
ok(cat.length > 100, "catalog loaded");
ok(cat.every(p => Object.keys(p).every(k => !bad.test(k))), "no supplier-type KEYS in the public catalog: " + [...new Set(cat.flatMap(p => Object.keys(p)).filter(k => bad.test(k)))].join());
ok(cat.every(p => !/aliexpress|alibaba|cjdropshipping|supplier/i.test(JSON.stringify(p.images || []))), "no supplier hosts in public image paths");
const pubJs = fs.readFileSync(__dirname + "/../bodega/bodega.js", "utf8") + fs.readFileSync(__dirname + "/../bodega/index.html", "utf8");
ok(!/supplier/i.test(pubJs), "the public Bodega page code never mentions a supplier");
console.log(fail ? "FAILED " + fail : "PASS"); process.exit(fail ? 1 : 0);
