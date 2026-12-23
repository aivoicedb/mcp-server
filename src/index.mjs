#!/usr/bin/env node
/**
 * Standalone offline stdio entrypoint for the AIVoiceDB MCP Server.
 * Zero external dependencies, zero API keys, zero network calls.
 */
import readline from 'node:readline';
import { handleJsonRpcMessage } from './server.mjs';

function writeMessage(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

const rl = readline.createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

rl.on('line', (line) => {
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

  const response = handleJsonRpcMessage(req);
  if (response !== null) {
    writeMessage(response);
  }
});

rl.on('close', () => {
  process.exit(0);
});
