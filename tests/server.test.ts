import { describe, it, expect, afterEach } from 'bun:test';
import http from 'http';
import type { AddressInfo } from 'net';
import { createApp, getDefaultAiGenerator, type CreateAppOptions } from '../server';
import {
  classifyAiError,
  generateJsonWithTimeout,
  isPlaceholderApiKey,
  isValidLocationDossier,
  isValidSentiment,
  isValidSitrep,
} from '../src/server/validators';
import { createRateLimiter } from '../src/server/rateLimiter';
import { validateScienceUrl } from '../src/server/scienceProxy';

const VALID_ADMIRALTY = {
  reliability: 'B',
  credibility: '2',
  code: 'B2',
  rationale: 'Bestätigte offene Quelle.',
};

const VALID_ICD203 = {
  confidence: 'Mittel',
  probabilityBand: 'Wahrscheinlich (55–80 %)',
  basis: 'Mehrere unabhängige offene Indikatoren.',
};

const VALID_ACH = {
  primaryHypothesis: 'Haupthypothese H1',
  alternativeHypotheses: ['Alternativhypothese H2'],
  disconfirmingEvidence: ['Unsicherheit U1'],
  intelligenceGaps: ['Informationslücke G1'],
};

let activeServer: http.Server | null = null;

async function startTestServer(options: CreateAppOptions = {}): Promise<{ baseUrl: string; server: http.Server }> {
  const { app } = createApp(options);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });
  activeServer = server;
  const addr = server.address() as AddressInfo;
  return { baseUrl: `http://127.0.0.1:${addr.port}`, server };
}

afterEach(async () => {
  if (activeServer) {
    const srv = activeServer;
    activeServer = null;
    await new Promise<void>((resolve) => srv.close(() => resolve()));
  }
});

describe('Runtime Type Guards (STANAG 2511 / ICD-203 / ACH)', () => {
  it('validates complete SITREP payloads and rejects incomplete or tampered ones', () => {
    const validSitrep = {
      summary: 'Lagebericht Zusammenfassung',
      geopoliticalDevelopments: ['Entwicklung 1'],
      criticalInfrastructureRisks: ['Risiko 1'],
      recommendedCountermeasures: ['Maßnahme 1'],
      intelligenceAgenciesAssessment: { BND: 'ok', BfV: 'ok', MAD: 'ok', BKA_Polizei: 'ok' },
      admiralty: VALID_ADMIRALTY,
      icd203: VALID_ICD203,
      ach: VALID_ACH,
    };
    expect(isValidSitrep(validSitrep)).toBe(true);

    // Missing ACH
    const { ach: _removedAch, ...missingAch } = validSitrep;
    expect(isValidSitrep(missingAch)).toBe(false);

    // Tampered Admiralty code mismatch (reliability B, credibility 2, code A1)
    expect(
      isValidSitrep({
        ...validSitrep,
        admiralty: { ...VALID_ADMIRALTY, code: 'A1' },
      })
    ).toBe(false);

    // Non-string array injection
    expect(
      isValidSitrep({
        ...validSitrep,
        geopoliticalDevelopments: [123, { evil: true }],
      })
    ).toBe(false);
  });

  it('validates Sentiment payloads against valid, missing, and NaN inputs', () => {
    const validSentiment = {
      overallSentimentScore: 52,
      tensionsIndex: 60,
      publicMoodSummary: 'Ausgewogene Debatte.',
      dominantNarratives: [],
      disinformationCampaigns: [],
      trendingHashtags: ['#KRITIS'],
      extremismTrends: { rechtsextremismus: 'ok' },
      admiralty: VALID_ADMIRALTY,
      icd203: VALID_ICD203,
      ach: VALID_ACH,
    };
    expect(isValidSentiment(validSentiment)).toBe(true);
    expect(isValidSentiment({ ...validSentiment, overallSentimentScore: Number.NaN })).toBe(false);
    expect(isValidSentiment({ ...validSentiment, icd203: { confidence: 'INVALID', probabilityBand: 'x', basis: 'y' } })).toBe(false);
  });

  it('validates Location Dossier payloads strictly', () => {
    const validLocation = {
      locationName: 'München',
      coordinates: '48.1351° N, 11.5820° E',
      strategicSignificance: 'Wirtschafts- und Technologieknoten.',
      threatScore: 45,
      intelligencePresence: [],
      criticalInfrastructure: [],
      historicalIntelligenceEvents: ['Ereignis 1'],
      admiralty: VALID_ADMIRALTY,
      icd203: VALID_ICD203,
      ach: VALID_ACH,
    };
    expect(isValidLocationDossier(validLocation)).toBe(true);
    expect(isValidLocationDossier({ ...validLocation, threatScore: 'HIGH' })).toBe(false);
    expect(isValidLocationDossier({ ...validLocation, ach: { ...VALID_ACH, alternativeHypotheses: [] } })).toBe(false);
  });
});

describe('generateJsonWithTimeout & Fallback Behavior', () => {
  it('aborts delayed AI promises on timeout and rejects cleanly', async () => {
    const slowGenerator = () =>
      new Promise<string>((resolve) => {
        setTimeout(() => resolve('{"summary":"late"}'), 250);
      });

    await expect(generateJsonWithTimeout(slowGenerator, 'test prompt', 30)).rejects.toThrow('AI_TIMEOUT');
  });

  it('rejects non-object JSON roots (arrays/primitives)', async () => {
    await expect(generateJsonWithTimeout(async () => '["array"]', 'test', 500)).rejects.toThrow('INVALID_JSON_ROOT');
    await expect(generateJsonWithTimeout(async () => 'null', 'test', 500)).rejects.toThrow('INVALID_JSON_ROOT');
  });

  it('falls back cleanly to [LOKALE SIMULATION / DEMO] when AI times out on /api/intel/sitrep', async () => {
    const { baseUrl } = await startTestServer({
      aiGenerator: () =>
        new Promise<string>((resolve) => {
          setTimeout(() => resolve('{"summary":"too late"}'), 200);
        }),
      aiTimeoutMs: 25,
    });

    const res = await fetch(`${baseUrl}/api/intel/sitrep`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ region: 'Hamburg', topic: 'Hafenlogistik' }),
    });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { success: boolean; source: string; data: Record<string, unknown> };
    expect(json.success).toBe(true);
    expect(json.source).toBe('LOCAL_INTELLIGENCE_VAULT');
    expect(json.data.provenance).toBe('LOKALE SIMULATION / DEMO');
    expect(isValidSitrep(json.data)).toBe(true);
  });

  it('detects placeholder API keys, triggers clean fallback without external calls, and allows formally valid keys', async () => {
    expect(isPlaceholderApiKey(undefined)).toBe(true);
    expect(isPlaceholderApiKey('')).toBe(true);
    expect(isPlaceholderApiKey('MY_GEMINI_API_KEY')).toBe(true);
    expect(isPlaceholderApiKey('DEIN_GEMINI_API_KEY')).toBe(true);
    expect(isPlaceholderApiKey('__AI_STUDIO_GEMINI_API_KEY_PLACEHOLDER__')).toBe(true);
    expect(isPlaceholderApiKey('DEMO-VALID-KEY-FORMAT-1234567890')).toBe(false);

    // Direct generator factory checks: placeholders return null (no external client created), valid key returns generator
    expect(getDefaultAiGenerator('')).toBeNull();
    expect(getDefaultAiGenerator('MY_GEMINI_API_KEY')).toBeNull();
    expect(getDefaultAiGenerator('__AI_STUDIO_PLACEHOLDER_KEY__')).toBeNull();
    expect(typeof getDefaultAiGenerator('DEMO-VALID-KEY-FORMAT-1234567890')).toBe('function');

    // End-to-end HTTP fallback verification with placeholder GEMINI_API_KEY (0 external network calls)
    const prevKey = process.env.GEMINI_API_KEY;
    process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
    try {
      const { baseUrl } = await startTestServer();
      const res = await fetch(`${baseUrl}/api/intel/sitrep`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ region: 'Berlin', topic: 'KRITIS' }),
      });
      expect(res.status).toBe(200);
      const json = (await res.json()) as { success: boolean; source: string; data: Record<string, unknown> };
      expect(json.success).toBe(true);
      expect(json.source).toBe('LOCAL_INTELLIGENCE_VAULT');
      expect(json.data.provenance).toBe('LOKALE SIMULATION / DEMO');
    } finally {
      if (prevKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = prevKey;
      }
    }

    expect(classifyAiError(new Error('AI_TIMEOUT'))).toBe('TIMEOUT');
    expect(classifyAiError(new Error('INVALID_SITREP_SCHEMA'))).toBe('SCHEMA_ERROR');
    expect(classifyAiError(new Error('{"error":{"code":401,"status":"UNAUTHENTICATED"}}'))).toBe('AUTH_ERROR');
    expect(classifyAiError(new Error('429 RESOURCE_EXHAUSTED'))).toBe('QUOTA_ERROR');
  });
});

describe('HTTP Security Handlers & Hardened Rate Limiter', () => {
  it('returns JSON 400 on malformed JSON, 413 on >16KB body, JSON 404 on unknown API, and omits x-powered-by', async () => {
    const { baseUrl } = await startTestServer({ aiGenerator: null });

    // Malformed JSON -> 400 JSON & no x-powered-by
    const badJsonRes = await fetch(`${baseUrl}/api/intel/sitrep`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{broken-json',
    });
    expect(badJsonRes.status).toBe(400);
    expect(badJsonRes.headers.get('x-powered-by')).toBeNull();
    expect(badJsonRes.headers.get('content-type')).toContain('application/json');
    const badJsonBody = (await badJsonRes.json()) as { success: boolean };
    expect(badJsonBody.success).toBe(false);

    // Oversized > 16KB -> 413 JSON
    const largeRes = await fetch(`${baseUrl}/api/intel/sitrep`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ region: 'A'.repeat(20_000) }),
    });
    expect(largeRes.status).toBe(413);
    const largeBody = (await largeRes.json()) as { success: boolean };
    expect(largeBody.success).toBe(false);

    // Unknown API route -> 404 JSON
    const notFoundRes = await fetch(`${baseUrl}/api/unknown-endpoint`);
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.headers.get('content-type')).toContain('application/json');
    const notFoundBody = (await notFoundRes.json()) as { success: boolean };
    expect(notFoundBody.success).toBe(false);
  });

  it('allows exactly 30 requests per window and returns HTTP 429 with Retry-After on the 31st request', async () => {
    const { baseUrl } = await startTestServer({
      aiGenerator: null,
      rateLimitMax: 30,
      rateLimitWindowMs: 60_000,
    });

    for (let i = 1; i <= 30; i += 1) {
      const res = await fetch(`${baseUrl}/api/intel/sitrep`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ region: 'Test' }),
      });
      expect(res.status).toBe(200);
    }

    const blocked = await fetch(`${baseUrl}/api/intel/sitrep`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ region: 'Test' }),
    });
    expect(blocked.status).toBe(429);
    const retryAfter = Number(blocked.headers.get('retry-after'));
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(60);
    const body = (await blocked.json()) as { success: boolean; retryAfterSeconds: number };
    expect(body.success).toBe(false);
    expect(body.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it('bounds rate-limiter map size against memory flooding', () => {
    const limiter = createRateLimiter({ maxEntries: 5, maxRequests: 10, windowMs: 60_000 });
    const mockRes = {
      setHeader: () => {},
      status: () => ({ json: () => {} }),
    } as unknown as Parameters<typeof limiter.middleware>[1];

    for (let i = 0; i < 20; i += 1) {
      const mockReq = { ip: `203.0.113.${i}` } as unknown as Parameters<typeof limiter.middleware>[0];
      limiter.middleware(mockReq, mockRes, () => {});
    }

    expect(limiter.getTrackedCount()).toBeLessThanOrEqual(5);
  });
});

describe('Science Proxy SSRF Allowlist & Endpoints', () => {
  it('blocks localhost, private IPs, metadata endpoints, non-HTTPS, credentials, and arbitrary domains', () => {
    const blockedUrls = [
      'http://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson',
      'https://127.0.0.1/admin',
      'https://localhost:3000/api/intel/sitrep',
      'https://169.254.169.254/latest/meta-data/',
      'https://10.0.0.1/internal',
      'https://192.168.1.1/router',
      'https://[::1]/secret',
      'https://evil.example.com/data',
      'https://user:pass@api.open-meteo.com/v1/forecast',
      'https://api.open-meteo.com:8443/v1/forecast',
      'file:///etc/passwd',
    ];

    for (const url of blockedUrls) {
      expect(() => validateScienceUrl(url)).toThrow(/SSRF_BLOCKED/);
    }
  });

  it('permits strictly allowlisted HTTPS scientific domains', () => {
    const allowedUrls = [
      'https://nominatim.openstreetmap.org/search?q=Berlin&format=json',
      'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson',
      'https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=10',
      'https://api.open-meteo.com/v1/forecast?latitude=52.52&longitude=13.405',
    ];

    for (const url of allowedUrls) {
      const parsed = validateScienceUrl(url);
      expect(parsed.protocol).toBe('https:');
    }
  });

  it('serves cached science endpoints and rejects invalid coordinates on /api/science/weather', async () => {
    let fetchCalls = 0;
    const mockFetcher = async (url: string): Promise<Response> => {
      fetchCalls += 1;
      if (url.includes('nominatim.openstreetmap.org')) {
        return new Response(
          JSON.stringify([
            {
              lat: '48.137154',
              lon: '11.576124',
              display_name: 'München, Bayern, Deutschland',
              boundingbox: ['48.06', '48.25', '11.36', '11.72'],
              address: { country: 'Deutschland', country_code: 'de' },
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      if (url.includes('api.open-meteo.com')) {
        return new Response(
          JSON.stringify({
            elevation: 519,
            current: {
              time: '2026-12-12T04:00',
              temperature_2m: 4.2,
              relative_humidity_2m: 81,
              surface_pressure: 1018,
              wind_speed_10m: 11.5,
              weather_code: 2,
            },
            hourly: {
              time: ['2026-12-12T04:00', '2026-12-12T05:00'],
              temperature_2m: [4.2, 4.5],
              precipitation_probability: [10, 15],
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        );
      }
      return new Response('{}', { status: 404 });
    };

    const { baseUrl } = await startTestServer({ aiGenerator: null, scienceFetcher: mockFetcher });

    // Invalid coordinates -> 400
    const invalidWeather = await fetch(`${baseUrl}/api/science/weather?lat=120&lng=10`);
    expect(invalidWeather.status).toBe(400);

    // Location dossier integrates real geocoding + weather and caches subsequent call
    const dossierRes = await fetch(`${baseUrl}/api/intel/location-dossier`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ locationQuery: 'München' }),
    });
    expect(dossierRes.status).toBe(200);
    const dossierJson = (await dossierRes.json()) as {
      data: {
        coordinates: string;
        scientificTelemetry: { geocode: { countryCode: string }; weather: { temperatureC: number } };
      };
    };
    expect(dossierJson.data.coordinates).toBe('48.1371° N, 11.5761° E');
    expect(dossierJson.data.scientificTelemetry.geocode.countryCode).toBe('DE');
    expect(dossierJson.data.scientificTelemetry.weather.temperatureC).toBe(4.2);
    expect(fetchCalls).toBe(2);

    // Second geocode call should hit TTL cache (no new upstream fetch)
    const cachedGeo = await fetch(`${baseUrl}/api/science/geocode?q=M%C3%BCnchen`);
    expect(cachedGeo.status).toBe(200);
    const cachedJson = (await cachedGeo.json()) as { cached: boolean };
    expect(cachedJson.cached).toBe(true);
    expect(fetchCalls).toBe(2);
  });

  it('enforces redirect: "error" and rejects 3xx HTTP redirects to prevent SSRF bypasses', async () => {
    let observedRedirectMode: RequestRedirect | undefined;
    let fetchCount = 0;

    const redirectFetcher = async (_url: string, init?: RequestInit): Promise<Response> => {
      fetchCount += 1;
      observedRedirectMode = init?.redirect;
      return new Response(null, {
        status: 302,
        headers: { Location: 'http://169.254.169.254/latest/meta-data/' },
      });
    };

    const { baseUrl } = await startTestServer({
      aiGenerator: null,
      scienceFetcher: redirectFetcher,
    });

    const res = await fetch(`${baseUrl}/api/science/geocode?q=RedirectTest`);
    expect(res.status).toBe(502);
    expect(observedRedirectMode).toBe('error');
    expect(fetchCount).toBe(1);
    const body = (await res.json()) as { success: boolean; error: string };
    expect(body.success).toBe(false);
    expect(body.error).toContain('OpenStreetMap Nominatim');
    expect(body.error).not.toContain('169.254.169.254');
  });

  it('protects /api/science/* with its dedicated rate limiter and returns HTTP 429 + Retry-After', async () => {
    const mockFetcher = async (): Promise<Response> =>
      new Response(
        JSON.stringify([
          {
            lat: '52.52',
            lon: '13.405',
            display_name: 'Berlin, Deutschland',
            address: { country: 'Deutschland', country_code: 'de' },
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );

    const { baseUrl } = await startTestServer({
      aiGenerator: null,
      scienceFetcher: mockFetcher,
      scienceRateLimitMax: 5,
      rateLimitWindowMs: 60_000,
    });

    for (let i = 1; i <= 5; i += 1) {
      const res = await fetch(`${baseUrl}/api/science/geocode?q=Berlin`);
      expect(res.status).toBe(200);
    }

    const throttled = await fetch(`${baseUrl}/api/science/geocode?q=Berlin`);
    expect(throttled.status).toBe(429);
    const retryAfter = Number(throttled.headers.get('retry-after'));
    expect(retryAfter).toBeGreaterThanOrEqual(1);
    expect(retryAfter).toBeLessThanOrEqual(60);
    const body = (await throttled.json()) as { success: boolean; retryAfterSeconds: number };
    expect(body.success).toBe(false);
    expect(body.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });
});

