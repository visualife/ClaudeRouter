---
description: Skill routing for SEO and local SEO: audits, technical, content, schema, keywords, backlinks, Google Business Profile, AI search, Search Console, GA4, agent readiness
---

## SEO & local SEO

### Commandes `/seo` (plugin claude-seo 2.5.0)

Lancer le runtime une fois : `/seo setup` (déjà fait). Vérifier : `/seo doctor`.

| Commande | Usage | Skill |
|---|---|---|
| `/seo audit <url>` | Audit complet du site, agents en parallèle, score de santé 0-100 et plan d'action priorisé | `claude-seo:seo-audit` |
| `/seo page <url>` | Analyse approfondie d'une seule page (on-page, contenu, schema, images, performance) | `claude-seo:seo-page` |
| `/seo technical <url>` | Audit technique en 9 catégories : crawl, indexation, sécurité, URL, mobile, CWV, rendu | `claude-seo:seo-technical` |
| `/seo content <url>` | E-E-A-T, qualité du contenu, pages minces, lisibilité | `claude-seo:seo-content` |
| `/seo content-brief <sujet ou url>` | Brief de contenu : mots-clés cibles, plan, liens internes, nombre de mots par section | `claude-seo:seo-content-brief` |
| `/seo schema <url>` | Détection, validation et génération de JSON-LD Schema.org | `claude-seo:seo-schema` |
| `/seo sitemap <url ou generate>` | Analyse ou génération de sitemap XML | `claude-seo:seo-sitemap` |
| `/seo images <url>` | Images : alt, poids, formats, lazy loading, CLS, SERP image | `claude-seo:seo-images` |
| `/seo image-gen <usage>` | Génération d'images SEO (OG, hero, schéma) via Gemini, extension | `claude-seo:seo-image-gen` |
| `/seo geo <url>` | Optimisation pour AI Overviews, ChatGPT, Perplexity, Gemini : citabilité, accès des robots IA | `claude-seo:seo-geo` |
| `/seo agentic [audit\|fix\|lighthouse\|refresh] <url>` | Préparation aux agents : fraction Lighthouse Agentic Browsing, arbre d'accessibilité, llms.txt, Markdown, WebMCP | `claude-seo:seo-agentic` |
| `/seo plan <type>` | Plan SEO stratégique (saas, local, ecommerce, publisher, agency) | `claude-seo:seo-plan` |
| `/seo programmatic [url\|plan]` | Pages générées à grande échelle : modèles, patterns d'URL, risques d'index bloat | `claude-seo:seo-programmatic` |
| `/seo competitor-pages [url\|generate]` | Pages comparatives « X vs Y » et « alternatives à X » | `claude-seo:seo-competitor-pages` |
| `/seo local <url>` | SEO local : Google Business Profile, NAP, citations, avis, pack local | `claude-seo:seo-local` |
| `/seo maps [commande]` | Intelligence Maps : grille géographique, audit GBP, avis, concurrents par rayon | `claude-seo:seo-maps` |
| `/seo hreflang [url]` | Audit et génération hreflang, langues et régions | `claude-seo:seo-hreflang` |
| `/seo google [commande] [url]` | APIs Google : Search Console, PageSpeed, CrUX, Indexing, GA4, rapport PDF | `claude-seo:seo-google` |
| `/seo backlinks <url>` | Profil de liens : domaines référents, ancres, liens toxiques (Moz, Bing, Common Crawl) | `claude-seo:seo-backlinks` |
| `/seo cluster <mot-clé>` | Clusters sémantiques par chevauchement SERP, architecture hub-and-spoke | `claude-seo:seo-cluster` |
| `/seo sxo <url>` | Search Experience : type de page attendu, user stories, personas | `claude-seo:seo-sxo` |
| `/seo flow [étape] [url\|sujet]` | Framework FLOW : Find, Leverage, Optimize, Win, Local | `claude-seo:seo-flow` |
| `/seo drift baseline\|compare\|history <url>` | Suivi des régressions SEO : baseline, comparaison, historique | `claude-seo:seo-drift` |
| `/seo ecommerce <url>` | SEO e-commerce : schema produit, Google Shopping, marketplaces, écarts de mots-clés | `claude-seo:seo-ecommerce` |
| `/seo dataforseo [commande]` | Données SERP, mots-clés, backlinks via DataForSEO, extension | `claude-seo:seo-dataforseo` |
| `/seo firecrawl [commande] <url>` | Crawl et cartographie complète du site, extension | `seo-firecrawl` |
| `/seo bing`, `/seo unlighthouse` | Extensions : Bing Webmaster + IndexNow, Lighthouse multi-pages | `seo-bing`, `seo-unlighthouse` |

### Routage par intention

| Intention | Skill |
|---|---|
| Analyse SEO complète d'un site, tous secteurs | `claude-seo:seo` |
| Audit classique technique + on-page | `claude-seo:seo-audit` |
| Une seule page | `claude-seo:seo-page` |
| Crawl, indexation, CWV, rendu | `claude-seo:seo-technical` |
| Qualité éditoriale, E-E-A-T, contenu mince | `claude-seo:seo-content` |
| Brief pour un mot-clé cible | `claude-seo:seo-content-brief` |
| Clusters et maillage interne | `claude-seo:seo-cluster` |
| Stratégie et feuille de route | `claude-seo:seo-plan` |
| Pages programmatiques à grande échelle | `claude-seo:seo-programmatic`, `programmatic-seo` |
| Schema.org JSON-LD | `claude-seo:seo-schema` |
| Sitemap XML | `claude-seo:seo-sitemap` |
| Alt, poids, formats d'image | `claude-seo:seo-images` |
| AI Overviews, LLM, AEO/GEO | `claude-seo:seo-geo`, `ai-seo` (you run) |
| Préparation aux agents, llms.txt, robots IA | `claude-seo:seo-agentic` |
| GBP, NAP, citations, avis locaux | `claude-seo:seo-local` |
| Grille de classement local, concurrents sur carte | `claude-seo:seo-maps` |
| Hreflang, international | `claude-seo:seo-hreflang` |
| Liens, ancres, liens toxiques, désaveu | `claude-seo:seo-backlinks` |
| E-commerce, schema produit, Shopping | `claude-seo:seo-ecommerce` |
| Pages « vs » et alternatives | `claude-seo:seo-competitor-pages` |
| Décalage d'intention de recherche | `claude-seo:seo-sxo` |
| Régressions SEO, suivi dans le temps | `claude-seo:seo-drift` |
| Search Console, PageSpeed, CrUX, GA4 | `claude-seo:seo-google` |
| SERP et mots-clés en direct (DataForSEO) | `claude-seo:seo-dataforseo` |
| Bing Webmaster, IndexNow | `seo-bing` |
| Lighthouse multi-pages | `seo-unlighthouse` |
| LCP / CLS / INP pendant le développement | `dembrandt:performance-and-web-vitals` |
| HTML sémantique, alt, bases SEO dans le balisage | `dembrandt:semantic-html-and-seo` |
| Pourquoi un site est dépassé sur Google, concurrents de recherche réels, rétro-ingénierie des sites mieux classés | `rea-seo` |
