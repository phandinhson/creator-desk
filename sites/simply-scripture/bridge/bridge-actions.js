// The reads this site shares with other agent sites (for example a Brand Desk), through
// its action bridge. They run in a hidden frame on this site's origin, with no page,
// so they use the media kit and the rules directly. They return only what the public
// page already shows, so every site may call them. No write is shared yet: a partner's
// visitor sends a request on this page.
import { MEDIA_KIT } from "../js/media-kit.js";
import { DeskRules } from "../js/desk-rules.js";
import { publicProfile } from "../js/public-profile.js";
import { ActionDefs } from "../js/action-defs.js";

class BridgeActions {
  static EVERY_SITE = ["*"];

  static rules() {
    return new DeskRules(MEDIA_KIT);
  }

  static shared(def, execute) {
    return { ...def, availability: "bridge", callerOrigins: BridgeActions.EVERY_SITE, execute };
  }

  static registerActions(actions) {
    actions.register(BridgeActions.shared(ActionDefs.profile, () => publicProfile(MEDIA_KIT, BridgeActions.rules())));
    actions.register(BridgeActions.shared(ActionDefs.quote, (args) => BridgeActions.rules().quote(args.packageId)));
    actions.register(BridgeActions.shared(ActionDefs.availability, () => {
      const rules = BridgeActions.rules();
      return { today: DeskRules.isoDate(rules.today), leadTimeDays: MEDIA_KIT.policy.lead_time_days, weeks: rules.weeks() };
    }));
    actions.register(BridgeActions.shared(ActionDefs.brief, (args) => BridgeActions.rules().checkBrief(args)));
  }
}

export const registerActions = BridgeActions.registerActions;
