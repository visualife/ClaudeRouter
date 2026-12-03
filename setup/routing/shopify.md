---
description: Shopify client stores and Infuzion: Liquid themes, Admin and Storefront GraphQL, metafields, ShopifyQL, Shopify CLI, merchant onboarding. Mots-clés FR: boutique, thème Liquid, produits, collections, commande, Infuzion
---

Requires the shopify-ai-toolkit plugin. If it's disabled, run `claude plugin enable shopify-ai-toolkit@anthropic-plugin-directory`, tell me a /reload-plugins is needed, then continue.

## Shopify: client stores and Infuzion

| Intent | Skill |
|---|---|
| Theme, sections, snippets, Liquid code | `shopify-plugin:shopify-liquid` |
| Admin API: products, collections, orders, inventory, customers | `shopify-plugin:shopify-admin` |
| Storefront API: headless cart, product queries, customer-facing GraphQL | `shopify-plugin:shopify-storefront-graphql` |
| General Shopify dev question, API choice, docs lookup | `shopify-plugin:shopify-dev` |
| Metafields, metaobjects, custom data models | `shopify-plugin:shopify-custom-data` |
| Store analytics queries (ShopifyQL) | `shopify-plugin:shopify-shopifyql` |
| Shopify CLI: theme dev/push, app scaffolding | `shopify-plugin:shopify-use-shopify-cli` |
| Merchant setup: new store, first products, domain, payments | `shopify-plugin:shopify-onboarding-merchant` |

Live store data (catalog, orders): Shopify MCP, see `mcp-plugins.md`.
