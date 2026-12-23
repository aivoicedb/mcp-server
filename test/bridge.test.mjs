import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import readline from 'node:readline';

function runSession(messages) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['src/index.mjs'], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    const responses = [];
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
    const rl = readline.createInterface({ input: child.stdout });
    rl.on('line', (line) => {
      if (line.trim()) responses.push(JSON.parse(line));
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`Exit ${code}: ${stderr}`));
      resolve(responses);
    });
    for (const msg of messages) {
      child.stdin.write((typeof msg === 'string' ? msg : JSON.stringify(msg)) + '\n');
    }
    child.stdin.end();
  });
}

test('stdio bridge initializes, lists 7 tools, calls deprecation scanner, and handles invalid JSON', async () => {
  const res = await runSession([
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0.0' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'ping' },
    { jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} },
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'check_deprecated_voice_ids', arguments: { text: 'nPczCjzI2devNBz1zQrb' } } },
    '{not-valid-json',
  ]);

  const byId = new Map(res.map((m) => [m.id, m]));

  const init = byId.get(1);
  assert.ok(init?.result?.serverInfo?.name, 'expected serverInfo.name');
  assert.ok(init?.result?.capabilities?.tools, 'expected tools capability');

  const ping = byId.get(2);
  assert.deepEqual(ping?.result, {});

  const list = byId.get(3);
  const names = (list?.result?.tools || []).map((t) => t.name);
  assert.equal(names.length, 7);
  assert.ok(names.includes('check_deprecated_voice_ids'));
  assert.ok(names.includes('get_dec31_replacement'));

  const call = byId.get(4);
  const text = JSON.stringify(call?.result || {});
  assert.match(text, /Brian|8dEUmyPMdDdK91vboYih/i);

  const parseErr = byId.get(null);
  assert.equal(parseErr?.error?.code, -32700);
});
