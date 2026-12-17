/* ACEHEALS — the rules of the two worlds, kept apart from the screen so tests can check them. Every number here is from the locked MASTER FEATURE SPEC. */
(function (root, f) { if (typeof module === "object" && module.exports) module.exports = f(); else root.AceLogic = f(); })(this, function () {
  var BREATH = { inhale: 4, hold: 4, exhale: 4 };                       // Calm Down Corner: inhale 4 / hold 4 / exhale 4
  var TIMER_PRESETS = [1, 2, 5, 10, 15, 20, 30];                        // Visual Timer presets (minutes)
  var PERIODS = ["Morning", "Afternoon", "Evening", "Night"];           // Visual Daily Schedule
  var SENSORY_MENU = ["Heavy work", "Deep pressure", "Spinning", "Swinging", "Chewing"];
  var GROUNDING = [[5, "see"], [4, "touch"], [3, "hear"], [2, "smell"], [1, "taste"]];  // 5-4-3-2-1
  var TRIGGERS = ["Sensory", "Hunger", "Tired", "Transition", "Unexpected change", "Communication"];
  var READING_CARDS = ["I am hungry", "I need help", "I love you", "Play music", "I am happy", "Go outside", "I am tired", "I want water"];
  var SENSORY_CHECKIN = ["Visual", "Auditory", "Tactile", "Movement", "Oral"];
  var MILESTONES = ["First sound", "First word attempt", "First clear word", "Two-word combination", "Requesting with words", "Conversational phrase"];
  var ASL = ["MORE", "EAT", "DRINK", "HELP", "STOP", "YES", "NO", "PLEASE", "THANK YOU", "TOILET", "ALL DONE", "I LOVE YOU", "HURT", "PLAY", "SLEEP"];
  var GAMES = ["Pattern Match", "Sight Words", "Addition", "Subtraction", "Animal Kingdom", "Space Explorer", "Weather Watcher", "Skip Counting", "Emotions", "Shape Sorter", "Color Mixer", "Number Order", "Letter Match", "Rhyme Time", "Opposites", "Money Counter", "Clock Reader", "Map Explorer", "Word Builder", "Story Sequencer", "Science Lab", "Memory Flip"];
  var ADD_RANGE = { Easy: 10, Medium: 20, Hard: 50 };                   // Addition: Easy 1–10 / Medium 1–20 / Hard 1–50
  var LEVELS = ["Easy", "Medium", "Hard"];

  function breathPhaseAt(sec) { var t = ((sec % 12) + 12) % 12; return t < 4 ? { phase: "inhale", left: 4 - t } : t < 8 ? { phase: "hold", left: 8 - t } : { phase: "exhale", left: 12 - t }; }
  function timerFill(elapsedSec, totalMin) { var tot = totalMin * 60; return tot > 0 ? Math.max(0, Math.min(1, elapsedSec / tot)) : 0; }
  function tokenState(board) { var n = Math.max(1, board.goal | 0), have = Math.min(n, board.tokens | 0); return { have: have, goal: n, pct: Math.round(have * 100 / n), done: have >= n }; }
  function sentenceStrip(words, word) { return words.concat([word]).slice(-5); }   // last 5 words as pills
  function nextTask(tasks) { for (var p = 0; p < PERIODS.length; p++) for (var i = 0; i < tasks.length; i++) if (tasks[i].period === PERIODS[p] && !tasks[i].done) return tasks[i]; return null; }
  // Addition: operands from 1 up to the level's range, so the sum never has to leave the stated range by more than one add
  function addQuestion(level, rnd) { var r = rnd || Math.random, max = ADD_RANGE[level] || 10, a = 1 + Math.floor(r() * max), b = 1 + Math.floor(r() * max); return { a: a, b: b, answer: a + b, level: level }; }
  // Never "wrong": the hint teaches the sum by counting up from the first number
  function addHint(q) { var steps = []; for (var i = 1; i <= q.b; i++) steps.push(q.a + i); return "Start at " + q.a + " and count up " + q.b + " more: " + steps.join(", ") + ". So " + q.a + " + " + q.b + " = " + q.answer + "."; }
  function record(prog, game, level, correct) { var p = prog || {}, g = p[game] || (p[game] = { attempts: 0, correct: 0, byLevel: {}, recent: [] }); g.attempts++; if (correct) g.correct++; var l = g.byLevel[level] || (g.byLevel[level] = { attempts: 0, correct: 0 }); l.attempts++; if (correct) l.correct++; g.recent.push(correct ? 1 : 0); if (g.recent.length > 40) g.recent.shift(); return p; }
  function accuracy(g) { return g && g.attempts ? Math.round(g.correct * 100 / g.attempts) : 0; }
  // Learning Report Card: per-game attempts/correct/accuracy, most improved, areas needing practice
  function reportCard(prog) {
    var rows = Object.keys(prog || {}).map(function (k) { var g = prog[k]; return { game: k, attempts: g.attempts, correct: g.correct, accuracy: accuracy(g), delta: improvement(g) }; });
    var improved = rows.filter(function (r) { return r.delta > 0; }).sort(function (a, b) { return b.delta - a.delta; })[0] || null;
    var practice = rows.slice().sort(function (a, b) { return a.accuracy - b.accuracy; }).filter(function (r) { return r.accuracy < 100; }).slice(0, 3);
    return { rows: rows, mostImproved: improved, needsPractice: practice };
  }
  function improvement(g) { var r = g.recent || []; if (r.length < 4) return 0; var h = Math.floor(r.length / 2), avg = function (a) { return a.reduce(function (s, x) { return s + x; }, 0) / a.length; }; return Math.round((avg(r.slice(h)) - avg(r.slice(0, h))) * 100); }
  function streak(days, todayStr) { var set = {}; days.forEach(function (d) { set[d] = 1; }); var n = 0, d = new Date(todayStr + "T12:00:00"); if (!set[todayStr]) d.setDate(d.getDate() - 1); for (;;) { var s = d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); if (!set[s]) break; n++; d.setDate(d.getDate() - 1); } return n; }
  function patternCounts(log) { var out = {}; TRIGGERS.forEach(function (t) { out[t] = 0; }); log.forEach(function (e) { if (out[e.trigger] != null) out[e.trigger]++; }); return out; }
  return { BREATH: BREATH, TIMER_PRESETS: TIMER_PRESETS, PERIODS: PERIODS, SENSORY_MENU: SENSORY_MENU, GROUNDING: GROUNDING, TRIGGERS: TRIGGERS, READING_CARDS: READING_CARDS, SENSORY_CHECKIN: SENSORY_CHECKIN, MILESTONES: MILESTONES, ASL: ASL, GAMES: GAMES, ADD_RANGE: ADD_RANGE, LEVELS: LEVELS, breathPhaseAt: breathPhaseAt, timerFill: timerFill, tokenState: tokenState, sentenceStrip: sentenceStrip, nextTask: nextTask, addQuestion: addQuestion, addHint: addHint, record: record, accuracy: accuracy, reportCard: reportCard, streak: streak, patternCounts: patternCounts };
});
