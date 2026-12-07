// Builds fixtures/initialize.json from probe-log.jsonl: the initialize response and the first system/init, account removed.
import fs from "node:fs";
const [log, outFile] = process.argv.slice(2);
const lines = fs.readFileSync(log, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const resp = lines.find((o) => o.dir === "in" && o.msg?.type === "control_response" && o.msg.response?.request_id === "p1").msg.response.response;
const init = lines.find((o) => o.dir === "in" && o.msg?.type === "system" && o.msg.subtype === "init").msg;
delete resp.account;
const out = JSON.stringify({ initialize: resp, init }, null, 1).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "user@example.invalid");
fs.writeFileSync(outFile, out);
console.log(Object.keys(resp), resp.commands.length, Object.keys(init));
