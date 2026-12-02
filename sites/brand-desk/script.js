// Brand Desk page: a brand's campaign brief, a private budget, and a shortlist of offers
// from creator desks. The page's own controls and the assistant call the same methods on
// App.page. The budget stays in this page's code: no action returns it.
import { CREATORS } from "./js/creators.js";
import { Shortlist } from "./js/shortlist.js";

const STORE_KEY = "brand-desk.v1";

function storage() {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch (error) {
    return null;
  }
}

export class BrandPage {
  constructor(creators = CREATORS, store = storage(), clock = () => new Date()) {
    this.creators = creators;
    this.store = store;
    this.clock = clock;
    const saved = this.load();
    this.brief = saved.brief || { product: "", category: "", audience: "", month: "" };
    this.budget = typeof saved.budget === "number" ? saved.budget : null;
    this.shortlist = new Shortlist(creators, saved.items || []);
  }

  load() {
    try {
      const text = this.store ? this.store.getItem(STORE_KEY) : null;
      return text ? JSON.parse(text) : {};
    } catch (error) {
      return {};
    }
  }

  save() {
    try {
      if (this.store) {
        this.store.setItem(STORE_KEY, JSON.stringify({ brief: this.brief, budget: this.budget, items: this.shortlist.items }));
      }
    } catch (error) {
      // Keep working in memory.
    }
  }

  /** What the assistant may read. The budget itself is never included. */
  getState() {
    return {
      today: this.clock().toISOString().slice(0, 10),
      brief: { ...this.brief },
      briefComplete: Boolean(this.brief.product && this.brief.category),
      budgetSet: this.budget !== null,
      creators: this.creators.map(({ id, name, niche, language, audience, page }) => ({ id, name, niche, language, audience, page })),
      shortlist: this.shortlist.items.map((item) => ({ ...item })),
      shortlistVersion: this.shortlist.version,
      notOffered: ["paying or booking a creator", "sending a request on a creator's behalf", "negotiating prices", "creators not in this directory"],
    };
  }

  setBrief(fields) {
    const next = { ...this.brief };
    for (const key of ["product", "category", "audience", "month"]) {
      if (typeof fields[key] === "string") {
        next[key] = fields[key].trim().slice(0, 200);
      }
    }
    if (!next.product) {
      return { ok: false, field: "product", reason: "Describe the product first." };
    }
    this.brief = next;
    this.save();
    this.render();
    return { ok: true, brief: { ...this.brief } };
  }

  /** Set by the page's own form only. Not an agent action. */
  setBudget(value) {
    const number = value === "" || value === null ? null : Number(value);
    if (number !== null && !(Number.isFinite(number) && number >= 0)) {
      return { ok: false, reason: "The budget must be a positive number." };
    }
    this.budget = number;
    this.save();
    this.render();
    return { ok: true, budgetSet: number !== null };
  }

  recordQuote(offer) {
    const result = this.shortlist.record(offer);
    if (result.ok) {
      this.save();
      this.render();
    }
    return result;
  }

  removeQuote(id) {
    const result = this.shortlist.remove(id);
    if (result.ok) {
      this.save();
      this.render();
    }
    return result;
  }

  compare() {
    return this.shortlist.compare(this.budget);
  }

  // ---------- rendering ----------

  render() {
    if (typeof document === "undefined") {
      return;
    }
    const form = document.querySelector("#brief-form");
    if (form && !form.contains(document.activeElement)) {
      for (const key of ["product", "category", "audience", "month"]) {
        form.elements[key].value = this.brief[key] || "";
      }
    }
    const budgetNote = document.querySelector("#budget-note");
    if (budgetNote) {
      budgetNote.textContent = this.budget === null ? "No budget set." : "Budget set. It stays in this page.";
    }
    const directory = document.querySelector("#creators");
    if (directory) {
      directory.replaceChildren(...this.creators.map((creator) => {
        const li = document.createElement("li");
        const link = document.createElement("a");
        link.href = creator.page;
        link.textContent = creator.name;
        link.rel = "noopener";
        li.append(link, document.createTextNode(` · ${creator.niche} · ${creator.language} · ${creator.audience}`));
        return li;
      }));
    }
    const comparison = this.compare();
    const body = document.querySelector("#shortlist tbody");
    if (body) {
      const fitLabel = { accepted: "Accepted", needs_review: "Creator reviews", refused: "Refused", unknown: "Unknown" };
      body.replaceChildren(...comparison.offers.map((row) => {
        const tr = document.createElement("tr");
        if (comparison.bestValue && comparison.bestValue.id === row.id) {
          tr.className = "best";
        }
        const cells = [
          row.creatorName,
          row.packageName,
          `${row.price} ${row.currency}`,
          row.weekStart || "–",
          row.costPer1000Views === null ? "–" : `${row.costPer1000Views} ${row.currency}`,
          fitLabel[row.fit],
          row.withinBudget === null ? "–" : (row.withinBudget ? "Yes" : "Over"),
        ];
        for (const text of cells) {
          const td = document.createElement("td");
          td.textContent = text;
          tr.append(td);
        }
        const action = document.createElement("td");
        const open = document.createElement("a");
        open.href = row.creatorPage;
        open.textContent = "Request on creator's page";
        open.rel = "noopener";
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "link";
        remove.textContent = "Remove";
        remove.addEventListener("click", () => this.removeQuote(row.id));
        action.append(open, document.createTextNode(" · "), remove);
        tr.append(action);
        return tr;
      }));
    }
    const empty = document.querySelector("#shortlist-empty");
    if (empty) {
      empty.hidden = comparison.offers.length > 0;
    }
    const best = document.querySelector("#best-value");
    if (best) {
      best.textContent = comparison.bestValue
        ? `Best value: ${comparison.bestValue.creatorName}, ${comparison.bestValue.packageName}, ${comparison.bestValue.price} ${comparison.bestValue.currency}.`
        : "";
    }
  }

  bind() {
    if (typeof document === "undefined") {
      return;
    }
    const form = document.querySelector("#brief-form");
    const status = document.querySelector("#brief-status");
    form?.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(form).entries());
      const briefResult = this.setBrief(data);
      const budgetResult = this.setBudget(data.budget);
      form.elements.budget.value = "";
      status.textContent = briefResult.ok && budgetResult.ok ? "Brief saved." : (briefResult.reason || budgetResult.reason);
    });
  }
}

export const App = {
  CREATORS,
  page: new BrandPage(),
};

if (typeof document !== "undefined") {
  App.page.render();
  App.page.bind();
}
