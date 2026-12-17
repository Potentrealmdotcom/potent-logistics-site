// Step 132 made the display name ƏLEVATE (all caps). The SPOKEN line must still respell it for the voice, in any case.
const assert = require("assert"), P = require("../netlify/functions/lib/voice/prompt.js");
["This is ƏLEVATE calling", "This is Əlevate calling", "This is ELEVATE calling", "this is elevate calling", "This is Elevate."].forEach(g => assert(P.greeting({ greeting: g }, {}).includes("Ella-vate") && !/[EƏ]LEVATE|[EƏ]levate/i.test(P.greeting({ greeting: g }, {}).replace(/Ella-vate/g, "")), g));
assert(!/ƏLEVATE|Əlevate/.test(P.greeting({ agent_name: "ƏLEVATE" }, { name: "X", slug: "x" })), "agent name in all caps is respelled in the opening line");
console.log("voice-spoken-name: PASS");
