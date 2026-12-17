process.env.WORLD_CODE_HASHES = "owner:" + require("crypto").createHash("sha256").update("OWNER-TEST-1").digest("hex") + ",preview:" + require("crypto").createHash("sha256").update("PREVIEW-TEST-1").digest("hex");
process.env.WORLD_SESSION_SECRET = "s3cret-test";
const fs = require("fs"), path = require("path"), W = require("../netlify/functions/world-enter"), F = require("../netlify/functions/the-list"), D = require("../netlify/functions/lib/the-list.json");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } }; const rd = p => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
(async () => {
  const tk = async (c, ip) => JSON.parse((await W.handler({ httpMethod: "POST", headers: { "x-nf-client-connection-ip": ip }, body: JSON.stringify({ code: c }) })).body).pass;
  const owner = await tk("OWNER-TEST-1", "9.9.9.1"), prev = await tk("PREVIEW-TEST-1", "9.9.9.2");
  const get = tok => F.handler({ httpMethod: "GET", headers: tok ? { authorization: "Bearer " + tok } : {} });
  ok((await get()).statusCode === 403, "no pass: refused"); ok((await get(prev)).statusCode === 403, "preview/member pass: refused"); ok((await get("garbage")).statusCode === 403, "bad token refused");
  const r = await get(owner), j = JSON.parse(r.body);
  ok(r.statusCode === 200 && j.ok, "owner pass: served");
  ok(j.items.length === 142 && j.summary.total === 142, "142 items");
  ok(j.items.filter(i => i.part === 2).length === 98 && j.items.filter(i => i.part === 3).length === 44, "98 builds + 44 back-end pieces");
  const by = g => j.items.filter(i => i.group === g).length;
  ok(by("A") === 26 && by("B") === 45 && by("C") === 11 && by("D") === 16, "Part 2 groups 26/45/11/16");
  ok([9, 5, 10, 6, 5, 6, 1, 2].every((n, k) => by("§" + (k + 1)) === n), "Part 3 sections 9/5/10/6/5/6/1/2");
  ok(j.items.every(i => D.statuses.includes(i.status) && i.name && i.plain && i.source), "every item: name, plain line, source, valid status");
  ok(new Set(j.items.map(i => i.id)).size === 142, "ids unique");
  ok(Object.values(j.summary.counts).reduce((a, b) => a + b, 0) === 142 && j.summary.done === j.summary.counts.DONE, "summary adds up");
  ok(D.statuses.join() === "DONE,BEING BUILT,WAITING ON TONY,NOT STARTED,PARKED", "the five statuses");
  // flipping a status moves the bar
  const items = JSON.parse(JSON.stringify(D.items)); items.find(i => i.id === "B8").status = "DONE"; ok(F.summarize(items).done === F.summarize(D.items).done + 1, "flip one -> done count +1");
  // no data on the public page; no POTENT wordmark in the surface's own chrome; palette
  const html = rd("world/list.html"), js = rd("world/list.js"), css = rd("world/list.css");
  ok(!/Mucusless|NOIR|Elevate|ƏLEVATE|Casino/.test(html + js), "no list content shipped in the page files");
  ok(!/POTENT/.test(html.replace(/<title>.*?<\/title>/, "")) && !/POTENT/.test(js + css), "no POTENT wordmark on the surface"); ok(/eye-gold/.test(html) && /PRÄDƏKT/.test(html), "gold eye + ['PRÄDƏKT]®");
  ok(!/#[0-9a-f]{3,6}/i.test(css.replace(/#(FFFF00|fff|000|070707|080808|0a0a0a|6b6b00)\b/gi, "").replace(/\d+,\d+,\d+/g, "")), "palette: black / #FFFF00 / white only");
  ok(/noindex/.test(html), "noindex"); ok(!j.items.some(i => /POTENT/.test(i.groupName)), "section headings carry no POTENT wordmark");
  ok(/tier === "owner"/.test(js) && /listButton\(\); exchangeButton\(\); nexusButton\(\)/.test(rd("world/world.js")), "button only inside the owner branch of the World");
  console.log("the-list:", pass, "passed", fail, "failed"); if (fail) process.exitCode = 1;
})();
