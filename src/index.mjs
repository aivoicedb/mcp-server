#!/usr/bin/env node
/**
 * Thin stdio-to-HTTP JSON-RPC 2.0 MCP bridge for AIVoiceDB (https://aivoicedb.com/mcp).
 * Zero external dependencies, zero API keys, read-only public endpoint.
 */
import readline from 'node:readline';

const DEFAULT_ENDPOINT = 'https://aivoicedb.com/mcp';

function resolveEndpoint(raw) {
  const value = (raw || DEFAULT_ENDPOINT).trim();
  const parsed = new URL(value);
  if (parsed.protocol !== 'https:' && parsed.hostname !== '127.0.0.1' && parsed.hostname !== 'localhost') {
    throw new Error('AIVOICEDB_MCP_URL must use https:// (or localhost for testing).');
  }
  return parsed.toString();
}

const ENDPOINT = resolveEndpoint(process.env.AIVOICEDB_MCP_URL);

function writeMessage(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

async function handleLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;

  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    writeMessage({
      jsonrpc: '2.0',
      id: null,
      error: { code: -32700, message: 'Parse error: invalid JSON' },
    });
    return;
  }

  // JSON-RPC notifications (no id) require no stdout response
  if (req && typeof req === 'object' && !('id' in req)) {
    return;
  }

  const id = req?.id ?? null;

  if (req?.method === 'ping') {
    writeMessage({ jsonrpc: '2.0', id, result: {} });
    return;
  }

  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'User-Agent': 'aivoicedb-mcp-server/1.0.0',
      },
      body: JSON.stringify(req),
      signal: AbortSignal.timeout(20000),
    });

    const text = await res.text();
    if (!res.ok) {
      writeMessage({
        jsonrpc: '2.0',
        id,
        error: { code: -32000, message: `Upstream HTTP ${res.status}` },
      });
      return;
    }

    const payload = JSON.parse(text);
    writeMessage(payload);
  } catch (err) {
    writeMessage({
      jsonrpc: '2.0',
      id,
      error: {
        code: -32603,
        message: err instanceof Error ? err.message : 'Upstream request failed',
      },
    });
  }
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

const pending = new Set();
rl.on('line', (line) => {
  const p = handleLine(line).finally(() => pending.delete(p));
  pending.add(p);
});

rl.on('close', async () => {
  await Promise.allSettled([...pending]);
  process.exit(0);
});
