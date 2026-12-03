# Install on a second PC

The plugin alone does not give you Orchestrator mode. It also needs files that live in `~/.claude`. This folder carries them.

## What the plugin installs and what it does not

| Installed by the plugin | Not installed (this folder carries it) |
|---|---|
| Hooks in `hooks/` (band, guard, log) | The 7 roster agents: scout, coder, architect, art-copy, test-runner, verifier, integrator |
| Slash commands in `commands/` | `~/.claude/orchestrator.md` (the manager rules) |
| 3 agents: planner, implementer, reviewer | `~/.claude/routing/*.md` (skill routing tables) |
| | `~/.claude/hooks/jev_rules.py` and its UserPromptSubmit entry |
| | Settings: model, subagent model, auto-compact window |

## Step 1: install the plugin

```
git clone https://github.com/visualife/ClaudeRouter
/plugin marketplace add ./ClaudeRouter
/plugin install agent-ClaudeRouter@router-mods
/reload-plugins
```

Use the full path to the clone if it is not in the directory you launched Claude Code from.

## Step 2: copy the setup files

Back up any existing `~/.claude/agents`, `orchestrator.md`, `routing` and `hooks/jev_rules.py` first. Run these from the root of the clone.

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.claude\agents", "$env:USERPROFILE\.claude\routing", "$env:USERPROFILE\.claude\hooks" | Out-Null
```

```powershell
Copy-Item .\setup\agents\*.md "$env:USERPROFILE\.claude\agents\"
```

```powershell
Copy-Item .\setup\orchestrator.md "$env:USERPROFILE\.claude\orchestrator.md"
```

```powershell
Copy-Item .\setup\routing\*.md "$env:USERPROFILE\.claude\routing\"
```

```powershell
Copy-Item .\setup\hooks\jev_rules.py "$env:USERPROFILE\.claude\hooks\jev_rules.py"
```

`jev_rules.py` needs Python on the PATH and the `TYPESAFE_API_KEY` environment variable. Without the key it does nothing useful.

## Step 3: merge the settings

Open `~/.claude/settings.json` and merge `setup/settings-snippet.json` by hand. Do not overwrite the file. Replace `<USER_HOME>` with your home folder written with forward slashes, for example `C:/Users/you`.

- `model: "sonnet"` makes Sonnet the main model.
- `CLAUDE_CODE_SUBAGENT_MODEL: "sonnet"` runs sub-agents on Sonnet unless their file says otherwise.
- `CLAUDE_CODE_AUTO_COMPACT_WINDOW: "400000"` sets where auto-compact starts. A 1M-window machine left on "Auto" compacts only near the full window.

## Step 4: check

Restart Claude Code, run `/cr-orchestrator on`, then `/context`. Expect 16 or more custom agents listed and the orchestrator rules injected into the context.

## Not carried by any file

These are set per machine and per account.

- claude.ai connectors (Vercel, Supabase, n8n and others) are toggled in the desktop app.
- Skills that come from the claude.ai account or desktop app (figma, gsap, design and similar) cannot be disabled from project settings.
- User-scope MCP servers live in `~/.claude.json`. Add them per project with `claude mcp add --scope project` so they do not load everywhere.
- Plain folders in `~/.claude/skills` load in every project and duplicate any plugin skill of the same name.
