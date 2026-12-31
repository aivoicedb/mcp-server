import {
  VOICES,
  VOICE_BY_SLUG,
  RETIRING_VOICES,
  LEGACY_PREMADE_VOICES,
  LEGACY_ROUTES,
  legacyPath,
  plainName,
} from './data.mjs';

export function scanTextForDeprecatedVoiceIds(input) {
  const voicePattern = (id) => new RegExp('(?<![A-Za-z0-9_])' + id + '(?![A-Za-z0-9_])', 'g');
  const lines = input.split(/\r?\n/);
  const hits = [];
  let patchedText = input;

  // An ID copied from ElevenLabs' own table can be dead too, so scan for it as well.
  const retiring = RETIRING_VOICES.flatMap((r) => [
    { r, voiceId: r.voiceId, name: r.name, cutoffDate: r.cutoffDate },
    ...(r.infinity.deadTableId ? [{ r, voiceId: r.infinity.deadTableId, name: `${r.name} replacement`, cutoffDate: 'Does not work now. The API returns voice_not_found.' }] : []),
  ]);
  for (const { r, voiceId, name, cutoffDate } of retiring) {
    if (!input.includes(voiceId)) continue;
    const hitLines = [];
    let count = 0;
    lines.forEach((line, idx) => {
      const matches = line.match(voicePattern(voiceId));
      if (matches) {
        hitLines.push(idx + 1);
        count += matches.length;
      }
    });
    if (!count) continue;
    patchedText = patchedText.replace(voicePattern(voiceId), r.infinity.voiceId);
    hits.push({
      voiceId,
      name,
      severity: 'critical_dec31',
      cutoffDate,
      lines: hitLines,
      occurrences: count,
      officialReplacementName: r.infinity.name,
      officialReplacementId: r.infinity.voiceId,
      ...(r.infinity.idNote ? { replacementNote: r.infinity.idNote } : {}),
      replaceGuidePath: `/replace/${r.slug}`,
      upgrades: r.recommendedUpgradeSlugs
        .map((s) => VOICE_BY_SLUG.get(s))
        .filter(Boolean)
        .map((v) => ({
          slug: v.slug,
          shortName: v.shortName,
          voiceId: v.voiceId,
          measuredWpm: v.measuredWpm,
          qualityTier: v.qualityTier,
          primaryUseCase: v.primaryUseCase,
          shareUrl: v.shareUrl,
        })),
    });
  }

  for (const leg of LEGACY_PREMADE_VOICES) {
    if (!input.includes(leg.voiceId)) continue;
    const hitLines = [];
    let count = 0;
    lines.forEach((line, idx) => {
      const matches = line.match(voicePattern(leg.voiceId));
      if (matches) {
        hitLines.push(idx + 1);
        count += matches.length;
      }
    });
    if (!count) continue;
    hits.push({
      voiceId: leg.voiceId,
      name: leg.name,
      severity: 'legacy_premade',
      cutoffDate:
        leg.status === 'default_unlisted'
          ? '2026-12-31 (Default voice, no listed replacement)'
          : `Already removed. The API returns ${leg.routesTo}.`,
      lines: hitLines,
      occurrences: count,
      suggestedAlternativeName: leg.suggestedInfinityName,
      suggestedAlternativeId: leg.suggestedInfinityId,
      suggestedAlternativeUnconfirmed: leg.status === 'default_unlisted',
      replaceGuidePath: legacyPath(plainName(leg.name)) ?? '/legacy-voices',
      upgrades: leg.upgradeSlugs
        .map((s) => VOICE_BY_SLUG.get(s))
        .filter(Boolean)
        .map((v) => ({
          slug: v.slug,
          shortName: v.shortName,
          voiceId: v.voiceId,
          measuredWpm: v.measuredWpm,
          qualityTier: v.qualityTier,
          primaryUseCase: v.primaryUseCase,
          shareUrl: v.shareUrl,
        })),
    });
  }

  for (const r of LEGACY_ROUTES) {
    if (!input.includes(r.voiceId) || LEGACY_PREMADE_VOICES.some((leg) => leg.voiceId === r.voiceId)) continue;
    const hitLines = [];
    let count = 0;
    lines.forEach((line, idx) => {
      const matches = line.match(voicePattern(r.voiceId));
      if (matches) {
        hitLines.push(idx + 1);
        count += matches.length;
      }
    });
    if (!count) continue;
    hits.push({
      voiceId: r.voiceId,
      name: r.name,
      severity: 'legacy_premade',
      cutoffDate: `Already removed. The API returns ${r.routesTo}.`,
      lines: hitLines,
      occurrences: count,
      ...(r.routesToId ? { suggestedAlternativeName: r.routesTo, suggestedAlternativeId: r.routesToId } : {}),
      replaceGuidePath: '/legacy-voices#' + r.name.toLowerCase(),
      upgrades: [],
    });
  }

  return {
    totalMatches: hits.reduce((sum, h) => sum + h.occurrences, 0),
    uniqueDeprecatedIds: hits.length,
    hits,
    patchedText,
  };
}

export function matchVoices(query) {
  const qText = `${query.useCase ?? ''} ${query.tone ?? ''}`.toLowerCase().trim();
  const tokens = [
    ...new Set(
      qText
        .split(/[^a-z0-9]+/)
        .filter((t) => t.length >= 2 && !/^(the|for|best|voice|voices|id|ids|elevenlabs|11labs|what|is|my|an|to|audio)$/.test(t))
    ),
  ];

  const scored = VOICES.map((v, idx) => {
    let score = (VOICES.length - idx) * 0.4;
    if (query.gender && v.gender !== query.gender.toLowerCase()) score -= 60;
    if (query.quality && v.qualityTier !== query.quality) score -= 25;
    if (query.accent && !v.accent.toLowerCase().includes(query.accent.toLowerCase())) score -= 35;
    if (query.minWpm && v.measuredWpm < query.minWpm) score -= 20;
    if (query.maxWpm && v.measuredWpm > query.maxWpm) score -= 20;

    const haystack = [
      v.shortName,
      v.fullName,
      v.primaryUseCase,
      v.headline,
      v.editorialSummary,
      v.accent,
      ...v.styleTags,
      ...v.categories,
      ...v.bestFor,
    ]
      .join(' ')
      .toLowerCase();

    for (const tok of tokens) {
      if (v.categories.some((c) => c.includes(tok) || tok.includes(c))) score += 28;
      if (v.styleTags.some((s) => s.includes(tok) || tok.includes(s))) score += 22;
      if (haystack.includes(tok)) score += 12;
    }

    // Specific high-intent aliases
    if (/\bstory\s?time\b/.test(qText) && /\bstorytime\b/i.test(v.primaryUseCase)) score += 40;
    if (/\b(short|shorts|tiktok|reel|reels|viral|hook)\b/.test(qText)) {
      if (v.slug === 'tim-hook') score += 45;
      if (v.slug === 'marcus' || v.slug === 'miles') score += 25;
    }
    // Marcus is the first support, receptionist, assistant and IVR pick, with Joseph as the backup for support work.
    // Tim Hook leads sales, outbound and onboarding calls. Joseph leads for Twilio, whose Conversation Relay carries
    // him but not Tim, Marcus or Colby, and for briefs that ask for free plan or 1x credit voices.
    const phone = /\b(vapi|retell|twilio|livekit|pipecat|support|service|customers?|receptionists?|helpdesk|help desk|help cent(?:er|re)s?|callcenter|call center|agents?|assistants?|chatbots?|bots?|phone|ivr|calls?|callers?|complaints?|sales|outbound|inbound|onboarding|hotline|front desk|cold call\w*|lead gen\w*|telemarket\w*|de-?escalat\w*|(?:upset|angry|frustrated) (?:users?|clients?|people)|ghl)\b/.test(qText);
    const ivr = /\b(ivr|phone menus?|phone trees?)\b/.test(qText);
    const calm = ivr || /\b(calm|soothing|gentle|patient|steady|serious|upset|angry|frustrated|complaints?|sensitive|de-?escalat\w*|crisis|emergency|hospice|funeral)\b/.test(qText);
    const twilio = /\b(twilio|conversation\s?relay)\b/.test(qText);
    const standardRate = /\b(free (?:(?:elevenlabs|11labs) )?(?:tier|plan|users?|accounts?)|1x|(?:no|without) custom rates?|standard (?:rate|credits?))\b/.test(qText);
    const southern = /\bsouthern\b/.test(qText);
    const supportDesk = /\b(support|service|receptionists?|front desk|help ?desk|help cent(?:er|re)s?|call ?center)\b/.test(qText);
    const timLeads = !supportDesk && /\b(sales|demos?|outbound|onboarding|cold call\w*|lead gen\w*|telemarket\w*)\b/.test(qText);
    const quirky = /\b(quirky|nerdy?|cartoon|funny|comedy)\b/.test(qText);
    const demo = /\b(demos?|commercials?|promos?|ads?|adverts?|launch)\b/.test(qText);
    const energy = /\b(energetic|energy|excited|enthusiastic|lively|cheerful)\b/.test(qText);
    const lively = !calm && !southern && !quirky && !/\b(sleep|bedtime|asmr|whisper|meditation|legal|compliance|dark|crime|mystery|thriller|horror|noir|somber|country|western|heritage|fantasy|epic|lore|documentar(?:y|ies)|audiobooks?)\b/.test(qText);
    if (standardRate && ['tim-hook', 'marcus', 'nathan', 'colby'].includes(v.slug)) score -= 400;
    if (standardRate && v.slug === 'joseph') score += phone ? 200 : 30;
    if (twilio) {
      if (v.slug === 'joseph') score += 260;
      if (['logan', 'wesley', 'miles', 'don'].includes(v.slug)) score += 160;
    } else if (phone && !standardRate) {
      if (v.slug === 'joseph') score += /\bjoseph\b/.test(qText) ? 600 : ivr || timLeads ? -400 : southern ? 60 : 210;
      if (v.slug === 'marcus') score += southern || timLeads ? 200 : 340;
      if (v.slug === 'colby') score += southern ? (calm ? 320 : 220) : timLeads && !calm ? 70 : 150;
      if (v.slug === 'logan') score += 24;
      if (v.slug === 'tim-hook') score += !lively ? 0 : timLeads ? 290 : 40;
    } else if (lively && (demo || energy)) {
      if (v.slug === 'tim-hook') score += 100;
    }
    if (phone && v.slug === 'summer' && !/\b(asmr|whisper|sleep|meditation)\b/.test(qText)) score -= 250;
    if (calm && v.slug === 'tim-hook' && !/\btim\b/.test(qText)) score -= 400;
    if (lively && !standardRate && /\bb2b\b/.test(qText)) {
      if (v.slug === 'tim-hook') score += 100;
      if (v.slug === 'marcus') score += 50;
    }
    if (demo && quirky && v.slug === 'nathan') score += 90;
    if (/\b(pdfs?|documents?|docs|articles?|rss|newsletters?|briefings?|courses?|e-?learning|training|blogs?)\b/.test(qText)) {
      if (v.slug === 'marcus') score += 60;
      if (v.slug === 'colby') score += 40;
    }
    if (/\b(podcasts?|audiobooks?|epub|ebooks?)\b/.test(qText) && !/\b(dark|crime|mystery|thriller|horror|noir|fantasy|sleep|asmr)\b/.test(qText)) {
      if (v.slug === 'colby') score += 90;
      if (v.slug === 'jake') score += 70;
      if (v.slug === 'logan') score += 50;
    }
    if (/\b(documentar(y|ies)|history|memoirs?|biograph(y|ies))\b/.test(qText) && !/\b(dark|crime|mystery|thriller|horror|noir|fantasy|sleep|asmr)\b/.test(qText)) {
      if (v.slug === 'colby') score += 65;
      if (v.slug === 'seth') score += 85;
      if (v.slug === 'don') score += 30;
    }
    if (/\b(movies?|films?|trailers?|sci-?fi|action|heroic|protagonist|cinematic)\b/.test(qText)) {
      if (v.slug === 'aries') score += 68;
      if (v.slug === 'jake') score += 48;
    }
    if (/\b(explainer|news|tech|saas|commercial|faceless)\b/.test(qText) ||
        (tokens.includes('youtube') && !/\bshorts?\b/.test(qText))) {
      if (v.slug === 'marcus') score += 42;
      if (v.slug === 'tim-hook' || v.slug === 'seth' || v.slug === 'don') score += 24;
    }
    if (/\b(nerd|nerdy|quirky|cartoon|anime|sidekick|comedy|funny|animation|npcs?|meme|game|gaming)\b/.test(qText)) {
      if (v.slug === 'nathan') score += 48;
      if (v.slug === 'nolan') score += 32;
      if (v.slug === 'revenant') score += 18;
    }
    if (/\b(southern|country|western|texas|americana|heritage|mentor|wise|bill|roger)\b/.test(qText)) {
      if (v.slug === 'colby') score += 50;
      if (v.slug === 'wesley') score += 32;
    }
    if (/\b(dark|crime|true|mystery|thriller|horror|creepypasta|noir|brian|deep)\b/.test(qText)) {
      if (v.slug === 'dean') score += 52;
      if (v.slug === 'jake') score += 46;
      if (v.slug === 'colby' || v.slug === 'revenant') score += 20;
    }
    if (/\b(asmr|whisper|sleep|meditation|female|bedtime)\b/.test(qText) || (/\bcalm\b/.test(qText) && !phone)) {
      if (v.slug === 'summer') score += 55;
    }

    return { voice: v, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const limit = Math.min(Math.max(query.limit ?? 5, 1), VOICES.length);
  return scored.slice(0, limit).map((s) => s.voice);
}
