/**
 * TLProject Lab Intelligence MCP Server (JSON-RPC 2.0 over stdio)
 *
 * Implements the Model Context Protocol (2024-11-05) with zero external dependencies.
 * Strict stdio framing: stdout ONLY emits newline-delimited JSON-RPC 2.0 responses;
 * diagnostics and error traces are written exclusively to stderr.
 */

import {
  PACKAGE_NAME,
  PACKAGE_VERSION,
  UPGRADE_LINKS,
  executeToolCall,
  resolveBackend,
} from './backends.js';

export const PROTOCOL_VERSION = '2024-11-05';
export const SERVER_VERSION = PACKAGE_VERSION;

export const SERVER_INFO = Object.freeze({
  name: PACKAGE_NAME,
  version: SERVER_VERSION,
});

export const SERVER_INSTRUCTIONS =
  'TLProject Lab E-Commerce, Technical SEO, Tech Stack, Google Merchant Center (GMC) Compliance & Chrome Web Store Intelligence tools. ' +
  'Works zero-config out of the box (15 free lookups/hour per IP via public demo mode). ' +
  'Set APIFY_TOKEN, RAPIDAPI_KEY, or ZYLA_API_KEY for production quotas and unlimited volume.';

export const TOOL_DEFINITIONS = Object.freeze([
  {
    name: 'analyze_shopify_store',
    description:
      'Analyze any public Shopify storefront: verify Shopify/Shopify Plus status, detect active theme & Theme Store ID, fingerprint 60+ installed apps & ad pixels (Klaviyo, Judge.me, Loox, Recharge, Meta/TikTok Pixel, Gorgias, Klarna, etc.), compute catalog pricing distributions (min/median/mean/max, in-stock & discount rates), estimate total SKUs via /sitemap.xml, and extract public social links.',
    inputSchema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Target Shopify store domain or URL (e.g. "allbirds.com" or "https://www.brooklinen.com").',
        },
        maxProducts: {
          type: 'integer',
          description: 'Maximum products sampled from /products.json for pricing statistics (0-250, default 25).',
          minimum: 0,
          maximum: 250,
          default: 25,
        },
      },
      required: ['url'],
      additionalProperties: false,
    },
    annotations: {
      title: 'Analyze Shopify Store',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'analyze_woocommerce_store',
    description:
      'Analyze any public WooCommerce or WordPress storefront: detect WordPress & WooCommerce versions, active child/parent theme, 78+ known plugins & raw /wp-content/plugins/ slugs, Store API multi-currency pricing stats, stock health, discount rate, and sitemap SKU count.',
    inputSchema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Target WooCommerce store domain or URL (e.g. "offermanwoodshop.com" or "https://www.houseofmalt.co.uk").',
        },
        maxProducts: {
          type: 'integer',
          description: 'Maximum products sampled from WooCommerce Store API for pricing & stock analytics (0-250, default 25).',
          minimum: 0,
          maximum: 250,
          default: 25,
        },
      },
      required: ['url'],
      additionalProperties: false,
    },
    annotations: {
      title: 'Analyze WooCommerce Store',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'audit_website_seo_tech',
    description:
      'Run a deterministic 0-100 technical SEO, tech stack, schema, and public leads audit on any public website. Extracts meta/OpenGraph/Twitter tags, heading hierarchy, JSON-LD structured data types, 92+ tech stack fingerprints (CMS, frameworks, CDN, analytics, CRM, payments), HTTP security headers, robots.txt & sitemap.xml diagnostics, and public business emails/social links.',
    inputSchema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Target website domain or URL (e.g. "tlprojectlab.xyz" or "https://stripe.com").',
        },
        checkRobotsAndSitemap: {
          type: 'boolean',
          description: 'Fetch /robots.txt and /sitemap.xml in parallel to verify crawlability and indexed URL estimates (default true).',
          default: true,
        },
      },
      required: ['url'],
      additionalProperties: false,
    },
    annotations: {
      title: 'Audit Website SEO & Tech Stack',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'analyze_chrome_extension',
    description:
      'Extract Chrome Web Store intelligence for any extension ID or store URL: exact user install count, floating-point rating, version, parsed manifest.json (Manifest V2/V3, permissions, host access, side panel), related competitors, a deterministic 0-100 Clone Opportunity Score, and optional recent public user reviews.',
    inputSchema: {
      type: 'object',
      properties: {
        idOrUrl: {
          type: 'string',
          description:
            '32-character Chrome Extension ID or full chromewebstore.google.com/detail/... URL (e.g. "jdanjneidfleaakcdpajooiomlkjojbl").',
        },
        includeReviews: {
          type: 'boolean',
          description: 'Include recent public user reviews (author, star rating, text, extension version, timestamps; default false).',
          default: false,
        },
      },
      required: ['idOrUrl'],
      additionalProperties: false,
    },
    annotations: {
      title: 'Analyze Chrome Web Store Extension',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  {
    name: 'audit_gmc_compliance',
    description:
      'Run a 20-point Google Merchant Center (GMC) Misrepresentation & Shopping Feed Readiness audit on any Shopify, WooCommerce, or custom e-commerce storefront: compute a 0-100 GMC Readiness Score & suspension risk tier (LOW/MODERATE/HIGH/CRITICAL), verify boolean business contact signals (zero PII exposed), inspect all 4 mandatory shopping policies (Refund window/method, Shipping timelines, Privacy, Terms), cross-check Product/Offer JSON-LD price/currency/availability against live catalog feeds, verify Storebot-Google & Googlebot-Image crawl access, and return a P0-P3 pre-appeal fix checklist.',
    inputSchema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'Target e-commerce store domain or URL (e.g. "allbirds.com" or "https://gymshark.com").',
        },
      },
      required: ['url'],
      additionalProperties: false,
    },
    annotations: {
      title: 'Audit GMC Misrepresentation & Feed Readiness',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
]);

const TOOL_MAP = new Map(TOOL_DEFINITIONS.map((tool) => [tool.name, tool]));

function makeResult(id, result) {
  return {
    jsonrpc: '2.0',
    id,
    result,
  };
}

function makeError(id, code, message, data) {
  const err = { code, message };
  if (data !== undefined) err.data = data;
  return {
    jsonrpc: '2.0',
    id: id === undefined ? null : id,
    error: err,
  };
}

/**
 * Create an in-process MCP JSON-RPC 2.0 server instance.
 */
export function createMcpServer(options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const timeoutMs = options.timeoutMs;
  const debug = Boolean(options.debug ?? env?.TLP_DEBUG === '1');
  const stderr = options.stderr || process.stderr;

  function logDebug(msg) {
    if (debug && stderr?.write) {
      stderr.write(`[${PACKAGE_NAME}] ${msg}\n`);
    }
  }

  function getActiveBackend() {
    return resolveBackend(env);
  }

  async function handleSingleMessage(message) {
    if (!message || typeof message !== 'object' || Array.isArray(message)) {
      return makeError(null, -32600, 'Invalid Request: expected a JSON-RPC 2.0 object.');
    }

    const { jsonrpc, id, method, params } = message;
    const isNotification = id === undefined;

    if (jsonrpc !== '2.0' || typeof method !== 'string' || !method) {
      if (isNotification) return null;
      return makeError(id ?? null, -32600, 'Invalid Request: missing jsonrpc "2.0" or method.');
    }

    logDebug(`<- ${method}${isNotification ? ' (notification)' : ` (id=${JSON.stringify(id)})`}`);

    switch (method) {
      case 'initialize': {
        if (isNotification) return null;
        return makeResult(id, {
          protocolVersion: PROTOCOL_VERSION,
          capabilities: {
            tools: {
              listChanged: false,
            },
          },
          serverInfo: SERVER_INFO,
          instructions: SERVER_INSTRUCTIONS,
        });
      }

      case 'notifications/initialized':
      case 'notifications/cancelled':
      case 'initialized':
        return null;

      case 'ping': {
        if (isNotification) return null;
        return makeResult(id, {});
      }

      case 'tools/list': {
        if (isNotification) return null;
        return makeResult(id, {
          tools: TOOL_DEFINITIONS,
        });
      }

      case 'tools/call': {
        if (isNotification) return null;
        if (!params || typeof params !== 'object' || typeof params.name !== 'string') {
          return makeError(id, -32602, 'Invalid params: "name" string is required.');
        }

        const toolName = params.name;
        if (!TOOL_MAP.has(toolName)) {
          return makeError(id, -32602, `Unknown tool: ${toolName}`);
        }

        const toolArgs = params.arguments ?? {};
        try {
          const outcome = await executeToolCall(toolName, toolArgs, {
            env,
            fetchImpl,
            timeoutMs,
          });

          const outputPayload =
            outcome.data && typeof outcome.data === 'object' && !Array.isArray(outcome.data)
              ? {
                  ...outcome.data,
                  _mcp: {
                    backend: outcome.backend,
                    tool: outcome.tool,
                    server: PACKAGE_NAME,
                    version: PACKAGE_VERSION,
                    ...(outcome.backend === 'demo'
                      ? {
                          upgrade: {
                            apify: UPGRADE_LINKS.apifyActors[toolName],
                            rapidapi: UPGRADE_LINKS.rapidapiListings[toolName],
                            zyla: UPGRADE_LINKS.zylaListings[toolName],
                            webTools: UPGRADE_LINKS.webTools,
                          },
                        }
                      : {}),
                  },
                }
              : {
                  result: outcome.data,
                  _mcp: {
                    backend: outcome.backend,
                    tool: outcome.tool,
                    server: PACKAGE_NAME,
                    version: PACKAGE_VERSION,
                  },
                };

          return makeResult(id, {
            content: [
              {
                type: 'text',
                text: JSON.stringify(outputPayload, null, 2),
              },
            ],
            isError: false,
          });
        } catch (err) {
          return makeResult(id, {
            content: [
              {
                type: 'text',
                text: err?.message || `Tool "${toolName}" failed unexpectedly.`,
              },
            ],
            isError: true,
          });
        }
      }

      default: {
        if (isNotification) return null;
        return makeError(id, -32601, `Method not found: ${method}`);
      }
    }
  }

  async function handleMessage(parsed) {
    if (Array.isArray(parsed)) {
      if (parsed.length === 0) {
        return makeError(null, -32600, 'Invalid Request: empty JSON-RPC batch.');
      }
      const responses = (await Promise.all(parsed.map((item) => handleSingleMessage(item)))).filter(
        (res) => res !== null
      );
      return responses.length > 0 ? responses : null;
    }
    return handleSingleMessage(parsed);
  }

  async function handleLine(line) {
    const trimmed = String(line || '').trim();
    if (!trimmed) return null;

    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return makeError(null, -32700, 'Parse error: invalid JSON.');
    }

    return handleMessage(parsed);
  }

  return {
    protocolVersion: PROTOCOL_VERSION,
    serverInfo: SERVER_INFO,
    tools: TOOL_DEFINITIONS,
    getActiveBackend,
    handleMessage,
    handleLine,
  };
}

/**
 * Attach an MCP server to stdio streams using newline-delimited JSON-RPC 2.0 framing.
 * Strictly guarantees stdout only ever receives valid JSON lines.
 */
export function startStdioServer(options = {}) {
  const stdin = options.stdin || process.stdin;
  const stdout = options.stdout || process.stdout;
  const stderr = options.stderr || process.stderr;
  const server = createMcpServer({ ...options, stderr });

  let buffer = '';
  let writeChain = Promise.resolve();

  function enqueueLine(line) {
    writeChain = writeChain
      .then(async () => {
        const response = await server.handleLine(line);
        if (response !== null && response !== undefined) {
          stdout.write(`${JSON.stringify(response)}\n`);
        }
      })
      .catch((err) => {
        stderr.write(`[${PACKAGE_NAME}] Internal dispatch error: ${err?.message || err}\n`);
      });
  }

  stdin.setEncoding('utf8');

  const onData = (chunk) => {
    buffer += chunk;
    let newlineIndex;
    while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newlineIndex).replace(/\r$/, '');
      buffer = buffer.slice(newlineIndex + 1);
      if (line.trim()) {
        enqueueLine(line);
      }
    }
  };

  const onEnd = () => {
    const remaining = buffer.trim();
    buffer = '';
    if (remaining) {
      enqueueLine(remaining);
    }
  };

  stdin.on('data', onData);
  stdin.on('end', onEnd);
  stdin.resume();

  return {
    server,
    close() {
      stdin.off('data', onData);
      stdin.off('end', onEnd);
    },
    flush() {
      return writeChain;
    },
  };
}
