// The public facts any visitor or partner site may read. No page access.
import { DeskRules } from "./desk-rules.js";

export function publicProfile(kit, rules) {
  return {
    creator: {
      channelName: kit.creator.channel_name,
      handle: kit.creator.handle,
      channelUrl: kit.creator.url,
      country: kit.creator.country,
      contentLanguages: kit.creator.content_language,
      niche: kit.creator.niche,
    },
    stats: kit.stats,
    audience: kit.audience,
    packages: rules.quoteAll(),
    pricingFormula: kit.pricing.formula,
    policy: {
      leadTimeDays: kit.policy.lead_time_days,
      accepts: kit.policy.accepts,
      refuses: kit.policy.refuses,
      disclosure: kit.policy.disclosure,
      creativeControl: kit.policy.creative_control,
    },
    categories: rules.categories(),
    today: DeskRules.isoDate(rules.today),
    notOffered: ["payment or contracts", "price negotiation below the listed price", "guaranteed view counts", "fixed publish dates inside a week"],
  };
}
