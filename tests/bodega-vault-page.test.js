const fs = require("fs"), assert = require("assert"); const s = fs.readFileSync(__dirname + "/../bodega/vault.js", "utf8");
// the machine stock is only what Tony listed; a price shows only where he stated one ($50 items)
const stock = JSON.parse(s.match(/var STOCK = (\[[\s\S]*?\]);/)[1].replace(/(\w+):/g, '"$1":'));
assert.deepStrictEqual(stock.map(x => x.n), ["GRABBA", "MOON ROCKS", "POWER BAND", "STUDDED BELT", "GLASSES", "HATS", "ACCESSORIES", "POTENT MISFITS"]);
stock.forEach(x => { if (x.p) assert(["GRABBA", "POWER BAND", "STUDDED BELT"].includes(x.n) && x.p === "$50", x.n); });
assert(!/Jarvis/i.test(s)); assert(!/getImageData|toDataURL/.test(s));
assert(/jester\.webp/.test(s) && /art owed/.test(s), "Jester art slot is labelled, no invented character");
// the Room links to the machine; V1 shop untouched by the vault
assert(/vault\.html/.test(fs.readFileSync(__dirname + "/../bodega/room.js", "utf8")));
console.log("bodega-vault-page: PASS");
// Tony's two art pieces hang in the gallery exactly as supplied (Dec 17): byte-identical files, no price/copy invented, no stretch
{ const crypto = require("crypto"), path = require("path"), B = p => path.join(__dirname, "..", "bodega", p);
  const art = JSON.parse(fs.readFileSync(B("gallery-art.json"), "utf8"));
  assert.deepStrictEqual(art.map(a => a.handle), ["prader-mouth", "the-jester"]);
  art.forEach(a => { assert(fs.existsSync(B(a.img)), a.img); assert(!/potent/i.test(a.title), "no POTENT wordmark in labels"); });
  const sha = f => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
  assert.strictEqual(sha(B("media/gallery/potent-prader-mouth.jpg")), "606efadbd75ac6afb51b629b3a59cdc5acab580f2c3eca3c575f38a46c4a7875"); assert.strictEqual(sha(B("media/gallery/the-jester.jpg")), "9b629b8abbf853c00f1d3344fd892dff6579f48372b356f1460f4752b3e9a4bb");
  assert(/gallery-art\.json/.test(s) && /e\.art/.test(s) && /price: ""/.test(s));
  console.log("bodega-vault-page: Tony's art pieces PASS"); }
