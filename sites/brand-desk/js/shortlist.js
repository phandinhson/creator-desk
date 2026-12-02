// The brand's shortlist of creator offers and the comparison. Pure code: the page, the
// site actions and the tests share it. The budget is passed in by the page and never
// returned: results say only whether each offer fits it.

export class Shortlist {
  static FITS = ["accepted", "needs_review", "refused", "unknown"];

  constructor(creators, items = []) {
    this.creators = creators;
    this.items = items;
    this.version = 0;
  }

  creatorIds() {
    return this.creators.map((creator) => creator.id);
  }

  /**
   * Add or replace the offer for one creator and package.
   *
   * :param offer: {creatorId, packageName, price, currency, weekStart?, estimatedViews?, fit, note?}
   * :return: {ok, offer, version} or {ok: false, reason, field}.
   */
  record(offer) {
    const creator = this.creators.find((entry) => entry.id === offer.creatorId);
    if (!creator) {
      return { ok: false, field: "creatorId", reason: `Unknown creator "${offer.creatorId}".` };
    }
    const packageName = String(offer.packageName || "").trim();
    if (!packageName) {
      return { ok: false, field: "packageName", reason: "The package name is missing." };
    }
    if (!(typeof offer.price === "number" && offer.price >= 0)) {
      return { ok: false, field: "price", reason: "The price must be a number the creator's desk gave." };
    }
    if (!Shortlist.FITS.includes(offer.fit)) {
      return { ok: false, field: "fit", reason: `Fit must be one of ${Shortlist.FITS.join(", ")}.` };
    }
    const row = {
      id: `${creator.id}:${packageName.toLowerCase()}`,
      creatorId: creator.id,
      creatorName: creator.name,
      creatorPage: creator.page,
      packageName,
      price: offer.price,
      currency: offer.currency || "USD",
      weekStart: offer.weekStart || null,
      estimatedViews: typeof offer.estimatedViews === "number" ? offer.estimatedViews : null,
      fit: offer.fit,
      note: String(offer.note || "").slice(0, 300),
    };
    this.items = this.items.filter((item) => item.id !== row.id).concat(row);
    this.version += 1;
    return { ok: true, offer: row, version: this.version };
  }

  remove(id) {
    const before = this.items.length;
    this.items = this.items.filter((item) => item.id !== id);
    if (this.items.length === before) {
      return { ok: false, field: "id", reason: `No offer "${id}" on the shortlist.` };
    }
    this.version += 1;
    return { ok: true, version: this.version };
  }

  /**
   * Rank the offers. Refused offers are listed last and never recommended.
   *
   * :param budget: The brand's budget, or null. Never returned.
   */
  compare(budget) {
    const rows = this.items.map((item) => {
      const perThousand = item.estimatedViews ? Math.round((item.price / item.estimatedViews) * 1000 * 100) / 100 : null;
      return {
        ...item,
        costPer1000Views: perThousand,
        withinBudget: typeof budget === "number" ? item.price <= budget : null,
        eligible: item.fit === "accepted" || item.fit === "needs_review",
      };
    });
    const score = (row) => (row.costPer1000Views ?? Number.MAX_SAFE_INTEGER / 2 + row.price);
    const fitRank = { accepted: 0, needs_review: 1, unknown: 2, refused: 3 };
    rows.sort((a, b) => (fitRank[a.fit] - fitRank[b.fit])
      || (Number(b.withinBudget !== false) - Number(a.withinBudget !== false))
      || (score(a) - score(b)));
    const best = rows.find((row) => row.eligible && row.withinBudget !== false) || null;
    return {
      budgetSet: typeof budget === "number",
      offers: rows,
      bestValue: best ? { id: best.id, creatorName: best.creatorName, packageName: best.packageName, price: best.price, currency: best.currency } : null,
      rule: "Accepted categories first, then those the creator must review, then unknown, then refused; within each, offers within budget first, then lowest cost per 1,000 estimated views (or lowest price when views are unknown). Refused offers are never recommended.",
    };
  }
}
