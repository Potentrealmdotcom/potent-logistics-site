const fs = require("fs"), assert = require("assert"); const s = fs.readFileSync(__dirname + "/../bodega/room.js", "utf8");
assert(!/\.crossOrigin\s*=/.test(s), "room must not set crossOrigin (host sends no CORS header)");
assert(!/getImageData|toDataURL|toBlob|readPixels/.test(s), "room must never read pixels back");
console.log("bodega-room-nocors: PASS");
// rack pull-off keeps the accuracy rule: photos come only from the piece's own numbered photo files, never another image
assert(/photoPath\(it, n\)/.test(s) && /replace\(\/\\\/\\d\+\\\.jpg\$\//.test(s), "photo n of a piece is that piece's own file");
assert(!/placeholder\.(jpg|png)|stock|generic/i.test(s), "no stand-in imagery in the room");
console.log("bodega-room accuracy: PASS");
