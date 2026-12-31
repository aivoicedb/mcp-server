import {
  META,
  VOICES,
  VOICE_BY_SLUG,
  VOICE_BY_ID,
  RETIRING_VOICES,
  LEGACY_PREMADE_VOICES,
  LEGACY_ROUTES,
  LEGACY_ROUTE_BY_ID,
  legacyPath,
  plainName,
} from './data.mjs';
import { matchVoices, scanTextForDeprecatedVoiceIds } from './scanner.mjs';
import { planVoice, planInput, plannerName, plannerDescription } from './planner.mjs';
import { routeVoice, SUPPORTED_USE_CASES, SUPPORTED_PLATFORMS, SUPPORTED_TIERS } from './router.mjs';

export const SERVER_INFO = {
  name: 'aivoicedb-mcp-server',
  version: '2.0.3',
};

export const TOOLS = [
  { name: plannerName, description: plannerDescription, inputSchema: planInput },
  {
    name: 'route_voice',
    description:
      'Deterministic DNS-style voice router matching GET https://aivoicedb.com/api/route. Pass a canonical use_case plus optional platform, tier (1x/2x/any), language ISO code, and max_wpm to receive a Dec 31 safe primary voice, alternatives, official Infinity fallback, and ready-to-paste platform snippet.',
    inputSchema: {
      type: 'object',
      properties: {
        use_case: { type: 'string', enum: [...SUPPORTED_USE_CASES] },
        platform: { type: 'string', enum: [...SUPPORTED_PLATFORMS] },
        tier: { type: 'string', enum: [...SUPPORTED_TIERS] },
        language: { type: 'string', description: 'Optional 2 or 3 letter ISO language code (for example en, es, fr).' },
        max_wpm: { type: 'number', description: 'Optional maximum measured WPM (60-350).' },
      },
      required: ['use_case'],
    },
  },
  {
    name: 'match_voices',
    description:
      'Find ranked voice IDs locally for a specific use case. Send a short casting brief in use_case, such as YouTube Shorts hook. Compare exact voice IDs, Voice Library links, measured WPM, and best_for / skip_for notes. Use browse_voices for a full inventory.',
    inputSchema: {
      type: 'object',
      properties: {
        use_case: {
          type: 'string',
          description: 'Target use case (e.g. "YouTube Shorts hook", "Vapi support agent", "true crime audiobook", "Southern storyteller", "comedy gaming character").',
        },
        tone: {
          type: 'string',
          description: 'Desired vocal tone (e.g. "energetic", "calm", "deep", "warm", "sarcastic", "whisper").',
        },
        gender: { type: 'string', enum: ['male', 'female'] },
        accent: { type: 'string', description: 'Accent preference (e.g. "American", "Southern").' },
        quality: { type: 'string', enum: ['HQ', 'Pro'] },
        min_wpm: { type: 'number' },
        max_wpm: { type: 'number' },
        limit: { type: 'number', description: 'Max results to return (1-16, default 5).' },
      },
      required: ['use_case'],
    },
  },
  {
    name: 'browse_voices',
    description: 'Browse or filter the bundled AIVoiceDB catalog of 16 auditioned ElevenLabs voices completely offline.',
    inputSchema: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: ['shorts', 'agents', 'explainers', 'dark', 'audiobooks', 'characters', 'gaming', 'southern', 'asmr', 'storytelling', 'commercial', 'documentary', 'social'],
        },
        quality: { type: 'string', enum: ['HQ', 'Pro'] },
        sort_by: { type: 'string', enum: ['recommended', 'adds', 'wpm_desc', 'wpm_asc'] },
      },
    },
  },
  {
    name: 'get_voice',
    description: 'Get casting specs, measured WPM, tradeoffs, suggested settings, and a Python example by slug or voice ID from the local catalog. Use plan_voice_integration for configuration patches.',
    inputSchema: {
      type: 'object',
      properties: {
        slug_or_id: { type: 'string', description: 'Voice slug (e.g. "tim-hook", "marcus", "joseph") or 20-char ElevenLabs Voice ID.' },
      },
      required: ['slug_or_id'],
    },
  },
  {
    name: 'check_deprecated_voice_ids',
    description:
      'Local offline scan against the bundled 54-ID dataset: 19 ElevenLabs Default Voice IDs retiring on December 31, 2026, the broken Callum replacement ID from the ElevenLabs table, plus Adam, Bella, and 32 legacy routed IDs. Returns line numbers and patches only those; older IDs stay unchanged with optional casting suggestions. Voice Library API access requires a paid ElevenLabs plan.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Voice IDs, code, or workflow snippet to scan locally.' },
      },
      required: ['text'],
    },
  },
  {
    name: 'get_dec31_replacement',
    description:
      'Look up a Default or legacy ElevenLabs voice replacement locally by name or exact ID. 19 retiring Default voices have a replacement. For Callum, the ID in the ElevenLabs table is broken, so this returns the Voice Library voice with the same name. Adam and Bella are Default voices with no listed replacement. 32 older voices (Rachel, Josh, Antoni, and others) return the voice the API now serves. Voice Library API use requires a paid plan.',
    inputSchema: {
      type: 'object',
      properties: {
        name_or_id: { type: 'string', description: 'Default or legacy premade voice name (Brian, Bella, Adam) or exact case-sensitive public ID.' },
      },
      required: ['name_or_id'],
    },
  },
  {
    name: 'estimate_script_duration',
    description:
      'Estimate spoken duration and ElevenLabs character count locally for a script across all 16 bundled voices using measured WPM (125-215 WPM). Optionally pass target_seconds to rank voices that fit your target video length best.',
    inputSchema: {
      type: 'object',
      properties: {
        text: { type: 'string', description: 'Script text to time (optional if word_count provided).' },
        word_count: { type: 'number', description: 'Approximate word count if raw script text is not passed.' },
        target_seconds: { type: 'number', description: 'Optional target video/audio duration in seconds (e.g. 45 for a YouTube Short).' },
        limit: { type: 'number', description: 'Max voice estimates to return (default 6).' },
      },
    },
  },
];

// ElevenLabs docs: "Style and Speed sliders are not available in Eleven v4".
const publicSettings = (s) =>
  !/^eleven_v4/.test(s.model)
    ? { recommended_settings: s }
    : {
        recommended_settings: { model: s.model, stability: s.stability, similarityBoost: s.similarityBoost },
        flash_v2_5_settings: { ...s, model: 'eleven_flash_v2_5' },
        settings_note: 'Eleven v4 has no style or speed setting. To use them, call Flash v2.5 with flash_v2_5_settings.',
      };

function serializeVoice(v) {
  return {
    slug: v.slug,
    short_name: v.shortName,
    full_name: v.fullName,
    voice_id: v.voiceId,
    share_url: v.shareUrl,
    page_url: `${META.url}/voices/${v.slug}`,
    preview_audio_url: null,
    measured_wpm: v.measuredWpm,
    quality_tier: v.qualityTier,
    rate_tier: v.rateTier,
    dec_31_safe: v.dec31Safe,
    accent: v.accent,
    gender: v.gender,
    primary_use_case: v.primaryUseCase,
    library_adds: v.addsCount,
    annual_characters: v.chars1y,
    credit_note: v.creditNote ?? null,
    verified_languages: v.verifiedLanguages,
    fine_tuned_models: v.fineTunedModels,
    headline: v.headline,
    vocal_notes: v.vocalNotes,
    best_for: v.bestFor,
    skip_for: v.skipFor,
    ...publicSettings(v.recommendedSettings),
  };
}

export function executeTool(name, args = {}) {
  if (name === plannerName) return planVoice(args);
  if (name === 'route_voice') {
    const res = routeVoice(args);
    return res.ok ? res.payload : { error: res.error, ...res.details };
  }

  if (name === 'match_voices') {
    const brief = typeof args.use_case === 'string' ? args.use_case.trim() : '';
    if (!brief || /^(?:(?:best\s+)?(?:elevenlabs\s+)?voice(?:\s+id)?\s+for\s+)?(?:x|\[use case\]|<use case>)\??$/i.test(brief)) {
      return {
        source: META.url,
        count: 0,
        voices: [],
        audition_url: null,
        clarification: 'Specify the use case, such as a tutorial, a phone menu, or a bedtime story.',
      };
    }
    const matches = matchVoices({
      useCase: brief,
      tone: typeof args.tone === 'string' ? args.tone : undefined,
      gender: typeof args.gender === 'string' ? args.gender : undefined,
      accent: typeof args.accent === 'string' ? args.accent : undefined,
      quality: args.quality === 'HQ' || args.quality === 'Pro' ? args.quality : undefined,
      minWpm: typeof args.min_wpm === 'number' ? args.min_wpm : undefined,
      maxWpm: typeof args.max_wpm === 'number' ? args.max_wpm : undefined,
      limit: typeof args.limit === 'number' ? args.limit : 5,
    });
    return {
      source: META.url,
      count: matches.length,
      audition_url: matches.length ? `${META.url}/compare?voices=${matches.slice(0, 4).map((v) => v.slug).join(',')}` : null,
      voices: matches.map(serializeVoice),
    };
  }

  if (name === 'browse_voices') {
    let list = [...VOICES];
    if (typeof args.category === 'string') {
      list = list.filter((v) => v.categories.includes(args.category));
    }
    if (args.quality === 'HQ' || args.quality === 'Pro') {
      list = list.filter((v) => v.qualityTier === args.quality);
    }
    const sortBy = typeof args.sort_by === 'string' ? args.sort_by : 'recommended';
    if (sortBy === 'adds') list.sort((a, b) => b.addsCount - a.addsCount);
    else if (sortBy === 'wpm_desc') list.sort((a, b) => b.measuredWpm - a.measuredWpm);
    else if (sortBy === 'wpm_asc') list.sort((a, b) => a.measuredWpm - b.measuredWpm);
    return {
      source: META.url,
      count: list.length,
      voices: list.map(serializeVoice),
    };
  }

  if (name === 'get_voice') {
    const key = String(args.slug_or_id ?? '').trim();
    const voice =
      VOICE_BY_SLUG.get(key.toLowerCase()) ||
      VOICE_BY_ID.get(key) ||
      VOICES.find((v) => v.shortName.toLowerCase() === key.toLowerCase());
    if (!voice) {
      return {
        error: `Voice "${key}" not found. Available slugs: ${VOICES.map((v) => v.slug).join(', ')}`,
      };
    }
    return {
      voice: serializeVoice(voice),
      python_snippet: `client.text_to_speech.convert(voice_id="${voice.voiceId}", text="Your script", model_id="${voice.recommendedSettings.model}")`,
      markdown_url: `${META.url}/voices/${voice.slug}.md`,
    };
  }

  if (name === 'check_deprecated_voice_ids') {
    const text = String(args.text ?? '');
    const res = scanTextForDeprecatedVoiceIds(text);
    return {
      cutoff_date: META.cutoffDate,
      scanner_url: `${META.url}/scanner`,
      ...res,
    };
  }

  if (name === 'get_dec31_replacement') {
    const q = String(args.name_or_id ?? '')
      .trim()
      .replace(/^(?:elevenlabs\s+)?legacy voice replacement\s+(?:for\s+)?/i, '')
      .trim();
    const ql = q.toLowerCase();

    const r = RETIRING_VOICES.find((x) => x.slug === ql || x.name.toLowerCase() === ql || x.voiceId === q || x.infinity.deadTableId === q);
    if (r) {
      return {
        retiring_voice: {
          name: r.name,
          old_voice_id: r.voiceId,
          cutoff_date: r.cutoffDate,
          ...(q === r.infinity.deadTableId ? { queried_id_status: 'voice_not_found' } : {}),
          accent: r.accent,
          gender: r.gender,
          original_vibe: r.originalVibe,
        },
        audition_url: `${META.url}/compare?voices=${r.recommendedUpgradeSlugs.join(',')}`,
        api_access: 'Voice Library API use requires a paid ElevenLabs plan.',
        official_infinity_replacement: {
          name: r.infinity.name,
          voice_id: r.infinity.voiceId,
          share_url: r.infinity.shareUrl,
          ...(r.infinity.idNote ? { id_note: r.infinity.idNote } : {}),
        },
        curated_paid_library_upgrades: r.recommendedUpgradeSlugs
          .map((s) => VOICE_BY_SLUG.get(s))
          .filter(Boolean)
          .map(serializeVoice),
        honest_fit_note: r.honestFitNote,
        guide_url: `${META.url}/replace/${r.slug}`,
      };
    }

    const leg = LEGACY_PREMADE_VOICES.find(
      (x) => x.voiceId === q || x.name.toLowerCase() === ql || plainName(x.name).toLowerCase() === ql
    );
    if (leg) {
      return {
        legacy_premade_voice: leg.name,
        old_voice_id: leg.voiceId,
        status: leg.status,
        now_returns: leg.routesTo ?? null,
        new_voice_id: LEGACY_ROUTE_BY_ID.get(leg.voiceId)?.routesToId ?? null,
        shares_voice_with: LEGACY_ROUTE_BY_ID.get(leg.voiceId)?.sharesRouteWith ?? [],
        note: leg.note,
        audition_url: `${META.url}/compare?voices=${leg.upgradeSlugs.join(',')}`,
        automatic_routing_reference: leg.routesTo ? META.officialLegacySource : META.officialDefaultsSource,
        suggested_infinity_alternative: {
          api_requires_paid_plan: true,
          name: leg.suggestedInfinityName,
          voice_id: leg.suggestedInfinityId,
          unconfirmed_third_party_id: leg.status === 'default_unlisted',
        },
        curated_paid_library_upgrades: leg.upgradeSlugs
          .map((s) => VOICE_BY_SLUG.get(s))
          .filter(Boolean)
          .map(serializeVoice),
        guide_url: META.url + (legacyPath(plainName(leg.name)) ?? '/legacy-voices'),
      };
    }

    const route = LEGACY_ROUTES.find((x) => x.voiceId === q || x.name.toLowerCase() === ql);
    if (route) {
      return {
        legacy_premade_voice: route.name,
        old_voice_id: route.voiceId,
        status: 'legacy_routed',
        now_returns: route.routesTo,
        new_voice_id: route.routesToId,
        shares_voice_with: route.sharesRouteWith,
        automatic_routing_reference: META.officialLegacySource,
        guide_url: `${META.url}/legacy-voices#${route.name.toLowerCase()}`,
      };
    }

    return {
      error: 'No matching Default or legacy voice. Use the exact public voice ID or a name such as Brian, Bella, or Adam.',
    };
  }

  if (name === 'estimate_script_duration') {
    const text = typeof args.text === 'string' ? args.text : '';
    const words = text.trim()
      ? (text.trim().match(/\S+/g) || []).length
      : Math.max(1, Number(args.word_count) || 150);
    const chars = text ? text.length : Math.round(words * 5.6);
    const targetSec = typeof args.target_seconds === 'number' && args.target_seconds > 0 ? args.target_seconds : null;
    const limit = Math.min(Math.max(Number(args.limit) || 6, 1), VOICES.length);

    const estimates = VOICES.map((v, idx) => {
      const estimatedSeconds = Math.round((words / v.measuredWpm) * 60);
      const deltaSeconds = targetSec ? Math.abs(estimatedSeconds - targetSec) : 0;
      return {
        slug: v.slug,
        short_name: v.shortName,
        voice_id: v.voiceId,
        measured_wpm: v.measuredWpm,
        estimated_seconds: estimatedSeconds,
        delta_from_target_seconds: targetSec ? estimatedSeconds - targetSec : null,
        quality_tier: v.qualityTier,
        primary_use_case: v.primaryUseCase,
        credit_note: v.creditNote ?? null,
        share_url: v.shareUrl,
        page_url: `${META.url}/voices/${v.slug}`,
        _sort: targetSec ? deltaSeconds : idx,
      };
    });

    estimates.sort((a, b) => a._sort - b._sort);
    return {
      words,
      estimated_characters: chars,
      target_seconds: targetSec,
      calculator_url: `${META.url}/tools/wpm-calculator`,
      voices: estimates.slice(0, limit).map(({ _sort: _, ...rest }) => rest),
    };
  }

  return null;
}

export function handleJsonRpcMessage(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid Request' } };
  }

  if (!('id' in body)) {
    return null;
  }

  const id = body.id ?? null;
  const method = String(body.method ?? '');
  const params = body.params && typeof body.params === 'object' ? body.params : {};

  if (method === 'initialize') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2025-03-26',
        capabilities: {
          tools: { listChanged: false },
          resources: { subscribe: false, listChanged: false },
        },
        serverInfo: SERVER_INFO,
        instructions:
          META.disclosure +
          ' Standalone offline MCP server for ElevenLabs voice casting, WPM timing, and December 31, 2026 Default Voice ID migration scanning. All tools execute locally against bundled datasets with zero network calls.',
      },
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }

  if (method === 'tools/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        tools: TOOLS.map((tool) => ({
          ...tool,
          annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: false },
        })),
      },
    };
  }

  if (method === 'resources/list') {
    return {
      jsonrpc: '2.0',
      id,
      result: {
        resources: [
          {
            uri: 'aivoicedb://voices',
            name: 'Auditioned ElevenLabs Voice Catalog',
            mimeType: 'application/json',
          },
          {
            uri: 'aivoicedb://dec-31',
            name: 'ElevenLabs Dec 31, 2026 Default Voice Retirement Map',
            mimeType: 'application/json',
          },
        ],
      },
    };
  }

  if (method === 'resources/read') {
    const uri = String(params.uri ?? '');
    if (uri === 'aivoicedb://voices') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(
                VOICES.map((v) => ({ disclosure: META.disclosure, ...serializeVoice(v) })),
                null,
                2
              ),
            },
          ],
        },
      };
    }
    if (uri === 'aivoicedb://dec-31') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri,
              mimeType: 'application/json',
              text: JSON.stringify(
                RETIRING_VOICES.map((v) => ({ disclosure: META.disclosure, ...v })),
                null,
                2
              ),
            },
          ],
        },
      };
    }
    return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown resource URI: ${uri}` } };
  }

  if (method === 'tools/call') {
    const toolName = String(params.name ?? '');
    const toolArgs = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};
    const result = executeTool(toolName, toolArgs);
    if (!result) {
      return { jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${toolName}` } };
    }
    const payload = { disclosure: META.disclosure, ...result };
    return {
      jsonrpc: '2.0',
      id,
      result: {
        content: [{ type: 'text', text: JSON.stringify(payload, null, 2) }],
        structuredContent: payload,
        isError: Boolean(payload.error),
      },
    };
  }

  return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
}
