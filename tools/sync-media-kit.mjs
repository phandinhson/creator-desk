// Copies a media kit JSON into a site's js/media-kit.js, so the page, the site actions
// and the bridge can import it as a module (static hosts cannot import JSON everywhere).
// Usage: node tools/sync-media-kit.mjs media-kit/hoc-cung-son.media-kit.json sites/hoc-cung-son
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [source, site] = process.argv.slice(2);
if (!source || !site) {
  console.error("Usage: node tools/sync-media-kit.mjs <media-kit.json> <site folder>");
  process.exit(1);
}
const kit = JSON.parse(readFileSync(source, "utf8"));
if (typeof kit.creator.contact_email === "string" && kit.creator.contact_email.startsWith("TODO")) {
  kit.creator.contact_email = null;
}
const out = `// Generated from ${source} by tools/sync-media-kit.mjs. Edit the JSON, then run it again.\nexport const MEDIA_KIT = Object.freeze(${JSON.stringify(kit, null, 2)});\n`;
writeFileSync(join(site, "js", "media-kit.js"), out);
console.log(`Wrote ${join(site, "js", "media-kit.js")}`);
