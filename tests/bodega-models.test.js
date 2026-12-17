const fs = require("fs"), assert = require("assert"), d = __dirname + "/../bodega/";
const idx = JSON.parse(fs.readFileSync(d + "models/index.json", "utf8")), cat = JSON.parse(fs.readFileSync(d + "catalog.json", "utf8")).map(p => p.handle);
assert(Array.isArray(idx.handles) && idx.handles.every(h => cat.includes(h) && fs.existsSync(d + "models/" + h + ".glb")), "every indexed model is a real product handle with its .glb present");
fs.readdirSync(d + "models").filter(f => /\.glb$/.test(f)).forEach(f => assert(idx.handles.includes(f.replace(/\.glb$/, "")), "model file not in index (run scripts/bodega-models-index.js): " + f));
const room = fs.readFileSync(d + "room.js", "utf8"), shop = fs.readFileSync(d + "bodega.js", "utf8");
assert(/models\/index\.json/.test(room) && /<model-viewer|"model-viewer"/.test(room) && /skip: has3\(/.test(room), "room swaps the photo card for the model per slot, photo stays when no model");
assert(/models\/" \+ encodeURIComponent\(handle\) \+ "\.glb/.test(shop), "shop TRUE 3D mode keys on models/<handle>.glb");
console.log("bodega-models: PASS");
// AR path (Tony Dec 17): the same .glb opens in the customer's own space at real scale (webxr / scene-viewer / quick-look)
{ const fs2 = require("fs"), a = fs2.readFileSync(__dirname + "/../bodega/bodega.js", "utf8"), b = fs2.readFileSync(__dirname + "/../bodega/room.js", "utf8");
  [a, b].forEach(t => { if (!/ar-modes/.test(t) || !/ar-scale", "fixed"|ar-scale="fixed"/.test(t) || !/SEE IT IN YOUR SPACE/.test(t)) { console.log("FAIL: AR path missing"); process.exit(1); } });
  console.log("AR path wired (shop + room)"); }
