import type {
  NasaEonetEvent,
  ProvenanceTag,
  ScientificGeocode,
  ScientificWeather,
  ScientificWeatherHourlyPoint,
  UsgsEarthquakeEvent,
} from '../types/intel';
import { decodeWmoWeatherCode } from '../utils/wmoWeather';

export const ALLOWED_SCIENCE_HOSTS = new Set<string>([
  'nominatim.openstreetmap.org',
  'earthquake.usgs.gov',
  'eonet.gsfc.nasa.gov',
  'api.open-meteo.com',
]);

export const SCIENCE_TIMEOUT_MS = 8_000;
const MAX_CACHE_ENTRIES = 200;

export function resolveScienceUserAgent(): string {
  const customUa = process.env.APP_USER_AGENT?.trim();
  if (customUa) return customUa;
  const repoUrl = process.env.APP_REPO_URL?.trim() || 'https://github.com/TikTakticus/[EXAKTER-REPO-NAME]';
  return `OSINT-Scientific-Workbench/1.0 (${repoUrl})`;
}

function isBlockedIpOrLocalHost(hostname: string): boolean {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    lower === 'localhost' ||
    lower === '0.0.0.0' ||
    lower === '::1' ||
    lower === '::' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  // Block any literal IPv4 (including loopback, RFC1918, link-local / cloud metadata 169.254.169.254)
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(lower)) {
    return true;
  }

  // Block IPv6 literals
  if (lower.includes(':')) {
    return true;
  }

  return false;
}

/**
 * Validates an outbound URL against the strict science API allowlist to prevent SSRF.
 */
export function validateScienceUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('SSRF_BLOCKED: Ungültige URL.');
  }

  if (parsed.protocol !== 'https:') {
    throw new Error('SSRF_BLOCKED: Nur HTTPS-Verbindungen sind erlaubt.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('SSRF_BLOCKED: Eingebettete Zugangsdaten sind nicht zulässig.');
  }
  if (parsed.port && parsed.port !== '443') {
    throw new Error('SSRF_BLOCKED: Nicht-Standard-Ports sind blockiert.');
  }

  const host = parsed.hostname.toLowerCase();
  if (isBlockedIpOrLocalHost(host) || !ALLOWED_SCIENCE_HOSTS.has(host)) {
    throw new Error(`SSRF_BLOCKED: Host "${host}" ist nicht in der Wissenschafts-Allowlist.`);
  }

  return parsed;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

class BoundedTtlCache {
  private store = new Map<string, CacheEntry<unknown>>();

  get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() >= entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.value as T;
  }

  set<T>(key: string, value: T, ttlMs: number): void {
    const now = Date.now();
    if (this.store.size >= MAX_CACHE_ENTRIES) {
      for (const [k, v] of this.store.entries()) {
        if (now >= v.expiresAt) this.store.delete(k);
      }
      while (this.store.size >= MAX_CACHE_ENTRIES) {
        const oldest = this.store.keys().next().value;
        if (oldest === undefined) break;
        this.store.delete(oldest);
      }
    }
    this.store.set(key, { value, expiresAt: now + ttlMs });
  }

  clear(): void {
    this.store.clear();
  }
}

export type ScienceFetcher = (url: string, init?: RequestInit) => Promise<Response>;

export interface ScienceClientOptions {
  fetcher?: ScienceFetcher;
  timeoutMs?: number;
}

export function createScienceClient(options: ScienceClientOptions = {}) {
  const fetcher: ScienceFetcher = options.fetcher ?? ((url, init) => fetch(url, init));
  const timeoutMs = options.timeoutMs ?? SCIENCE_TIMEOUT_MS;
  const cache = new BoundedTtlCache();

  async function fetchAllowlistedJson(rawUrl: string, headers: Record<string, string> = {}): Promise<unknown> {
    const validated = validateScienceUrl(rawUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetcher(validated.toString(), {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...headers,
        },
        signal: controller.signal,
        redirect: 'error',
      });

      if (response.status >= 300 && response.status < 400) {
        throw new Error('SSRF_REDIRECT_BLOCKED: Weiterleitungen sind im Wissenschafts-Proxy nicht erlaubt.');
      }
      if (!response.ok) {
        throw new Error(`UPSTREAM_HTTP_${response.status}`);
      }
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  async function geocodeLocation(query: string): Promise<{ data: ScientificGeocode | null; cached: boolean }> {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return { data: null, cached: false };

    const cacheKey = `geocode:${normalized}`;
    const cached = cache.get<ScientificGeocode>(cacheKey);
    if (cached) return { data: cached, cached: true };

    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query.trim())}&format=json&limit=1&addressdetails=1`;
    const raw = await fetchAllowlistedJson(url, { 'User-Agent': resolveScienceUserAgent() });

    if (!Array.isArray(raw) || raw.length === 0) {
      return { data: null, cached: false };
    }

    const first = raw[0] as Record<string, unknown>;
    const lat = Number(first.lat);
    const lng = Number(first.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return { data: null, cached: false };
    }

    const address =
      first.address && typeof first.address === 'object' && !Array.isArray(first.address)
        ? (first.address as Record<string, unknown>)
        : {};

    let boundingBox: [number, number, number, number] | undefined;
    if (Array.isArray(first.boundingbox) && first.boundingbox.length === 4) {
      const nums = first.boundingbox.map((n) => Number(n));
      if (nums.every((n) => Number.isFinite(n))) {
        boundingBox = [nums[0], nums[1], nums[2], nums[3]];
      }
    }

    const geocode: ScientificGeocode = {
      displayName: typeof first.display_name === 'string' ? first.display_name : query.trim(),
      lat: Number(lat.toFixed(5)),
      lng: Number(lng.toFixed(5)),
      country: typeof address.country === 'string' ? address.country : 'Unbekannt',
      countryCode: typeof address.country_code === 'string' ? address.country_code.toUpperCase() : '--',
      boundingBox,
      provenance: 'LIVE-WISSENSCHAFTS-API',
      sourceName: 'OpenStreetMap Nominatim',
    };

    cache.set(cacheKey, geocode, 15 * 60_000); // 15 min TTL
    return { data: geocode, cached: false };
  }

  async function fetchWeather(lat: number, lng: number): Promise<{ data: ScientificWeather | null; cached: boolean }> {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new Error('INVALID_COORDINATES');
    }

    const rLat = lat.toFixed(3);
    const rLng = lng.toFixed(3);
    const cacheKey = `weather:${rLat},${rLng}`;
    const cached = cache.get<ScientificWeather>(cacheKey);
    if (cached) return { data: cached, cached: true };

    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(rLat)}&longitude=${encodeURIComponent(rLng)}` +
      `&current=temperature_2m,relative_humidity_2m,surface_pressure,wind_speed_10m,weather_code` +
      `&hourly=temperature_2m,precipitation_probability&forecast_days=1`;

    const raw = (await fetchAllowlistedJson(url)) as Record<string, unknown>;
    const current =
      raw?.current && typeof raw.current === 'object' && !Array.isArray(raw.current)
        ? (raw.current as Record<string, unknown>)
        : null;

    if (!current || typeof current.temperature_2m !== 'number') {
      return { data: null, cached: false };
    }

    const hourlyRaw =
      raw?.hourly && typeof raw.hourly === 'object' && !Array.isArray(raw.hourly)
        ? (raw.hourly as Record<string, unknown>)
        : null;

    const hourly: ScientificWeatherHourlyPoint[] = [];
    if (
      hourlyRaw &&
      Array.isArray(hourlyRaw.time) &&
      Array.isArray(hourlyRaw.temperature_2m) &&
      Array.isArray(hourlyRaw.precipitation_probability)
    ) {
      const len = Math.min(12, hourlyRaw.time.length, hourlyRaw.temperature_2m.length, hourlyRaw.precipitation_probability.length);
      for (let i = 0; i < len; i += 2) {
        const t = hourlyRaw.time[i];
        const temp = hourlyRaw.temperature_2m[i];
        const precip = hourlyRaw.precipitation_probability[i];
        if (typeof t === 'string' && typeof temp === 'number' && typeof precip === 'number') {
          hourly.push({
            time: t,
            temperatureC: temp,
            precipitationProbabilityPct: precip,
          });
        }
      }
    }

    const weatherCode = typeof current.weather_code === 'number' ? current.weather_code : -1;
    const weather: ScientificWeather = {
      temperatureC: Number(current.temperature_2m),
      relativeHumidityPct: typeof current.relative_humidity_2m === 'number' ? current.relative_humidity_2m : 0,
      surfacePressureHpa: typeof current.surface_pressure === 'number' ? current.surface_pressure : 0,
      windSpeedKmh: typeof current.wind_speed_10m === 'number' ? current.wind_speed_10m : 0,
      weatherCode,
      weatherLabel: decodeWmoWeatherCode(weatherCode),
      observedAt: typeof current.time === 'string' ? current.time : new Date().toISOString(),
      elevationM: typeof raw.elevation === 'number' ? raw.elevation : undefined,
      hourly,
      provenance: 'LIVE-WISSENSCHAFTS-API',
      sourceName: 'Open-Meteo Atmospheric Model',
    };

    cache.set(cacheKey, weather, 10 * 60_000); // 10 min TTL
    return { data: weather, cached: false };
  }

  async function fetchUsgsEarthquakes(
    minMag: '2.5' | '4.5' = '4.5'
  ): Promise<{ events: UsgsEarthquakeEvent[]; provenance: ProvenanceTag; cached: boolean; fallbackUsed: boolean }> {
    const feed = minMag === '2.5' ? '2.5_day.geojson' : '4.5_day.geojson';
    const cacheKey = `usgs:${feed}`;
    const cached = cache.get<UsgsEarthquakeEvent[]>(cacheKey);
    if (cached) {
      return { events: cached, provenance: 'LIVE-WISSENSCHAFTS-API', cached: true, fallbackUsed: false };
    }

    const url = `https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${feed}`;
    const raw = (await fetchAllowlistedJson(url)) as Record<string, unknown>;
    const features = Array.isArray(raw?.features) ? raw.features : [];

    const events: UsgsEarthquakeEvent[] = [];
    for (const item of features.slice(0, 40)) {
      if (!item || typeof item !== 'object') continue;
      const f = item as Record<string, unknown>;
      const props =
        f.properties && typeof f.properties === 'object' ? (f.properties as Record<string, unknown>) : null;
      const geom =
        f.geometry && typeof f.geometry === 'object' ? (f.geometry as Record<string, unknown>) : null;
      const coords = Array.isArray(geom?.coordinates) ? geom.coordinates : null;

      if (!props || !coords || coords.length < 2) continue;
      const lng = Number(coords[0]);
      const lat = Number(coords[1]);
      const depthKm = coords.length >= 3 && Number.isFinite(Number(coords[2])) ? Number(coords[2]) : 0;
      const mag = typeof props.mag === 'number' ? props.mag : Number(props.mag);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(mag)) continue;

      const timeMs = typeof props.time === 'number' ? props.time : Date.now();
      events.push({
        id: typeof f.id === 'string' ? f.id : `usgs-${events.length}`,
        title: typeof props.title === 'string' ? props.title : `M ${mag.toFixed(1)} Erdbeben`,
        place: typeof props.place === 'string' ? props.place : 'Unbekannte Region',
        magnitude: Number(mag.toFixed(1)),
        depthKm: Number(depthKm.toFixed(1)),
        lat: Number(lat.toFixed(4)),
        lng: Number(lng.toFixed(4)),
        timeIso: new Date(timeMs).toISOString(),
        url: typeof props.url === 'string' && props.url.startsWith('https://') ? props.url : 'https://earthquake.usgs.gov/',
        tsunami: props.tsunami === 1,
        provenance: 'LIVE-WISSENSCHAFTS-API',
      });
    }

    cache.set(cacheKey, events, 5 * 60_000); // 5 min TTL
    return { events, provenance: 'LIVE-WISSENSCHAFTS-API', cached: false, fallbackUsed: false };
  }

  async function fetchNasaEonetEvents(
    limit = 25
  ): Promise<{ events: NasaEonetEvent[]; provenance: ProvenanceTag; cached: boolean; fallbackUsed: boolean }> {
    const safeLimit = Math.min(50, Math.max(1, Math.floor(limit)));
    const cacheKey = `eonet:${safeLimit}`;
    const cached = cache.get<NasaEonetEvent[]>(cacheKey);
    if (cached) {
      return { events: cached, provenance: 'LIVE-WISSENSCHAFTS-API', cached: true, fallbackUsed: false };
    }

    const url = `https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=${safeLimit}`;
    const raw = (await fetchAllowlistedJson(url)) as Record<string, unknown>;
    const rawEvents = Array.isArray(raw?.events) ? raw.events : [];

    const events: NasaEonetEvent[] = [];
    for (const item of rawEvents) {
      if (!item || typeof item !== 'object') continue;
      const ev = item as Record<string, unknown>;
      const cats = Array.isArray(ev.categories) ? ev.categories : [];
      const firstCat = cats[0] && typeof cats[0] === 'object' ? (cats[0] as Record<string, unknown>) : null;
      const geoms = Array.isArray(ev.geometry) ? ev.geometry : [];
      // Use latest geometry point
      const latestGeom =
        geoms.length > 0 && typeof geoms[geoms.length - 1] === 'object'
          ? (geoms[geoms.length - 1] as Record<string, unknown>)
          : null;

      if (!latestGeom || latestGeom.type !== 'Point' || !Array.isArray(latestGeom.coordinates)) continue;
      const lng = Number(latestGeom.coordinates[0]);
      const lat = Number(latestGeom.coordinates[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;

      events.push({
        id: typeof ev.id === 'string' ? ev.id : `eonet-${events.length}`,
        title: typeof ev.title === 'string' ? ev.title : 'NASA EONET Ereignis',
        category: typeof firstCat?.title === 'string' ? firstCat.title : 'Naturereignis',
        categoryId: typeof firstCat?.id === 'string' ? firstCat.id : 'other',
        lat: Number(lat.toFixed(4)),
        lng: Number(lng.toFixed(4)),
        dateIso: typeof latestGeom.date === 'string' ? latestGeom.date : new Date().toISOString(),
        link: typeof ev.link === 'string' && ev.link.startsWith('https://') ? ev.link : 'https://eonet.gsfc.nasa.gov/',
        provenance: 'LIVE-WISSENSCHAFTS-API',
      });
    }

    cache.set(cacheKey, events, 10 * 60_000); // 10 min TTL
    return { events, provenance: 'LIVE-WISSENSCHAFTS-API', cached: false, fallbackUsed: false };
  }

  return {
    geocodeLocation,
    fetchWeather,
    fetchUsgsEarthquakes,
    fetchNasaEonetEvents,
    clearCache: () => cache.clear(),
  };
}
