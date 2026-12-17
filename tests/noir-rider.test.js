// NOIR rider page: Chat's simplified structure (Dec 17). Offer first, form second.
const fs = require("fs"), assert = require("assert"), r = f => fs.readFileSync(__dirname + "/../noir/" + f, "utf8");
const html = r("index.html"), js = r("rider.js"), css = r("rider.css");
const order = ["brandName", "Private rides, booked ahead.", "goJoin", "goBook", "goSign", 'id="tiles"', "goRoute", 'data-go="memberships"', 'data-go="fleet"', 'data-go="help"'];
let at = html.indexOf("<body>"); order.forEach(k => { const i = html.indexOf(k, at); assert(i > -1, "home order: " + k); at = i; });
assert(html.includes("by ['PRÄDƏKT]®") && !/potent/i.test(html + js + css), "brand lockup kept, no Potent on NOIR");
assert(html.includes("Your own recurring ride.") && html.includes("Set your schedule once."), "standing route shortcut words");
["One-Time Ride", "Standing Route", "Airport", "Date Night", "Full Day", "Assisted Ride"].forEach(t => assert(js.includes('"' + t + '"'), "tile " + t));
assert(!/desc|blurb|line:/.test(js.slice(js.indexOf("var TYPES"), js.indexOf("var ORDER"))), "tiles carry no descriptions");
assert(html.indexOf("jMobile") < html.indexOf("jName") && html.indexOf("jName") < html.indexOf("jCode"), "join: mobile, then name, then code");
assert(!/email|password|card|payment/i.test(html.slice(html.indexOf('id="s-join"'), html.indexOf('id="s-book"')).replace(/Email comes later\. Payment is only ever asked at membership checkout\./, "")), "join asks no email or payment");
assert([1, 2, 3, 4, 5].every(i => html.includes('id="b' + i + '"')) && !html.includes('id="b6"'), "five booking steps");
["c-route", "c-airport", "c-datenight", "c-fullday", "c-assisted"].forEach(c => assert(html.includes('id="' + c + '" hidden'), "conditional " + c + " hidden by default"));
assert(!/cabin|scent|music|mood/i.test(html.slice(html.indexOf('id="s-book"'), html.indexOf('id="s-memberships"')).replace(/Passenger Mode preferences \(cabin, scent, music\)/, "")), "preferences are not forced up front");
assert(html.indexOf('id="houseRule"') < html.indexOf('id="next4"') && html.indexOf('id="walletLine"') < html.indexOf('id="next4"'), "house rule + wallet rule before confirm");
assert(js.includes("There are no refunds for marijuana smell.") && js.includes("The prepaid wallet") === false && html.includes("The prepaid wallet is not switched on yet. Nothing is charged here."), "locked disclosure + wallet words");
assert(!/\$\d/.test(html) && !/gold|silver|platinum|tier \d/i.test(html.slice(html.indexOf('id="s-memberships"'), html.indexOf('id="s-fleet"'))), "no invented membership tiers or prices");
assert(!/f5b301|ffe600|c9a24a|d9b13b/i.test(css), "canon palette");
console.log("noir-rider: PASS");
