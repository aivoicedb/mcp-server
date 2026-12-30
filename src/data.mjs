import fs from 'node:fs';

const catalogUrl = new URL('../data/catalog.json', import.meta.url);
const catalog = JSON.parse(fs.readFileSync(catalogUrl, 'utf8'));

export const META = catalog.meta;
export const VOICES = catalog.voices;
export const RETIRING_VOICES = catalog.retiringVoices;
export const LEGACY_PREMADE_VOICES = catalog.legacyPremadeVoices;
export const LEGACY_ROUTES = catalog.legacyRoutes;
export const LEGACY_PAGE_SLUGS = new Set(catalog.legacyPageSlugs);

export const VOICE_BY_SLUG = new Map(VOICES.map((v) => [v.slug, v]));
export const VOICE_BY_ID = new Map(VOICES.map((v) => [v.voiceId, v]));
export const RETIRING_BY_SLUG = new Map(RETIRING_VOICES.map((v) => [v.slug, v]));
export const RETIRING_BY_ID = new Map(RETIRING_VOICES.flatMap((v) =>
  [v.voiceId, v.infinity.deadTableId].filter(Boolean).map((id) => [id, v])));
export const LEGACY_ROUTE_BY_ID = new Map(LEGACY_ROUTES.map((v) => [v.voiceId, v]));

const SPECIAL_LEGACY_PATHS = {
  Adam: '/guides/legacy-adam-voice-replacement',
  Rachel: '/guides/legacy-rachel-voice-replacement',
  Bella: '/guides/legacy-bella-voice-replacement',
};

export function plainName(name) {
  return name.split(' (')[0];
}

export function legacyPath(name) {
  if (Object.hasOwn(SPECIAL_LEGACY_PATHS, name)) return SPECIAL_LEGACY_PATHS[name];
  const lower = name.toLowerCase();
  return LEGACY_PAGE_SLUGS.has(lower) ? `/legacy-voices/${lower}` : null;
}
