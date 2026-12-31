import { META, VOICES, VOICE_BY_SLUG, RETIRING_BY_SLUG } from './data.mjs';

export const SUPPORTED_USE_CASES = [
  'support',
  'receptionist',
  'sales',
  'storytelling',
  'shorts',
  'true_crime',
  'horror',
  'action_movie',
  'scifi',
  'documentary',
  'history',
  'sleep',
  'asmr',
  'meditation',
  'gaming',
  'cartoon',
  'npc',
  'audiobook',
  'podcast',
  'ivr',
];

export const SUPPORTED_PLATFORMS = [
  'vapi',
  'retell',
  'livekit',
  'pipecat',
  'twilio',
  'n8n',
  'elevenlabs_sdk',
];

export const SUPPORTED_TIERS = ['any', '1x', '2x'];

const ALLOWED_KEYS = new Set(['use_case', 'platform', 'tier', 'language', 'max_wpm']);
const USE_CASE_SET = new Set(SUPPORTED_USE_CASES);
const PLATFORM_SET = new Set(SUPPORTED_PLATFORMS);
const TIER_SET = new Set(SUPPORTED_TIERS);
const PHONE_USE_CASES = new Set(['support', 'receptionist', 'sales', 'ivr']);
/** Joseph is the standard-credit second pick for these on every platform. */
const JOSEPH_USE_CASES = new Set(['support', 'receptionist']);
const EXTRA_CREDIT_SLUGS = new Set(['tim-hook', 'marcus', 'nathan', 'colby']);

const USE_CASE_ROUTES = {
  support: { order: ['marcus', 'joseph', 'colby', 'logan', 'miles'], infinitySlug: 'eric', model: 'eleven_flash_v2_5' },
  receptionist: { order: ['marcus', 'joseph', 'colby', 'logan', 'miles'], infinitySlug: 'eric', model: 'eleven_flash_v2_5' },
  sales: { order: ['tim-hook', 'marcus', 'colby', 'miles', 'logan'], infinitySlug: 'liam', model: 'eleven_flash_v2_5' },
  ivr: { order: ['marcus', 'colby', 'tim-hook', 'logan', 'seth'], infinitySlug: 'eric', model: 'eleven_flash_v2_5' },
  shorts: { order: ['tim-hook', 'miles', 'marcus', 'nathan', 'aries'], infinitySlug: 'liam', model: 'eleven_v4' },
  storytelling: { order: ['tim-hook', 'colby', 'don', 'miles', 'jake'], infinitySlug: 'roger', model: 'eleven_v4' },
  true_crime: { order: ['dean', 'jake', 'seth', 'colby', 'don'], infinitySlug: 'brian', model: 'eleven_v4' },
  horror: { order: ['dean', 'jake', 'revenant', 'don'], infinitySlug: 'brian', model: 'eleven_v4' },
  action_movie: { order: ['aries', 'jake', 'revenant', 'tim-hook'], infinitySlug: 'brian', model: 'eleven_v4' },
  scifi: { order: ['aries', 'jake', 'revenant', 'seth'], infinitySlug: 'brian', model: 'eleven_v4' },
  documentary: { order: ['seth', 'colby', 'don', 'jake', 'logan'], infinitySlug: 'daniel', model: 'eleven_v4' },
  history: { order: ['seth', 'colby', 'don', 'jake', 'aries'], infinitySlug: 'george', model: 'eleven_v4' },
  sleep: { order: ['summer', 'colby', 'don', 'wesley'], infinitySlug: 'sarah', model: 'eleven_v4' },
  asmr: { order: ['summer', 'don', 'colby', 'wesley'], infinitySlug: 'sarah', model: 'eleven_v4' },
  meditation: { order: ['summer', 'colby', 'don', 'wesley'], infinitySlug: 'sarah', model: 'eleven_v4' },
  gaming: { order: ['nathan', 'nolan', 'revenant', 'aries'], infinitySlug: 'harry', model: 'eleven_v4' },
  cartoon: { order: ['nathan', 'nolan', 'revenant', 'tim-hook'], infinitySlug: 'harry', model: 'eleven_v4' },
  npc: { order: ['nathan', 'nolan', 'revenant', 'colby'], infinitySlug: 'harry', model: 'eleven_v4' },
  audiobook: { order: ['colby', 'jake', 'logan', 'don', 'seth'], infinitySlug: 'roger', model: 'eleven_v4' },
  podcast: { order: ['colby', 'jake', 'logan', 'marcus', 'miles'], infinitySlug: 'chris', model: 'eleven_v4' },
};

function usesExtraCredits(slug) {
  return EXTRA_CREDIT_SLUGS.has(slug);
}

function serializeRouteVoice(v, modelOverride) {
  return {
    slug: v.slug,
    name: v.shortName,
    full_name: v.fullName,
    voice_id: v.voiceId,
    share_url: v.shareUrl,
    page_url: `${META.url}/voices/${v.slug}`,
    measured_wpm: v.measuredWpm,
    rate_tier: usesExtraCredits(v.slug) ? '2x' : '1x',
    rate_label: v.rateTier ?? (usesExtraCredits(v.slug) ? '2x credits' : '1x standard'),
    accent: v.accent,
    gender: v.gender,
    verified_languages: v.verifiedLanguages ?? ['en'],
    recommended_model: modelOverride,
    creator_owned: true,
    dec_31_safe: true,
    credit_note: v.creditNote ?? null,
  };
}

/** Voices Twilio lists for Conversation Relay. Any other voice needs Media Streams. */
const TWILIO_RELAY_SLUGS = ['joseph', 'logan', 'wesley', 'miles', 'don'];
const TWILIO_RELAY_IDS = new Set(TWILIO_RELAY_SLUGS.map((s) => VOICE_BY_SLUG.get(s)?.voiceId));

function buildSnippet(platform, voiceId, model, name) {
  switch (platform) {
    case 'vapi':
      return JSON.stringify(
        {
          voice: {
            provider: '11labs',
            voiceId,
            model,
            stability: 0.52,
            similarityBoost: 0.78,
          },
        },
        null,
        2
      );
    case 'retell':
      return `// Import ${name} (${voiceId}) inside Retell Dashboard -> Voices, then set the Retell workspace voice_id:\n{ "voice_id": "<retell_imported_voice_id>", "voice_model": "${model}" }`;
    case 'livekit':
      return `from livekit.plugins import elevenlabs\ntts = elevenlabs.TTS(voice_id="${voiceId}", model="${model}")`;
    case 'pipecat':
      return `from pipecat.services.elevenlabs import ElevenLabsTTSService\ntts = ElevenLabsTTSService(api_key=os.environ["ELEVENLABS_API_KEY"], voice_id="${voiceId}", model="${model}")`;
    case 'twilio':
      if (!TWILIO_RELAY_IDS.has(voiceId)) {
        return `// ${name} is not in Twilio Conversation Relay. For Media Streams, request 8 kHz mu-law audio:\nPOST https://api.elevenlabs.io/v1/text-to-speech/${voiceId}/stream?output_format=ulaw_8000\n{ "text": "Your script", "model_id": "${model}" }`;
      }
      return `<Connect><ConversationRelay url="wss://your-server.example/ws" ttsProvider="ElevenLabs" voice="${voiceId}" /></Connect>`;
    case 'n8n':
      return JSON.stringify(
        {
          method: 'POST',
          url: `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
          body: { text: 'Hello from AIVoiceDB route.', model_id: model },
        },
        null,
        2
      );
    case 'elevenlabs_sdk':
    default:
      return `client.text_to_speech.convert(voice_id="${voiceId}", text="Your script", model_id="${model}")`;
  }
}

export function validateRouteParams(raw = {}) {
  for (const key of Object.keys(raw)) {
    if (!ALLOWED_KEYS.has(key)) {
      return {
        ok: false,
        error: `Unsupported query parameter: ${key}`,
        details: { allowed_params: [...ALLOWED_KEYS] },
      };
    }
  }

  const rawUseCase = String(raw.use_case ?? '').trim().toLowerCase();
  if (!rawUseCase || !USE_CASE_SET.has(rawUseCase)) {
    return {
      ok: false,
      error: rawUseCase ? `Unsupported use_case: ${rawUseCase}` : 'Missing required query parameter: use_case',
      details: { supported_use_cases: SUPPORTED_USE_CASES },
    };
  }

  const rawPlatform =
    raw.platform === undefined || raw.platform === null || String(raw.platform).trim() === ''
      ? 'elevenlabs_sdk'
      : String(raw.platform).trim().toLowerCase();
  if (!PLATFORM_SET.has(rawPlatform)) {
    return {
      ok: false,
      error: `Unsupported platform: ${rawPlatform}`,
      details: { supported_platforms: SUPPORTED_PLATFORMS },
    };
  }

  const rawTier =
    raw.tier === undefined || raw.tier === null || String(raw.tier).trim() === ''
      ? 'any'
      : String(raw.tier).trim().toLowerCase();
  if (!TIER_SET.has(rawTier)) {
    return {
      ok: false,
      error: `Unsupported tier: ${rawTier}. Use any, 1x, or 2x.`,
      details: { supported_tiers: SUPPORTED_TIERS },
    };
  }

  let language = null;
  if (raw.language !== undefined && raw.language !== null && String(raw.language).trim() !== '') {
    const lang = String(raw.language).trim().toLowerCase();
    if (!/^[a-z]{2,3}$/.test(lang)) {
      return { ok: false, error: 'Invalid language code. Supply a 2 or 3 letter ISO code such as en, es, or fr.' };
    }
    language = lang;
  }

  let maxWpm = null;
  if (raw.max_wpm !== undefined && raw.max_wpm !== null && String(raw.max_wpm).trim() !== '') {
    const str = String(raw.max_wpm).trim();
    if (!/^\d{2,3}$/.test(str)) {
      return { ok: false, error: 'Invalid max_wpm. Supply an integer between 60 and 350.' };
    }
    const n = Number(str);
    if (!Number.isInteger(n) || n < 60 || n > 350) {
      return { ok: false, error: 'max_wpm out of range. Supply an integer between 60 and 350.' };
    }
    maxWpm = n;
  }

  return {
    ok: true,
    query: {
      use_case: rawUseCase,
      platform: rawPlatform,
      tier: rawTier,
      language,
      max_wpm: maxWpm,
    },
  };
}

export function routeVoice(raw = {}) {
  const checked = validateRouteParams(raw);
  if (!checked.ok) return checked;
  const { query } = checked;
  const spec = USE_CASE_ROUTES[query.use_case];
  const isPhonePlatform = ['vapi', 'retell', 'livekit', 'pipecat', 'twilio'].includes(query.platform);
  const model = isPhonePlatform ? 'eleven_flash_v2_5' : spec.model;

  let slugs = [...spec.order];
  if (query.platform === 'twilio' && PHONE_USE_CASES.has(query.use_case)) {
    slugs = [...TWILIO_RELAY_SLUGS, ...slugs.filter((s) => !TWILIO_RELAY_SLUGS.includes(s))];
  } else if (query.tier === '1x' && PHONE_USE_CASES.has(query.use_case)) {
    // Joseph is the pick for phone work on standard 1x credits.
    slugs = ['joseph', ...slugs.filter((s) => s !== 'joseph')];
  }

  const allRest = VOICES.map((v) => v.slug).filter((s) => !slugs.includes(s));
  const ordered = [...slugs, ...allRest].map((s) => VOICE_BY_SLUG.get(s)).filter(Boolean);

  const filtered = ordered.filter((v) => {
    if (PHONE_USE_CASES.has(query.use_case) && ['summer', 'nathan'].includes(v.slug)) return false;
    // Joseph backs up Marcus for support and receptionists. For sales and IVR he is only a pick on Twilio or 1x credits.
    if (v.slug === 'joseph' && !JOSEPH_USE_CASES.has(query.use_case) && !(PHONE_USE_CASES.has(query.use_case) && (query.platform === 'twilio' || query.tier === '1x'))) return false;
    if (query.tier === '1x' && usesExtraCredits(v.slug)) return false;
    if (query.tier === '2x' && !usesExtraCredits(v.slug)) return false;
    if (query.language && !(v.verifiedLanguages ?? ['en']).includes(query.language)) return false;
    if (query.max_wpm !== null && v.measuredWpm > query.max_wpm) return false;
    return true;
  });

  const infinityRetiring = RETIRING_BY_SLUG.get(spec.infinitySlug);
  const officialInfinityFallback = infinityRetiring
    ? {
        name: infinityRetiring.infinity.name,
        voice_id: infinityRetiring.infinity.voiceId,
        share_url: infinityRetiring.infinity.shareUrl,
        accent: infinityRetiring.infinity.accent,
        gender: infinityRetiring.infinity.gender,
        rate_tier: '1x',
        creator_owned: false,
        dec_31_safe: true,
        replaces_default: infinityRetiring.name,
      }
    : null;

  const primaryVoice = filtered[0] ?? null;
  const primary = primaryVoice ? serializeRouteVoice(primaryVoice, model) : null;
  const alternatives = filtered.slice(1, 4).map((v) => serializeRouteVoice(v, model));

  const snippetId = primary?.voice_id ?? officialInfinityFallback?.voice_id ?? 'egdQA558M1sKeWXK6DIf';
  const snippetName = primary?.name ?? officialInfinityFallback?.name ?? 'Marcus';

  return {
    ok: true,
    payload: {
      version: '2.0',
      verified_date: META.lastVerified,
      query,
      primary,
      alternatives,
      official_infinity_fallback: officialInfinityFallback,
      dec_31_safe: true,
      snippet: buildSnippet(query.platform, snippetId, model, snippetName),
      disclosure: META.disclosure,
    },
  };
}
