---
description: Skill routing for reverse engineering a product, site, API or go-to-market motion from public evidence; competitor teardowns and snapshots; claims audits; evidence ledgers
---

## Reverse engineering & outside-in research

Sources: github.com/loootai/reverse-engineer (looot skill pack) and github.com/hamelsmu/reverse-eng-site-skill.

| Intent | Skill |
|---|---|
| Reverse engineer a product, feature, paid tool, website or go-to-market motion from public evidence; explain how it works, every step tagged observed / inferred / unknown {priority} | `reverse-engineer` |
| Reverse engineer a website's undocumented internal API: capture browser traffic, replay as direct HTTP, prove auth and fidelity, package a client {priority} | `reverse-eng-site-skill` |
| Take apart a competitor or prospect site: pages, positioning, pricing, tech stack, hiring, ads, search footprint, AI answer presence | `site-teardown` |
| What changed on a competitor or prospect since last time (pricing, positioning, hiring, stack, ads, rank); dated snapshots on disk | `competitor-diff` |
| Research a company, competitor, product or market question as a findings ledger (observed / inferred / unknown, source, looot job, cost) | `evidence-research` |
| Audit a report, lead list, pitch, outreach or market brief for unsupported claims; list the cheapest looot call that settles each | `claims-audit` |

### Chains
- Competitor watch: `site-teardown` once, then `competitor-diff` on each later pass.
- Competitor positioning for our own copy or SEO: hand off to `seo.md`.

### Rules
- Public evidence only; no login bypass, no private data, respect robots and terms.
- Every claim carries a tag (observed / inferred / unknown) and a source; keep dated snapshots.
