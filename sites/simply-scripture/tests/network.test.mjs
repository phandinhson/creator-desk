// Integration tests: the published network, the manifest, the page's actions and the
// bridge, run with the real runtime and a scripted model. No browser, no LLM provider.
// Run from the repository root: node --test "sites/hoc-cung-son/tests/*.test.mjs"
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { ScriptedModel } from "./scripted_model.mjs";
import { App } from "../script.js";
import { AssistantMount } from "../site.js";
import { registerActions } from "../site-actions.js";
import { registerActions as registerBridgeActions } from "../bridge/bridge-actions.js";

const NETWORK_NAME = "simply_scripture_desk";
const BASE = "http://localhost:8080";
const CALL_BUDGET = 16000;
const TODAY = new Date("2026-12-02T09:00:00Z");

class MemoryStore {
  constructor() { this.items = []; }
  pendingWeeks() { return this.items.map((item) => item.weekStart); }
  add(request) { const item = { id: `CD-${this.items.length + 1}`, ...request }; this.items.push(item); return item; }
}

// Pin the date and keep requests in memory, as a fresh browser tab would.
App.page.clock = () => TODAY;
App.page.store = new MemoryStore();

const scope = { base: BASE, network: NETWORK_NAME };
const approve = async () => true;
const decline = async () => false;

async function load() {
  const config = JSON.parse(await readFile(new URL(`../${NETWORK_NAME}.network.json`, import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  return { config, manifest, network: new AgentNetwork(config, NETWORK_NAME) };
}

async function registry(register = registerActions) {
  const actions = new ActionRegistry();
  await register({ register: actions.register.bind(actions, scope) });
  return actions;
}

function context(loaded, actions, model, confirm) {
  return {
    network: loaded.network,
    manifest: loaded.manifest,
    actions,
    baseOrigin: BASE,
    displayOrigin: new URL(BASE).host,
    trace: new TraceBus(),
    isTop: true,
    frontMan: loaded.network.findFrontMan(),
    history: [],
    llm: model,
    confirmWebsiteActions: confirm,
  };
}

const goodRequest = {
  brandName: "Lamp Press",
  brandEmail: "team@lamppress.example",
  category: "Christian books and Bibles",
  packageId: "shorts",
  weekStart: "2026-12-21",
  expectedPrice: 40,
};

test("the network is valid, has two agents and keeps its grounding rules", async () => {
  const loaded = await load();
  assert.deepEqual(validateNetwork(loaded.network).errors, []);
  assert.equal(loaded.network.findFrontMan(), loaded.manifest.networks[0].front_man);
  assert.equal(loaded.config.tools.length, 2);
  const text = JSON.stringify(loaded.config);
  assert.ok(!text.includes("TODO"));
  assert.match(text, /Never invent prices/);
  assert.match(text, /do not suggest relabeling/);
});

test("the page registers exactly the manifest's agentTools, with the right effects", async () => {
  const loaded = await load();
  const catalog = (await registry()).catalog(scope);
  assert.deepEqual(catalog.map((e) => e.name).sort(), [...loaded.manifest.actions.agentTools].sort());
  const effect = Object.fromEntries(catalog.map((e) => [e.name, e.effect]));
  assert.equal(effect.submit_collab_request, "irreversible");
  for (const name of ["get_creator_profile", "quote_package", "check_availability", "check_brief"]) {
    assert.equal(effect[name], "read", name);
  }
});

test("the front agent answers from the profile tool, within the call budget", async (t) => {
  const loaded = await load();
  const model = new ScriptedModel([
    { tool: "website_get_creator_profile", arguments: {} },
    { text: "A 60-second integration costs 80 USD." },
  ]);
  const ctx = context(loaded, await registry(), model, approve);
  const result = await runAgent(ctx, ctx.frontMan, "What does a 60-second integration cost?", null, []);
  const toolResult = model.toolResults(1)[0];
  assert.equal(toolResult.status, "succeeded");
  assert.equal(toolResult.result.packages.find((p) => p.packageId === "integration_60s").price, 80);
  assert.match(result.text, /80 USD/);
  const sent = model.calls[0];
  const size = sent.messages[0].content.length + JSON.stringify(sent.tools).length;
  t.diagnostic(`Each model call sends ${size} characters of prompt and tool definitions.`);
  assert.ok(size <= CALL_BUDGET, `Each model call sends ${size} characters, more than ${CALL_BUDGET}.`);
});

test("the front agent delegates a fit check, and the checker gets the site's refusal", async () => {
  const loaded = await load();
  const model = new ScriptedModel([
    { tool: "brand_fit_checker", arguments: { request: "Online betting app, Short, week of 2026-12-21." } },
    { tool: "website_check_brief", arguments: { category: "gambling", packageId: "shorts", weekStart: "2026-12-21" } },
    { text: "Refused: the creator does not take gambling and betting." },
    { text: "Sorry, this creator does not take betting sponsors." },
  ]);
  const ctx = context(loaded, await registry(), model, approve);
  const result = await runAgent(ctx, ctx.frontMan, "We sell a betting app. Can we sponsor a Short?", null, []);
  const check = model.toolResults(2).find((r) => r.result && r.result.field);
  assert.equal(check.result.ok, false);
  assert.equal(check.result.field, "category");
  assert.match(result.text, /betting/);
});

test("a declined request sends nothing; an approved one is stored with its price", async () => {
  const actions = await registry();
  const ref = actions.catalog(scope).find((e) => e.name === "submit_collab_request").ref;
  const plan = actions.prepare({ kind: "action", action: ref, arguments: goodRequest });
  assert.equal(await actions.execute(plan, decline, "test-decline"), null);
  assert.equal(App.page.store.items.length, 0);
  const receipts = await actions.execute(plan, approve, "test-approve");
  assert.equal(receipts[0].status, "succeeded");
  assert.equal(receipts[0].result.ok, true);
  assert.equal(App.page.store.items.length, 1);
  assert.equal(App.page.store.items[0].price, 40);
});

test("the confirmation dialog shows the real details and refuses a bad request first", () => {
  const words = AssistantMount.DIALOGS.submit_collab_request;
  for (const key of ["title", "sentence", "confirm", "decline"]) {
    assert.ok(words[key] && !words[key].includes("TODO"), key);
  }
  assert.ok(!AssistantMount.GREETING.includes("TODO"));
  const details = AssistantMount.reviewDetails("submit_collab_request", { ...goodRequest, weekStart: "2026-12-28" });
  assert.equal(details.Price, "40 USD");
  assert.equal(details["Contact email"], "team@lamppress.example");
  const refused = AssistantMount.reviewDetails("submit_collab_request", { ...goodRequest, category: "adult content" });
  assert.match(refused.refusal, /does not take sponsors/);
});

test("the bridge shares only public reads, with every site", async () => {
  const loaded = await load();
  const bridge = await registry(registerBridgeActions);
  const catalog = bridge.catalog(scope);
  assert.deepEqual(catalog.map((e) => e.name).sort(), ["check_availability", "check_brief", "get_creator_profile", "quote_package"]);
  for (const name of catalog.map((e) => e.name)) {
    assert.ok(loaded.manifest.actions.agentTools.includes(name), name);
  }
  const ref = catalog.find((e) => e.name === "get_creator_profile").ref;
  const receipts = await bridge.execute(bridge.prepare({ kind: "action", action: ref, arguments: {} }), approve, "test-bridge");
  const text = JSON.stringify(receipts[0].result);
  assert.ok(!text.includes("requestsSentFromThisBrowser"));
  assert.ok(!text.includes("team@lamppress.example"));
});
