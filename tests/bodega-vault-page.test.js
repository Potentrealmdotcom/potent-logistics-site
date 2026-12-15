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
