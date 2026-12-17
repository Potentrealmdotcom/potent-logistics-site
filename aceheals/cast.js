/* ACEHEALS — the locked cast. DATA ONLY, from Quill's AceHeals locked-material package (Dec 17, 2026), section numbers in comments.
   Nothing here is invented: where the record gives no trait, the field is left out and the card shows only the name (see package §4.1). */
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.AceCast = f(); })(this, function () {
  // §1.1 — the app mascots, settled Nov 12 for the new build
  var MASCOTS = [
    { name: "Ziggy", line: "Greets Manny. Manny's talking mascot." },
    { name: "Luna", line: "The owl. Greets Maverick. Calm and gentle, moves at his pace, speaks out loud." },
    { name: "Giffy", line: "The baby griffin. A pickable buddy in Design-Your-Buddy." }
  ];
  // §1.2 — the G31 songs crew of 16 (core six names approved Nov 12 11:23 AM; expansion ten approved 11:24 AM)
  var CREW = [
    { name: "Papa Sol", tier: "core", role: "The mentor. Sun and light. Opens every song with a one-line affirmation.", catch: "Open your eyes — all three of 'em.", move: "Sol Rise" },
    { name: "Vibe", tier: "core", role: "The vibration reader. Teaches \"feel it first.\" Quiet, confident, never rushes.", catch: "I don't have to see it — I can FEEL it.", move: "Feel It First" },
    { name: "Pina", tier: "core", role: "Says \"PEE-nah,\" short for pineal. Guardian of \"the little light in the middle of your head.\" The label-reader: flips every box and raps the ingredients. Clean habits: brush-teeth (habit language only), Red 40 / colors in food, water, sleep.", move: "Flip It", guard: "Habit language only — \"what we do in our house.\" Never medical claims. Tony reviews every Pina lyric before recording." },
    { name: "Echo", tier: "core", role: "Sound and memory. The early-learning anchor: ABCs, counting, affirmations.", move: "Echo It Back" },
    { name: "Terra", tier: "core", role: "Earth and real things. Her question: \"Is it REAL?\"", move: "Real Check" },
    { name: "Orin", tier: "core", role: "The little historian. Pre-1900s real-history lens.", move: "Back Then" },
    { name: "Indigo", tier: "expansion", role: "Third-eye color. Dreams and intuition.", move: "First Feeling" },
    { name: "Nova", tier: "expansion", role: "Confidence.", move: "Glow Up" },
    { name: "Onyx", tier: "expansion", role: "Grounding and feelings.", move: "Ground Down" },
    { name: "Lotus", tier: "expansion", role: "Patience and calm. Every dance session ends with her Bloom cool-down.", move: "Bloom" },
    { name: "River", tier: "expansion", role: "Flow and water.", move: "Flow Around" },
    { name: "Prism", tier: "expansion", role: "Colors and light.", move: "Split The Light" },
    { name: "Amber", tier: "expansion", role: "Old light. Orin's history partner.", move: "Kept In Amber" },
    { name: "DJ Wave", tier: "expansion", role: "Helper. Music and vibration.", move: "Drop The Wave" },
    { name: "Chef Sage", tier: "expansion", role: "Helper. Food science. Lives in Manny Joe's Cookbook with \"Read The Label.\"", move: "Steam Stories" },
    { name: "Coach Boom", tier: "expansion", role: "Helper. Movement. Runs the dance sessions with DJ Wave.", move: "Everybody Up!" }
  ];
  // §1.3 — the family, cast as themselves (portrait pass, Nov 12). Only what the record says.
  var FAMILY = [
    { name: "Little Joe", line: "Manny, cast by his middle name. \"The genius.\" Also the crew's eye: photographer, camera in hand." },
    { name: "Ace", line: "Maverick, cast by his middle name. \"The observer.\" Calm knowing smile, documenting everything; dances when the music's good." },
    { name: "Uncle Joe", line: "Cast as himself. The hat collection is his signature." },
    { name: "Uncle Chris", line: "Cast as himself. His eyes change color with what he wears." },
    { name: "Uncle Mike", line: "Cast as himself. The funny family boxer. Boxing as play and discipline." },
    { name: "Issac", line: "Cast as himself. The tire-shop cousin who fixes things and hands out life lessons. Issac's Tire Shop sits on the Inner Light World map." }
  ];
  // §1.3 names with nothing else on record — carried as names only, never given traits
  var NAME_ONLY = ["Handz", "Drift", "Mom", "Dad"];
  // §1.2 — the Inner Light World zones
  var ZONES = ["Papa Sol's Porch", "Echo's Stage", "Pina's Kitchen", "Terra's Garden", "Orin & Amber's Old Shop", "The Calm Cove", "Coach Boom's Dance Yard", "Nova's Mirror Stage"];
  return { MASCOTS: MASCOTS, CREW: CREW, FAMILY: FAMILY, NAME_ONLY: NAME_ONLY, ZONES: ZONES };
});
