import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import readline from 'node:readline';
import { handleJsonRpcMessage, TOOLS } from '../src/server.mjs';
import { VOICES, RETIRING_VOICES, LEGACY_PREMADE_VOICES, LEGACY_ROUTES } from '../src/data.mjs';

function runStdioSession(messages) {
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

test('Callum uses the ID that works, and the dead ID from the ElevenLabs table is caught', async () => {
  const dead = 'fs2OqxduwXgp9foh2xjK', works = '5OSluWlAJntR1KG2pWaB';
  const call = async (name, args) => JSON.parse((await handleJsonRpcMessage({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } })).result.content[0].text);
  const scan = await call('check_deprecated_voice_ids', { text: `voice_id="${dead}"` });
  assert.equal(scan.patchedText, `voice_id="${works}"`);
  const found = await call('get_dec31_replacement', { name_or_id: dead });
  assert.equal(found.official_infinity_replacement.voice_id, works);
  assert.equal(found.retiring_voice.queried_id_status, 'voice_not_found');
  const plan = await call('plan_voice_integration', { platform: 'vapi', source_id: dead });
  assert.deepEqual([plan.status, plan.candidates[0].kind, plan.candidates[0].voice_id], ['broken_replacement_id', 'library_replacement', works]);
});

test('bundled dataset contains 16 catalog voices and 53 unique migration/legacy IDs with only public fields', () => {
  const allowedKeys = new Set([
    'slug', 'shortName', 'fullName', 'voiceId', 'shareUrl', 'previewDurationSec', 'previewTranscript',
    'measuredWpm', 'qualityTier', 'accent', 'gender', 'age', 'primaryUseCase', 'styleTags', 'categories',
    'addsCount', 'chars1y', 'noticePeriodDays', 'verifiedLanguages', 'headline', 'editorialSummary', 'vocalNotes', 'bestFor',
    'skipFor', 'recommendedSettings', 'creditNote', 'rateTier', 'dec31Safe', 'fineTunedModels',
  ]);
  assert.equal(VOICES.length, 16);
  assert.equal(RETIRING_VOICES.length, 19);
  for (const v of VOICES) {
    for (const k of Object.keys(v)) {
      assert.ok(allowedKeys.has(k), `Unexpected field "${k}" in ${v.slug}`);
    }
    assert.ok(v.voiceId && v.voiceId.length === 20);
  }
  const uniqueIds = new Set([
    ...RETIRING_VOICES.map((v) => v.voiceId),
    ...LEGACY_PREMADE_VOICES.map((v) => v.voiceId),
    ...LEGACY_ROUTES.map((v) => v.voiceId),
  ]);
  assert.equal(uniqueIds.size, 53);
});

test('all 8 tools and both resources execute 100% offline with globalThis.fetch disabled', () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => {
    throw new Error('Network calls are forbidden in standalone offline MCP server');
  };
  try {
    assert.equal(TOOLS.length, 8);

    // 0. route_voice (known-good support/vapi, twilio 1x, max_wpm, and known-bad invalid use_case)
    const routeGood = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 100,
      method: 'tools/call',
      params: { name: 'route_voice', arguments: { use_case: 'support', platform: 'vapi' } },
    });
    assert.equal(routeGood.result.isError, false);
    assert.equal(routeGood.result.structuredContent.primary.slug, 'marcus');
    assert.equal(routeGood.result.structuredContent.primary.full_name, 'Marcus - Customer Support & Voice Agent');
    assert.equal(routeGood.result.structuredContent.alternatives[0].slug, 'joseph');
    assert.equal(routeGood.result.structuredContent.dec_31_safe, true);
    assert.ok(routeGood.result.structuredContent.official_infinity_fallback.voice_id);
    assert.ok(routeGood.result.structuredContent.snippet.includes('egdQA558M1sKeWXK6DIf'));

    const routeTwilio = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 101,
      method: 'tools/call',
      params: { name: 'route_voice', arguments: { use_case: 'support', platform: 'twilio', tier: '1x' } },
    });
    assert.equal(routeTwilio.result.isError, false);
    assert.equal(routeTwilio.result.structuredContent.primary.slug, 'joseph');
    assert.equal(routeTwilio.result.structuredContent.primary.rate_tier, '1x');

    const routeBad = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 102,
      method: 'tools/call',
      params: { name: 'route_voice', arguments: { use_case: 'invalid_case' } },
    });
    assert.equal(routeBad.result.isError, true);
    assert.match(routeBad.result.structuredContent.error, /Unsupported use_case/i);

    // 1. browse_voices
    const browse = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'browse_voices', arguments: { category: 'agents', sort_by: 'wpm_desc' } },
    });
    assert.equal(browse.result.isError, false);
    assert.ok(browse.result.structuredContent.count >= 3);

    // 2. match_voices (known-good + known-bad placeholder)
    const matchGood = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name: 'match_voices', arguments: { use_case: 'YouTube Shorts hook', limit: 3 } },
    });
    assert.equal(matchGood.result.structuredContent.voices[0].slug, 'tim-hook');

    for (const [useCase, slug] of [['customer support', 'marcus'], ['customer service', 'marcus'], ['fantasy rpg', 'revenant'], ['southern help desk', 'colby'], ['energetic customer support', 'marcus'], ['sales calls', 'tim-hook'], ['product demo', 'tim-hook'], ['support for upset customers', 'marcus'], ['upset callers', 'marcus'], ['customer complaints', 'marcus'], ['ai receptionists', 'marcus'], ['product demo call', 'tim-hook'], ['southern sales calls', 'colby'], ['sleep app promo', 'summer'], ['true crime promo', 'dean'], ['quirky commercial', 'nathan'], ['calm customer support', 'marcus'], ['twilio agent', 'joseph'], ['ivr menu', 'marcus'], ['de-escalation', 'marcus'], ['de-escalation for angry users', 'marcus'], ['AI voice agent receptionist for IVR customer support calls', 'marcus'], ['customer service support receptionist agent', 'marcus'], ['free ElevenLabs plan support', 'joseph'], ['b2b', 'tim-hook'], ['b2b saas', 'tim-hook'], ['heritage narration', 'colby'], ['serious ivr', 'marcus'], ['free tier support agent', 'joseph'], ['support agent with 1x credits', 'joseph'], ['newsletter to audio', 'marcus'], ['history audiobook', 'colby'], ['horror audiobook', 'dean'], ['game npc dialogue', 'nathan']]) {
      const { voices } = handleJsonRpcMessage({
        jsonrpc: '2.0', id: 99, method: 'tools/call', params: { name: 'match_voices', arguments: { use_case: useCase, limit: 3 } },
      }).result.structuredContent;
      assert.equal(voices[0].slug, slug, useCase);
      if (/calm|upset|complaints|ivr|de-escalation/i.test(useCase)) assert.ok(!voices.some((voice) => ['tim-hook', 'summer'].includes(voice.slug)), useCase);
      if (/ivr/i.test(useCase)) assert.ok(!voices.some((voice) => voice.slug === 'joseph'), useCase);
      if (/twilio|free (tier|elevenlabs)|1x/i.test(useCase)) assert.ok(!voices.some((voice) => ['tim-hook', 'marcus', 'colby', 'nathan'].includes(voice.slug)), useCase);
      else assert.notEqual(voices[0].slug, 'joseph', useCase);
      for (const voice of voices) {
        assert.equal(/2x credits/.test(voice.credit_note ?? ''), ['tim-hook', 'marcus', 'nathan', 'colby'].includes(voice.slug));
      }
    }

    const matchBad = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'match_voices', arguments: { use_case: '[use case]' } },
    });
    assert.equal(matchBad.result.structuredContent.count, 0);
    assert.ok(matchBad.result.structuredContent.clarification);

    // 3. get_voice (known-good + known-bad invalid ID)
    const voiceGood = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'get_voice', arguments: { slug_or_id: 'marcus' } },
    });
    assert.equal(voiceGood.result.isError, false);
    assert.equal(voiceGood.result.structuredContent.voice.voice_id, 'egdQA558M1sKeWXK6DIf');

    const voiceBad = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'get_voice', arguments: { slug_or_id: 'nonexistent_voice_id_000' } },
    });
    assert.equal(voiceBad.result.isError, true);
    assert.match(voiceBad.result.structuredContent.error, /not found/i);

    // 4. check_deprecated_voice_ids (known-bad retiring Brian + Bella + Adam vs known-good active Marcus)
    const scanHits = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: {
        name: 'check_deprecated_voice_ids',
        arguments: {
          text: 'voice1="nPczCjzI2devNBz1zQrb"\nvoice2="hpp4J3VqNfWAUOO0d1Us"\nvoice3="pNInz6obpgDQGcFmaJgB"\nvoice4="egdQA558M1sKeWXK6DIf"',
        },
      },
    });
    const scan = scanHits.result.structuredContent;
    assert.equal(scan.uniqueDeprecatedIds, 3);
    assert.equal(scan.totalMatches, 3);
    assert.ok(scan.patchedText.includes('8dEUmyPMdDdK91vboYih'));
    assert.ok(scan.patchedText.includes('egdQA558M1sKeWXK6DIf'));
    assert.ok(scan.hits.some((h) => h.voiceId === 'hpp4J3VqNfWAUOO0d1Us'));
    assert.ok(scan.hits.some((h) => h.voiceId === 'pNInz6obpgDQGcFmaJgB'));

    const scanClean = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 7,
      method: 'tools/call',
      params: { name: 'check_deprecated_voice_ids', arguments: { text: 'voice_id="egdQA558M1sKeWXK6DIf"' } },
    });
    assert.equal(scanClean.result.structuredContent.totalMatches, 0);

    // 5. get_dec31_replacement (retiring Brian, unlisted Bella, and unknown negative control)
    const repBrian = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 8,
      method: 'tools/call',
      params: { name: 'get_dec31_replacement', arguments: { name_or_id: 'Brian' } },
    });
    assert.equal(repBrian.result.structuredContent.official_infinity_replacement.voice_id, '8dEUmyPMdDdK91vboYih');

    const repBella = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 9,
      method: 'tools/call',
      params: { name: 'get_dec31_replacement', arguments: { name_or_id: 'hpp4J3VqNfWAUOO0d1Us' } },
    });
    assert.equal(repBella.result.structuredContent.status, 'default_unlisted');

    const repUnknown = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 10,
      method: 'tools/call',
      params: { name: 'get_dec31_replacement', arguments: { name_or_id: 'unknown_id_xyz' } },
    });
    assert.equal(repUnknown.result.isError, true);

    // 6. estimate_script_duration
    const dur = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 11,
      method: 'tools/call',
      params: { name: 'estimate_script_duration', arguments: { word_count: 150, target_seconds: 45, limit: 4 } },
    });
    assert.equal(dur.result.structuredContent.words, 150);
    assert.equal(dur.result.structuredContent.voices.length, 4);

    // 7. plan_voice_integration (retiring Vapi patch, active voice preserved, invalid platform negative control)
    const planRetiring = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 12,
      method: 'tools/call',
      params: { name: 'plan_voice_integration', arguments: { platform: 'vapi', source_id: 'EXAVITQu4vr4xnSDxMaL' } },
    });
    assert.equal(planRetiring.result.structuredContent.status, 'retiring_default');
    assert.equal(planRetiring.result.structuredContent.candidates[0].voice_id, 'OZ0L6eISlOejga3XjDFt');

    const planActive = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 13,
      method: 'tools/call',
      params: { name: 'plan_voice_integration', arguments: { platform: 'n8n', source_id: '8fcyCHOzlKDlxh1InJSf' } },
    });
    assert.equal(planActive.result.structuredContent.status, 'preserve_selection');

    const planBad = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 14,
      method: 'tools/call',
      params: { name: 'plan_voice_integration', arguments: { platform: 'invalid_platform', source_id: 'EXAVITQu4vr4xnSDxMaL' } },
    });
    assert.equal(planBad.result.isError, true);

    // Resources
    const rList = handleJsonRpcMessage({ jsonrpc: '2.0', id: 15, method: 'resources/list', params: {} });
    assert.equal(rList.result.resources.length, 2);

    const rVoices = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 16,
      method: 'resources/read',
      params: { uri: 'aivoicedb://voices' },
    });
    assert.equal(JSON.parse(rVoices.result.contents[0].text).length, 16);

    const rDec31 = handleJsonRpcMessage({
      jsonrpc: '2.0',
      id: 17,
      method: 'resources/read',
      params: { uri: 'aivoicedb://dec-31' },
    });
    assert.equal(JSON.parse(rDec31.result.contents[0].text).length, 19);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('stdio child process handles full MCP lifecycle, all 8 tools, unknown tool, and malformed JSON', async () => {
  const responses = await runStdioSession([
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0.0' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'ping' },
    { jsonrpc: '2.0', id: 3, method: 'tools/list', params: {} },
    { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'check_deprecated_voice_ids', arguments: { text: 'EXAVITQu4vr4xnSDxMaL' } } },
    { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'does_not_exist', arguments: {} } },
    { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'route_voice', arguments: { use_case: 'support', platform: 'vapi' } } },
    '{not-valid-json',
  ]);

  const byId = new Map(responses.map((m) => [m.id, m]));
  assert.equal(byId.get(1)?.result?.serverInfo?.name, 'aivoicedb-mcp-server');
  assert.deepEqual(byId.get(2)?.result, {});
  assert.equal(byId.get(3)?.result?.tools?.length, 8);
  assert.equal(byId.get(4)?.result?.structuredContent?.hits?.[0]?.officialReplacementId, 'OZ0L6eISlOejga3XjDFt');
  assert.equal(byId.get(5)?.error?.code, -32601);
  assert.equal(byId.get(6)?.result?.structuredContent?.primary?.slug, 'marcus');
  assert.equal(byId.get(null)?.error?.code, -32700);
});
