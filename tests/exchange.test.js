process.env.WORLD_CODE_HASHES = "owner:" + require("crypto").createHash("sha256").update("OWNER-TEST-1").digest("hex") + ",preview:" + require("crypto").createHash("sha256").update("PREVIEW-TEST-1").digest("hex");
process.env.WORLD_SESSION_SECRET = "s3cret-test";
const fs = require("fs"), path = require("path"), W = require("../netlify/functions/world-enter"), F = require("../netlify/functions/exchange"), L = require("../netlify/functions/lib/the-list.json"), C = require("../netlify/functions/lib/exchange-apps.json");
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log("FAIL:", m); } }; const rd = p => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
(async () => {
  const tk = async (c, ip) => JSON.parse((await W.handler({ httpMethod: "POST", headers: { "x-nf-client-connection-ip": ip }, body: JSON.stringify({ code: c }) })).body).pass;
  const owner = await tk("OWNER-TEST-1", "9.9.8.1"), prev = await tk("PREVIEW-TEST-1", "9.9.8.2");
  const get = t => F.handler({ httpMethod: "GET", headers: t ? { authorization: "Bearer " + t } : {} });
  ok((await get()).statusCode === 403 && (await get(prev)).statusCode === 403 && (await get("x")).statusCode === 403, "owner pass only");
  const r = await get(owner), j = JSON.parse(r.body); ok(r.statusCode === 200 && j.ok, "owner served");
  const want = ["B1", "B2", "B4", "B5", "B7", "B9", "B10", "B17", "B18", "B19", "B20", "B21", "B22", "B39", "A11", "C3", "C4", "A14", "A5", "A6"];
  ok(j.apps.length === 20 && want.every(id => j.apps.some(a => a.id === id)), "stocked with the 20 DONE apps");
  ok(j.apps.every(a => a.name && a.tagline && a.glyph && j.categories.includes(a.category)), "every app: name, tagline, glyph, category");
  ok(C.apps.every(a => L.items.find(i => i.id === a.listId)), "every catalog entry is on THE LIST");
  ok(j.featured === "B5", "featured Griffin");
  // standing rule: status drives presence
  const items = JSON.parse(JSON.stringify(L.items)); items.find(i => i.id === "B20").status = "BEING BUILT";
  ok(!F.catalog(items).apps.some(a => a.id === "B20") && F.catalog(items).apps.length === 19, "not DONE -> not listed");
  ok(L.items.find(i => i.id === "A17").status === "BEING BUILT", "Exchange itself is BEING BUILT");
  ok(!j.apps.some(a => a.id === "A17"), "Exchange is not an app inside itself");
  // one source: the Exchange reads the very same the-list.json the board does, so a re-seed reaches it with no extra step
  ok(JSON.stringify(F.catalog().apps) === JSON.stringify(j.apps) && require("../netlify/functions/lib/the-list.json") === L, "Exchange and board read one the-list.json");
  ok(/app store inside the World/.test(L.items.find(i => i.id === "A17").plain), "A17 carries Tony's Dec 17 ruling text");
  // surface hygiene
  const html = rd("exchange/index.html"), js = rd("exchange/exchange.js"), css = rd("exchange/exchange.css");
  ok(!/POTENT OS|Loadboard|Beat Man|Playbook|LEGIT/.test(html + js), "no app content shipped in page files");
  ok(!/POTENT/.test(html.replace(/<title>[^<]*<\/title>/, "")), "no POTENT wordmark in the page chrome");
  ok(/noindex/.test(html), "noindex");
  const hex = (css.match(/#[0-9a-fA-F]{3,6}\b/g) || []).map(x => x.toLowerCase()); const allowed = ["#ffff00", "#000", "#fff", "#ffff66", "#b8b800", "#050505", "#000000", "#080808", "#060606", "#0a0a0a", "#ffffff"];
  ok(hex.every(x => allowed.includes(x)), "palette: only black / yellow / white (+ shades of them) " + hex.filter(x => !allowed.includes(x)));
  ok(/exBtn/.test(rd("world/world.js")) && /\/exchange\//.test(rd("world/world.js")), "owner door in the Room");
  // the Jester's head is the logo: a straight crop of Tony's own art, nothing redrawn
  const { execFileSync } = require("child_process");
  const px = execFileSync("python3", ["-c", "from PIL import Image,ImageChops;a=Image.open('bodega/media/gallery/the-jester.jpg').convert('RGB').crop((435,45,835,445));b=Image.open('exchange/img/jester-head.png').convert('RGB');print(b.size==(400,400) and ImageChops.difference(a,b).getbbox() is None)"], { cwd: path.join(__dirname, "..") }).toString().trim();
  ok(px === "True", "logo = pixel-exact crop of the-jester.jpg (no redraw, no recolor)");
  ok(/jester-head\.png/.test(html) && /apple-touch-icon/.test(html) && /rel="icon"/.test(html), "logo + favicon + touch icon wired");
  console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
})();
