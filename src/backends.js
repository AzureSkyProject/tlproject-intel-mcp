/**
 * TLProject Lab Intelligence MCP — Smart Multi-Backend Router
 *
 * Zero external runtime dependencies (Node.js 18+ built-in fetch).
 * Automatically routes requests to the highest-tier configured provider:
 *   1. APIFY_TOKEN   -> Apify Store Pay-Per-Event Actors (kinonotabi/*)
 *   2. ZYLA_API_KEY  -> Zyla API Hub & MCP endpoints
 *   3. RAPIDAPI_KEY  -> RapidAPI Hub endpoints
 *   4. Default       -> Zero-Config Free Trial Demo API (15 req/hr per IP, no key required)
 *
 * Optional override: set TLP_BACKEND=apify|zyla|rapidapi|demo
 */

export const PACKAGE_NAME = 'tlproject-intel-mcp';
export const PACKAGE_VERSION = '1.2.0';

export const DEMO_BASE_URL = 'https://tlp-intel-api.reviewradar-21ed95.workers.dev';
export const APIFY_BASE_URL = 'https://api.apify.com/v2';
export const ZYLA_BASE_URL = 'https://zylalabs.com/api';

export const VALID_BACKENDS = Object.freeze(['apify', 'zyla', 'rapidapi', 'demo']);

export const UPGRADE_LINKS = Object.freeze({
  webTools: 'https://tlprojectlab.xyz/tools/',
  apifyProfile: 'https://apify.com/kinonotabi',
  apifyActors: {
    analyze_shopify_store: 'https://apify.com/kinonotabi/shopify-store-intel',
    analyze_woocommerce_store: 'https://apify.com/kinonotabi/woo-store-intel',
    audit_website_seo_tech: 'https://apify.com/kinonotabi/site-seo-tech-intel',
    analyze_chrome_extension: 'https://apify.com/kinonotabi/cws-extension-intel',
    audit_gmc_compliance: 'https://apify.com/kinonotabi/gmc-compliance-intel',
  },
  rapidapiListings: {
    analyze_shopify_store:
      'https://rapidapi.com/%E5%87%89%E5%A4%8F/api/shopify-store-tech-stack-and-pricing-intelligence',
    analyze_woocommerce_store:
      'https://rapidapi.com/%E5%87%89%E5%A4%8F/api/woocommerce-store-tech-stack-and-pricing-intelligence',
    audit_website_seo_tech:
      'https://rapidapi.com/%E5%87%89%E5%A4%8F/api/website-seo-tech-stack-and-public-leads-audit',
    analyze_chrome_extension:
      'https://rapidapi.com/%E5%87%89%E5%A4%8F/api/chrome-web-store-extension-and-review-intelligence',
    audit_gmc_compliance:
      'https://rapidapi.com/%E5%87%89%E5%A4%8F/api/gmc-compliance-and-suspension-audit',
  },
  zylaListings: {
    analyze_shopify_store:
      'https://zylalabs.com/api-marketplace/other/shopify+store+tech+stack+and+pricing+api/15723',
    analyze_woocommerce_store:
      'https://zylalabs.com/api-marketplace/other/woocommerce+store+tech+stack+and+pricing+api/15730',
    audit_website_seo_tech:
      'https://zylalabs.com/api-marketplace/other/website+seo+tech+stack+and+leads+audit+api/15729',
    analyze_chrome_extension:
      'https://zylalabs.com/api-marketplace/other/chrome+extension+store+and+review+intelligence+api/15725',
    audit_gmc_compliance:
      'https://zylalabs.com/api-marketplace/other/gmc+compliance+and+suspension+audit+api/15843',
  },
});

const DEFAULT_RAPIDAPI_HOSTS = Object.freeze({
  analyze_shopify_store: 'shopify-store-tech-stack-and-pricing-intelligence.p.rapidapi.com',
  analyze_woocommerce_store: 'woocommerce-store-tech-stack-and-pricing-intelligence.p.rapidapi.com',
  audit_website_seo_tech: 'website-seo-tech-stack-and-public-leads-audit.p.rapidapi.com',
  analyze_chrome_extension: 'chrome-web-store-extension-and-review-intelligence.p.rapidapi.com',
  audit_gmc_compliance: 'gmc-compliance-and-suspension-audit.p.rapidapi.com',
});

const DEFAULT_APIFY_SLUGS = Object.freeze({
  analyze_shopify_store: 'shopify-store-intel',
  analyze_woocommerce_store: 'woo-store-intel',
  audit_website_seo_tech: 'site-seo-tech-intel',
  analyze_chrome_extension: 'cws-extension-intel',
  audit_gmc_compliance: 'gmc-compliance-intel',
});

const DEMO_TOOL_SLUGS = Object.freeze({
  analyze_shopify_store: 'shopify',
  analyze_woocommerce_store: 'woo',
  audit_website_seo_tech: 'site',
  analyze_chrome_extension: 'cws',
  audit_gmc_compliance: 'gmc',
});

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class ConfigurationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

export class BackendHttpError extends Error {
  constructor(message, { status, backend, tool, retryAfter = null } = {}) {
    super(message);
    this.name = 'BackendHttpError';
    this.status = status;
    this.backend = backend;
    this.tool = tool;
    this.retryAfter = retryAfter;
  }
}

function cleanEnvString(val) {
  return typeof val === 'string' ? val.trim() : '';
}

function parseOptionalInt(val, defaultVal, { min, max, field }) {
  if (val === undefined || val === null || val === '') return defaultVal;
  const num = Number(val);
  if (!Number.isFinite(num) || !Number.isInteger(num)) {
    throw new ValidationError(`Invalid integer for argument "${field}": expected an integer between ${min} and ${max}.`);
  }
  return Math.max(min, Math.min(max, num));
}

function parseOptionalBool(val, defaultVal, field) {
  if (val === undefined || val === null || val === '') return defaultVal;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (['true', '1', 'yes'].includes(lower)) return true;
    if (['false', '0', 'no'].includes(lower)) return false;
  }
  throw new ValidationError(`Invalid boolean for argument "${field}": expected true or false.`);
}

/**
 * Validate and normalize tool arguments before making any outbound HTTP call.
 */
export function normalizeToolArgs(toolName, rawArgs) {
  const args = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs) ? rawArgs : {};

  switch (toolName) {
    case 'analyze_shopify_store':
    case 'analyze_woocommerce_store': {
      const url = typeof args.url === 'string' ? args.url.trim() : '';
      if (!url) {
        throw new ValidationError(`Missing required argument "url" for ${toolName} (e.g. "allbirds.com").`);
      }
      const hasExplicitMaxProducts = args.maxProducts !== undefined && args.maxProducts !== null && args.maxProducts !== '';
      const maxProducts = parseOptionalInt(args.maxProducts, 25, {
        min: 0,
        max: 250,
        field: 'maxProducts',
      });
      return { url, maxProducts, _explicit: { maxProducts: hasExplicitMaxProducts } };
    }

    case 'audit_website_seo_tech': {
      const url = typeof args.url === 'string' ? args.url.trim() : '';
      if (!url) {
        throw new ValidationError(`Missing required argument "url" for ${toolName} (e.g. "tlprojectlab.xyz").`);
      }
      const hasExplicitCheck =
        args.checkRobotsAndSitemap !== undefined &&
        args.checkRobotsAndSitemap !== null &&
        args.checkRobotsAndSitemap !== '';
      const checkRobotsAndSitemap = parseOptionalBool(args.checkRobotsAndSitemap, true, 'checkRobotsAndSitemap');
      return { url, checkRobotsAndSitemap, _explicit: { checkRobotsAndSitemap: hasExplicitCheck } };
    }

    case 'analyze_chrome_extension': {
      const idOrUrl = typeof args.idOrUrl === 'string' ? args.idOrUrl.trim() : '';
      if (!idOrUrl) {
        throw new ValidationError(
          `Missing required argument "idOrUrl" for ${toolName} (32-char Chrome Extension ID or Chrome Web Store URL).`
        );
      }
      const hasExplicitReviews =
        args.includeReviews !== undefined && args.includeReviews !== null && args.includeReviews !== '';
      const includeReviews = parseOptionalBool(args.includeReviews, false, 'includeReviews');
      return { idOrUrl, includeReviews, _explicit: { includeReviews: hasExplicitReviews } };
    }

    case 'audit_gmc_compliance': {
      const url = typeof args.url === 'string' ? args.url.trim() : '';
      if (!url) {
        throw new ValidationError(`Missing required argument "url" for ${toolName} (e.g. "allbirds.com").`);
      }
      return { url };
    }

    default:
      throw new ValidationError(`Unsupported tool: ${toolName}`);
  }
}

/**
 * Resolve which backend provider to use from environment variables.
 * Priority: explicit TLP_BACKEND -> APIFY_TOKEN -> ZYLA_API_KEY -> RAPIDAPI_KEY -> demo
 */
export function resolveBackend(env = process.env) {
  const override = cleanEnvString(env?.TLP_BACKEND).toLowerCase();
  const apifyToken = cleanEnvString(env?.APIFY_TOKEN);
  const zylaKey = cleanEnvString(env?.ZYLA_API_KEY);
  const rapidKey = cleanEnvString(env?.RAPIDAPI_KEY);

  if (override) {
    if (!VALID_BACKENDS.includes(override)) {
      throw new ConfigurationError(
        `Invalid TLP_BACKEND="${override}". Supported values: ${VALID_BACKENDS.join(', ')}.`
      );
    }
    if (override === 'apify' && !apifyToken) {
      throw new ConfigurationError('TLP_BACKEND=apify requires APIFY_TOKEN to be set.');
    }
    if (override === 'zyla' && !zylaKey) {
      throw new ConfigurationError('TLP_BACKEND=zyla requires ZYLA_API_KEY to be set.');
    }
    if (override === 'rapidapi' && !rapidKey) {
      throw new ConfigurationError('TLP_BACKEND=rapidapi requires RAPIDAPI_KEY to be set.');
    }
    return { backend: override, explicit: true };
  }

  if (apifyToken) return { backend: 'apify', explicit: false };
  if (zylaKey) return { backend: 'zyla', explicit: false };
  if (rapidKey) return { backend: 'rapidapi', explicit: false };
  return { backend: 'demo', explicit: false };
}

function buildRateLimitMessage(backend, toolName, retryAfter) {
  const retryText = retryAfter ? ` Retry after ${retryAfter}s, or upgrade now:` : ' Upgrade for high-volume access:';
  const apifyUrl = UPGRADE_LINKS.apifyActors[toolName] || UPGRADE_LINKS.apifyProfile;
  const rapidUrl = UPGRADE_LINKS.rapidapiListings[toolName];
  const zylaUrl = UPGRADE_LINKS.zylaListings[toolName];

  if (backend === 'demo') {
    return [
      'Free Trial Rate Limit Reached (HTTP 429): The zero-config demo endpoint allows 15 free lookups/hour per IP.',
      retryText,
      `- Apify Store (Pay-Per-Event, $5/mo free platform credit — set APIFY_TOKEN): ${apifyUrl}`,
      `- RapidAPI Hub (50 free calls/mo, Pro from $9.99/mo — set RAPIDAPI_KEY): ${rapidUrl}`,
      `- Zyla API Hub & MCP (set ZYLA_API_KEY): ${zylaUrl}`,
      `- Free Browser Web Tools: ${UPGRADE_LINKS.webTools}`,
    ].join('\n');
  }

  return [
    `Upstream ${backend.toUpperCase()} rate limit reached (HTTP 429).${retryText}`,
    `- Apify: ${apifyUrl}`,
    `- RapidAPI: ${rapidUrl}`,
    `- Zyla API Hub: ${zylaUrl}`,
  ].join('\n');
}

function buildAuthErrorMessage(backend, status, toolName) {
  if (backend === 'apify') {
    return `Apify authentication failed (HTTP ${status}). Verify your APIFY_TOKEN and actor permissions at ${UPGRADE_LINKS.apifyActors[toolName]}.`;
  }
  if (backend === 'zyla') {
    return `Zyla API Hub authentication failed (HTTP ${status}). Verify your ZYLA_API_KEY and active subscription at ${UPGRADE_LINKS.zylaListings[toolName]}.`;
  }
  if (backend === 'rapidapi') {
    return `RapidAPI authentication failed (HTTP ${status}). Verify your RAPIDAPI_KEY and subscribe to this API at ${UPGRADE_LINKS.rapidapiListings[toolName]}.`;
  }
  return `Demo endpoint rejected the request (HTTP ${status}).`;
}

async function fetchJsonWithTimeout(fetchImpl, url, init, { timeoutMs, backend, toolName }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response;
  try {
    response = await fetchImpl(url, {
      ...init,
      signal: controller.signal,
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new BackendHttpError(
        `Request to ${backend} backend timed out after ${timeoutMs}ms while running ${toolName}.`,
        { status: 504, backend, tool: toolName }
      );
    }
    throw new BackendHttpError(
      `Network error calling ${backend} backend for ${toolName}: ${err?.message || 'Unknown error'}`,
      { status: 0, backend, tool: toolName }
    );
  } finally {
    clearTimeout(timer);
  }

  const rawText = await response.text();
  let parsed = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const retryAfter = response.headers?.get?.('retry-after') || null;
    if (response.status === 429) {
      throw new BackendHttpError(buildRateLimitMessage(backend, toolName, retryAfter), {
        status: 429,
        backend,
        tool: toolName,
        retryAfter,
      });
    }
    if (response.status === 401 || response.status === 403) {
      throw new BackendHttpError(buildAuthErrorMessage(backend, response.status, toolName), {
        status: response.status,
        backend,
        tool: toolName,
      });
    }
    const detail =
      parsed?.error?.message ||
      (typeof parsed?.error === 'string' ? parsed.error : '') ||
      parsed?.message ||
      rawText.slice(0, 240) ||
      response.statusText ||
      'Upstream error';
    throw new BackendHttpError(
      `${backend.toUpperCase()} backend returned HTTP ${response.status} for ${toolName}: ${detail}`,
      { status: response.status, backend, tool: toolName }
    );
  }

  if (parsed === null) {
    throw new BackendHttpError(
      `${backend.toUpperCase()} backend returned non-JSON response for ${toolName}.`,
      { status: 502, backend, tool: toolName }
    );
  }

  return parsed;
}

function buildApifyRequest(toolName, args, env) {
  const base = (cleanEnvString(env.APIFY_API_BASE) || APIFY_BASE_URL).replace(/\/+$/, '');
  const slug = DEFAULT_APIFY_SLUGS[toolName];
  const url = `${base}/acts/kinonotabi~${slug}/run-sync-get-dataset-items?format=json&clean=true`;

  let body;
  switch (toolName) {
    case 'analyze_shopify_store':
    case 'analyze_woocommerce_store':
      body = {
        storeUrls: [args.url],
        maxProductsPerStore: args.maxProducts,
        checkSitemap: true,
        includeProducts: false,
      };
      break;
    case 'audit_website_seo_tech':
      body = {
        urls: [args.url],
        mode: 'full',
        checkRobotsAndSitemap: args.checkRobotsAndSitemap,
      };
      break;
    case 'analyze_chrome_extension':
      body = {
        extensionIdsOrUrls: [args.idOrUrl],
        includeReviews: args.includeReviews,
        maxReviewsPerExtension: 10,
      };
      break;
    case 'audit_gmc_compliance':
      body = {
        urls: [args.url],
      };
      break;
    default:
      throw new ValidationError(`Unsupported tool: ${toolName}`);
  }

  return {
    url,
    init: {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cleanEnvString(env.APIFY_TOKEN)}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': `${PACKAGE_NAME}/${PACKAGE_VERSION}`,
      },
      body: JSON.stringify(body),
    },
  };
}

function normalizeApifyResponse(toolName, payload) {
  if (!Array.isArray(payload)) return payload;
  if (payload.length === 0) {
    return { ok: false, error: 'Apify actor run completed but returned 0 dataset items.' };
  }
  if (payload.length === 1) return payload[0];

  if (toolName === 'analyze_chrome_extension') {
    const extRecord = payload.find((item) => item?.recordType === 'extension') || payload[0];
    const reviews = payload.filter((item) => item !== extRecord);
    return {
      ...extRecord,
      reviewsCount: reviews.length,
      reviews,
    };
  }

  return { count: payload.length, items: payload };
}

function buildZylaRequest(toolName, args, env) {
  const base = (cleanEnvString(env.ZYLA_API_BASE) || ZYLA_BASE_URL).replace(/\/+$/, '');
  const endpointOverrides = {
    analyze_shopify_store: cleanEnvString(env.ZYLA_ENDPOINT_SHOPIFY),
    analyze_woocommerce_store: cleanEnvString(env.ZYLA_ENDPOINT_WOO),
    audit_website_seo_tech: cleanEnvString(env.ZYLA_ENDPOINT_SITE),
    analyze_chrome_extension: cleanEnvString(env.ZYLA_ENDPOINT_CWS),
    audit_gmc_compliance: cleanEnvString(env.ZYLA_ENDPOINT_GMC),
  };

  const defaultEndpoints = {
    analyze_shopify_store: `${base}/15723/shopify+store+tech+stack+and+pricing+api/analyze+shopify+store`,
    analyze_woocommerce_store: `${base}/15730/woocommerce+store+tech+stack+and+pricing+api/42733/analyze+woocommerce+store`,
    audit_website_seo_tech: `${base}/15729/website+seo+tech+stack+and+leads+audit+api/42734/audit+website+seo+and+tech+stack`,
    analyze_chrome_extension: `${base}/15725/chrome+extension+store+and+review+intelligence+api/get+extension+details+and+manifest`,
    audit_gmc_compliance: `${base}/15843/gmc+compliance+and+suspension+audit+api/43714/audit+store+for+gmc+compliance`,
  };

  const endpoint = endpointOverrides[toolName] || defaultEndpoints[toolName];
  const qs = new URLSearchParams();

  switch (toolName) {
    case 'analyze_shopify_store':
    case 'analyze_woocommerce_store':
      qs.set('url', args.url);
      qs.set('maxProducts', String(args.maxProducts));
      qs.set('checkSitemap', 'true');
      break;
    case 'audit_website_seo_tech':
      qs.set('url', args.url);
      qs.set('checkRobotsAndSitemap', String(args.checkRobotsAndSitemap));
      break;
    case 'analyze_chrome_extension':
      qs.set('id', args.idOrUrl);
      qs.set('includeReviews', String(args.includeReviews));
      break;
    case 'audit_gmc_compliance':
      qs.set('url', args.url);
      break;
    default:
      throw new ValidationError(`Unsupported tool: ${toolName}`);
  }

  const separator = endpoint.includes('?') ? '&' : '?';
  return {
    url: `${endpoint}${separator}${qs.toString()}`,
    init: {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${cleanEnvString(env.ZYLA_API_KEY)}`,
        Accept: 'application/json',
        'User-Agent': `${PACKAGE_NAME}/${PACKAGE_VERSION}`,
      },
    },
  };
}

function buildRapidApiRequest(toolName, args, env) {
  const hostOverrides = {
    analyze_shopify_store: cleanEnvString(env.RAPIDAPI_HOST_SHOPIFY),
    analyze_woocommerce_store: cleanEnvString(env.RAPIDAPI_HOST_WOO),
    audit_website_seo_tech: cleanEnvString(env.RAPIDAPI_HOST_SITE),
    analyze_chrome_extension: cleanEnvString(env.RAPIDAPI_HOST_CWS),
    audit_gmc_compliance: cleanEnvString(env.RAPIDAPI_HOST_GMC),
  };

  const host = hostOverrides[toolName] || DEFAULT_RAPIDAPI_HOSTS[toolName];
  const qs = new URLSearchParams();
  let path;

  switch (toolName) {
    case 'analyze_shopify_store':
      path = '/v1/shopify/analyze';
      qs.set('url', args.url);
      qs.set('maxProducts', String(args.maxProducts));
      qs.set('checkSitemap', 'true');
      break;
    case 'analyze_woocommerce_store':
      path = '/v1/woo/analyze';
      qs.set('url', args.url);
      qs.set('maxProducts', String(args.maxProducts));
      qs.set('checkSitemap', 'true');
      break;
    case 'audit_website_seo_tech':
      path = '/v1/site/audit';
      qs.set('url', args.url);
      qs.set('checkRobotsAndSitemap', String(args.checkRobotsAndSitemap));
      break;
    case 'analyze_chrome_extension':
      path = '/v1/cws/extension';
      qs.set('id', args.idOrUrl);
      qs.set('includeReviews', String(args.includeReviews));
      break;
    case 'audit_gmc_compliance':
      path = '/v1/gmc/audit';
      qs.set('url', args.url);
      break;
    default:
      throw new ValidationError(`Unsupported tool: ${toolName}`);
  }

  return {
    url: `https://${host}${path}?${qs.toString()}`,
    init: {
      method: 'GET',
      headers: {
        'X-RapidAPI-Key': cleanEnvString(env.RAPIDAPI_KEY),
        'X-RapidAPI-Host': host,
        Accept: 'application/json',
        'User-Agent': `${PACKAGE_NAME}/${PACKAGE_VERSION}`,
      },
    },
  };
}

function buildDemoRequest(toolName, args, env) {
  const base = (cleanEnvString(env.TLP_DEMO_BASE_URL) || DEMO_BASE_URL).replace(/\/+$/, '');
  const demoTool = DEMO_TOOL_SLUGS[toolName];
  const target = toolName === 'analyze_chrome_extension' ? args.idOrUrl : args.url;

  const qs = new URLSearchParams();
  qs.set('tool', demoTool);
  qs.set('target', target);

  if ((toolName === 'analyze_shopify_store' || toolName === 'analyze_woocommerce_store') && args._explicit?.maxProducts) {
    qs.set('maxProducts', String(args.maxProducts));
  } else if (toolName === 'audit_website_seo_tech' && args._explicit?.checkRobotsAndSitemap) {
    qs.set('checkRobotsAndSitemap', String(args.checkRobotsAndSitemap));
  } else if (toolName === 'analyze_chrome_extension' && args._explicit?.includeReviews) {
    qs.set('includeReviews', String(args.includeReviews));
  }

  return {
    url: `${base}/public/demo?${qs.toString()}`,
    init: {
      method: 'GET',
      headers: {
        'X-TLP-Demo-Client': PACKAGE_NAME,
        Accept: 'application/json',
        'User-Agent': `${PACKAGE_NAME}/${PACKAGE_VERSION}`,
      },
    },
  };
}

/**
 * Execute an MCP tool call against the active backend provider.
 */
export async function executeToolCall(toolName, rawArgs, options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    throw new ConfigurationError('Global fetch API is unavailable. Please run on Node.js 18+.');
  }

  const args = normalizeToolArgs(toolName, rawArgs);
  const { backend } = resolveBackend(env);

  const envTimeout = Number.parseInt(cleanEnvString(env.TLP_TIMEOUT_MS), 10);
  const defaultTimeout = backend === 'apify' ? 60000 : 30000;
  const timeoutMs =
    Number.isFinite(options.timeoutMs) && options.timeoutMs > 0
      ? options.timeoutMs
      : Number.isFinite(envTimeout) && envTimeout > 0
        ? envTimeout
        : defaultTimeout;

  let reqSpec;
  if (backend === 'apify') {
    reqSpec = buildApifyRequest(toolName, args, env);
  } else if (backend === 'zyla') {
    reqSpec = buildZylaRequest(toolName, args, env);
  } else if (backend === 'rapidapi') {
    reqSpec = buildRapidApiRequest(toolName, args, env);
  } else {
    reqSpec = buildDemoRequest(toolName, args, env);
  }

  const rawData = await fetchJsonWithTimeout(fetchImpl, reqSpec.url, reqSpec.init, {
    timeoutMs,
    backend,
    toolName,
  });

  const data = backend === 'apify' ? normalizeApifyResponse(toolName, rawData) : rawData;

  return {
    backend,
    tool: toolName,
    data,
  };
}
