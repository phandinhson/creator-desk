// Serves the three demo sites on three host names, so each keeps its own saved AI key and
// the Brand Desk calls the creator desks as it would call other websites.
//   Brand Desk                  http://127.0.0.1:8092/
//   Creator Desk · Học Cùng Sơn  http://localhost:8090/
//   Creator Desk · Simply Scripture http://[::1]:8091/
// Usage: node tools/serve-all.mjs   (Ctrl+C stops all three)
import { spawn } from "node:child_process";

const SERVE = ".tools/agentic-web/skills/agentify-website/scripts/serve_site.mjs";
const SITES = [
  ["sites/brand-desk", "--port", "8092", "--open-as", "127.0.0.1"],
  ["sites/hoc-cung-son", "--port", "8090", "--open-as", "localhost"],
  ["sites/simply-scripture", "--host", "::1", "--port", "8091"],
];

const children = SITES.map((args) => spawn(process.execPath, [SERVE, ...args], { stdio: "inherit" }));
const stop = () => {
  for (const child of children) {
    child.kill();
  }
  process.exit(0);
};
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
