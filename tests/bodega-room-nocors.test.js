const fs = require("fs"), assert = require("assert"); const s = fs.readFileSync(__dirname + "/../bodega/room.js", "utf8");
assert(!/\.crossOrigin\s*=/.test(s), "room must not set crossOrigin (host sends no CORS header)");
assert(!/getImageData|toDataURL|toBlob|readPixels/.test(s), "room must never read pixels back");
console.log("bodega-room-nocors: PASS");
