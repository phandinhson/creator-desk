// Tests for the Brand Desk: the shortlist rules, the private budget, the network and its
// partner links, run with the real runtime and a scripted model. No browser, no LLM.
// Run from the repository root: node --test "sites/brand-desk/tests/*.test.mjs"
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { ScriptedModel } from "./scripted_model.mjs";
import { CREATORS } from "../js/creators.js";
import { Shortlist } from "../js/shortlist.js";
import { App, BrandPage } from "../script.js";
import { registerActions } from "../site-actions.js";

const NETWORK_NAME = "brand_desk";
const BASE = "http://127.0.0.1:8092";
const BUDGET = 777.5; // A number that appears nowhere else, so a leak is easy to spot.
const scope = { base: BASE, network: NETWORK_NAME };

class MemoryStorage {
  constructor() { this.data = new Map(); }
  getItem(key) { return this.data.has(key) ? this.data.get(key) : null; }
  setItem(key, value) { this.data.set(key, String(value)); }
}

App.page = new BrandPage(CREATORS, new MemoryStorage(), () => new Date("2026-12-02T09:00:00Z"));

async function load() {
  const config = JSON.parse(await readFile(new URL(`../${NETWORK_NAME}.network.json`, import.meta.url), "utf8"));
  const manifest = JSON.parse(await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  return { config, manifest, network: new AgentNetwork(config, NETWORK_NAME) };
}

async function registry() {
  const actions = new ActionRegistry();
  await registerActions({ register: actions.register.bind(actions, scope) });
  return actions;
}

const offer = (extra = {}) => ({ creatorId: "hoc-cung-son", packageName: "60-second integration", price: 100, estimatedViews: 3700, fit: "accepted", ...extra });

test("an offer from an unknown creator or without a price is refused", () => {
  const list = new Shortlist(CREATORS);
  assert.equal(list.record(offer({ creatorId: "someone-else" })).field, "creatorId");
  assert.equal(list.record(offer({ price: "cheap" })).field, "price");
  assert.equal(list.record(offer({ fit: "maybe" })).field, "fit");
  assert.equal(list.items.length, 0);
});

test("recording the same creator and package twice replaces the offer", () => {
  const list = new Shortlist(CREATORS);
  list.record(offer());
  list.record(offer({ price: 120 }));
  assert.equal(list.items.length, 1);
  assert.equal(list.items[0].price, 120);
});

test("ranking: accepted before review before refused, within budget first, then cost per 1,000 views", () => {
  const list = new Shortlist(CREATORS);
  list.record(offer()); // accepted, 27.03 per 1,000 views, over a budget of 90
  list.record(offer({ packageName: "Short", price: 50 })); // accepted, 13.51, within budget
  list.record(offer({ creatorId: "simply-scripture", price: 40, estimatedViews: 1500, packageName: "Short", fit: "needs_review" })); // 26.67
  list.record(offer({ creatorId: "simply-scripture", price: 10, estimatedViews: 1500, packageName: "Mention", fit: "refused" }));
  const result = list.compare(90);
  assert.deepEqual(result.offers.map((o) => `${o.creatorId}:${o.price}`), ["hoc-cung-son:50", "hoc-cung-son:100", "simply-scripture:40", "simply-scripture:10"]);
  assert.equal(result.bestValue.price, 50);
  assert.equal(result.offers[0].costPer1000Views, 13.51);
  const unlimited = list.compare(null);
  assert.equal(unlimited.bestValue.id, "hoc-cung-son:short");
  assert.equal(unlimited.offers[0].withinBudget, null);
});

test("the budget never appears in what the assistant can read", () => {
  App.page.setBudget(BUDGET);
  App.page.recordQuote(offer());
  const seen = JSON.stringify(App.page.getState()) + JSON.stringify(App.page.compare());
  assert.ok(!seen.includes("777"), "The budget leaked into an action result.");
  assert.equal(App.page.getState().budgetSet, true);
  assert.equal(App.page.compare().offers[0].withinBudget, true);
});

test("the network is valid, has two agents, and declares both creator desks", async () => {
  const loaded = await load();
  assert.deepEqual(validateNetwork(loaded.network).errors, []);
  assert.equal(loaded.config.tools.length, 2);
  const front = loaded.config.tools.find((agent) => agent.name === loaded.network.findFrontMan());
  for (const creator of CREATORS) {
    assert.ok(front.tools.includes(creator.network), `${creator.network} is not a tool of the front agent`);
    assert.ok(loaded.config.link_labels[creator.network], `${creator.network} has no consent-card label`);
    assert.ok(loaded.manifest.allowed_peers.includes(new URL(creator.network).origin), `${creator.network} is not an allowed peer`);
  }
  assert.equal(loaded.manifest.peer_policy.mode, "closed");
  const text = JSON.stringify(loaded.config);
  assert.match(text, /Never put the budget in a request/);
  assert.ok(!text.includes("TODO"));
});

test("the page registers exactly the manifest's agentTools, and none sets the budget", async () => {
  const loaded = await load();
  const names = (await registry()).catalog(scope).map((e) => e.name).sort();
  assert.deepEqual(names, [...loaded.manifest.actions.agentTools].sort());
  assert.ok(!names.some((name) => /budget/.test(name)));
});

test("the analyst ranks the shortlist through the site's comparison", async () => {
  const loaded = await load();
  const model = new ScriptedModel([
    { tool: "shortlist_analyst", arguments: { request: "Rank the shortlist for an AI note-taking app." } },
    { tool: "website_compare_shortlist", arguments: {} },
    { text: "Best value: Học Cùng Sơn, 60-second integration, 100 USD." },
    { text: "Học Cùng Sơn's 60-second integration is the best value." },
  ]);
  const ctx = {
    network: loaded.network, manifest: loaded.manifest, actions: await registry(), baseOrigin: BASE,
    displayOrigin: new URL(BASE).host, trace: new TraceBus(), isTop: true,
    frontMan: loaded.network.findFrontMan(), history: [], llm: model, confirmWebsiteActions: async () => true,
  };
  const result = await runAgent(ctx, ctx.frontMan, "Which offer is the best value?", null, []);
  const compared = model.toolResults(2).find((r) => r.result && r.result.offers);
  assert.equal(compared.status, "succeeded");
  assert.equal(compared.result.bestValue.creatorName, "Học Cùng Sơn – AI & Công Nghệ");
  assert.ok(!JSON.stringify(model.calls).includes("777"), "The budget reached the model.");
  assert.match(result.text, /best value/);
});
