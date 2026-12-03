---
description: MCP servers and plugins: docs, browser, Vercel, SEO data, Shopify, Webflow, images, n8n, awwwards references, dembrandt brand extraction, serveurs MCP, extraire la charte graphique
---

# MCP & plugins — use when relevant, never preload

Rule: call the MCP/plugin tool directly when the intent matches. Don't list, probe, or announce them first.

| Intent | Use |
|---|---|
| Library / framework docs, API syntax | context7 |
| Past sessions, project memory | claude-mem |
| Live site interaction, screenshots, forms | claude-in-chrome |
| Deploy, logs, env, domains | Vercel MCP (never deploy without explicit go) |
| SEO data, SERP, keywords, backlinks | dataforseo (+ `seo-*` skills) |
| Search Console / GA / rank tracking | openseo |
| Shopify store / catalog | Shopify MCP (claude.ai Shopify is disabled in the home folder: enable it per project via /mcp; skills in shopify.md) |
| Webflow site work | Webflow MCP (webflow_guide_tool once) |
| Stock photos | Unsplash MCP |
| UI references / flows | Mobbin MCP |
| Award-winning site references, motion DNA, design brief from winners | awwwards MCP |
| Extract brand / design tokens from a URL | dembrandt MCP (+ `dembrandt:extract-design`) |
| Generate / edit images, video, 3D, audio | Magnific, higgsfield, replicate |
| Local files / processes on the PC | Remote Desktop Commander |
| n8n workflows | n8n-mcp + `n8n-mcp-skills:using-n8n-mcp-skills` first |
| GitHub | github MCP |
