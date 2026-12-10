// Free trial status for POTENT OS companies: full access, no charge, never wiped by an empty invoice list, always beaten by a real payment.
var b = require("../netlify/functions/lib/billing");
var pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log("FAIL: " + m); } }
ok(b.isPaid({ license_status: "trial" }), "trial counts as active (full access)");
ok(!b.isPaid({ license_status: "unpaid" }), "unpaid still locked");
var none = b.deriveStatus([]);
ok(b.keepTrial({ license_status: "trial" }, none).license_status === "trial", "no invoices keeps trial");
var paid = b.deriveStatus([{ kind: "license", status: "paid", amount: 4995, paid_at: "2026-12-20" }]);
ok(b.keepTrial({ license_status: "trial" }, paid).license_status === "paid", "a real payment beats trial");
ok(b.keepTrial({ license_status: "unpaid" }, none).license_status === "unpaid", "non-trial org unchanged");
ok(b.keepTrial(null, none).license_status === "unpaid", "no org unchanged");
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
