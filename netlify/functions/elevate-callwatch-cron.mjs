// Runs every minute. Looks at calls to the Elevate line that ended; for any with no response from Tony 10 minutes later, Elevate phones him.
// When there is nothing to do it is one small database read.
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const W = require("./lib/callwatch.js");
export default async () => {
  let r; try { r = await W.run(); } catch (e) { r = { error: String(e && e.message || e).slice(0, 120) }; }
  return new Response(JSON.stringify(r));
};
export const config = { schedule: "* * * * *" };
