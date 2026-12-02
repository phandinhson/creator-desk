# Creator Desk

**Every YouTube creator gets an AI front desk. Every brand gets an AI buyer. They talk to each other over the open agentic web, so a sponsorship deal takes minutes instead of a week of emails.**

## Inspiration

I run several small YouTube channels in Vietnam and the US. Small creators have no manager, so every sponsorship starts the same way: a brand asks for the media kit, the price, the audience, which week is free, whether their product fits. Then they wait days for a reply, and then they ask the next creator. Most of these questions have exact answers that already exist in the creator's analytics and rules. They don't need a human in the loop. They need a desk that answers for the creator, and an agent on the brand's side that can ask many desks at once.

## What it does

Creator Desk is two kinds of open agentic websites.

**Creator Desk (one per creator).** A public media-kit page with an assistant that answers brands from the creator's real data:

- channel stats, audience, packages and prices, the next 8 open weeks
- a brand-fit check against the creator's own rules (for example: no gambling, no payday loans)
- a collaboration request, sent only after a confirmation dialog that shows the exact details

**Brand Desk.** A brand's own planning page:

- the brand writes a brief (product, category, audience, month) and sets a **private budget** in the page
- its assistant asks each creator's desk for prices, open weeks and fit, **after the visitor agrees on a consent card**
- each answer goes onto a shortlist, and the site's code ranks it: accepted categories first, then within budget, then the lowest cost per 1,000 estimated views

Two real creator desks are live in the demo: Học Cùng Sơn (Vietnamese, AI and tech) and Simply Scripture (English, Bible explainers). The second one was built from the same kit, which shows the kit is reusable.

## How it works with the open agentic web spec

- **Portable networks.** Each site publishes a two-agent HOCON network as `.network.json` plus `agent-manifest.json`. Creator desks run `creator_desk_assistant` and `brand_fit_checker`. The Brand Desk runs `campaign_planner` and `shortlist_analyst`.
- **Browser execution.** Everything runs in the visitor's browser with the challenge's runtime. The sites are static.
- **Pluggable inference.** Visitors connect their own provider with **Connect with Otari** (BYOK). The site owner pays for no LLM calls.
- **Site actions.** Grounded `website_*` tools (`get_creator_profile`, `quote_package`, `check_availability`, `check_brief`, `submit_collab_request`, `record_quote`, `compare_shortlist`). Each declares `read`, `write` or `irreversible`.
- **Composition across origins.** The Brand Desk lists both creator desks as partner networks, in `allowed_peers` and `link_labels`. Each call shows a consent card with the exact request. The partner's network then runs locally in the brand's browser, with only the four public reads its action bridge shares.
- **Private context stays private.** The budget is set only by the page's own form. No action returns it: `compare_shortlist` returns only `withinBudget: true/false`. Automated tests check that the number never reaches an action result, the model or a partner request.

## The model proposes, the code decides

Every price, open week, refusal and ranking is computed by plain JavaScript (`desk-rules.js`, `shortlist.js`). The LLM only explains it. Prices come from a published formula, `max(floor, estimated views / 1000 × CPM)`, so an agent can't invent a discount or a view count.

## How I built it

- The challenge's `agentify-website` skill, runtime and build, serve and `check_partner` scripts
- Vanilla HTML, CSS and JavaScript modules, with no framework and no backend
- Media kits as JSON, pulled from YouTube Studio and vidIQ, then synced into each site
- **45 automated tests** (`node --test`) using the real runtime and a scripted model, with no LLM calls. They cover pricing, lead time, refusals, the confirmation dialog, bridge sharing, two-agent delegation and budget privacy.
- Hosted Otari with `thinkingmachines/inkling-2-mini`

## Challenges I ran into

- **Send did nothing.** When the Model field was filled, the runtime first fetched Otari's `/models`. The response came back as 200, but its body never finished, and the request has no timeout. Leaving the Model field empty fixed it.
- **502 "All upstream providers failed."** With `alibaba/qwen3.8-flash`, the model call right after a tool result failed every time I tested it. `qwen3-32b` worked but took about a minute per answer. `thinkingmachines/inkling-2-mini`, which has two providers behind it, answers the same flows in 4 to 18 seconds.
- **Keeping the budget private while still letting the AI recommend.** I solved this with a boolean `withinBudget` computed in code.

## What's next

- A shared write on the creator's bridge, so a brand can send the request from its own chat, in the creator's window
- More creator desks, and a directory so brands can discover desks by niche and language
- A one-command "make my Creator Desk" kit: fill in a media-kit JSON and deploy

## Built with

JavaScript · HTML · CSS · open agentic web runtime (nsdeploy) · Neuro SAN HOCON · Mozilla Otari · Netlify/Cloudflare Pages · Node test runner

## Try it

- Brand Desk: `<https URL after deploy>`
- Creator Desk · Học Cùng Sơn: `<https URL after deploy>`
- Creator Desk · Simply Scripture: `<https URL after deploy>`
- Source (MIT): `<GitHub URL>`

To test, open the Brand Desk, select **⚙ AI model settings → Connect with Otari**, fill in the brief and a budget, then ask: *"Which creator fits best for January 2027? Ask both creators."* Allow both consent cards.

## Otari feedback

Connect with Otari made the key setup painless. Two problems: the `/models` response can hang with no error, which leaves a browser app silently stuck, and some models (for example `qwen3.8-flash`) return 502 "All upstream providers failed" without saying which provider failed or whether a fallback was tried. A timeout, plus a provider-level reason in the error, would save developers hours.
