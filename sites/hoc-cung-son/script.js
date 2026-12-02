// Creator Desk page: shows the media kit and takes collaboration requests.
// The page's own form and the assistant call the same methods on App.page, so both
// follow one set of rules (js/desk-rules.js).
import { MEDIA_KIT } from "./js/media-kit.js";
import { DeskRules } from "./js/desk-rules.js";
import { RequestStore } from "./js/request-store.js";
import { publicProfile } from "./js/public-profile.js";

/**
 * The page object: state, operations and rendering.
 */
export class DeskPage {
  constructor(kit = MEDIA_KIT, store = new RequestStore(), clock = () => new Date()) {
    this.kit = kit;
    this.store = store;
    this.clock = clock;
  }

  rules() {
    return new DeskRules(this.kit, this.clock(), this.store.pendingWeeks());
  }

  getState() {
    const rules = this.rules();
    return {
      ...publicProfile(this.kit, rules),
      weeks: rules.weeks(),
      requestsSentFromThisBrowser: this.store.items.map((item) => ({ id: item.id, weekStart: item.weekStart, packageId: item.packageId })),
    };
  }

  quote(packageId) {
    return this.rules().quote(packageId);
  }

  availability() {
    const rules = this.rules();
    return { today: DeskRules.isoDate(rules.today), leadTimeDays: this.kit.policy.lead_time_days, weeks: rules.weeks() };
  }

  checkBrief(brief) {
    return this.rules().checkBrief(brief);
  }

  /**
   * Read-only check of a full request, run before the confirmation dialog.
   *
   * :param args: {brandName, brandEmail, category, packageId, weekStart, message, expectedPrice}
   */
  checkRequest(args) {
    const name = String(args.brandName || "").trim();
    const email = String(args.brandEmail || "").trim();
    if (!name) {
      return { ok: false, field: "brandName", reason: "The brand name is missing." };
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return { ok: false, field: "brandEmail", reason: "A valid contact email is needed so the creator can reply." };
    }
    const brief = this.checkBrief(args);
    if (!brief.ok) {
      return brief;
    }
    if (typeof args.expectedPrice === "number" && args.expectedPrice !== brief.quote.price) {
      return { ok: false, field: "expectedPrice", reason: `The price is now ${brief.quote.price} ${brief.quote.currency}, not ${args.expectedPrice}. Show the visitor the new price first.` };
    }
    return { ...brief, brandName: name, brandEmail: email };
  }

  /** Send the request (the irreversible operation). */
  submitRequest(args) {
    const check = this.checkRequest(args);
    if (!check.ok) {
      return check;
    }
    const item = this.store.add({
      brandName: check.brandName,
      brandEmail: check.brandEmail,
      category: args.category,
      packageId: args.packageId,
      weekStart: check.week,
      price: check.quote.price,
      currency: check.quote.currency,
      message: String(args.message || "").slice(0, 1000),
    });
    this.render();
    return {
      ok: true,
      requestId: item.id,
      status: "sent",
      package: check.quote.name,
      weekStart: item.weekStart,
      price: item.price,
      currency: item.currency,
      fit: check.fit,
      next: "The creator replies within 3 working days. Nothing is booked or paid until both sides agree.",
    };
  }

  // ---------- rendering ----------

  render() {
    if (typeof document === "undefined") {
      return;
    }
    const state = this.getState();
    const set = (selector, text) => {
      const node = document.querySelector(selector);
      if (node) {
        node.textContent = text;
      }
    };
    set("#channel-name", state.creator.channelName);
    set("#channel-niche", state.creator.niche);
    const link = document.querySelector("#channel-link");
    if (link) {
      link.href = state.creator.channelUrl;
      link.textContent = state.creator.handle;
    }
    set("#stat-subs", state.stats.subscribers.toLocaleString("en-US"));
    set("#stat-views", state.stats.total_views.toLocaleString("en-US"));
    set("#stat-avg", state.stats.avg_views_per_video_lifetime.toLocaleString("en-US"));
    const nonSub = state.stats.watch_time_from_non_subscribers_pct;
    set("#stat-nonsub", typeof nonSub === "number" ? `${nonSub}%` : "–");
    const nonSubCard = document.querySelector("#stat-nonsub")?.closest(".stat, .card");
    if (nonSubCard && typeof nonSub !== "number") {
      nonSubCard.hidden = true;
    }
    set("#stats-note", state.stats.note);
    set("#stats-asof", `As of ${state.stats.as_of}. Source: ${state.stats.source}.`);
    this.renderList("#audience", this.audienceLines(state.audience));
    this.renderPackages(state.packages);
    this.renderWeeks(state.weeks);
    this.renderList("#accepts", state.policy.accepts);
    this.renderList("#refuses", state.policy.refuses);
    set("#disclosure", state.policy.disclosure);
    set("#creative-control", state.policy.creativeControl);
    set("#lead-time", `${state.policy.leadTimeDays} days`);
    this.renderRateCard(state);
    this.fillForm(state);
  }

  /** The hero's rate card: every package with its price, and the first open week. */
  renderRateCard(state) {
    const list = document.querySelector("#rate-list");
    if (list) {
      list.replaceChildren(...state.packages.map((item) => {
        const li = document.createElement("li");
        const name = document.createElement("span");
        name.textContent = item.name;
        const price = document.createElement("b");
        price.textContent = `$${item.price}`;
        li.append(name, price);
        return li;
      }));
    }
    const next = state.weeks.find((week) => week.status === "open");
    const nextEl = document.querySelector("#next-week");
    if (nextEl) {
      nextEl.textContent = next
        ? new Date(`${next.weekStart}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })
        : "Fully booked";
    }
    const lead = document.querySelector("#rate-lead");
    if (lead) {
      lead.textContent = `${state.policy.leadTimeDays} days`;
    }
  }

  audienceLines(audience) {
    const lines = [];
    const countries = audience.top_countries.map((c) => (typeof c.pct === "number" ? `${c.country} ${c.pct}%` : `${c.country} (${c.views.toLocaleString("en-US")} views)`));
    lines.push(`Top countries (${audience.period}): ${countries.join(", ")}`);
    lines.push(`Gender: male ${audience.gender.male}%, female ${audience.gender.female}%`);
    lines.push(`Age: ${Object.entries(audience.age).map(([k, v]) => `${k} ${v}%`).join(", ")}${audience.age_note ? ` (${audience.age_note})` : ""}`);
    if (audience.devices) {
      lines.push(`Devices: ${Object.entries(audience.devices).map(([k, v]) => `${k} ${v}%`).join(", ")}`);
    }
    return lines;
  }

  renderList(selector, items) {
    const list = document.querySelector(selector);
    if (!list) {
      return;
    }
    list.replaceChildren(...items.map((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      return li;
    }));
  }

  renderPackages(packages) {
    const body = document.querySelector("#packages tbody");
    if (!body) {
      return;
    }
    body.replaceChildren(...packages.map((item) => {
      const row = document.createElement("tr");
      for (const text of [item.name, `$${item.price}`, item.how]) {
        const cell = document.createElement("td");
        cell.textContent = text;
        row.append(cell);
      }
      return row;
    }));
  }

  renderWeeks(weeks) {
    const grid = document.querySelector("#weeks");
    if (!grid) {
      return;
    }
    const labels = { open: "Open", too_soon: "Too soon", booked: "Booked", pending: "Requested" };
    grid.replaceChildren(...weeks.map((week) => {
      const item = document.createElement("li");
      item.className = `week week-${week.status}`;
      const date = document.createElement("span");
      date.className = "week-date";
      date.textContent = new Date(`${week.weekStart}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
      const status = document.createElement("span");
      status.className = "week-status";
      status.textContent = labels[week.status];
      item.append(date, status);
      return item;
    }));
  }

  fillForm(state) {
    const form = document.querySelector("#request-form");
    if (!form) {
      return;
    }
    const options = (select, values, labelOf = (v) => v) => {
      const current = select.value;
      select.replaceChildren(...values.map((value) => {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = labelOf(value);
        return option;
      }));
      if (values.includes(current)) {
        select.value = current;
      }
    };
    options(form.elements.category, state.categories);
    options(form.elements.packageId, state.packages.map((p) => p.packageId), (id) => {
      const item = state.packages.find((p) => p.packageId === id);
      return `${item.name} (${item.price} ${item.currency})`;
    });
    options(form.elements.weekStart, state.weeks.filter((w) => w.status === "open").map((w) => w.weekStart), (w) => `Week of ${w}`);
  }

  bindForm() {
    if (typeof document === "undefined") {
      return;
    }
    const form = document.querySelector("#request-form");
    const result = document.querySelector("#request-result");
    if (!form) {
      return;
    }
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      const outcome = this.submitRequest(data);
      result.textContent = outcome.ok
        ? `Request ${outcome.requestId} sent: ${outcome.package}, week of ${outcome.weekStart}, ${outcome.price} ${outcome.currency}. ${outcome.next}`
        : `Not sent: ${outcome.reason}`;
      result.className = outcome.ok ? "result ok" : "result error";
      if (outcome.ok) {
        form.reset();
      }
    });
  }
}

export const App = {
  MEDIA_KIT,
  page: new DeskPage(),
};

if (typeof document !== "undefined") {
  App.page.render();
  App.page.bindForm();
}
