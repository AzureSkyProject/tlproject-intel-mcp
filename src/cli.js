#!/usr/bin/env node
/**
 * TLProject Lab Intelligence MCP Server CLI
 *
 * Usage:
 *   tlproject-intel-mcp              Start MCP JSON-RPC 2.0 server over stdio
 *   tlproject-intel-mcp --help       Show usage and backend configuration
 *   tlproject-intel-mcp --version    Print package version
 *   tlproject-intel-mcp --list-tools Print exposed MCP tools (--json for raw JSON)
 *   tlproject-intel-mcp --self-test  Run offline JSON-RPC protocol & schema self-check
 */

import { PACKAGE_NAME, PACKAGE_VERSION, UPGRADE_LINKS, resolveBackend } from './backends.js';
import { PROTOCOL_VERSION, TOOL_DEFINITIONS, createMcpServer, startStdioServer } from './server.js';

function printHelp() {
  let backendSummary = 'demo (zero-config free trial, 15 req/hr per IP)';
  try {
    const resolved = resolveBackend(process.env);
    backendSummary = `${resolved.backend}${resolved.explicit ? ' (TLP_BACKEND override)' : ' (auto-detected)'}`;
  } catch (err) {
    backendSummary = `misconfigured (${err.message})`;
  }

  const lines = [
    `${PACKAGE_NAME} v${PACKAGE_VERSION} — Model Context Protocol (${PROTOCOL_VERSION}) Server`,
    'Zero-config E-Commerce, Technical SEO, GMC Compliance & Chrome Web Store Intelligence by TLProject Lab',
    '',
    'USAGE:',
    '  tlproject-intel-mcp              Start stdio MCP server (for Claude Desktop, Cursor, Windsurf, Cline)',
    '  tlproject-intel-mcp --list-tools List all 5 exposed MCP tools (add --json for raw JSON schemas)',
    '  tlproject-intel-mcp --self-test  Run instant offline JSON-RPC handshake & schema self-test',
    '  tlproject-intel-mcp --version    Print version',
    '  tlproject-intel-mcp --help       Show this help text',
    '',
    `ACTIVE BACKEND: ${backendSummary}`,
    '',
    'BACKEND AUTO-SELECTION PRIORITY (all keys optional):',
    '  1. APIFY_TOKEN   -> Apify Store PPE Actors (kinonotabi/*)',
    '  2. ZYLA_API_KEY  -> Zyla API Hub & MCP endpoints',
    '  3. RAPIDAPI_KEY  -> RapidAPI Hub endpoints',
    '  4. (No key set)  -> Zero-Config Free Trial Demo (15 free requests/hour per IP)',
    '  *  TLP_BACKEND   -> Optional explicit override: apify | zyla | rapidapi | demo',
    '  *  TLP_DEBUG=1   -> Write protocol debug logs to stderr (never stdout)',
    '',
    `Free Web Tools & Docs: ${UPGRADE_LINKS.webTools}`,
  ];
  process.stdout.write(`${lines.join('\n')}\n`);
}

function printTools(asJson) {
  if (asJson) {
    process.stdout.write(`${JSON.stringify(TOOL_DEFINITIONS, null, 2)}\n`);
    return;
  }
  const lines = [`${PACKAGE_NAME} v${PACKAGE_VERSION} — Exposed MCP Tools (${TOOL_DEFINITIONS.length}):`, ''];
  for (const tool of TOOL_DEFINITIONS) {
    const req = (tool.inputSchema.required || []).join(', ');
    const props = Object.keys(tool.inputSchema.properties || {}).join(', ');
    lines.push(`- ${tool.name} (required: ${req}; args: ${props})`);
    lines.push(`  ${tool.description}`);
    lines.push('');
  }
  process.stdout.write(`${lines.join('\n')}`);
}

async function runSelfTest() {
  const server = createMcpServer({ env: process.env });

  const initRes = await server.handleMessage({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: PROTOCOL_VERSION,
      capabilities: {},
      clientInfo: { name: 'self-test', version: PACKAGE_VERSION },
    },
  });
  if (initRes?.result?.protocolVersion !== PROTOCOL_VERSION) {
    throw new Error(`Unexpected protocolVersion: ${initRes?.result?.protocolVersion}`);
  }

  const notifRes = await server.handleMessage({
    jsonrpc: '2.0',
    method: 'notifications/initialized',
  });
  if (notifRes !== null) {
    throw new Error('Expected notifications/initialized to produce no JSON-RPC response.');
  }

  const pingRes = await server.handleMessage({
    jsonrpc: '2.0',
    id: 2,
    method: 'ping',
  });
  if (!pingRes?.result || typeof pingRes.result !== 'object') {
    throw new Error('Ping check failed.');
  }

  const listRes = await server.handleMessage({
    jsonrpc: '2.0',
    id: 3,
    method: 'tools/list',
  });
  const tools = listRes?.result?.tools || [];
  if (tools.length !== 5) {
    throw new Error(`Expected 5 tools, found ${tools.length}`);
  }

  const resolved = server.getActiveBackend();
  const report = {
    ok: true,
    server: `${PACKAGE_NAME}@${PACKAGE_VERSION}`,
    protocolVersion: initRes.result.protocolVersion,
    activeBackend: resolved.backend,
    toolsCount: tools.length,
    tools: tools.map((t) => t.name),
  };
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

async function main() {
  const argv = process.argv.slice(2);

  if (argv.includes('--help') || argv.includes('-h')) {
    printHelp();
    return;
  }

  if (argv.includes('--version') || argv.includes('-v')) {
    process.stdout.write(`${PACKAGE_NAME} v${PACKAGE_VERSION}\n`);
    return;
  }

  if (argv.includes('--list-tools')) {
    printTools(argv.includes('--json'));
    return;
  }

  if (argv.includes('--self-test')) {
    await runSelfTest();
    return;
  }

  const session = startStdioServer();

  const shutdown = () => {
    session.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  process.stderr.write(`[${PACKAGE_NAME}] Fatal error: ${err?.message || err}\n`);
  process.exit(1);
});
