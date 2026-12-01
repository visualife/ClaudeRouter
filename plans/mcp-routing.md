# Routing for MCP servers and plugins

Date: 2026-12-01. Status: plan, partly applied (see "Already done").

## Goal

A session starts with only the servers and plugins it needs. The rest stay installed and are switched on when a prompt needs them, the way `~/.claude/routing/*.md` already does for skills.

## Baseline (this session, before any change)

821 MCP tools from 23 connected servers, plus 61 plugin servers waiting for sign-in and 14 that fail to connect. About 330 skill descriptions.

| Server | Kind | Tools |
|---|---|---|
| Vercel | claude.ai connector | 291 |
| n8n | claude.ai connector | 75 |
| bing-webmaster | desktop extension | 62 |
| Shopify | plugin server (small-business, synced) | 56 |
| Brevo | claude.ai connector | 51 |
| Figma | claude.ai connector | 50 |
| GitHub | plugin server | 47 |
| Supabase | claude.ai connector | 36 |
| Remote Desktop Commander | claude.ai connector | 33 |
| Gmail | plugin server (small-business, synced) | 30 |
| Firecrawl | claude.ai connector | 19 |
| gsc | desktop extension | 15 |
| analytics-mcp | user server (`~/.claude.json`) | 10 |
| Google Calendar | plugin server (small-business, synced) | 9 |
| Claude Docs | claude.ai connector | 8 |
| scheduled-tasks | app built-in | 6 |
| caveman | user server (`~/.claude.json`) | 5 |
| Cloudflare API | claude.ai connector | 5 |
| dataforseo, replicate | claude.ai connectors | 4 each |
| Context7, Twilio | claude.ai connectors | 2 each |
| Google Drive | claude.ai connector | 1 |

## What can be switched, and how

Facts from the Claude Code documentation and from this session. "Live" means without a new session.

| Kind | Switch | Where it is stored | Live? |
|---|---|---|---|
| claude.ai connector | Composer **+** menu → Connectors, or the app's session connector tool (Claude can call it; you approve) | App, and it becomes the default for new sessions | Yes, from the next turn. Verified: Brevo's 51 tool names left the list. |
| claude.ai connectors, all at once | `disableClaudeAiConnectors: true` | Any settings file, so it works per project | Documented as having no effect on connectors the desktop app delivers. Not tested. |
| Plugin (skills, hooks, its MCP servers) | `enabledPlugins` `"<id>": true/false`. Project `.claude/settings.json` beats user settings; `.claude/settings.local.json` beats both. | Settings files | Yes, after `/reload-plugins` (you type it; it warns when it would reset the prompt cache). |
| Synced claude.ai plugin | `"<name>@synced": false`, or `syncClaudeAiPlugins: false` for all | Settings files | Same as plugins. |
| One server of a plugin | `deniedMcpServers` (by name, for example `plugin:vercel:vercel`) | Any settings file | Not stated in the docs. Assume next session. |
| Any server, one project | `/mcp` toggle | `~/.claude.json`, key `disabledMcpServers` under the project | Implied live, not stated. |
| Desktop extension (bing-webmaster, gsc) | App Settings → Extensions | App | Not known. Whether `deniedMcpServers` covers them is not documented. |
| Skill listing size | `skillListingBudgetFraction`, `skillListingMaxDescChars` | Any settings file | Not tested. |

Two limits shape the design:

- **A hook cannot switch anything.** `jev_rules.py` runs on UserPromptSubmit and can only add text. So routing a server means: the hook adds a line naming the switch, and Claude (connectors) or you (`/reload-plugins`) flips it.
- **No setting hides deferred tool names.** The only lever is fewer connected servers.

## Design

Three tiers.

1. **Always on** (small, used everywhere): Context7, Claude Docs, GitHub, scheduled-tasks.
2. **On per project** (the repo's own stack): set in that repo's `.claude/settings.json` with `enabledPlugins`, and with the `/mcp` toggle for servers. Example: the Infuzion Shopify repo turns on `small-business@synced` and its Shopify server; ClaudeRouter turns on nothing extra.
3. **Off by default, routed on demand**: every other claude.ai connector. `routing/mcp-plugins.md` gets a "Switch" column. When a row matches, the hint reads "enable connector X for this session"; Claude calls the session connector tool, you approve, and the tools are there on the next turn.

Because the connector switch also changes the default for new sessions, each routed row ends with "switch it off again when the task is done". Otherwise connectors drift back on.

User-level `enabledPlugins` holds only tier 1. Synced plugins that are never used here (sales, finance, legal, data, design, marketing) are set to `false` at user level; a project that needs one sets it to `true`.

## Steps

1. **Decide the tiers.** Fill in the table in "Open decisions" below.
2. **Connectors:** switch off every tier 3 connector once (each needs your approval). Vercel alone is 291 tools.
3. **Synced plugins:** find the exact ids (the `/plugin` Installed tab lists them), add `"<name>@synced": false` for the unused ones to `~/.claude/settings.json`.
4. **Desktop extensions:** switch bing-webmaster off in Settings → Extensions. Decide on gsc.
5. **Routing table:** add the Switch column and one row per tier 3 connector to `~/.claude/routing/mcp-plugins.md` (16 rows today, skill and server names only).
6. **Project profiles:** add `.claude/settings.json` with `enabledPlugins` to the repos that need tier 2 items. Start with one repo.
7. **Check** (see below), then record the result in `HANDOFF.md`.

## How to check

- Open a new session in ClaudeRouter and read the context panel. Compare "System tools" and "MCP tools (deferred)" with the baseline: 33.3K system tools and 139 listed deferred MCP tools at 71% in the 2026-12-01 screenshot.
- Ask for something routed (for example "list my Vercel deployments") and confirm: the hint appears, the connector is enabled after approval, the tools work on the next turn, and the connector is off again in the following new session.
- In a tier 2 repo, confirm its plugin loads there and not in ClaudeRouter.

## Already done on 2026-12-01

- Brevo connector off (also off by default for new sessions).
- Remote Desktop Commander connector off (33 tools; also off by default for new sessions).
- Caveman removed from `~/.claude/settings.json` (proxy URL, model option, env vars, 12 hook entries). Backup: `settings.json.bak-20261201-caveman`.
- `plugin:small-business:shopify` and `plugin:small-business:gmail` added to `deniedMcpServers` in `~/.claude/settings.json`. Backup: `settings.json.bak-20261201-denied`. This blocks them everywhere, including in the Shopify repos, until the entry is removed or the project profile work in step 6 replaces it.
- Marketing routing table reduced to 2 rows; Stripe plugin hooks emptied.
- bing-webmaster (62 tools) and gsc (15 tools) left the session's tool list after the extensions were changed in the app. Applied live, without a new session.

None of these has been checked in a new session.

## Open decisions

| Item | Tools | Proposed tier |
|---|---|---|
| Vercel | 291 | Decided 2026-12-01: stays on (tier 1). |
| n8n | 75 | Decided 2026-12-01: stays on (tier 1). |
| Figma, Supabase | 50, 36 | You kept them on today. Proposed 3. |
| Remote Desktop Commander | 33 | Decided 2026-12-01: off. |
| Firecrawl, dataforseo, replicate, Twilio, Cloudflare API, Google Drive | 35 in all | 3 |
| gsc, analytics-mcp | 15, 10 | 2, for SEO repos |
| Google Calendar (small-business) | 9 | 3, or deny like Gmail |
| `caveman` server in `~/.claude.json` | 5 | Remove |
| Shopify server | 56 | 2 for the Shopify repos; today's global denial would have to move to a per-project switch |

## Not known

- Whether `deniedMcpServers` blocks a desktop extension.
- Whether `deniedMcpServers` and `/mcp` toggles apply without a new session.
- Whether `disableClaudeAiConnectors` does anything in the desktop app.
- The exact ids of the synced plugins.
- Why the Stripe hook still printed in this session after its `hooks.json` was emptied (expected if hooks load at session start; not confirmed).
