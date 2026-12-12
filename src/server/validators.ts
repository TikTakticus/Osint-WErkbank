import { GoogleGenAI } from '@google/genai';

export const GEMINI_TEXT_MODEL = 'gemini-4-hydrogen';
export const DEFAULT_AI_TIMEOUT_MS = 15_000;

export type JsonTextGenerator = (prompt: string) => Promise<string | undefined>;

const KNOWN_PLACEHOLDER_KEYS = new Set([
  'MY_GEMINI_API_KEY',
  'DEIN_GEMINI_API_KEY',
  'YOUR_GEMINI_API_KEY',
  'REPLACE_WITH_YOUR_API_KEY',
]);

/**
 * Returns true if the configured API key is missing or an unreplaced template/runtime placeholder.
 */
export function isPlaceholderApiKey(rawKey: string | undefined): boolean {
  const key = rawKey?.trim();
  if (!key) return true;
  if (KNOWN_PLACEHOLDER_KEYS.has(key.toUpperCase())) return true;
  if (/^__[A-Z0-9_]+__$/.test(key)) return true;
  return false;
}

export type AiFailureReason = 'AUTH_ERROR' | 'QUOTA_ERROR' | 'TIMEOUT' | 'SCHEMA_ERROR' | 'UPSTREAM_ERROR';

export function classifyAiError(err: unknown): AiFailureReason {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (msg === 'AI_TIMEOUT') return 'TIMEOUT';
  if (msg.startsWith('INVALID_')) return 'SCHEMA_ERROR';
  if (/401|403|UNAUTHENTICATED|PERMISSION_DENIED|API_KEY_INVALID|ACCESS_TOKEN_TYPE_UNSUPPORTED|API key not valid/i.test(msg)) {
    return 'AUTH_ERROR';
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(msg)) {
    return 'QUOTA_ERROR';
  }
  return 'UPSTREAM_ERROR';
}

export function sanitizeText(value: unknown, fallback: string, maxLen = 160): string {
  if (typeof value !== 'string') return fallback;
  const cleaned = value.replace(/[\r\n\t]+/g, ' ').replace(/["\\`]/g, '').trim();
  return cleaned.length > 0 ? cleaned.slice(0, maxLen) : fallback;
}

export function getBodyObject(body: unknown): Record<string, unknown> {
  return body && typeof body === 'object' && !Array.isArray(body)
    ? (body as Record<string, unknown>)
    : {};
}

export function isStringArray(val: unknown): val is string[] {
  return Array.isArray(val) && val.every((item) => typeof item === 'string');
}

const VALID_RELIABILITY = new Set(['A', 'B', 'C', 'D', 'E', 'F']);
const VALID_CREDIBILITY = new Set(['1', '2', '3', '4', '5', '6']);
const VALID_CONFIDENCE = new Set(['Niedrig', 'Mittel', 'Hoch']);

export function isValidAdmiralty(val: unknown): boolean {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.reliability === 'string' &&
    VALID_RELIABILITY.has(obj.reliability) &&
    typeof obj.credibility === 'string' &&
    VALID_CREDIBILITY.has(obj.credibility) &&
    typeof obj.code === 'string' &&
    obj.code === `${obj.reliability}${obj.credibility}` &&
    typeof obj.rationale === 'string' &&
    obj.rationale.trim().length > 0
  );
}

export function isValidIcd203(val: unknown): boolean {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.confidence === 'string' &&
    VALID_CONFIDENCE.has(obj.confidence) &&
    typeof obj.probabilityBand === 'string' &&
    obj.probabilityBand.trim().length > 0 &&
    typeof obj.basis === 'string' &&
    obj.basis.trim().length > 0
  );
}

export function isValidAch(val: unknown): boolean {
  if (!val || typeof val !== 'object' || Array.isArray(val)) return false;
  const obj = val as Record<string, unknown>;
  return (
    typeof obj.primaryHypothesis === 'string' &&
    obj.primaryHypothesis.trim().length > 0 &&
    isStringArray(obj.alternativeHypotheses) &&
    obj.alternativeHypotheses.length >= 1 &&
    isStringArray(obj.disconfirmingEvidence) &&
    obj.disconfirmingEvidence.length >= 1 &&
    isStringArray(obj.intelligenceGaps) &&
    obj.intelligenceGaps.length >= 1
  );
}

export function isValidSitrep(d: Record<string, unknown>): boolean {
  const agencies = d.intelligenceAgenciesAssessment;
  return (
    typeof d.summary === 'string' &&
    d.summary.trim().length > 0 &&
    isStringArray(d.geopoliticalDevelopments) &&
    isStringArray(d.criticalInfrastructureRisks) &&
    isStringArray(d.recommendedCountermeasures) &&
    typeof agencies === 'object' &&
    agencies !== null &&
    !Array.isArray(agencies) &&
    isValidAdmiralty(d.admiralty) &&
    isValidIcd203(d.icd203) &&
    isValidAch(d.ach)
  );
}

export function isValidSentiment(d: Record<string, unknown>): boolean {
  const trends = d.extremismTrends;
  return (
    typeof d.overallSentimentScore === 'number' &&
    Number.isFinite(d.overallSentimentScore) &&
    typeof d.tensionsIndex === 'number' &&
    Number.isFinite(d.tensionsIndex) &&
    typeof d.publicMoodSummary === 'string' &&
    d.publicMoodSummary.trim().length > 0 &&
    Array.isArray(d.dominantNarratives) &&
    Array.isArray(d.disinformationCampaigns) &&
    isStringArray(d.trendingHashtags) &&
    typeof trends === 'object' &&
    trends !== null &&
    !Array.isArray(trends) &&
    isValidAdmiralty(d.admiralty) &&
    isValidIcd203(d.icd203) &&
    isValidAch(d.ach)
  );
}

export function isValidLocationDossier(d: Record<string, unknown>): boolean {
  return (
    typeof d.locationName === 'string' &&
    d.locationName.trim().length > 0 &&
    typeof d.coordinates === 'string' &&
    typeof d.strategicSignificance === 'string' &&
    d.strategicSignificance.trim().length > 0 &&
    typeof d.threatScore === 'number' &&
    Number.isFinite(d.threatScore) &&
    Array.isArray(d.intelligencePresence) &&
    Array.isArray(d.criticalInfrastructure) &&
    isStringArray(d.historicalIntelligenceEvents) &&
    isValidAdmiralty(d.admiralty) &&
    isValidIcd203(d.icd203) &&
    isValidAch(d.ach)
  );
}

export function createGeminiJsonGenerator(aiClient: GoogleGenAI): JsonTextGenerator {
  return async (prompt: string) => {
    const response = await aiClient.models.generateContent({
      model: GEMINI_TEXT_MODEL,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
      },
    });
    return response.text;
  };
}

/**
 * Executes a JSON-producing async generator with a hard timeout and strict root object validation.
 */
export async function generateJsonWithTimeout(
  generator: JsonTextGenerator,
  prompt: string,
  timeoutMs = DEFAULT_AI_TIMEOUT_MS
): Promise<Record<string, unknown>> {
  let timerId: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timerId = setTimeout(() => reject(new Error('AI_TIMEOUT')), timeoutMs);
  });

  try {
    const rawText = await Promise.race([generator(prompt), timeoutPromise]);
    const responseText = (rawText ?? '{}').trim();
    const parsed: unknown = JSON.parse(responseText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('INVALID_JSON_ROOT');
    }
    return parsed as Record<string, unknown>;
  } finally {
    if (timerId !== undefined) clearTimeout(timerId);
  }
}
