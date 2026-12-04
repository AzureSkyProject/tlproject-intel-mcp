import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ConfigurationError,
  DEMO_BASE_URL,
  PACKAGE_VERSION,
  resolveBackend,
} from '../src/backends.js';
import {
  PROTOCOL_VERSION,
  SERVER_INFO,
  SERVER_VERSION,
  TOOL_DEFINITIONS,
  createMcpServer,
} from '../src/server.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, '..');
const CLI_PATH = path.join(PKG_ROOT, 'src', 'cli.js');

function makeJsonResponse(body, status = 200, headers = {}) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  const headerMap = new Map(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v)]));
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : status === 429 ? 'Too Many Requests' : 'Error',
    headers: {
      get(name) {
        return headerMap.get(String(name).toLowerCase()) ?? null;
      },
    },
    async text() {
      return text;
    },
  };
}

function createRecordingFetch(responder) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return responder(String(url), init, calls.length - 1);
  };
  return { calls, fetchImpl };
}

test('resolveBackend selects providers in priority order and honors TLP_BACKEND overrides', () => {
  assert.deepEqual(resolveBackend({}), { backend: 'demo', explicit: false });
  assert.deepEqual(resolveBackend({ RAPIDAPI_KEY: 'rk' }), { backend: 'rapidapi', explicit: false });
  assert.deepEqual(resolveBackend({ RAPIDAPI_KEY: 'rk', ZYLA_API_KEY: 'zk' }), { backend: 'zyla', explicit: false });
  assert.deepEqual(resolveBackend({ RAPIDAPI_KEY: 'rk', ZYLA_API_KEY: 'zk', APIFY_TOKEN: 'at' }), {
    backend: 'apify',
    explicit: false,
  });

  assert.deepEqual(resolveBackend({ APIFY_TOKEN: 'at', TLP_BACKEND: 'demo' }), { backend: 'demo', explicit: true });
  assert.deepEqual(resolveBackend({ APIFY_TOKEN: 'at', RAPIDAPI_KEY: 'rk', TLP_BACKEND: 'rapidapi' }), {
    backend: 'rapidapi',
    explicit: true,
  });

  assert.throws(() => resolveBackend({ TLP_BACKEND: 'apify' }), ConfigurationError);
  assert.throws(() => resolveBackend({ TLP_BACKEND: 'zyla' }), ConfigurationError);
  assert.throws(() => resolveBackend({ TLP_BACKEND: 'rapidapi' }), ConfigurationError);
  assert.throws(() => resolveBackend({ TLP_BACKEND: 'unknown' }), ConfigurationError);
});

test('MCP lifecycle: initialize, notifications/initialized, ping, tools/list', async () => {
  const server = createMcpServer({ env: {} });

  const initRes = await server.handleMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'test-client', version: '0.1.0' },
    },
  });
  assert.equal(initRes.jsonrpc, '2.0');
  assert.equal(initRes.id, 1);
  assert.equal(initRes.result.protocolVersion, PROTOCOL_VERSION);
  assert.equal(initRes.result.protocolVersion, '2024-11-05');
  assert.equal(PACKAGE_VERSION, '1.2.0');
  assert.equal(SERVER_VERSION, '1.2.0');
  assert.equal(SERVER_INFO.version, '1.2.0');
  assert.deepEqual(initRes.result.serverInfo, SERVER_INFO);
  assert.deepEqual(initRes.result.capabilities, { tools: { listChanged: false } });
  assert.match(initRes.result.instructions, /15 free lookups\/hour/i);

  const notifRes = await server.handleMessage({
    jsonrpc: '2.0',
    method: 'notifications/initialized',
  });
  assert.equal(notifRes, null);

  const pingRes = await server.handleMessage({
    jsonrpc: '2.0',
    id: 'ping-1',
    method: 'ping',
  });
  assert.deepEqual(pingRes, { jsonrpc: '2.0', id: 'ping-1', result: {} });

  const listRes = await server.handleMessage({
    jsonrpc: '2.0',
    id: 2,
    method: 'tools/list',
  });
  assert.equal(listRes.result.tools.length, 5);
  const names = listRes.result.tools.map((t) => t.name);
  assert.deepEqual(names, [
    'analyze_shopify_store',
    'analyze_woocommerce_store',
    'audit_website_seo_tech',
    'analyze_chrome_extension',
    'audit_gmc_compliance',
  ]);
  for (const tool of listRes.result.tools) {
    assert.equal(tool.inputSchema.type, 'object');
    assert.ok(Array.isArray(tool.inputSchema.required) && tool.inputSchema.required.length === 1);
    assert.equal(tool.annotations.readOnlyHint, true);
    assert.equal(tool.annotations.destructiveHint, false);
    assert.equal(tool.annotations.idempotentHint, true);
    assert.equal(tool.annotations.openWorldHint, true);
  }
});

test('tools/call routes all 5 tools through Default Zero-Config Demo Mode', async () => {
  const { calls, fetchImpl } = createRecordingFetch((url) =>
    makeJsonResponse({ ok: true, sourceUrl: url, demoMode: true })
  );
  const server = createMcpServer({ env: {}, fetchImpl });

  const cases = [
    {
      name: 'analyze_shopify_store',
      args: { url: 'allbirds.com' },
      expectedUrl: `${DEMO_BASE_URL}/public/demo?tool=shopify&target=allbirds.com`,
    },
    {
      name: 'analyze_woocommerce_store',
      args: { url: 'offermanwoodshop.com', maxProducts: 10 },
      expectedUrl: `${DEMO_BASE_URL}/public/demo?tool=woo&target=offermanwoodshop.com&maxProducts=10`,
    },
    {
      name: 'audit_website_seo_tech',
      args: { url: 'https://tlprojectlab.xyz', checkRobotsAndSitemap: false },
      expectedUrl: `${DEMO_BASE_URL}/public/demo?tool=site&target=https%3A%2F%2Ftlprojectlab.xyz&checkRobotsAndSitemap=false`,
    },
    {
      name: 'analyze_chrome_extension',
      args: { idOrUrl: 'jdanjneidfleaakcdpajooiomlkjojbl', includeReviews: true },
      expectedUrl: `${DEMO_BASE_URL}/public/demo?tool=cws&target=jdanjneidfleaakcdpajooiomlkjojbl&includeReviews=true`,
    },
    {
      name: 'audit_gmc_compliance',
      args: { url: 'allbirds.com' },
      expectedUrl: `${DEMO_BASE_URL}/public/demo?tool=gmc&target=allbirds.com`,
    },
  ];

  for (let i = 0; i < cases.length; i += 1) {
    const tc = cases[i];
    const res = await server.handleMessage({
      jsonrpc: '2.0',
      id: 10 + i,
      method: 'tools/call',
      params: { name: tc.name, arguments: tc.args },
    });

    assert.equal(res.result.isError, false);
    assert.equal(calls[i].url, tc.expectedUrl);
    assert.equal(calls[i].init.headers['X-TLP-Demo-Client'], 'tlproject-intel-mcp');

    const payload = JSON.parse(res.result.content[0].text);
    assert.equal(payload.ok, true);
    assert.equal(payload._mcp.backend, 'demo');
    assert.equal(payload._mcp.tool, tc.name);
    assert.equal(payload._mcp.version, '1.2.0');
    assert.ok(payload._mcp.upgrade.apify.startsWith('https://apify.com/kinonotabi/'));
    assert.ok(payload._mcp.upgrade.rapidapi.startsWith('https://rapidapi.com/'));
    assert.ok(payload._mcp.upgrade.zyla.startsWith('https://zylalabs.com/'));
  }
});

test('tools/call routes all 5 tools through RapidAPI Mode with exact hosts & headers', async () => {
  const { calls, fetchImpl } = createRecordingFetch((url) => makeJsonResponse({ ok: true, hit: url }));
  const server = createMcpServer({
    env: { RAPIDAPI_KEY: 'rapid-test-secret-key' },
    fetchImpl,
  });

  const cases = [
    {
      name: 'analyze_shopify_store',
      args: { url: 'brooklinen.com', maxProducts: 15 },
      host: 'shopify-store-tech-stack-and-pricing-intelligence.p.rapidapi.com',
      path: '/v1/shopify/analyze',
      mustContain: 'url=brooklinen.com&maxProducts=15&checkSitemap=true',
    },
    {
      name: 'analyze_woocommerce_store',
      args: { url: 'houseofmalt.co.uk' },
      host: 'woocommerce-store-tech-stack-and-pricing-intelligence.p.rapidapi.com',
      path: '/v1/woo/analyze',
      mustContain: 'url=houseofmalt.co.uk&maxProducts=25&checkSitemap=true',
    },
    {
      name: 'audit_website_seo_tech',
      args: { url: 'stripe.com', checkRobotsAndSitemap: true },
      host: 'website-seo-tech-stack-and-public-leads-audit.p.rapidapi.com',
      path: '/v1/site/audit',
      mustContain: 'url=stripe.com&checkRobotsAndSitemap=true',
    },
    {
      name: 'analyze_chrome_extension',
      args: { idOrUrl: 'jdanjneidfleaakcdpajooiomlkjojbl', includeReviews: true },
      host: 'chrome-web-store-extension-and-review-intelligence.p.rapidapi.com',
      path: '/v1/cws/extension',
      mustContain: 'id=jdanjneidfleaakcdpajooiomlkjojbl&includeReviews=true',
    },
    {
      name: 'audit_gmc_compliance',
      args: { url: 'allbirds.com' },
      host: 'gmc-compliance-and-suspension-audit.p.rapidapi.com',
      path: '/v1/gmc/audit',
      mustContain: 'url=allbirds.com',
    },
  ];

  for (let i = 0; i < cases.length; i += 1) {
    const tc = cases[i];
    const res = await server.handleMessage({
      jsonrpc: '2.0',
      id: 20 + i,
      method: 'tools/call',
      params: { name: tc.name, arguments: tc.args },
    });
    assert.equal(res.result.isError, false);
    assert.equal(calls[i].url, `https://${tc.host}${tc.path}?${tc.mustContain}`);
    assert.equal(calls[i].init.headers['X-RapidAPI-Key'], 'rapid-test-secret-key');
    assert.equal(calls[i].init.headers['X-RapidAPI-Host'], tc.host);
    const parsed = JSON.parse(res.result.content[0].text);
    assert.equal(parsed._mcp.backend, 'rapidapi');
  }
});

test('tools/call routes all 5 tools through Zyla API Hub Mode with Bearer auth and override support', async () => {
  const { calls, fetchImpl } = createRecordingFetch((url) => makeJsonResponse({ ok: true, zylaUrl: url }));
  const server = createMcpServer({
    env: {
      ZYLA_API_KEY: 'zyla-bearer-token',
      ZYLA_ENDPOINT_CWS: 'https://zylalabs.com/api/15725/custom/999/cws',
    },
    fetchImpl,
  });

  const cases = [
    { name: 'analyze_shopify_store', args: { url: 'allbirds.com' }, idMarker: '/15723/' },
    { name: 'analyze_woocommerce_store', args: { url: 'offermanwoodshop.com' }, idMarker: '/15730/woocommerce+store+tech+stack+and+pricing+api/42733/' },
    { name: 'audit_website_seo_tech', args: { url: 'tlprojectlab.xyz' }, idMarker: '/15729/website+seo+tech+stack+and+leads+audit+api/42734/' },
    {
      name: 'analyze_chrome_extension',
      args: { idOrUrl: 'jdanjneidfleaakcdpajooiomlkjojbl', includeReviews: false },
      idMarker: '/15725/custom/999/cws',
    },
    {
      name: 'audit_gmc_compliance',
      args: { url: 'allbirds.com' },
      idMarker: '/15843/gmc+compliance+and+suspension+audit+api/43714/audit+store+for+gmc+compliance?url=allbirds.com',
    },
  ];

  for (let i = 0; i < cases.length; i += 1) {
    const tc = cases[i];
    const res = await server.handleMessage({
      jsonrpc: '2.0',
      id: 30 + i,
      method: 'tools/call',
      params: { name: tc.name, arguments: tc.args },
    });
    assert.equal(res.result.isError, false);
    assert.ok(calls[i].url.includes(tc.idMarker), `Expected ${calls[i].url} to include ${tc.idMarker}`);
    assert.equal(calls[i].init.headers.Authorization, 'Bearer zyla-bearer-token');
    const parsed = JSON.parse(res.result.content[0].text);
    assert.equal(parsed._mcp.backend, 'zyla');
  }
});

test('tools/call routes all 5 tools through Apify Mode and unwraps/merges dataset items', async () => {
  const { calls, fetchImpl } = createRecordingFetch((url) => {
    if (url.includes('cws-extension-intel')) {
      return makeJsonResponse([
        { recordType: 'extension', ok: true, extensionId: 'jdanjneidfleaakcdpajooiomlkjojbl', name: 'ReviewRadar AI' },
        { recordType: 'review', authorName: 'Alice', rating: 5, text: 'Awesome tool' },
        { recordType: 'review', authorName: 'Bob', rating: 4, text: 'Fast export' },
      ]);
    }
    if (url.includes('gmc-compliance-intel')) {
      return makeJsonResponse([
        { recordType: 'gmc_audit', ok: true, domain: 'allbirds.com', gmcReadinessScore: 96, suspensionRisk: 'LOW' },
      ]);
    }
    return makeJsonResponse([{ ok: true, actorUrl: url }]);
  });

  const server = createMcpServer({
    env: { APIFY_TOKEN: 'apify-secret-token' },
    fetchImpl,
  });

  const cases = [
    {
      name: 'analyze_shopify_store',
      args: { url: 'allbirds.com', maxProducts: 30 },
      slug: 'shopify-store-intel',
      expectedBody: { storeUrls: ['allbirds.com'], maxProductsPerStore: 30, checkSitemap: true, includeProducts: false },
    },
    {
      name: 'analyze_woocommerce_store',
      args: { url: 'offermanwoodshop.com', maxProducts: 20 },
      slug: 'woo-store-intel',
      expectedBody: {
        storeUrls: ['offermanwoodshop.com'],
        maxProductsPerStore: 20,
        checkSitemap: true,
        includeProducts: false,
      },
    },
    {
      name: 'audit_website_seo_tech',
      args: { url: 'tlprojectlab.xyz', checkRobotsAndSitemap: false },
      slug: 'site-seo-tech-intel',
      expectedBody: { urls: ['tlprojectlab.xyz'], mode: 'full', checkRobotsAndSitemap: false },
    },
    {
      name: 'analyze_chrome_extension',
      args: { idOrUrl: 'jdanjneidfleaakcdpajooiomlkjojbl', includeReviews: true },
      slug: 'cws-extension-intel',
      expectedBody: {
        extensionIdsOrUrls: ['jdanjneidfleaakcdpajooiomlkjojbl'],
        includeReviews: true,
        maxReviewsPerExtension: 10,
      },
    },
    {
      name: 'audit_gmc_compliance',
      args: { url: 'allbirds.com' },
      slug: 'gmc-compliance-intel',
      expectedBody: {
        urls: ['allbirds.com'],
      },
    },
  ];

  for (let i = 0; i < cases.length; i += 1) {
    const tc = cases[i];
    const res = await server.handleMessage({
      jsonrpc: '2.0',
      id: 40 + i,
      method: 'tools/call',
      params: { name: tc.name, arguments: tc.args },
    });
    assert.equal(res.result.isError, false);
    assert.equal(
      calls[i].url,
      `https://api.apify.com/v2/acts/kinonotabi~${tc.slug}/run-sync-get-dataset-items?format=json&clean=true`
    );
    assert.equal(calls[i].init.method, 'POST');
    assert.equal(calls[i].init.headers.Authorization, 'Bearer apify-secret-token');
    assert.deepEqual(JSON.parse(calls[i].init.body), tc.expectedBody);

    const parsed = JSON.parse(res.result.content[0].text);
    assert.equal(parsed._mcp.backend, 'apify');
    if (tc.name === 'analyze_chrome_extension') {
      assert.equal(parsed.name, 'ReviewRadar AI');
      assert.equal(parsed.reviewsCount, 2);
      assert.equal(parsed.reviews.length, 2);
    } else if (tc.name === 'audit_gmc_compliance') {
      assert.equal(parsed.ok, true);
      assert.equal(parsed.gmcReadinessScore, 96);
      assert.equal(parsed.suspensionRisk, 'LOW');
    } else {
      assert.equal(parsed.ok, true);
    }
  }
});

test('error handling: unknown tool, invalid JSON, missing args, 429 rate-limit & 401 auth errors', async () => {
  const { fetchImpl } = createRecordingFetch((url, init) => {
    const payloadStr = `${url} ${init?.body || ''}`;
    if (payloadStr.includes('ratelimit.test')) {
      return makeJsonResponse({ ok: false, error: 'Rate limit exceeded' }, 429, { 'Retry-After': '1800' });
    }
    if (payloadStr.includes('authfail.test')) {
      return makeJsonResponse({ ok: false, error: 'Unauthorized' }, 401);
    }
    return makeJsonResponse({ ok: true });
  });

  const demoServer = createMcpServer({ env: {}, fetchImpl });

  // Malformed JSON line
  const parseErr = await demoServer.handleLine('{broken json');
  assert.equal(parseErr.error.code, -32700);

  // Unknown method
  const methodErr = await demoServer.handleMessage({ jsonrpc: '2.0', id: 50, method: 'unknown/method' });
  assert.equal(methodErr.error.code, -32601);

  // Unknown tool
  const unknownTool = await demoServer.handleMessage({
    jsonrpc: '2.0',
    id: 51,
    method: 'tools/call',
    params: { name: 'nonexistent_tool', arguments: {} },
  });
  assert.equal(unknownTool.error.code, -32602);
  assert.match(unknownTool.error.message, /Unknown tool/i);

  // Missing required url
  const missingUrl = await demoServer.handleMessage({
    jsonrpc: '2.0',
    id: 52,
    method: 'tools/call',
    params: { name: 'analyze_shopify_store', arguments: {} },
  });
  assert.equal(missingUrl.result.isError, true);
  assert.match(missingUrl.result.content[0].text, /Missing required argument "url"/i);

  // Missing required idOrUrl
  const missingId = await demoServer.handleMessage({
    jsonrpc: '2.0',
    id: 53,
    method: 'tools/call',
    params: { name: 'analyze_chrome_extension', arguments: {} },
  });
  assert.equal(missingId.result.isError, true);
  assert.match(missingId.result.content[0].text, /Missing required argument "idOrUrl"/i);

  // Missing required url for GMC compliance audit
  const missingGmcUrl = await demoServer.handleMessage({
    jsonrpc: '2.0',
    id: 531,
    method: 'tools/call',
    params: { name: 'audit_gmc_compliance', arguments: {} },
  });
  assert.equal(missingGmcUrl.result.isError, true);
  assert.match(missingGmcUrl.result.content[0].text, /Missing required argument "url"/i);

  // 429 rate limit includes helpful upgrade links (including GMC compliance)
  const rateLimited = await demoServer.handleMessage({
    jsonrpc: '2.0',
    id: 54,
    method: 'tools/call',
    params: { name: 'audit_gmc_compliance', arguments: { url: 'ratelimit.test' } },
  });
  assert.equal(rateLimited.result.isError, true);
  const rlText = rateLimited.result.content[0].text;
  assert.match(rlText, /HTTP 429/);
  assert.match(rlText, /15 free lookups\/hour/i);
  assert.match(rlText, /APIFY_TOKEN/);
  assert.match(rlText, /RAPIDAPI_KEY/);
  assert.match(rlText, /ZYLA_API_KEY/);
  assert.match(rlText, /apify\.com\/kinonotabi\/gmc-compliance-intel/);
  assert.match(rlText, /gmc-compliance-and-suspension-audit/);
  assert.match(rlText, /zylalabs\.com\/.*\/15843/);

  // 401 auth error must NEVER leak raw secret token
  const authServer = createMcpServer({ env: { APIFY_TOKEN: 'super_secret_do_not_leak' }, fetchImpl });
  const authFail = await authServer.handleMessage({
    jsonrpc: '2.0',
    id: 55,
    method: 'tools/call',
    params: { name: 'audit_website_seo_tech', arguments: { url: 'authfail.test' } },
  });
  assert.equal(authFail.result.isError, true);
  assert.match(authFail.result.content[0].text, /Apify authentication failed \(HTTP 401\)/);
  assert.equal(authFail.result.content[0].text.includes('super_secret_do_not_leak'), false);
});

test('ecosystem manifests (package.json, server.json, glama.json, smithery.yaml, Dockerfile) are valid', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'tlproject-intel-mcp');
  assert.equal(pkg.version, '1.2.0');
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
  assert.equal(pkg.bin['tlproject-intel-mcp'], './src/cli.js');

  const serverJson = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'server.json'), 'utf8'));
  assert.equal(serverJson.version, '1.2.0');
  assert.ok(serverJson.description.length <= 100, 'Official MCP Registry caps description at 100 chars');
  assert.equal(serverJson.packages[0].identifier, 'ghcr.io/azureskyproject/tlproject-intel-mcp:1.2.0');
  assert.equal(serverJson.packages[0].transport.type, 'stdio');
  assert.equal(serverJson._meta['io.modelcontextprotocol.registry/publisher-provided'].tools.length, 5);

  const glamaJson = JSON.parse(fs.readFileSync(path.join(PKG_ROOT, 'glama.json'), 'utf8'));
  assert.equal(glamaJson.$schema, 'https://glama.ai/mcp/schemas/server.json');
  assert.deepEqual(glamaJson.maintainers, ['AzureSkyProject']);

  const smitheryYaml = fs.readFileSync(path.join(PKG_ROOT, 'smithery.yaml'), 'utf8');
  assert.match(smitheryYaml, /type:\s*stdio/);
  assert.match(smitheryYaml, /dockerfile:\s*Dockerfile/);

  const dockerfile = fs.readFileSync(path.join(PKG_ROOT, 'Dockerfile'), 'utf8');
  assert.match(dockerfile, /FROM node:22-alpine/);
  assert.match(dockerfile, /src\/cli\.js/);
});

test('CLI flags (--self-test, --list-tools --json, --help) and real child-process stdio framing', async () => {
  // 1. --self-test
  const selfTestOut = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI_PATH, '--self-test'], {
      cwd: PKG_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => {
      stdout += d.toString();
    });
    child.stderr.on('data', (d) => {
      stderr += d.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) reject(new Error(`--self-test exited ${code}: ${stderr}`));
      else resolve(stdout);
    });
  });
  const selfTestJson = JSON.parse(selfTestOut);
  assert.equal(selfTestJson.ok, true);
  assert.equal(selfTestJson.server, 'tlproject-intel-mcp@1.2.0');
  assert.equal(selfTestJson.protocolVersion, '2024-11-05');
  assert.equal(selfTestJson.toolsCount, 5);
  assert.ok(selfTestJson.tools.includes('audit_gmc_compliance'));

  // 2. --list-tools --json
  const listToolsOut = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI_PATH, '--list-tools', '--json'], {
      cwd: PKG_ROOT,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    child.stdout.on('data', (d) => {
      stdout += d.toString();
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) reject(new Error(`--list-tools exited ${code}`));
      else resolve(stdout);
    });
  });
  assert.equal(JSON.parse(listToolsOut).length, TOOL_DEFINITIONS.length);

  // 3. Real stdio child process JSON-RPC 2.0 end-to-end session
  const child = spawn(process.execPath, [CLI_PATH], {
    cwd: PKG_ROOT,
    env: { ...process.env, APIFY_TOKEN: '', RAPIDAPI_KEY: '', ZYLA_API_KEY: '', TLP_BACKEND: '' },
    stdio: ['pipe', 'pipe', 'pipe'],
  });

  const received = [];
  let stderrOutput = '';
  let stdoutBuf = '';

  child.stderr.on('data', (chunk) => {
    stderrOutput += chunk.toString();
  });

  const done = new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Timed out waiting for stdio MCP responses. Received: ${received.length}`));
    }, 8000);

    child.stdout.on('data', (chunk) => {
      stdoutBuf += chunk.toString();
      let idx;
      while ((idx = stdoutBuf.indexOf('\n')) !== -1) {
        const line = stdoutBuf.slice(0, idx).replace(/\r$/, '');
        stdoutBuf = stdoutBuf.slice(idx + 1);
        if (!line.trim()) continue;
        // Every single line on stdout MUST be valid JSON-RPC 2.0
        const msg = JSON.parse(line);
        received.push(msg);
        if (received.length === 5) {
          clearTimeout(timer);
          resolve();
        }
      }
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });

  // Send initialize split across two chunks to test line-buffering resilience
  const initMsg = JSON.stringify({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'stdio-e2e', version: '1.0' } },
  });
  child.stdin.write(initMsg.slice(0, 20));
  child.stdin.write(`${initMsg.slice(20)}\n`);

  // Send notification (must NOT emit any response)
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`);

  // Send ping, tools/list, unknown tool, and missing-arg tool call
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'ping' })}\n`);
  child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'tools/list' })}\n`);
  child.stdin.write(
    `${JSON.stringify({ jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'bad_tool', arguments: {} } })}\n`
  );
  child.stdin.write(
    `${JSON.stringify({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'analyze_shopify_store', arguments: {} },
    })}\n`
  );

  await done;
  child.stdin.end();

  await new Promise((resolve) => child.on('close', resolve));

  assert.equal(stderrOutput, '', 'Expected clean stderr in non-debug mode');
  assert.equal(received[0].id, 1);
  assert.equal(received[0].result.protocolVersion, '2024-11-05');
  assert.equal(received[1].id, 2);
  assert.deepEqual(received[1].result, {});
  assert.equal(received[2].id, 3);
  assert.equal(received[2].result.tools.length, 5);
  assert.equal(received[3].id, 4);
  assert.equal(received[3].error.code, -32602);
  assert.equal(received[4].id, 5);
  assert.equal(received[4].result.isError, true);
  assert.match(received[4].result.content[0].text, /Missing required argument "url"/i);
});
