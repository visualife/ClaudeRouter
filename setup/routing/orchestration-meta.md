---
description: Skill routing for claude-mem, creating skills, scheduling, config, Jev
---

## Meta & orchestration

| Intent | Skill |
|---|---|
| Create a new skill | `anthropic-skills:skill-creator` |
| Find and install an existing skill | `find-skills` |
| Which engineering skill or flow fits my situation | `mattpocock-skills:ask-matt` (you run) |
| Principles for writing or editing a skill | `mattpocock-skills:writing-great-skills` (you run) |
| Handoff: compact this conversation / full HANDOFF.md for another agent | `mattpocock-skills:handoff` (you run) / `claude-mem:handoff` |
| Codebase → queryable graph | `graphify` |
| Project memory, indexing | `claude-mem:learn-codebase` then `claude-mem:mem-search` |
| Plan before a big build | `claude-mem:make-plan` |
| Standup / status report | `claude-mem:standup` |
| Progress timeline | `claude-mem:timeline-report` |
| Quick context lookup | `claude-mem:what-the` |
| Code exploration | `claude-mem:smart-explore` |
| Dependency paths | `claude-mem:pathfinder` |
| Knowledge synthesis | `claude-mem:knowledge-agent` |
| Cloud sync | `claude-mem:cloud-sync` |
| Task monitoring | `claude-mem:babysit` |
| Task execution | `claude-mem:do` |
| System explanation | `claude-mem:how-it-works` |
| Report generation | `claude-mem:wowerpoint` |
| Version bump | `claude-mem:version-bump` |
| Minimal-diff discipline | Requires the ponytail plugin (off by default; enable in the project's .claude/settings.json). `ponytail:ponytail` — **disable on greenfield** |
| Ponytail audit / tech debt / gains / help / review | Requires the ponytail plugin (off by default; enable in the project's .claude/settings.json). `ponytail:ponytail-audit`, `ponytail:ponytail-debt`, `ponytail:ponytail-gain`, `ponytail:ponytail-help`, `ponytail:ponytail-review` |
| Recurring task runner | `loop` |
| Cron scheduling | `schedule` |
| Config management | `update-config` |
| Keyboard customization | `keybindings-help` |
| App launcher | `run` |
| Project init | `init` |
| Design a Jev-assisted workflow | `jev` |
| Classify / prioritize records, inbox, tickets | `jev-triage` |
| Judge outputs against criteria | `jev-eval` |
| Extract evidence from documents | `jev-documents` |
| Choose the next action in a browser or desktop | `jev-act` |
| TypeSafe AI primitives inside an app | `typesafe:typesafe-ai` |
| Agent cost report | `claude-mem:agent-cost-report` |
| Weekly project digest | `claude-mem:weekly-digests` |
| Custom claude-mem mode | `claude-mem:mode-creator` |
| Screen/audio history (Screenpipe) | `claude-mem:screenpipe` |
| claude-mem worker health cycle | `claude-mem:ccs-align` |
| Audit or repair the Claude Code config: hooks, routing rows, skills, settings | `skill-doc-pro` |

