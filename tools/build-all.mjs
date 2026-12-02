// Builds (or with --check, checks) every site's network with the challenge's build script.
import { spawnSync } from "node:child_process";

const BUILD = ".tools/agentic-web/skills/agentify-website/scripts/build_network.mjs";
const SITES = [
  ["sites/hoc-cung-son", "hoc_cung_son_desk"],
  ["sites/simply-scripture", "simply_scripture_desk"],
  ["sites/brand-desk", "brand_desk"],
];
const extra = process.argv.slice(2);
let failed = false;
for (const [dir, network] of SITES) {
  const run = spawnSync(process.execPath, [BUILD, `${dir}/${network}.hocon`, "--manifest", `${dir}/agent-manifest.json`, ...extra], { encoding: "utf8" });
  const out = `${run.stdout}${run.stderr}`;
  const status = run.status === 0 ? "OK" : "FAILED";
  console.log(`${status}  ${dir}`);
  for (const line of out.split("\n").filter((l) => /WARNING|ERROR/.test(l))) {
    console.log(`    ${line}`);
  }
  failed ||= run.status !== 0;
}
process.exit(failed ? 1 : 0);
