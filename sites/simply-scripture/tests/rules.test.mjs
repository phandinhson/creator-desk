// Unit tests for the creator's business rules (js/desk-rules.js) and the page's
// operations (script.js). No browser, no LLM.
// Run from the repository root: node --test "sites/hoc-cung-son/tests/*.test.mjs"
import assert from "node:assert/strict";
import test from "node:test";
import { DeskRules } from "../js/desk-rules.js";
import { MEDIA_KIT } from "../js/media-kit.js";
import { DeskPage } from "../script.js";

// Tuesday 2 December 2026: the next Monday is 7 December, the lead time ends 16 December.
const TODAY = new Date("2026-12-02T09:00:00Z");

class MemoryStore {
  constructor() { this.items = []; }
  pendingWeeks() { return this.items.map((item) => item.weekStart); }
  add(request) { const item = { id: `CD-${this.items.length + 1}`, ...request }; this.items.push(item); return item; }
}

const kit = (changes = {}) => ({ ...MEDIA_KIT, ...changes });
const rules = (pending = []) => new DeskRules(MEDIA_KIT, TODAY, pending);
const page = () => new DeskPage(MEDIA_KIT, new MemoryStore(), () => TODAY);
const brief = (extra = {}) => ({ category: "Christian books and Bibles", packageId: "integration_60s", weekStart: "2026-12-14", ...extra });

test("quote uses the floor when views alone give less", () => {
  const quote = rules().quote("integration_60s");
  assert.equal(quote.ok, true);
  assert.equal(quote.priceByViews, 38); // 1500 / 1000 * 25, rounded
  assert.equal(quote.price, 80);
  assert.equal(quote.currency, "USD");
});

test("quote uses views x CPM when it beats the floor", () => {
  const bigger = kit({ pricing: { ...MEDIA_KIT.pricing, estimated_views_basis: 20000 } });
  const quote = new DeskRules(bigger, TODAY).quote("dedicated_video");
  assert.equal(quote.price, 1000); // 20000 / 1000 * 50
});

test("a flat package keeps its price", () => {
  assert.equal(rules().quote("shorts").price, 40);
});

test("an unknown package is refused", () => {
  const quote = rules().quote("billboard");
  assert.equal(quote.ok, false);
  assert.match(quote.reason, /Unknown package/);
});

test("weeks start on Mondays and respect the lead time", () => {
  const weeks = rules().weeks();
  assert.equal(weeks.length, DeskRules.WEEKS_SHOWN);
  assert.deepEqual(weeks.slice(0, 3), [
    { weekStart: "2026-12-07", status: "too_soon" },
    { weekStart: "2026-12-14", status: "open" },
    { weekStart: "2026-12-21", status: "open" },
  ]);
  for (const week of weeks) {
    assert.equal(new Date(`${week.weekStart}T00:00:00Z`).getUTCDay(), 1, `${week.weekStart} is not a Monday`);
  }
});

test("booked and pending weeks are not open", () => {
  const booked = kit({ availability: { ...MEDIA_KIT.availability, booked_weeks: ["2026-12-21"] } });
  const weeks = new DeskRules(booked, TODAY, ["2026-12-28"]).weeks();
  assert.equal(weeks.find((w) => w.weekStart === "2026-12-21").status, "booked");
  assert.equal(weeks.find((w) => w.weekStart === "2026-12-28").status, "pending");
});

test("check_brief refuses a refused category whatever the week", () => {
  const result = rules().checkBrief(brief({ category: "gambling" }));
  assert.equal(result.ok, false);
  assert.equal(result.field, "category");
});

test("check_brief refuses a week inside the lead time or outside the list", () => {
  assert.equal(rules().checkBrief(brief({ weekStart: "2026-12-07" })).field, "weekStart");
  assert.equal(rules().checkBrief(brief({ weekStart: "2027-06-07" })).field, "weekStart");
});

test("check_brief marks accepted categories good_fit and 'other' needs_review", () => {
  assert.equal(rules().checkBrief(brief()).fit, "good_fit");
  assert.equal(rules().checkBrief(brief({ category: "other" })).fit, "needs_review");
});

test("submitting refuses a missing name, a bad email and a changed price, and changes nothing", () => {
  const desk = page();
  const base = { ...brief(), brandName: "Lamp Press", brandEmail: "team@lamppress.example", expectedPrice: 80 };
  assert.equal(desk.submitRequest({ ...base, brandName: " " }).field, "brandName");
  assert.equal(desk.submitRequest({ ...base, brandEmail: "not-an-email" }).field, "brandEmail");
  assert.equal(desk.submitRequest({ ...base, expectedPrice: 70 }).field, "expectedPrice");
  assert.equal(desk.store.items.length, 0);
});

test("a sent request holds its week, and the same week cannot be requested twice", () => {
  const desk = page();
  const args = { ...brief(), brandName: "Lamp Press", brandEmail: "team@lamppress.example", expectedPrice: 80 };
  const sent = desk.submitRequest(args);
  assert.equal(sent.ok, true);
  assert.equal(sent.price, 80);
  assert.equal(desk.availability().weeks.find((w) => w.weekStart === "2026-12-14").status, "pending");
  assert.equal(desk.submitRequest(args).field, "weekStart");
});

test("the public profile shares no requests and no contact email", () => {
  const state = page().getState();
  const text = JSON.stringify({ ...state, requestsSentFromThisBrowser: undefined });
  assert.ok(!text.includes("contact_email"));
  assert.ok(Array.isArray(state.notOffered) && state.notOffered.length > 0);
});
