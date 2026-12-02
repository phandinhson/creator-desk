// Registers the Creator Desk page's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
import { App } from "./script.js";
import { ActionDefs } from "./js/action-defs.js";

class SiteActions {
  static registerActions(actions) {
    actions.register({ ...ActionDefs.profile, execute: () => App.page.getState() });
    actions.register({ ...ActionDefs.quote, execute: (args) => App.page.quote(args.packageId) });
    actions.register({ ...ActionDefs.availability, execute: () => App.page.availability() });
    actions.register({ ...ActionDefs.brief, execute: (args) => App.page.checkBrief(args) });
    actions.register(SiteActions.submitAction());
  }

  static submitAction() {
    const base = ActionDefs.brief.inputSchema.properties;
    return {
      name: "submit_collab_request",
      description: "Send a sponsorship request to the creator for one package and one open week. First call website_check_brief and tell the visitor the price; ask for the brand name and a contact email. Pass the price the visitor saw as expectedPrice: the site refuses a changed price. The browser asks the visitor to confirm. Returns a request id. Nothing is booked or paid: the creator replies by email.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["brandName", "brandEmail", "category", "packageId", "weekStart", "expectedPrice"],
        properties: {
          brandName: { type: "string", maxLength: 120, description: "Brand or company name the visitor gave." },
          brandEmail: { type: "string", maxLength: 200, description: "Contact email the visitor gave." },
          category: base.category,
          packageId: base.packageId,
          weekStart: base.weekStart,
          expectedPrice: { type: "number", minimum: 0, description: "The price from website_check_brief that the visitor saw." },
          message: { type: "string", maxLength: 1000, description: "The product and goal in the visitor's words. Optional." },
        },
      },
      execute: (args) => App.page.submitRequest(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
