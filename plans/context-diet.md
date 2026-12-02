# Context diet: what loads before the first prompt

Date: 2026-12-02. Scope: GBP, locationsite, ClaudeRouter. Read-only research; this file is the only thing written.

Tags: **[observed]** measured or read in a file; **[documented]** official doc, fetched 2026-12-02; **[inferred]** my reasoning.

## What could not be measured (read first)

- Live `C:\Users\studi.REAL\.claude`: access request was denied by the permission classifier. Not retried. All numbers come from the review copy `ClaudeCodeProjects\.claude` [observed]. The copy is older than live: 39 vs 41 plugins, 11 vs 13 true, 4 vs 6 denied servers, 77 vs 84 skillOverrides.
- PC shell (`device_bash`): "Workspace unavailable". No `/context`, no fresh-session test, no `claude -p`.
- locationsite transcripts: only the older `ailive` project dir (Nov 9-10, haiku) was in the copy. locationsite numbers are therefore borrowed from GBP/ailive transcripts.
- No transcript after the Dec 1 changes (84 overrides, denials) was available. Current skill count is unmeasured.
- Per-category token counts are **[inferred]**: transcripts give real totals (first assistant usage) and character sizes per category; tokens = total x character share (about 2.5 chars/token implied).
- `policy-limits.json`, `remote-settings.json`, `.credentials.json` not read. No secret values printed anywhere here.
- Effect of `"<name>@synced": false` in the desktop Code tab: not verified.

## 1. Measured baseline

First-request total tokens (input + cache create + cache read of the first assistant message) across six sessions: **72K to 154K** [observed] (GBP b07c1caa, de9f84e1, e15efe09; ClaudeRouter 2651134f, b84dd077; ailive 99bb94f2).

Share by category, range over the six sessions [observed chars, inferred tokens]:

| Rank | Category | Share | Tokens at 72K / 154K total | Scope |
|---|---|---|---|---|
| 1 | Loaded tool definitions (Artifact alone about 37K chars) | 36-38% | 26K / 58K | global (built-in + app) |
| 2 | Skill listing | 20-21% | 15K / 32K | global + account + plugins |
| 3 | Deferred MCP tool names | 17-20% | 12K / 31K | global + account connectors |
| 4 | System prompt | 6-9% | 4K / 14K | fixed |
| 5 | MCP server instruction blocks | 6-7% | 4K / 11K | global + account |
| 6 | Subagent listing | 3-6% | 2K / 9K | global + plugins + project |
| 7 | SessionStart hook context | 2.5-5% | 2K / 8K | global (n8n plugin) |
| 8 | CLAUDE.md + memory + project files | 0.8-2.4% | 0.6K / 3.7K | project |

Global vs project: ClaudeRouter and GBP first requests differ by about 2.7K tokens (about 2%) [observed]. **Project-owned start text is about 2% of the start cost; 98% is global or account-level.** Trimming HANDOFF files saves little at start; plugin/connector/skill scope is where the tokens are.

Skills listed (Nov 9-10 snapshot, 200-char cap already on): 363-393 entries, about 78-80K chars [observed]. Groups: user/builtin 53, small-business 44, dembrandt 45, sales 36, anthropic-skills 27, claude-seo 26, cloudflare 22.

## 2. Q2: every source that adds plugins, skills, MCP, connectors, and its off switch

| Source | Off switch | Per project? | Tag |
|---|---|---|---|
| `~/.claude/settings.json` `enabledPlugins` | set `"name@market": false` | yes: override in project file | observed |
| Project `.claude/settings.json` / `.claude/settings.local.json` `enabledPlugins` | same key; precedence managed > flag > local > project > user | yes (this is the per-project mechanism) | documented: code.claude.com/docs/en/settings |
| `<name>@synced` plugins (from claude.ai: sales, design, humanizer, cowork-plugin-management, n8n-mcp-skills, scroll-world, adobe-for-creativity, and others) | `enabledPlugins` `"name@synced": false`; global switch `syncClaudeAiPlugins` | key per project: yes; effect in desktop app unverified | documented + UNVERIFIED in desktop |
| `plugins/synced/<id>/manifest.json` and `.meta.json` (on disk) | cache of the account sync; do not edit | no | observed |
| `installed_plugins.json`, `known_marketplaces.json`, `plugin-directory-bindings.json` | records only; uninstall via `/plugin` | user-level | observed |
| claude.ai account skills (`anthropic-skills:*`) | `syncClaudeAiSkills` or claude.ai settings | account-wide | documented: desktop + plugins/loading |
| claude.ai connectors (Vercel, Supabase, Figma, Stripe, Cloudflare, n8n, OpenSEO, Context7) | `/mcp` toggle (`disabledMcpServers` in `~/.claude.json`, per project); `deniedMcpServers` | yes via `disabledMcpServers` | documented: code.claude.com/docs/en/mcp |
| Desktop-app delivered connectors | `disableClaudeAiConnectors` and `ENABLE_CLAUDEAI_MCP_SERVERS` do not cover them; use the in-app + menu | per session in app | documented: desktop.md |
| Desktop extensions (Spline, gsc, bing-webmaster) | uninstall or disable in app Extensions | global | documented, effect on deny list UNVERIFIED |
| App built-ins (computer-use, Claude_Browser, scheduled-tasks) | app settings | global | documented |
| `.mcp.json` (project) | `disabledMcpjsonServers`, `enableAllProjectMcpServers: false` | yes | documented |
| `~/.claude.json` user/local MCP | `claude mcp remove`, `/mcp` | user / local per project | documented |
| Managed/policy settings | admin | n/a | UNVERIFIED on this PC |

Why the "false" plugins still show: desktop sessions take skills, plugins and connectors from the claude.ai account configuration [documented: desktop.md]. The `@synced: false` keys in settings.json are not proven to override that sync [UNVERIFIED]. The live copy shows 13 true of 41 yet sales/stripe/cloudflare/design/figma skills still list [observed in Log check 2026-12-02].

## 3. Q3: the n8n SessionStart injection

- Source: plugin `n8n-mcp-skills`, hook `${CLAUDE_PLUGIN_ROOT}/hooks/session-start.sh`, event SessionStart [observed in transcript hook_success records].
- Runs in every project: it is a user-level synced plugin enabled in `~/.claude/settings.json` [observed]. It is not in settings.json as a hook, which is why the earlier inventory could not find it.
- Size: hook output over 10,000 chars is persisted to a file and the model gets a 2,000-char preview [documented: hooks; observed that the model saw only the preview]. So the cost is about 2K chars (about 0.8K tokens), not the full text. The n8n skills list (about 15 skills) is a separate, larger cost.
- Supported limit: no per-hook disable, no output-limit override [documented]. Options:
  1. Disable the plugin where n8n is not used: project `.claude/settings.local.json` `{"enabledPlugins": {"n8n-mcp-skills@synced": false}}`; keep it true only in GBP and locationsite. Saves the hook and its skills. Undo: delete the key.
  2. Turn the plugin off globally and enable per project (profile section 4).

## 4. Ranked cuts (tokens are inferred shares of a 72-154K start)

| # | Cut | Saves | Exact setting | Risk | Undo | Per project |
|---|---|---|---|---|---|---|
| 1 | Deny/disable connectors not needed in a project (Vercel about 300+ tools, Figma 60+, OpenSEO 90+, n8n 90+, Supabase 30+) | deferred names 17-20% plus instruction blocks 6-7%: up to 15-40K | `/mcp` toggle writes `disabledMcpServers` for the project; global `deniedMcpServers`; desktop-delivered ones: + menu | tools missing when needed; mid-session toggle breaks cache unless tool search is on | re-toggle | yes |
| 2 | Plugins false by default, true per project | skill listing 20-21% plus agents 3-6%: 15-40K | user `enabledPlugins` all false except core; project `.claude/settings.json` true for its set | synced plugins may ignore the false (UNVERIFIED) | flip key | yes |
| 3 | Cap the skill listing | part of the 20% | `skillListingMaxDescChars` (200 set; try 120), `skillListingBudgetFraction` (default 1% of window) | worse auto-invocation | raise value | no (user/project file) |
| 4 | `skillOverrides` for user/project skills (`off`, `name-only`, `user-invocable-only`) | only non-plugin skills (about 53 + small-business 44) | `skillOverrides` in settings | does not apply to plugin skills [documented] | remove key | yes |
| 5 | `disable-model-invocation: true` in a skill's own frontmatter | removes it from the listing | frontmatter | skill only by `/name` | delete line | in project skill dirs |
| 6 | Deny subagents | agent listing 3-6% | `permissions.deny: ["Agent(name)"]` [documented: sub-agents] | lose that agent | remove rule | yes |
| 7 | n8n hook | about 0.8K tokens | see section 3 | none | n/a | yes |
| 8 | Tool search kept on | keeps MCP tools deferred (already on) | `ENABLE_TOOL_SEARCH` | n/a | n/a | no |
| 9 | Artifact tool definition (about 37K chars, about 15K tokens) | 8-10% of start | not user-switchable [UNVERIFIED]; belongs to the app | none | n/a | no |

Cache note [documented: prompt-caching]: plugin skill/hook/agent changes via `/reload-plugins` keep the cache; a model switch invalidates it; MCP changes depend on tool search; 1h TTL on the main thread.

## 5. Q5: why 84 overrides plus a 200-char cap are not enough

- `skillOverrides` does not touch plugin skills [documented: skills]. Plugin skills (sales 36, cloudflare 22, claude-seo 26, dembrandt 45, n8n 15, anthropic-skills 27) were most of the 363-393 listed [observed Nov snapshot].
- The cap shortens each description, not the number of entries; the budget fraction trims only when the listing exceeds 1% of the window [documented].
- Current post-Dec-1 count: unmeasured. Cheapest test: new session, `/context`, read the Skills line.

## 6. Q6: can `jev_rules.py` be the only door?

- Works: a UserPromptSubmit hook injects text (`additionalContext`, 10,000-char cap) to steer the model to the right plugin or MCP [documented: hooks; observed `jev_rules.py`, `routing/mcp-plugins.md`].
- Does not work: a hook cannot enable or disable plugins or MCP servers at runtime, and cannot hide already listed skills or tools [documented]. So it routes, but everything it routes among is already paid for at start.
- Workarounds and cost:
  1. Project-level enablement (section 4 #2): zero runtime cost; needs maintenance per project.
  2. Hook outputs "run /reload-plugins" or "toggle X in /mcp": the user acts; plugin skills and hooks reload without cache loss; plugin MCP changes need a new session in the desktop app [documented].
  3. Tool search plus a short routing table in the hook: about 0.3-1K tokens per prompt if injected every prompt. Inject only on keyword match.
- Conclusion: the hook can be the only door for choosing, not for loading. The loading cut has to come from settings.

## 7. Profiles (exact files and keys)

Core, always on (user `~/.claude/settings.json`): ClaudeRouter plugin, `cache-tax@claude-code-mods`, whatever the user lists as daily. All other plugins `false`, all `@synced` set `false`.

| Project | File | Keys |
|---|---|---|
| GBP | `GBP/.claude/settings.json` | `enabledPlugins`: Next.js/Vercel, Supabase, SEO (claude-seo), `n8n-mcp-skills@synced` true. `/mcp` keep Vercel, Supabase, n8n, OpenSEO, DataForSEO; disable Figma, Stripe, Cloudflare. |
| locationsite | `locationsite/.claude/settings.json` | `enabledPlugins`: frontend-design, design, `n8n-mcp-skills@synced` true. `/mcp` keep Vercel, n8n, Figma; disable Supabase, OpenSEO, Stripe, Cloudflare. |
| ClaudeRouter | `ClaudeRouter/.claude/settings.json` | no domain plugins; `/mcp` disable all domain connectors. |

Personal toggles go in `.claude/settings.local.json` (not committed). Plugin names above are the ones seen in the copy; confirm exact `name@market` strings with `/plugin` before writing (UNVERIFIED for any not listed in `installed_plugins.json`).

## 8. HANDOFF rule and rewritten example

GBP/locationsite check [observed]: GBP `plans/` is 653 files, 56.2 MB (284 files, 51,470 lines in the brief); `old-handoff/` 17 files, `HANDOFF-full-2026-12-01.md` 510,214 B. GBP CLAUDE.md has no `@` imports, so nothing is pulled at start. Accident paths: "read the plans" habit, Glob (names only), @-mention. Mitigation [documented: permissions]: `permissions.deny` with `Read(./old-handoff/**)` and `Read(./plans/**)` (best effort for Grep/Glob/@; `Grep(path)`/`Glob(path)` rules do not match; `.claudeignore` has no effect). The "Grep, don't read" rule already exists in GBP CLAUDE.md. Do not deny `plans/` in ClaudeRouter itself: this report lives there.

Rule for ClaudeRouter:
- `HANDOFF.md` = index, 40 lines max, read at session start. One row per thread. Sections: threads table, Waiting on the owner, Deploy state, For Claude (last).
- `handoffs/<thread>.md` = 60 lines max: State, Next step, Waiting on the owner, Files and branch, Open conflicts. Read only the file for the thread in play.
- Done items: removed from the thread file and appended as one line `date, what, branch/commit` to `old-handoff/done-YYYY-MM.md`. Finished thread file moves to `old-handoff/<thread>-<date>.md`; its row leaves the index.
- Size trip: if the index passes 40 lines or any thread file passes 60, rotate before adding.
- Who and when: the orchestrator writes; sub-agents never. Update at session end if code, offer, deploy or a decision changed. Never read `old-handoff/` whole; Grep it.
- Budget: index about 40 lines (about 0.6K tokens) versus today's 107-line file of 10,156 B (about 3-4K tokens), paid every session.

### Example: new `HANDOFF.md` (about 28 lines)

```markdown
# HANDOFF (index)

| Thread | State | Branch | File |
|---|---|---|---|
| usage-reduction | steps 1-2 applied, tests not run | claude/project-thread-jhgf4l | handoffs/usage-reduction.md |
| keepwarm-survey | 30-min auto-arm live, survey due ~2026-12-06 | same (738c85e, not pushed) | handoffs/keepwarm-survey.md |
| tool-logging | main-line `tools`/`handsOn`/`guardBlocked`, uncommitted, untested | same | handoffs/tool-logging.md |
| context-diet | report written, changes not applied | none | handoffs/context-diet.md |
| main-thread-tally | closed 2026-11-29 | n/a | old-handoff/main-thread-tally-2026-11-29.md |

## Waiting on the owner
- Run `/context` in a fresh session per project; compare with `plans/context-diet.md` section 1.
- Decide: apply profile section 7 (plugins false by default).
- Copy `~/.claude/agents` to the other PC.

## Deploy state
Plugin not pushed; no production deploy.

## For Claude
- Read only the thread file you work on. Grep `old-handoff/`, never read it whole.
- Rules: index 40 lines, thread 60 lines, done items to `old-handoff/done-YYYY-MM.md`. Orchestrator writes.
```

### Example: `handoffs/keepwarm-survey.md` (about 25 lines)

```markdown
# keepwarm-survey

## State
- `738c85e`: `CR_WARM_ARM_MIN` default 30 (cap 240, 0 = off), rolling window. Not pushed.
- 2026-11-29: defaults moved to `CR_WARM_EVERY_MIN` 55, `CR_WARM_ARM_MIN` 120; ping lines carry `event:'ping'`.
- 2026-12-02 log check: 4 pings, max 2 per window; 38 launches, none on Opus/Fable (baseline 32 Opus); main Opus 56, Fable 18.
- Agents (outside repo): architect and impeccable-* now sonnet; art-copy opus, tools Read/Write/Edit.

## Next step
- ~2026-12-06: count pings per window and `closed` by `deadline` vs `off`; Opus launches vs 32; hourly limits still hit? If yes try `CR_WARM_ARM_MIN` 15 or 0.
- Decide the manual `/cr-warm` default (still 2h, `hooks/options.ts:52`; `commands/cr-warm.md`, `cr-kw.md` say 2h).

## Waiting on the owner
- Copy `~/.claude/agents` to the other PC.

## Files and branch
`hooks/options.ts`, `hooks/register.ts`, `tests/keepwarm.test.ts`, `tests/loghygiene.test.ts`, `README.md`; branch claude/project-thread-jhgf4l.

## Open conflicts
- Tests never run (no package.json); keepwarm "skip window-closed" last assertion likely `['window-closed']`, not two.
- scout maxTurns 8 too low for log reading (hit twice).
- verifier (line 486) and architect (line 494) failed before the rate-limit probe at 503; cause unconfirmed.
```

The other three thread files take their content from the current sections: tool-logging from "Main-thread tool logging", context-diet from this report, main-thread-tally from "Main-thread hands-on work" and "Other PC" (moved word for word to `old-handoff/`).

## 9. Unknowns and the cheapest test

| Unknown | Cheapest test |
|---|---|
| Real per-category tokens | `/context` in a fresh session per project |
| Skills listed now (after 84 overrides) | `/context` Skills line, or newest transcript `skill_listing` attachment under live `~/.claude/projects` |
| `@synced: false` honored in desktop | set it in one project's `settings.local.json`, start a session, check the skill listing |
| `deniedMcpServers` vs desktop extensions | deny one, new session, check deferred tool names |
| Live `~/.claude` content | grant read access to that folder, or copy it fresh |
| locationsite start cost | first-assistant usage in its newest transcript |
| Managed policy on this PC | read `policy-limits.json` and `remote-settings.json` |
| Artifact tool removable | `/context` before and after disabling the app feature, if one exists |

## 10. Order of work: three changes first

1. Per-project connector disable via `/mcp` in GBP, locationsite, ClaudeRouter (section 4 #1). Largest and cheapest; undo by toggle.
2. Plugins false at user level, true per project; `n8n-mcp-skills@synced` only in GBP and locationsite (sections 3, 4 #2, 7). Verify the `@synced` effect first with the test in section 9.
3. Rewrite ClaudeRouter `HANDOFF.md` to the index plus thread files (section 8), and add `Read` deny rules for GBP `old-handoff/` and `plans/`.

## Sources (documented, fetched 2026-12-02)

code.claude.com/docs/en/ : skills, mcp, settings, hooks, plugins/loading, plugins-reference, desktop, sub-agents, context-window, permissions, prompt-caching.

## For Claude

- Measurement method: parse transcript jsonl; first `assistant` usage gives the real total; sizes from `attachment` records (skill_listing, deferred_tools_delta, agent_listing_delta, mcp_instructions_delta, instructions, hook_success) and `api-request-shape`. Token split = chars share x total.
- Scratch outputs were `/tmp/measure.json`, `/tmp/measure2.json` (container, gone with the session).
- Review copy: `ClaudeCodeProjects\.claude`; synced plugin cache at `plugins\synced\<id>\manifest.json`.
