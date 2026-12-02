# Creator Desk

An open agentic website for YouTube creators. Each creator publishes a desk: a media kit page
with an AI assistant that answers brands from real data (audience, prices, open weeks, brand fit)
and takes collaboration requests. Other agentic websites, such as a brand's own desk, can call it
through its action bridge. Built for the [Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/)
on the [open agentic web spec](https://github.com/cognizant-ai-labs/agentic-web).

## Layout

| Path | What it is |
|---|---|
| `media-kit/*.media-kit.json` | Each creator's data: stats, audience, pricing formula, policy, availability |
| `sites/hoc-cung-son/` | Creator Desk for Học Cùng Sơn – AI & Công Nghệ (Vietnamese, AI and tech) |
| `sites/simply-scripture/` | Creator Desk for Simply Scripture (English, Bible explainers), built from the same kit |
| `sites/brand-desk/` | Brand Desk: a brand's assistant that asks both creator desks and ranks their offers |
| `tools/serve-all.mjs`, `tools/build-all.mjs` | Serve or build all three sites |
| `tools/sync-media-kit.mjs` | Copies a media kit JSON into a site's `js/media-kit.js` |
| `.tools/agentic-web/` | Local copy of the challenge repo (build, serve, check scripts). Not committed. |

Site A in short:

- **Network** `hoc_cung_son_desk`: `creator_desk_assistant` (front) + `brand_fit_checker` (specialist).
- **Actions**: `get_creator_profile`, `quote_package`, `check_availability`, `check_brief` (reads, shared with every site through the bridge) and `submit_collab_request` (irreversible, confirmed in a dialog, this page only).
- **Rules in code** (`js/desk-rules.js`): price = max(floor, estimated views / 1000 × CPM); weeks inside the lead time are "too soon"; refused categories are blocked before anything is sent. The model only explains.

## Run it on your Mac

Needs Node.js 22 or newer.

```shell
# once: get the challenge tools (skip if .tools/agentic-web exists)
git clone --depth 1 https://github.com/cognizant-ai-labs/agentic-web.git .tools/agentic-web

npm run sync    # after editing a media kit
npm run build   # after editing a .hocon or a manifest
npm run check   # build check + all tests (no LLM calls); run before every commit
npm run serve   # serves the three sites, Ctrl+C stops them
```

| Site | Address |
|---|---|
| Brand Desk | http://127.0.0.1:8092/ |
| Creator Desk · Học Cùng Sơn | http://localhost:8090/ |
| Creator Desk · Simply Scripture | http://[::1]:8091/ |

Each site has its own host name on purpose: the runtime saves the AI key per host name, and
on one host name it would reach the other sites. Open a site, scroll to its assistant, open
**⚙ AI model settings** and select **Connect with Otari** (use a low spending limit locally).

## Linked sites

The Brand Desk (`campaign_planner`) calls two creator desks:

- `http://localhost:8090/hoc_cung_son_desk` (Creator Desk · Học Cùng Sơn)
- `http://[::1]:8091/simply_scripture_desk` (Creator Desk · Simply Scripture)

Before each call, the chat shows a consent card with the desk's name and the first 140
characters of the request. **Always allow** skips the card for every partner on that host until
the page is reloaded. A request holds the product, its category, the month and what is asked
(prices, first open week, fit). The assistant is told never to put the budget, names, emails or
phone numbers in it; the runtime does not filter it, so check it on the card.

The creator's network runs in the brand's browser, on the brand's key, with only the reads the
creator's bridge shares (profile, quote, availability, brief check). A call costs more than the
card's token estimate. No write is shared: the brand sends a request on the creator's own page.

**The budget stays in the page.** Only the page's own form sets it, no action returns it, and
`compare_shortlist` returns only whether each offer fits it. The tests check that the number
never reaches an action result or the model.

## Model

The site's default model is `thinkingmachines/inkling-2-mini` on hosted Otari: it makes tool
calls and has two providers behind it. In Dec 2026, `alibaba/qwen3.8-flash` often failed after a
tool result with 502 "All upstream providers failed", and `alibaba/qwen3-32b` worked but took
about a minute per answer. Leave the **Model** field in ⚙ AI model settings empty to use the
site's model: when it is filled, the runtime first asks Otari for `/models`, and that response
can hang without a timeout, so **Send** seems to do nothing.

## Hosting

Any static host. `sites/hoc-cung-son/_headers` sets the CORS and CSP headers for Netlify or
Cloudflare Pages. Do not use GitHub Pages: it cannot set those headers.

## License

MIT
