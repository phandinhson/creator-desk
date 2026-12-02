// The creator's business rules: prices, open weeks and brand fit.
// Pure code with no page access, so the page, the site actions and the bridge all run
// the same rules. Every number the assistant gives comes from here, never from the model.

/**
 * Applies one creator's media kit: quotes, weekly availability and brief checks.
 */
export class DeskRules {
  static WEEKS_SHOWN = 8;
  static DAY_MS = 24 * 60 * 60 * 1000;

  /**
   * :param kit: The creator's media kit (MEDIA_KIT).
   * :param today: The date to plan from. Defaults to now.
   * :param pendingWeeks: Week starts (YYYY-MM-DD) held by requests sent from this browser.
   */
  constructor(kit, today = new Date(), pendingWeeks = []) {
    this.kit = kit;
    this.today = DeskRules.dayStart(today);
    this.pendingWeeks = new Set(pendingWeeks);
  }

  /** The package ids, for input schemas. */
  packageIds() {
    return this.kit.pricing.packages.map((item) => item.id);
  }

  /** Every brand category the creator lists, accepted or refused, plus "other". */
  categories() {
    return [...this.kit.policy.accepts, ...this.kit.policy.refuses, "other"];
  }

  /**
   * Price one package with the kit's formula.
   *
   * :param packageId: A package id from the kit.
   * :return: {ok, packageId, name, price, currency, how} or {ok: false, reason}.
   */
  quote(packageId) {
    const item = this.kit.pricing.packages.find((entry) => entry.id === packageId);
    if (!item) {
      return { ok: false, reason: `Unknown package "${packageId}". Packages: ${this.packageIds().join(", ")}.` };
    }
    const views = this.kit.pricing.estimated_views_basis;
    let price;
    let how;
    let byViews = null;
    if (typeof item.flat === "number") {
      price = item.flat;
      how = "flat price";
    } else {
      byViews = Math.round((views / 1000) * item.cpm);
      price = Math.max(item.floor, byViews);
      how = price === item.floor
        ? `minimum price; by views alone it would be ${byViews} ${this.kit.pricing.currency}`
        : `${views} estimated views x ${item.cpm} ${this.kit.pricing.currency} per 1,000 views`;
    }
    return {
      ok: true,
      packageId: item.id,
      name: item.name,
      price,
      currency: this.kit.pricing.currency,
      how,
      priceByViews: byViews,
      cpm: typeof item.cpm === "number" ? item.cpm : null,
      floor: typeof item.floor === "number" ? item.floor : null,
      estimatedViews: views,
    };
  }

  /** Every package with its price. */
  quoteAll() {
    return this.kit.pricing.packages.map((item) => this.quote(item.id));
  }

  /**
   * The next weeks (Monday starts) with their status.
   *
   * :return: A list of {weekStart, status}, status one of open, too_soon, booked, pending.
   */
  weeks() {
    const booked = new Set(this.kit.availability.booked_weeks);
    const earliest = this.earliestStart();
    const list = [];
    let monday = DeskRules.nextMonday(this.today);
    for (let index = 0; index < DeskRules.WEEKS_SHOWN; index += 1) {
      const weekStart = DeskRules.isoDate(monday);
      const weekEnd = new Date(monday.getTime() + 6 * DeskRules.DAY_MS);
      let status = "open";
      if (booked.has(weekStart)) {
        status = "booked";
      } else if (this.pendingWeeks.has(weekStart)) {
        status = "pending";
      } else if (weekEnd < earliest) {
        status = "too_soon";
      }
      list.push({ weekStart, status });
      monday = new Date(monday.getTime() + 7 * DeskRules.DAY_MS);
    }
    return list;
  }

  /** The first day a sponsored video can go live, after the lead time. */
  earliestStart() {
    return new Date(this.today.getTime() + this.kit.policy.lead_time_days * DeskRules.DAY_MS);
  }

  /**
   * Check a brief against the creator's rules before anyone sends it.
   *
   * :param brief: {category, packageId, weekStart}
   * :return: {ok: true, fit, quote, week} or {ok: false, reason, field}.
   */
  checkBrief(brief) {
    const policy = this.kit.policy;
    if (policy.refuses.includes(brief.category)) {
      return { ok: false, field: "category", reason: `${this.kit.creator.channel_name} does not take sponsors in "${brief.category}".` };
    }
    if (!this.categories().includes(brief.category)) {
      return { ok: false, field: "category", reason: `Unknown category "${brief.category}". Pick one of: ${this.categories().join("; ")}.` };
    }
    const quote = this.quote(brief.packageId);
    if (!quote.ok) {
      return { ok: false, field: "packageId", reason: quote.reason };
    }
    const week = this.weeks().find((entry) => entry.weekStart === brief.weekStart);
    if (!week) {
      return { ok: false, field: "weekStart", reason: `Week ${brief.weekStart} is not one of the next ${DeskRules.WEEKS_SHOWN} weeks. Use a Monday date from the availability list.` };
    }
    if (week.status !== "open") {
      return { ok: false, field: "weekStart", reason: `Week ${brief.weekStart} is ${week.status.replace("_", " ")}.` };
    }
    const fit = policy.accepts.includes(brief.category) ? "good_fit" : "needs_review";
    return { ok: true, fit, quote, week: week.weekStart };
  }

  static dayStart(date) {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  static nextMonday(date) {
    const day = date.getUTCDay();
    const add = ((8 - day) % 7) || 7;
    return new Date(date.getTime() + add * DeskRules.DAY_MS);
  }

  static isoDate(date) {
    return date.toISOString().slice(0, 10);
  }
}
