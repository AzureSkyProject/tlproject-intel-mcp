# TLProject Lab Intelligence MCP Server (`tlproject-intel-mcp`)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](package.json)
[![Node.js >= 18](https://img.shields.io/badge/node-%3E%3D18-339933.svg)](package.json)
[![MCP 2024-11-05](https://img.shields.io/badge/MCP-2024--11--05-6f42c1.svg)](server.json)
[![AzureSkyProject/tlproject-intel-mcp MCP server](https://glama.ai/mcp/servers/AzureSkyProject/tlproject-intel-mcp/badges/score.svg)](https://glama.ai/mcp/servers/AzureSkyProject/tlproject-intel-mcp)
[![TLProject Intel MCP connector](https://glama.ai/mcp/connectors/io.github.AzureSkyProject/tlproject-intel-mcp/badges/score.svg)](https://glama.ai/mcp/connectors/io.github.AzureSkyProject/tlproject-intel-mcp)

**Zero-config E-Commerce, Technical SEO, Google Merchant Center (GMC) Compliance & Chrome Web Store Intelligence MCP Server for Claude Desktop, Cursor, Windsurf, Cline & AI Agents.**

Give any LLM instant, structured market intelligence on **Shopify stores**, **WooCommerce stores**, **technical SEO & 92+ website tech stacks**, **Google Merchant Center (GMC) Misrepresentation & Shopping Feed readiness**, and **Chrome Web Store extensions** — with **zero external npm dependencies** and **zero API keys required to start**.

---

## Why `tlproject-intel-mcp`?

- **Works out of the box (Zero Config)**: Start querying live storefronts and websites immediately using the built-in Cloudflare edge free trial (**15 free lookups/hour per IP**, no signup or key required).
- **1-Line Production Upgrade**: Drop in an `APIFY_TOKEN`, `RAPIDAPI_KEY`, or `ZYLA_API_KEY` environment variable whenever you need higher throughput — the server automatically routes to your preferred backend.
- **Zero External Runtime Dependencies**: Pure Node.js 18+ ESM (`fetch` + standard stdio JSON-RPC 2.0). Installs in milliseconds, audits cleanly, and ships with a slim `node:22-alpine` `Dockerfile`.
- **Read-Only & Agent-Safe**: Every tool exposes strict JSON Schemas and MCP `readOnlyHint: true` annotations, inspecting only publicly accessible storefront and website metadata.

---

## Exposed MCP Tools (5)

| Tool | Required Arg | Optional Args | What It Returns |
| :--- | :--- | :--- | :--- |
| `analyze_shopify_store` | `url` | `maxProducts` (0–250, default `25`) | Shopify / Shopify Plus verification, active theme & Theme Store ID, **60+ apps & ad pixels** (Klaviyo, Judge.me, Loox, Recharge, Meta/TikTok Pixel, Gorgias, Klarna), catalog pricing stats (min/median/mean/max, in-stock %, discount %), `/sitemap.xml` SKU estimate, and public social links. |
| `analyze_woocommerce_store` | `url` | `maxProducts` (0–250, default `25`) | WordPress & WooCommerce versions, active child/parent theme, **78+ curated plugins + raw `/wp-content/plugins/` slugs**, Store API multi-currency pricing distribution, stock health, on-sale rate, and sitemap SKU estimate. |
| `audit_website_seo_tech` | `url` | `checkRobotsAndSitemap` (default `true`) | Deterministic **0–100 technical SEO score** & grade, meta/OpenGraph/Twitter tags, heading hierarchy, JSON-LD schema types, **92+ tech stack fingerprints**, HTTP security headers, `robots.txt`/`sitemap.xml` diagnostics, and public business leads. |
| `analyze_chrome_extension` | `idOrUrl` | `includeReviews` (default `false`) | Chrome Web Store **exact user count**, floating-point rating, version, parsed `manifest.json` (Manifest V2 vs V3, permissions, host access, side panel), related competitors, deterministic **0–100 Clone Opportunity Score**, and optional public user reviews. |
| `audit_gmc_compliance` | `url` | *(none)* | **20-point deterministic Google Merchant Center (GMC) Misrepresentation & Shopping Feed readiness scanner** across 4 weighted pillars: boolean merchant identity signals (**zero PII leakage**), all 4 mandatory shopping policies (Refund, Shipping, Privacy, Terms), live Product/Offer JSON-LD vs. catalog feed price/currency/stock parity, `Storebot-Google` & `Googlebot-Image` crawlability, 0–100 score, suspension risk tier, and a P0–P3 pre-appeal checklist. |

---

## Instant Quickstart (Zero API Keys Required)

### Option A — Zero-Install Hosted Remote MCP (Streamable HTTP)

Connect Claude.ai, ChatGPT Connectors, Cursor, Windsurf, Cline, or VS Code directly to our hosted Cloudflare Workers endpoint — **no Node.js, Docker, or API key required**:

- **Remote MCP Endpoint**: `https://mcp.tlprojectlab.xyz/mcp` (Streamable HTTP · `15 free tool calls/hour per IP`, 30-min edge cache)

```json
{
  "mcpServers": {
    "tlproject-intel": {
      "url": "https://mcp.tlprojectlab.xyz/mcp"
    }
  }
}
```

### Option B — Local Stdio MCP (`npx` / Docker)

### 1. Claude Desktop (`claude_desktop_config.json`)

Add to `~/Library/Application Support/Claude/claude_desktop_config.json` (macOS) or `%APPDATA%\Claude\claude_desktop_config.json` (Windows):

```json
{
  "mcpServers": {
    "tlproject-intel": {
      "command": "npx",
      "args": ["-y", "github:AzureSkyProject/tlproject-intel-mcp"]
    }
  }
}
```

### 2. Cursor (`.cursor/mcp.json`)

```json
{
  "mcpServers": {
    "tlproject-intel": {
      "command": "npx",
      "args": ["-y", "github:AzureSkyProject/tlproject-intel-mcp"]
    }
  }
}
```

### 3. Windsurf / Cline (`mcp_config.json`)

```json
{
  "mcpServers": {
    "tlproject-intel": {
      "command": "npx",
      "args": ["-y", "github:AzureSkyProject/tlproject-intel-mcp"],
      "env": {}
    }
  }
}
```

> **Running straight from GitHub without npm?** Clone this repo and point your MCP client to `node`:
> ```json
> {
>   "mcpServers": {
>     "tlproject-intel": {
>       "command": "node",
>       "args": ["/absolute/path/to/tlproject-intel-mcp/src/cli.js"]
>     }
>   }
> }
> ```

---

## Verify with MCP Inspector

Test all 5 tools interactively in the official [MCP Inspector](https://github.com/modelcontextprotocol/inspector) before wiring up your IDE or agent:

```bash
# Inspect the local stdio MCP server interactively (zero API keys required)
npx @modelcontextprotocol/inspector npx -y github:AzureSkyProject/tlproject-intel-mcp
```

Or verify the hosted Streamable HTTP Remote MCP endpoint (`https://mcp.tlprojectlab.xyz/mcp`) in one command:

```bash
curl -sS -X POST https://mcp.tlprojectlab.xyz/mcp \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"curl","version":"1.2.0"}}}'
```

---

## 1-Line Upgrade for Production Quotas

When you outgrow the built-in **15 free lookups/hour** demo mode, add **any one** of these environment variables to your MCP config's `"env"` block — no code changes needed:

```json
{
  "mcpServers": {
    "tlproject-intel": {
      "command": "npx",
      "args": ["-y", "github:AzureSkyProject/tlproject-intel-mcp"],
      "env": {
        "APIFY_TOKEN": "apify_api_xxxxxxxxxxxxxxxx"
      }
    }
  }
}
```

### Smart Backend Auto-Selection Priority

| Priority | Env Variable | Backend Provider | Best For |
| :---: | :--- | :--- | :--- |
| **1** | `APIFY_TOKEN` | **Apify Store PPE Actors** (`kinonotabi/*`) | Pay-per-event pricing (`$0.005–$0.01`/lookup) + `$5/mo` free Apify platform credit, no monthly subscription commitment. |
| **2** | `ZYLA_API_KEY` | **Zyla API Hub** (`Authorization: Bearer`) | High-volume fixed monthly API tiers (`10k–400k` calls/mo) + native Zyla MCP support. |
| **3** | `RAPIDAPI_KEY` | **RapidAPI Hub** (`X-RapidAPI-Key`) | Developers already on RapidAPI (**50 free calls/mo** per API, Pro from `$9.99/mo`). |
| **4** | *(none set)* | **Built-in Demo Mode** (`X-TLP-Demo-Client`) | Instant zero-config evaluation (**15 free lookups/hour per IP**). |

You can also force a specific provider with `TLP_BACKEND=apify|zyla|rapidapi|demo`, tune HTTP timeouts via `TLP_TIMEOUT_MS`, or enable stderr protocol logs with `TLP_DEBUG=1`.

---

## Direct Hosted Remote MCP Options (No Local Process)

Prefer connecting your AI agent directly to a hosted remote MCP endpoint? All 5 engines are also available natively on **Apify MCP** and **Zyla MCP**:

### Direct Hosted Apify MCP (`https://mcp.apify.com`)

```json
{
  "mcpServers": {
    "apify-tlproject-intel": {
      "url": "https://mcp.apify.com/?actors=kinonotabi/shopify-store-intel,kinonotabi/woo-store-intel,kinonotabi/site-seo-tech-intel,kinonotabi/cws-extension-intel,kinonotabi/gmc-compliance-intel",
      "headers": {
        "Authorization": "Bearer YOUR_APIFY_TOKEN"
      }
    }
  }
}
```

### Direct Hosted Zyla MCP

Subscribe to any of our live Zyla APIs (`#15725`, `#15730`, `#15729`, `#15723`, `#15843`) and connect via Zyla API Hub's native MCP server configuration in your Zyla dashboard using your `ZYLA_API_KEY` (`Authorization: Bearer YOUR_ZYLA_API_KEY`). If your Zyla account assigns custom numeric endpoint URLs, you can also pass them to this local MCP server via `ZYLA_ENDPOINT_SHOPIFY`, `ZYLA_ENDPOINT_WOO`, `ZYLA_ENDPOINT_SITE`, `ZYLA_ENDPOINT_CWS`, and `ZYLA_ENDPOINT_GMC`.

---

## Sample JSON Outputs

### `analyze_shopify_store` (`{ "url": "allbirds.com" }`)

```json
{
  "ok": true,
  "domain": "allbirds.com",
  "isShopify": true,
  "isShopifyPlus": true,
  "storeName": "Allbirds",
  "currency": "USD",
  "themeName": "DNAM Theme",
  "detectedAppsCount": 7,
  "detectedApps": [
    "Klaviyo",
    "Google Tag Manager",
    "Meta Pixel",
    "TikTok Pixel",
    "Shop Pay"
  ],
  "productsSampled": 25,
  "priceMin": 18,
  "priceMedian": 98,
  "priceMax": 165,
  "inStockRatePct": 96,
  "estimatedProductsFromSitemap": 394
}
```

### `analyze_woocommerce_store` (`{ "url": "offermanwoodshop.com" }`)

```json
{
  "ok": true,
  "domain": "offermanwoodshop.com",
  "isWordPress": true,
  "isWooCommerce": true,
  "storeName": "Offerman Wood Shop",
  "themeName": "Flatsome",
  "currency": "USD",
  "detectedPluginsCount": 8,
  "detectedPlugins": [
    "WooCommerce",
    "Yoast SEO",
    "Klaviyo",
    "Stripe for WooCommerce"
  ],
  "productsSampled": 25,
  "priceMin": 24,
  "priceMedian": 68,
  "priceMax": 229,
  "inStockRatePct": 96
}
```

### `audit_website_seo_tech` (`{ "url": "tlprojectlab.xyz" }`)

```json
{
  "ok": true,
  "domain": "tlprojectlab.xyz",
  "httpStatus": 200,
  "seoHealthScore": 95,
  "seoGrade": "A",
  "title": "TLProject Lab",
  "h1Count": 1,
  "hasRobotsTxt": true,
  "hasSitemapXml": true,
  "detectedTechnologiesCount": 2,
  "detectedTechnologies": ["Cloudflare", "Cloudflare Pages"],
  "jsonLdTypes": ["Organization"],
  "publicEmails": ["hello@tlprojectlab.xyz"]
}
```

### `analyze_chrome_extension` (`{ "idOrUrl": "jdanjneidfleaakcdpajooiomlkjojbl" }`)

```json
{
  "ok": true,
  "extensionId": "jdanjneidfleaakcdpajooiomlkjojbl",
  "name": "ReviewRadar AI",
  "version": "1.0.2",
  "usersCount": 100,
  "ratingValue": 5,
  "manifestVersion": 3,
  "hasSidePanel": true,
  "hasBroadHostAccess": false,
  "cloneOpportunityScore": 12
}
```

### `audit_gmc_compliance` (`{ "url": "allbirds.com" }`)

```json
{
  "ok": true,
  "domain": "allbirds.com",
  "platform": "shopify",
  "gmcReadinessScore": 96,
  "grade": "A",
  "suspensionRisk": "LOW",
  "summaryCounts": {
    "totalChecks": 20,
    "passed": 19,
    "warnings": 1,
    "failed": 0,
    "p0Failures": 0
  },
  "identitySignals": {
    "isHttps": true,
    "hasEmailSignal": true,
    "hasPhoneSignal": true,
    "hasAddressSignal": true,
    "hasContactPage": true,
    "contactChannelsCount": 4,
    "hasPlaceholderCopy": false
  },
  "catalogConsistency": {
    "jsonLdPrice": 98,
    "jsonLdCurrency": "USD",
    "priceMatchesCatalog": true,
    "currencyMatchesCatalog": true,
    "availabilityMatchesCatalog": true
  },
  "crawlHygiene": {
    "googlebotAllowed": true,
    "googlebotImageAllowed": true,
    "storebotGoogleAllowed": true
  }
}
```

---

## CLI Utilities & Docker

```bash
# Instant offline MCP handshake & schema self-test
node src/cli.js --self-test

# Print all 5 tool schemas
node src/cli.js --list-tools
node src/cli.js --list-tools --json

# Show active backend detection & help
node src/cli.js --help

# Run full built-in node:test verification suite (zero devDependencies)
npm test

# Run prebuilt GHCR image or build locally (slim node:22-alpine image)
docker run -i --rm ghcr.io/azureskyproject/tlproject-intel-mcp:1.2.0
docker build -t tlproject-intel-mcp .
docker run -i --rm tlproject-intel-mcp
```

---

## TLProject Lab Ecosystem & Resources

### Free Interactive Browser Tools
- **TLProject Lab Free Web Tools Hub**: https://tlprojectlab.xyz/tools/
- **Free GMC Compliance & Suspension Checker**: https://tlprojectlab.xyz/tools/gmc-compliance-checker/

### Apify Store Actors (Pay-Per-Event + Native Apify MCP)
- **Shopify Store Intelligence**: https://apify.com/kinonotabi/shopify-store-intel
- **WooCommerce Store Intelligence**: https://apify.com/kinonotabi/woo-store-intel
- **Website SEO, Tech Stack & Leads Auditor**: https://apify.com/kinonotabi/site-seo-tech-intel
- **Chrome Web Store Extension & Review Intelligence**: https://apify.com/kinonotabi/cws-extension-intel
- **Google Merchant Center (GMC) Compliance & Suspension Auditor**: https://apify.com/kinonotabi/gmc-compliance-intel

### RapidAPI Hub (50 Free Requests/Month per API)
- **Shopify Store Tech Stack & Pricing Intelligence**: https://rapidapi.com/%E5%87%89%E5%A4%8F/api/shopify-store-tech-stack-and-pricing-intelligence
- **WooCommerce Store Tech Stack & Pricing Intelligence**: https://rapidapi.com/%E5%87%89%E5%A4%8F/api/woocommerce-store-tech-stack-and-pricing-intelligence
- **Website SEO Tech Stack & Public Leads Audit**: https://rapidapi.com/%E5%87%89%E5%A4%8F/api/website-seo-tech-stack-and-public-leads-audit
- **Chrome Web Store Extension & Review Intelligence**: https://rapidapi.com/%E5%87%89%E5%A4%8F/api/chrome-web-store-extension-and-review-intelligence
- **GMC Compliance & Suspension Audit**: https://rapidapi.com/%E5%87%89%E5%A4%8F/api/gmc-compliance-and-suspension-audit

### Zyla API Hub & MCP
- **Chrome Extension Store and Review Intelligence API (`#15725`)**: https://zylalabs.com/api-marketplace/other/chrome+extension+store+and+review+intelligence+api/15725
- **WooCommerce Store Tech Stack and Pricing API (`#15730`)**: https://zylalabs.com/api-marketplace/other/woocommerce+store+tech+stack+and+pricing+api/15730
- **Website SEO Tech Stack and Leads Audit API (`#15729`)**: https://zylalabs.com/api-marketplace/other/website+seo+tech+stack+and+leads+audit+api/15729
- **Shopify Store Tech Stack and Pricing API (`#15723`)**: https://zylalabs.com/api-marketplace/other/shopify+store+tech+stack+and+pricing+api/15723
- **GMC Compliance and Suspension Audit API (`#15843`)**: https://zylalabs.com/api-marketplace/other/gmc+compliance+and+suspension+audit+api/15843

### Chrome Extensions by TLProject Lab
- **ReviewRadar AI** — Amazon, Etsy & Shopify Review Exporter + AI Defect Analyzer: [Chrome Web Store](https://chromewebstore.google.com/detail/jdanjneidfleaakcdpajooiomlkjojbl) · [Website](https://tlprojectlab.xyz/)
- **ShopStack Radar** — Instant Shopify Theme, 62+ Apps & Pricing Inspector: [Website](https://tlprojectlab.xyz/shopstack-radar/)
- **TableCraft AI** — Web Table & Directory Extractor with AI Column Cleaner: [Website](https://tlprojectlab.xyz/tablecraft-ai/)

---

## Privacy & Responsible Use

All underlying engines inspect strictly **publicly accessible storefront, website, and Chrome Web Store metadata** over standard HTTP with built-in SSRF protection. They never bypass authentication walls, CAPTCHAs, or private user accounts.

## License

MIT © 2026 [TLProject Lab](https://tlprojectlab.xyz)
