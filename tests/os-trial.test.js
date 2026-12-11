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
// Tony Dec 11: the NY company is a PAID Starter set by his word (no Stripe invoice): it must not fall back to unpaid on a refresh.
var man = { license_status: "paid", billing_notes: "[manual-paid] Tony ruled Dec 11" };
ok(b.keepTrial(man, none).license_status === "paid", "owner-settled paid account survives a refresh with no invoices");
ok(b.keepTrial({ license_status: "paid", billing_notes: "just a note" }, none).license_status === "unpaid", "a plain paid status with no marker is still derived from invoices");
ok(b.keepTrial(man, { license_status: "past_due" }).license_status === "past_due", "a real failed payment still shows past_due");
ok(b.isPaid(man), "manual-paid counts as paid (full access)");
console.log(pass + " passed, " + fail + " failed"); process.exit(fail ? 1 : 0);
