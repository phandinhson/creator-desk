// Registers the Brand Desk's operations with the agent runtime. The budget has no action:
// only the page's own form sets it, and compare_shortlist returns only whether each offer
// fits it.
import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.setBriefAction());
    actions.register(SiteActions.recordQuoteAction());
    actions.register(SiteActions.removeQuoteAction());
    actions.register(SiteActions.compareAction());
  }

  static readStateAction() {
    return {
      name: "get_brand_desk_state",
      description: "Read the brand's brief (product, category, audience, month), whether a budget is set (never its amount), today's date, the creator directory with each creator's page link, and the shortlist. Call it before planning or answering about the shortlist.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.getState(),
    };
  }

  static setBriefAction() {
    return {
      name: "set_brief",
      description: "Save the brief fields the visitor gave: product, category, audience, month. Never the budget: the visitor sets it in the page's private field. Returns the brief.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["product"],
        properties: {
          product: { type: "string", maxLength: 200, description: "What the brand sells, in the visitor's words." },
          category: { type: "string", maxLength: 200, description: "The product's category, such as AI tools or Christian books." },
          audience: { type: "string", maxLength: 200, description: "Who the brand wants to reach." },
          month: { type: "string", maxLength: 40, description: "When the campaign should run, such as January 2027." },
        },
      },
      execute: (args) => App.page.setBrief(args),
    };
  }

  static recordQuoteAction() {
    return {
      name: "record_quote",
      description: "Put one creator's offer on the shortlist, copied exactly from that creator desk's answer: package, price, week, estimated views and whether the category is accepted. One call per package. Never record a price the desk did not give.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["creatorId", "packageName", "price", "fit"],
        properties: {
          creatorId: { type: "string", enum: App.page.shortlist.creatorIds(), description: "Creator id from the directory." },
          packageName: { type: "string", maxLength: 80, description: "Package name as the desk gave it." },
          price: { type: "number", minimum: 0, description: "Price the desk gave." },
          currency: { type: "string", enum: ["USD"], description: "Currency the desk gave." },
          weekStart: { type: "string", format: "date", description: "First open week (Monday) the desk gave, if any." },
          estimatedViews: { type: "number", minimum: 0, description: "Estimated views the desk gave, if any." },
          fit: { type: "string", enum: ["accepted", "needs_review", "refused", "unknown"], description: "accepted, needs_review (creator reviews the category), refused, or unknown if the desk did not say." },
          note: { type: "string", maxLength: 300, description: "One short fact from the desk, such as a disclosure rule." },
        },
      },
      execute: (args) => App.page.recordQuote(args),
    };
  }

  static removeQuoteAction() {
    return {
      name: "remove_quote",
      description: "Remove one offer from the shortlist when the visitor asks. Use its id from get_brand_desk_state.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["id"],
        properties: { id: { type: "string", maxLength: 200, description: "Offer id from the shortlist." } },
      },
      execute: (args) => App.page.removeQuote(args.id),
    };
  }

  static compareAction() {
    return {
      name: "compare_shortlist",
      description: "Rank the shortlist with the site's own rule: accepted offers first, then those within the private budget, then lowest cost per 1,000 estimated views. Returns each offer with costPer1000Views and withinBudget (true, false, or null when no budget is set) and the best value. Never returns the budget. Use its numbers; do not compute your own.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: () => App.page.compare(),
    };
  }
}

export const registerActions = SiteActions.registerActions;
