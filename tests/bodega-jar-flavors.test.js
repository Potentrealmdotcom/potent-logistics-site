const J = require("../bodega/jar-flavors.json"); let p = 0, f = 0; const ok = (c, m) => { if (c) p++; else { f++; console.log("FAIL:", m); } };
const g = J.flavors.find(x => /GRIFFIN/.test(x.name));
ok(J.flavors.length === 5, "five flavors");
ok(g.genetics === "Jelly Breath × Permanent Marker" && !/Mendo|Granddaddy/.test(JSON.stringify(J.flavors.map(x => x.genetics))), "Griffin's Breath = Jelly Breath × Permanent Marker (catalog governs)");
ok(g.priceUsd === 150 && J.flavors.filter(x => x !== g).every(x => x.priceUsd === 100), "prices: Griffin's $150, the rest $100");
ok(/not independently verified/.test(J.disclaimer), "lab disclaimer carried");
ok(J.grabba.tubeUsd === 2.5 && J.grabba.tenPackUsd === 25, "grabba $2.50 / $25");
console.log(p + " passed, " + f + " failed"); process.exit(f ? 1 : 0);
