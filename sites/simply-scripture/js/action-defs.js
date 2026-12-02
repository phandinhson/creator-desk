// Shared definitions of the read actions, used by site-actions.js (this page) and
// bridge/bridge-actions.js (partner sites). Same names and inputs on both sides, so the
// network's instructions fit both.
import { MEDIA_KIT } from "./media-kit.js";
import { DeskRules } from "./desk-rules.js";

const rules = new DeskRules(MEDIA_KIT);

export const ActionDefs = {
  profile: {
    name: "get_creator_profile",
    description: "Read the creator's public media kit: channel, niche, stats with their date and source, audience, every package with its price and how it was worked out, the categories the creator accepts and refuses, disclosure and creative-control rules, lead time, today's date, and what the desk does not offer. Changes nothing. Call it before answering about the channel, prices or rules.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  quote: {
    name: "quote_package",
    description: "Price one package with the creator's own formula. Changes nothing. Use the price it returns; never work out a price yourself.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["packageId"],
      properties: {
        packageId: { type: "string", enum: rules.packageIds(), description: "Package id from website_get_creator_profile." },
      },
    },
  },
  availability: {
    name: "check_availability",
    description: "List the next 8 weeks (Monday dates) with their status: open, too_soon (inside the lead time), booked or pending. Changes nothing.",
    effect: "read",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  brief: {
    name: "check_brief",
    description: "Check a sponsorship brief against the creator's rules: is the brand category refused, is the week open, and what the package costs. Returns ok true with fit good_fit or needs_review and the price, or ok false with the reason. Changes nothing. Send no names or emails.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["category", "packageId", "weekStart"],
      properties: {
        category: { type: "string", enum: rules.categories(), description: "The brand's category from the profile's categories list; 'other' if none fits." },
        packageId: { type: "string", enum: rules.packageIds(), description: "Package id." },
        weekStart: { type: "string", format: "date", description: "A Monday date from check_availability." },
      },
    },
  },
};
