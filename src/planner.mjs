import { META, VOICE_BY_SLUG, VOICE_BY_ID, RETIRING_BY_ID, LEGACY_PREMADE_VOICES } from './data.mjs';
import { matchVoices } from './scanner.mjs';

export const plannerName = 'plan_voice_integration';
export const plannerDescription =
  'Plan a voice configuration or local migration offline. Choose exactly one public source_id, catalog voice_slug, or generic use_case. Supports Vapi and n8n guarded JSON patches; Retell returns workspace lookup steps. Performs no network requests, synthesis, or live changes.';

export const planInput = {
  type: 'object',
  additionalProperties: false,
  required: ['platform'],
  properties: {
    platform: { type: 'string', enum: ['vapi', 'retell', 'n8n'] },
    source_id: {
      type: 'string',
      minLength: 1,
      maxLength: 80,
      description: 'Exact public ID to check. Aliases are never automatically resolved.',
    },
    voice_slug: {
      type: 'string',
      pattern: '^[a-z0-9-]{1,64}$',
      description: 'Chosen catalog slug, for example joseph.',
    },
    use_case: {
      type: 'string',
      minLength: 1,
      maxLength: 160,
      description: 'Generic casting brief, for example calm customer support.',
    },
    fallback_index: {
      type: 'integer',
      minimum: 0,
      maximum: 9999,
      description: 'Zero-based Vapi or Retell fallback position. Omit for primary.',
    },
    node_index: {
      type: 'integer',
      minimum: 0,
      maximum: 9999,
      description: 'Zero-based n8n HTTP Request node index for URL patches.',
    },
  },
};

const notices = {
  disclosure: META.disclosure,
  mapping_source: META.officialDefaultsSource,
  mapping_checked: META.mappingChecked,
  catalog_last_verified: META.lastVerified,
  api_access:
    'Voice Library API use requires a paid ElevenLabs plan. Confirm access, model, and voice in the target workspace. No synthesis or live availability check was performed.',
  application:
    'Review locally before use. Preserve explicit voice choices. Apply patches only to a copy of the matching individual export, never as a provider API request.',
  auditor: META.url + '/tools/agency-audit',
};

function creator(v, selected = false) {
  return {
    kind: selected ? 'selected_voice' : 'creator_option',
    name: v.shortName,
    voice_id: v.voiceId,
    slug: v.slug,
    share_url: v.shareUrl,
    page_url: META.url + '/voices/' + v.slug,
    measured_wpm: v.measuredWpm,
    best_for: v.bestFor[0],
    skip_for: v.skipFor[0],
    ...(v.creditNote ? { credit_note: v.creditNote } : {}),
  };
}

function isValidIndex(value) {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 9999;
}

function guarded(path, before, after) {
  return [
    { op: 'test', path, value: before },
    { op: 'replace', path, value: after },
  ];
}

function configure(choice, args, old) {
  const id = choice.voice_id;
  const i = args.fallback_index;
  if (args.platform === 'retell') {
    return {
      ...choice,
      config: null,
      patch: null,
      workspace_lookup: {
        provider_voice_id: id,
        target: isValidIndex(i) ? '/fallback_voice_ids/' + i : '/voice_id',
        instructions:
          'Find the provider voice in Retell, verify access, then use the Retell voice_id returned after import. Do not prefix or paste the upstream ID.',
        docs: 'https://docs.retellai.com/api-references/add-voice',
      },
    };
  }
  if (args.platform === 'n8n') {
    const url = 'https://api.elevenlabs.io/v1/text-to-speech/';
    const node = args.node_index;
    return {
      ...choice,
      config: { method: 'POST', url: url + id },
      patch: old && isValidIndex(node) ? guarded('/nodes/' + node + '/parameters/url', url + old, url + id) : null,
      instructions:
        'HTTP Request parameters only. Keep authentication and body local. Only exact TTS URLs can be patched. Supply node_index to target a node.',
    };
  }
  const path = isValidIndex(i) ? '/voice/fallbackPlan/voices/' + i : '/voice';
  const voice = { provider: '11labs', model: 'eleven_flash_v2_5', voiceId: id };
  return {
    ...choice,
    config: isValidIndex(i) ? voice : { voice },
    target: path,
    patch: old ? [{ op: 'test', path: path + '/provider', value: '11labs' }, ...guarded(path + '/voiceId', old, id)] : null,
    instructions:
      'Merge the voice fields locally. A fallback configuration is one array entry. Keep existing settings and the rest of the fallback list.',
  };
}

export function planVoice(input) {
  const invalid = {
    error: 'Provide platform and exactly one of source_id, voice_slug, or use_case. Use platform-specific nonnegative integer indexes only.',
  };
  if (!input || typeof input !== 'object' || Array.isArray(input)) return invalid;
  const args = input;
  const { platform, source_id: source, voice_slug: slug, use_case: brief } = args;
  if (
    Object.keys(args).some((k) => !Object.hasOwn(planInput.properties, k)) ||
    (platform !== 'vapi' && platform !== 'retell' && platform !== 'n8n') ||
    [source, slug, brief].filter((v) => v !== undefined).length !== 1 ||
    ('node_index' in args && (platform !== 'n8n' || !isValidIndex(args.node_index))) ||
    ('fallback_index' in args && (platform === 'n8n' || !isValidIndex(args.fallback_index)))
  ) {
    return invalid;
  }

  const respond = (status, choices, old) => ({
    ...notices,
    platform,
    status,
    candidates: choices.map((c) => configure(c, args, old)),
  });

  if (typeof source === 'string' && source.trim() && source.length <= 80) {
    const retiring = RETIRING_BY_ID.get(source);
    if (retiring) {
      const first = retiring.infinity;
      const choices = [{ kind: first.deadTableId ? 'library_replacement' : 'official_replacement', name: first.name, voice_id: first.voiceId, share_url: first.shareUrl }];
      for (const s of retiring.recommendedUpgradeSlugs) {
        const v = VOICE_BY_SLUG.get(s);
        if (v) choices.push(creator(v));
      }
      return {
        ...(source === first.deadTableId
          ? respond('broken_replacement_id', choices, source)
          : { ...respond('retiring_default', choices, source), cutoff_date: retiring.cutoffDate }),
        ...(first.idNote ? { id_note: first.idNote } : {}),
        source_id: source,
        guide: META.url + '/replace/' + retiring.slug,
        fit_note: retiring.honestFitNote,
      };
    }
    const existing = VOICE_BY_ID.get(source);
    if (existing) return respond('preserve_selection', [creator(existing, true)]);
    return respond(LEGACY_PREMADE_VOICES.some((v) => v.voiceId === source) ? 'legacy_manual_review' : 'unresolved_manual_review', []);
  }

  if (typeof slug === 'string' && /^[a-z0-9-]{1,64}$/.test(slug)) {
    const voice = VOICE_BY_SLUG.get(slug);
    return voice ? respond('selected_voice', [creator(voice, true)]) : respond('unresolved_manual_review', []);
  }

  if (typeof brief === 'string' && brief.trim() && [...brief].length <= 160) {
    const choices = matchVoices({ useCase: brief, limit: 3 }).map((v) => creator(v));
    return respond('audition_options', choices);
  }

  return invalid;
}
