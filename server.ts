import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';
import {
  DEFAULT_AI_TIMEOUT_MS,
  JsonTextGenerator,
  classifyAiError,
  createGeminiJsonGenerator,
  generateJsonWithTimeout,
  getBodyObject,
  isPlaceholderApiKey,
  isValidLocationDossier,
  isValidSentiment,
  isValidSitrep,
  sanitizeText,
} from './src/server/validators';
import { createRateLimiter } from './src/server/rateLimiter';
import { ScienceFetcher, createScienceClient } from './src/server/scienceProxy';
import { formatCoordinate } from './src/utils/gisMath';
import type { GeoScientificTelemetry } from './src/types/intel';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface CreateAppOptions {
  aiGenerator?: JsonTextGenerator | null;
  aiTimeoutMs?: number;
  scienceFetcher?: ScienceFetcher;
  scienceTimeoutMs?: number;
  rateLimitMax?: number;
  scienceRateLimitMax?: number;
  rateLimitWindowMs?: number;
  maxRateLimitEntries?: number;
  /**
   * Express `trust proxy` configuration.
   * Defaults to `false` (strict: ignores spoofable X-Forwarded-For).
   * Set `TRUST_PROXY=1` behind a single trusted reverse proxy (e.g. Cloud Run / Nginx).
   */
  trustProxy?: boolean | number;
}

export function getDefaultAiGenerator(rawKeyOverride?: string): JsonTextGenerator | null {
  const apiKey = (rawKeyOverride !== undefined ? rawKeyOverride : process.env.GEMINI_API_KEY)?.trim();
  if (isPlaceholderApiKey(apiKey)) {
    return null;
  }
  try {
    const client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
    return createGeminiJsonGenerator(client);
  } catch {
    return null;
  }
}

export function createApp(options: CreateAppOptions = {}) {
  const app = express();
  app.disable('x-powered-by');

  const envTrustProxy = process.env.TRUST_PROXY === '1' ? 1 : false;
  app.set('trust proxy', options.trustProxy ?? envTrustProxy);

  app.use(express.json({ limit: '16kb' }));

  // JSON syntax & payload error handler (returns structured JSON instead of HTML stacktrace)
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === 'object' && 'status' in err) {
      const status = (err as { status?: number }).status;
      if (status === 400) {
        return res.status(400).json({ success: false, error: 'Ungültiges JSON-Format im Request-Body.' });
      }
      if (status === 413) {
        return res.status(413).json({ success: false, error: 'Request-Body überschreitet das zulässige Limit.' });
      }
    }
    return next(err);
  });

  const intelLimiter = createRateLimiter({
    windowMs: options.rateLimitWindowMs ?? 60_000,
    maxRequests: options.rateLimitMax ?? 30,
    maxEntries: options.maxRateLimitEntries ?? 5_000,
  });

  const scienceLimiter = createRateLimiter({
    windowMs: options.rateLimitWindowMs ?? 60_000,
    maxRequests: options.scienceRateLimitMax ?? options.rateLimitMax ?? 30,
    maxEntries: options.maxRateLimitEntries ?? 5_000,
  });

  app.use('/api/intel', intelLimiter.middleware);
  app.use('/api/science', scienceLimiter.middleware);

  const aiTimeoutMs = options.aiTimeoutMs ?? DEFAULT_AI_TIMEOUT_MS;
  const resolveAiGenerator = (): JsonTextGenerator | null =>
    options.aiGenerator !== undefined ? options.aiGenerator : getDefaultAiGenerator();

  const scienceClient = createScienceClient({
    fetcher: options.scienceFetcher,
    timeoutMs: options.scienceTimeoutMs,
  });

  // ============================================================================
  // 1. KI-GESTÜTZTE ANALYSE-ENDPUNKTE (NATO ADMIRALTY + ICD-203 + ACH)
  // ============================================================================

  app.post('/api/intel/sitrep', async (req, res) => {
    try {
      const body = getBodyObject(req.body);
      const targetRegion = sanitizeText(body.region, 'Global / Deutschland & Europa', 120);
      const targetAgency = sanitizeText(body.agency, 'BND / BfV / MAD Integriertes Lagezentrum', 120);
      const targetTopic = sanitizeText(body.topic, 'Gesamt-Sicherheitslage & Hybride Bedrohungen', 200);
      const targetTimeframe = sanitizeText(body.timeframe, 'Tagesaktuell', 60);
      const generatedAtUtc = new Date().toISOString();

      const aiGen = resolveAiGenerator();
      if (aiGen) {
        const prompt = `Du bist ein sachlicher, wissenschaftlich arbeitender OSINT- und Sicherheitsanalyst (Methodik: NATO Admiralty STANAG 2511, ICD-203, ACH).
Erstelle eine strukturierte Lageeinschätzung (SITREP) für:
- Region/Ort: ${targetRegion}
- Perspektive/Kontext: ${targetAgency}
- Fokus/Schwerpunkt: ${targetTopic}
- Betrachtungszeitraum: ${targetTimeframe}

Antworte ausschließlich als valides JSON ohne Markdown-Ticks in exakt dieser Struktur:
{
  "classification": "OSINT-ANALYSE // NICHT EINGESTUFT (KI-HYPOTHESE)",
  "threatLevel": "CRITICAL" | "HIGH" | "ELEVATED" | "GUARDED" | "LOW",
  "defconLevel": 2 | 3 | 4 | 5,
  "summary": "Prägnante Zusammenfassung (2-3 Sätze)",
  "geopoliticalDevelopments": ["Fakt/Beobachtung 1", "Fakt/Beobachtung 2", "Fakt/Beobachtung 3"],
  "intelligenceAgenciesAssessment": {
    "BND": "Auslandsperspektive",
    "BfV": "Inland & Spionageabwehr",
    "MAD": "Militärische Sicherheit",
    "BKA_Polizei": "KRITIS & Gefährdungslage"
  },
  "criticalInfrastructureRisks": ["Risiko 1", "Risiko 2"],
  "recommendedCountermeasures": ["Maßnahme 1", "Maßnahme 2"],
  "confidenceScore": 65,
  "admiralty": {
    "reliability": "C",
    "credibility": "3",
    "code": "C3",
    "rationale": "Kurze Begründung gemäß STANAG 2511"
  },
  "icd203": {
    "confidence": "Niedrig" | "Mittel" | "Hoch",
    "probabilityBand": "Wahrscheinlich (55–80 %)",
    "basis": "Analytische Grundlage und Quellenabdeckung"
  },
  "ach": {
    "primaryHypothesis": "Tragfähigste Arbeitshypothese",
    "alternativeHypotheses": ["Konkurrierende Alternativhypothese 1", "Konkurrierende Alternativhypothese 2"],
    "disconfirmingEvidence": ["Widerlegende Indizien oder Unsicherheitsfaktoren"],
    "intelligenceGaps": ["Offene Informationslücke 1", "Offene Informationslücke 2"]
  }
}`;

        try {
          const parsed = await generateJsonWithTimeout(aiGen, prompt, aiTimeoutMs);
          if (!isValidSitrep(parsed)) {
            throw new Error('INVALID_SITREP_SCHEMA');
          }
          return res.json({
            success: true,
            data: {
              ...parsed,
              provenance: 'KI-SYNTHESE / HYPOTHESE',
              generatedAtUtc,
            },
            source: 'GEMINI_AI_LIVE',
          });
        } catch (aiErr: unknown) {
          const reason = classifyAiError(aiErr);
          console.info(`[AEGIS-INTEL] Sitrep KI-Aufruf Fallback (${reason}).`);
        }
      }

      return res.json({
        success: true,
        data: {
          classification: 'DEMO-FALLBACK // NICHT VERIFIZIERT',
          threatLevel: 'ELEVATED',
          defconLevel: 3,
          summary: `Lokaler Demo-Lagebericht für ${targetRegion} (${targetTopic}): Ohne aktiven Live-KI-Schlüssel werden vordefinierte Beispielindikatoren aus dem lokalen Demonstrationsbestand angezeigt.`,
          geopoliticalDevelopments: [
            'Beispielindikator: Erhöhte Beobachtung strategischer Daten- und Energieknotenpunkte im europäischen Raum.',
            'Beispielindikator: Anhaltende Phishing- und Aufklärungsaktivitäten gegen Verwaltung und KRITIS-Betreiber.',
            'Beispielindikator: Koordinierte Online-Narrativkampagnen zur Polarisierung öffentlicher Infrastrukturdebatten.',
          ],
          intelligenceAgenciesAssessment: {
            BND: 'Demo-Bewertung: Beobachtung maritimer und satellitengestützter Bewegungsmuster im erweiterten Umfeld.',
            BfV: 'Demo-Bewertung: Fokus auf Spionageabwehr sowie Schutz von Forschungseinrichtungen und Behördennetzen.',
            MAD: 'Demo-Bewertung: Sensibilisierung gegen unautorisierte Drohnensichtungen an militärischen Liegenschaften.',
            BKA_Polizei: 'Demo-Bewertung: Erhöhte Aufmerksamkeit an Verkehrs-, Energie- und Telekommunikationsknoten.',
          },
          criticalInfrastructureRisks: [
            'Beispielrisiko: Verteilte Überlastungsangriffe (DDoS) auf Internet-Knoten und öffentliche Portale.',
            'Beispielrisiko: Physische Gefährdung exponierter Leitungs- und Schieneninfrastruktur.',
          ],
          recommendedCountermeasures: [
            'Härtung von KRITIS-Systemen gemäß BSI-Grundschutz und redundante Kommunikationswege.',
            'Verifikation verdächtiger Einzelmeldungen über unabhängige Primär- und Wissenschaftsquellen.',
          ],
          confidenceScore: 35,
          provenance: 'LOKALE SIMULATION / DEMO',
          admiralty: {
            reliability: 'F',
            credibility: '6',
            code: 'F6',
            rationale: 'Statischer lokaler Demonstrations-Datensatz ohne Live-Quellenabruf.',
          },
          icd203: {
            confidence: 'Niedrig',
            probabilityBand: 'Etwa gleich wahrscheinlich (45–55 %)',
            basis: 'Keine Echtzeit-Primärdaten eingebunden; rein illustratives Fallback-Szenario.',
          },
          ach: {
            primaryHypothesis: `Erhöhte hybride Aufklärungs- und Cyber-Aktivität im Zielraum ${targetRegion} als fortlaufendes Grundrauschen.`,
            alternativeHypotheses: [
              'Gemeldete Einzelvorfälle beruhen auf voneinander unabhängigen technischen Störungen oder krimineller Alltagskriminalität.',
              'Mediale Häufung führt zu Wahrnehmungsverzerrung (Availability Bias) ohne reale Eskalation.',
            ],
            disconfirmingEvidence: [
              'Keine verifizierten Live-Sensordaten oder behördlichen Primärmeldungen im Demo-Fallback vorhanden.',
            ],
            intelligenceGaps: [
              'Fehlende aktuelle Primärdaten der zuständigen Lagezentren (BSI, BBK, nationale Dienste).',
              'Keine zeitaufgelöste Korrelation mit realen Netz- oder Infrastrukturstörungsdaten.',
            ],
          },
          generatedAtUtc,
        },
        source: 'LOCAL_INTELLIGENCE_VAULT',
      });
    } catch (error: unknown) {
      console.error('Error generating sitrep:', error);
      return res.status(500).json({ success: false, error: 'Interner Serverfehler bei der Lagebericht-Generierung.' });
    }
  });

  app.post('/api/intel/social-sentiment', async (req, res) => {
    try {
      const body = getBodyObject(req.body);
      const searchTopic = sanitizeText(body.topic, 'Politische Strömungen, Regierung, Sicherheit, Wirtschaft', 200);
      const targetCountry = sanitizeText(body.country, 'Deutschland / DACH-Raum', 120);
      const generatedAtUtc = new Date().toISOString();

      const aiGen = resolveAiGenerator();
      if (aiGen) {
        const prompt = `Analysiere als sachlicher OSINT-Analyst (Standards: NATO Admiralty STANAG 2511, ICD-203, ACH) mögliche öffentliche Diskursmuster und Narrativdynamiken für:
Themenbereich: ${searchTopic}
Zielregion: ${targetCountry}
Hinweis: Kennzeichne klar, dass es sich um eine KI-gestützte Hypothesensynthese und keine Live-Social-Media-Vollerhebung handelt.

Antworte ausschließlich als valides JSON ohne Markdown-Ticks:
{
  "overallSentimentScore": 45,
  "publicMoodSummary": "Prägnante 2-Satz-Einordnung des Diskurses",
  "tensionsIndex": 62,
  "dominantNarratives": [
    {"narrative": "Narrativ 1", "frequency": "Hoch (qualitative Schätzung)", "origin": "Öffentliche Debatten / Foren", "polarization": "Mittel"}
  ],
  "disinformationCampaigns": [
    {"topic": "Beispiel-Desinformationsmuster", "threatLevel": "ELEVATED", "vector": "Koordinierte Accounts / manipulierte Medien", "status": "Prüfbedürftig (OSINT-Hypothese)"}
  ],
  "extremismTrends": {
    "rechtsextremismus": "Sachliche Einordnung",
    "linksextremismus": "Sachliche Einordnung",
    "auslaenderExtremismus": "Sachliche Einordnung",
    "desinformationsGefahr": "Sachliche Einordnung"
  },
  "trendingHashtags": ["#KRITIS", "#Sicherheit", "#OSINT"],
  "admiralty": {
    "reliability": "D",
    "credibility": "3",
    "code": "D3",
    "rationale": "KI-Synthese ohne direkten API-Zugriff auf Live-Social-Media-Rohdaten."
  },
  "icd203": {
    "confidence": "Niedrig" | "Mittel" | "Hoch",
    "probabilityBand": "Etwa gleich wahrscheinlich (45–55 %)",
    "basis": "Qualitative Modell-Synthese ohne repräsentative Stichprobenerhebung."
  },
  "ach": {
    "primaryHypothesis": "Haupthypothese zur Diskursdynamik",
    "alternativeHypotheses": ["Alternativhypothese 1 (z.B. organische Debatte ohne Fremdsteuerung)"],
    "disconfirmingEvidence": ["Fehlende quantitative Plattform-Stichprobe; Risiko von Echokammer-Verzerrung"],
    "intelligenceGaps": ["Keine Live-Abfrage von X/Telegram/TikTok-APIs", "Keine demografisch gewichtete Umfragedatenbasis"]
  }
}`;

        try {
          const parsed = await generateJsonWithTimeout(aiGen, prompt, aiTimeoutMs);
          if (!isValidSentiment(parsed)) {
            throw new Error('INVALID_SENTIMENT_SCHEMA');
          }
          return res.json({
            success: true,
            data: {
              ...parsed,
              provenance: 'KI-SYNTHESE / HYPOTHESE',
              generatedAtUtc,
            },
            source: 'GEMINI_OSINT_ENGINE',
          });
        } catch (aiErr: unknown) {
          const reason = classifyAiError(aiErr);
          console.info(`[AEGIS-INTEL] Sentiment KI-Aufruf Fallback (${reason}).`);
        }
      }

      return res.json({
        success: true,
        data: {
          overallSentimentScore: 48,
          publicMoodSummary: `Lokales Demo-Fallback für ${targetCountry} (${searchTopic}): Keine Live-Social-Media-Daten angebunden; dargestellt werden illustrative Beispielnarrative zu Energiesicherheit, Zivilschutz und digitaler Resilienz.`,
          tensionsIndex: 62,
          dominantNarratives: [
            {
              narrative: 'Verstärkter Wunsch nach transparenter KRITIS-Sicherheit und Zivilschutz',
              frequency: 'Demo-Beispiel (hoch)',
              origin: 'Öffentliche Diskursräume (illustrative Modellierung)',
              polarization: 'Mittel',
            },
            {
              narrative: 'Abwägung zwischen Sicherheitsmaßnahmen und Grundrechtsschutz',
              frequency: 'Demo-Beispiel (mittel)',
              origin: 'Netzpolitische und zivilgesellschaftliche Debatten',
              polarization: 'Hoch',
            },
          ],
          disinformationCampaigns: [
            {
              topic: 'Beispielmuster: Synthetische Audio-/Bildinhalte im Umfeld von Infrastrukturstörungen',
              threatLevel: 'ELEVATED',
              vector: 'Messenger-Weiterleitungen & manipulierte Kurzvideos',
              status: 'Illustrative Beispielkategorie (nicht live gemessen)',
            },
          ],
          extremismTrends: {
            rechtsextremismus: 'Demo-Einordnung: Instrumentalisierung von Krisen- und Infrastrukturdebatten.',
            linksextremismus: 'Demo-Einordnung: Fokus auf Kritik an Verkehrs- und Rechenzentrumsinfrastruktur.',
            auslaenderExtremismus: 'Demo-Einordnung: Mobilisierung entlang internationaler Konfliktlinien.',
            desinformationsGefahr: 'Demo-Einordnung: Geringe Einstiegshürden für KI-generierte Falschmeldungen.',
          },
          trendingHashtags: ['#Sicherheitslage', '#KRITIS', '#Zivilschutz', '#CyberSicherheit', '#OSINT'],
          provenance: 'LOKALE SIMULATION / DEMO',
          admiralty: {
            reliability: 'F',
            credibility: '6',
            code: 'F6',
            rationale: 'Lokaler Demo-Fallback ohne Live-Datenerhebung aus sozialen Netzwerken.',
          },
          icd203: {
            confidence: 'Niedrig',
            probabilityBand: 'Etwa gleich wahrscheinlich (45–55 %)',
            basis: 'Keine empirische Plattform-Stichprobe; statisches Demonstrationsprofil.',
          },
          ach: {
            primaryHypothesis: `Polarisierung rund um "${searchTopic}" in ${targetCountry} wird durch sachliche Besorgnis und punktuelle Desinformation verstärkt.`,
            alternativeHypotheses: [
              'Diskurs ist überwiegend organisch und spiegelt reguläre demokratische Meinungsbildung ohne koordinierte Kampagnen wider.',
            ],
            disconfirmingEvidence: [
              'Keine verifizierte Zeitreihen-Erhebung oder Bot-Netzwerkanalyse im Demo-Modus verfügbar.',
            ],
            intelligenceGaps: [
              'Fehlende repräsentative Befragungsdaten (z. B. Infratest/Forschungsgruppe Wahlen).',
              'Kein direkter Plattform-Datenzugang (DSA Researcher Access) integriert.',
            ],
          },
          generatedAtUtc,
        },
        source: 'LOCAL_OSINT_DATABASE',
      });
    } catch (error: unknown) {
      console.error('Error generating sentiment:', error);
      return res.status(500).json({ success: false, error: 'Interner Serverfehler bei der Stimmungsanalyse.' });
    }
  });

  app.post('/api/intel/location-dossier', async (req, res) => {
    try {
      const body = getBodyObject(req.body);
      const loc = sanitizeText(body.locationQuery, 'Berlin, Deutschland', 120);
      const generatedAtUtc = new Date().toISOString();

      // Step 1: Fetch real verified scientific telemetry (Nominatim geocode + Open-Meteo weather)
      const scientificTelemetry: GeoScientificTelemetry = {};
      try {
        const geoRes = await scienceClient.geocodeLocation(loc);
        if (geoRes.data) {
          scientificTelemetry.geocode = geoRes.data;
          try {
            const weatherRes = await scienceClient.fetchWeather(geoRes.data.lat, geoRes.data.lng);
            if (weatherRes.data) {
              scientificTelemetry.weather = weatherRes.data;
            }
          } catch (wErr: unknown) {
            console.warn('[AEGIS-SCIENCE] Open-Meteo nicht erreichbar:', wErr instanceof Error ? wErr.message : 'unknown');
          }
        }
      } catch (gErr: unknown) {
        console.warn('[AEGIS-SCIENCE] Nominatim nicht erreichbar:', gErr instanceof Error ? gErr.message : 'unknown');
      }

      const verifiedCoordsStr = scientificTelemetry.geocode
        ? `${formatCoordinate(scientificTelemetry.geocode.lat, 'N', 'S')}, ${formatCoordinate(scientificTelemetry.geocode.lng, 'E', 'W')}`
        : null;

      const aiGen = resolveAiGenerator();
      if (aiGen) {
        const geoContext = scientificTelemetry.geocode
          ? `Verifizierte OpenStreetMap-Koordinaten: ${verifiedCoordsStr} (${scientificTelemetry.geocode.displayName}, Land: ${scientificTelemetry.geocode.country}).`
          : 'Keine externen Geokodierungsdaten verfügbar.';

        const prompt = `Erstelle ein sachliches OSINT-Standortdossier (Methodik: NATO Admiralty STANAG 2511, ICD-203, ACH) für:
Ort: ${loc}
${geoContext}

Antworte ausschließlich als valides JSON ohne Markdown-Ticks:
{
  "locationName": "${loc}",
  "coordinates": "${verifiedCoordsStr ?? 'Unbekannt'}",
  "strategicSignificance": "Geografische, infrastrukturelle und strategische Einordnung",
  "threatScore": 55,
  "intelligencePresence": [
    {"agency": "Relevante Behörde / Institution", "role": "Öffentlich bekannte Zuständigkeit"}
  ],
  "criticalInfrastructure": [
    {"name": "Infrastrukturknoten", "type": "Energie/Verkehr/Kommunikation", "status": "MONITORED"}
  ],
  "knownSurveillanceVectors": ["Öffentlich dokumentierte Sensorik/Aufklärungsfaktoren"],
  "historicalIntelligenceEvents": ["Historisch belegtes Ereignis mit Ortsbezug"],
  "admiralty": {
    "reliability": "C",
    "credibility": "3",
    "code": "C3",
    "rationale": "Bewertung auf Basis offener Quellen (OSINT) und KI-Synthese."
  },
  "icd203": {
    "confidence": "Mittel",
    "probabilityBand": "Wahrscheinlich (55–80 %)",
    "basis": "Kombination aus geografischen Basisdaten und offener Sekundärliteratur."
  },
  "ach": {
    "primaryHypothesis": "Zentrale strategische Einschätzung für diesen Standort",
    "alternativeHypotheses": ["Alternative Einschätzung mit geringerer Risikoexposition"],
    "disconfirmingEvidence": ["Fehlende lokale Live-Lageberichte der Sicherheitsbehörden"],
    "intelligenceGaps": ["Keine internen KRITIS-Betriebsdaten", "Keine aktuelle lokale Gefährdungsbewertung"]
  }
}`;

        try {
          const parsed = await generateJsonWithTimeout(aiGen, prompt, aiTimeoutMs);
          if (!isValidLocationDossier(parsed)) {
            throw new Error('INVALID_LOCATION_SCHEMA');
          }
          return res.json({
            success: true,
            data: {
              ...parsed,
              coordinates: verifiedCoordsStr ?? (parsed.coordinates as string),
              provenance: 'KI-SYNTHESE / HYPOTHESE',
              scientificTelemetry:
                scientificTelemetry.geocode || scientificTelemetry.weather ? scientificTelemetry : undefined,
              generatedAtUtc,
            },
            source: 'GEMINI_GEO_INTEL',
          });
        } catch (aiErr: unknown) {
          const reason = classifyAiError(aiErr);
          console.info(`[AEGIS-INTEL] Location-Dossier KI-Aufruf Fallback (${reason}).`);
        }
      }

      const isBerlin = loc.toLowerCase().includes('berlin');
      if (isBerlin) {
        return res.json({
          success: true,
          data: {
            locationName: scientificTelemetry.geocode ? `${loc}` : loc,
            coordinates: verifiedCoordsStr ?? '52.5200° N, 13.4050° E',
            strategicSignificance:
              'Politisches und administratives Entscheidungszentrum der Bundesrepublik Deutschland mit hoher Konzentration diplomatischer Vertretungen und Bundesbehörden (Demo-Dossier).',
            threatScore: 68,
            intelligencePresence: [
              { agency: 'BND', role: 'Zentrale Chausseestraße – Auslandsaufklärung (öffentlich dokumentiert)' },
              { agency: 'BfV', role: 'Inlandsnachrichtendienst & Spionageabwehr (öffentlich dokumentiert)' },
              { agency: 'MAD', role: 'Militärischer Abschirmdienst für Bundeswehr-Liegenschaften' },
              { agency: 'BKA', role: 'GTAZ & Schutz von Verfassungsorganen' },
            ],
            criticalInfrastructure: [
              { name: 'Regierungsnetz / Glasfaser-Backbone', type: 'Führungs- & Kommunikationsnetz', status: 'SECURED' },
              { name: '50Hertz Hochspannungsnetz', type: 'Energieversorgung', status: 'MONITORED' },
              { name: 'BER Flughafen & Schienenkorridor Ost', type: 'Logistik & Transport', status: 'ELEVATED_VIGILANCE' },
            ],
            knownSurveillanceVectors: [
              'Öffentliche Verkehrs- und Knotenpunkt-Sensorik',
              'Erdbeobachtungsabdeckung durch Sentinel-2 & TerraSAR-X',
            ],
            historicalIntelligenceEvents: [
              'Glienicker Brücke (historischer Agentenaustausch im Kalten Krieg)',
              'Field Station Berlin / Teufelsberg (historische SIGINT-Anlage)',
              'Cyber-Angriff auf den Deutschen Bundestag (2015)',
            ],
            provenance: 'LOKALE SIMULATION / DEMO',
            admiralty: {
              reliability: scientificTelemetry.geocode ? 'B' : 'F',
              credibility: scientificTelemetry.geocode ? '2' : '6',
              code: scientificTelemetry.geocode ? 'B2' : 'F6',
              rationale: scientificTelemetry.geocode
                ? 'Geokoordinaten & Wetter stammen aus Live-Wissenschafts-APIs; strategisches Dossier ist lokaler Demo-Bestand.'
                : 'Lokales Demo-Dossier ohne Live-Abruf.',
            },
            icd203: {
              confidence: scientificTelemetry.geocode ? 'Mittel' : 'Niedrig',
              probabilityBand: 'Wahrscheinlich (55–80 %)',
              basis: 'Verifizierte Geodaten kombiniert mit statischem Beispiel-Dossier.',
            },
            ach: {
              primaryHypothesis: 'Berlin bleibt als Hauptstadt und Regierungssitz ein dauerhafter Schwerpunkt für Spionageabwehr und KRITIS-Schutz.',
              alternativeHypotheses: [
                'Aktuelle Gefährdungslage unterscheidet sich im Routinebetrieb nicht signifikant von anderen europäischen Metropolen.',
              ],
              disconfirmingEvidence: [
                'Kein Live-Abgleich mit nicht-öffentlichen Lagebildern im Demo-Modus.',
              ],
              intelligenceGaps: [
                'Aktuelle tagesbezogene Sicherheitsbewertung der zuständigen Behörden liegt nicht als Live-Feed vor.',
              ],
            },
            scientificTelemetry:
              scientificTelemetry.geocode || scientificTelemetry.weather ? scientificTelemetry : undefined,
            generatedAtUtc,
          },
          source: 'LOCAL_GEO_INTEL',
        });
      }

      return res.json({
        success: true,
        data: {
          locationName: loc,
          coordinates: verifiedCoordsStr ?? 'Nicht verfügbar (kein Geokodierungs-Treffer)',
          strategicSignificance: scientificTelemetry.geocode
            ? `Geografische Verortung für "${scientificTelemetry.geocode.displayName}" wurde per OpenStreetMap Nominatim verifiziert. Ein KI-gestütztes strategisches Dossier ist im Demo-Fallback ohne Live-KI-Schlüssel nicht verfügbar.`
            : `Für "${loc}" liegt im lokalen Demo-Fallback kein ortsbezogenes Echtzeit-Dossier vor.`,
          threatScore: 50,
          intelligencePresence: [
            {
              agency: 'OSINT-Fallback',
              role: 'Kein live abgerufenes Behördendossier für diesen Standort im Demo-Fallback',
            },
          ],
          criticalInfrastructure: [
            { name: `Regionale Energie- & Kommunikationsknoten (${loc})`, type: 'KRITIS (generisch)', status: 'UNVERIFIED' },
          ],
          knownSurveillanceVectors: [
            scientificTelemetry.weather
              ? 'Atmosphärische Live-Beobachtung via Open-Meteo aktiv; keine geheimdienstlichen Sensordaten'
              : 'Keine verifizierten Live-Sensordaten im Offline-Fallback verfügbar',
          ],
          historicalIntelligenceEvents: [
            `Keine kuratierte Ereignishistorie für "${loc}" im lokalen Demo-Cache hinterlegt`,
          ],
          provenance: 'LOKALE SIMULATION / DEMO',
          admiralty: {
            reliability: scientificTelemetry.geocode ? 'B' : 'F',
            credibility: scientificTelemetry.geocode ? '2' : '6',
            code: scientificTelemetry.geocode ? 'B2' : 'F6',
            rationale: scientificTelemetry.geocode
              ? 'Koordinaten und Wetterdaten wurden live über OpenStreetMap/Open-Meteo verifiziert; die strategische Risiko-Einschätzung ist generischer Demo-Fallback.'
              : 'Generischer Fallback ohne verifizierte Live-Daten.',
          },
          icd203: {
            confidence: 'Niedrig',
            probabilityBand: 'Etwa gleich wahrscheinlich (45–55 %)',
            basis: scientificTelemetry.geocode
              ? 'Nur geografische und meteorologische Primärdaten verifiziert; sicherheitspolitische Einschätzung fehlt.'
              : 'Keine ortsbezogenen Primärdaten verfügbar.',
          },
          ach: {
            primaryHypothesis: `Für "${loc}" liegt aktuell keine verifizierte lokale Sicherheitsbewertung im Demo-Bestand vor.`,
            alternativeHypotheses: [
              'Standort weist eine normale zivile Risikolage ohne akute Sonderlage auf.',
            ],
            disconfirmingEvidence: [
              'Fehlende lokale OSINT-Quellen und fehlende KI-Synthese verhindern belastbare Risikoeinstufung.',
            ],
            intelligenceGaps: [
              `Lokale KRITIS-Strukturdaten für "${loc}" nicht hinterlegt.`,
              'Aktuelle regionale Sicherheitsmeldungen nicht angebunden.',
            ],
          },
          scientificTelemetry:
            scientificTelemetry.geocode || scientificTelemetry.weather ? scientificTelemetry : undefined,
          generatedAtUtc,
        },
        source: 'LOCAL_GEO_INTEL',
      });
    } catch (error: unknown) {
      console.error('Error generating location dossier:', error);
      return res.status(500).json({ success: false, error: 'Interner Serverfehler bei der Ortsaufklärung.' });
    }
  });

  // ============================================================================
  // 2. READ-ONLY WISSENSCHAFTS-PROXY (SSRF-ALLOWLIST + TTL-CACHE + 8s TIMEOUT)
  // ============================================================================

  app.get('/api/science/geocode', async (req, res) => {
    const q = sanitizeText(req.query.q, '', 120);
    if (!q) {
      return res.status(400).json({ success: false, error: 'Query-Parameter "q" ist erforderlich.' });
    }
    try {
      const result = await scienceClient.geocodeLocation(q);
      if (!result.data) {
        return res.status(404).json({ success: false, error: `Kein Geokodierungs-Ergebnis für "${q}" gefunden.` });
      }
      return res.json({
        success: true,
        data: result.data,
        cached: result.cached,
        provenance: 'LIVE-WISSENSCHAFTS-API',
      });
    } catch (err: unknown) {
      console.warn('[AEGIS-SCIENCE] Geocode Fehler:', err instanceof Error ? err.message : 'unknown');
      return res.status(502).json({
        success: false,
        error: 'OpenStreetMap Nominatim ist derzeit nicht erreichbar.',
        provenance: 'LOKALE SIMULATION / DEMO',
      });
    }
  });

  app.get('/api/science/weather', async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({
        success: false,
        error: 'Gültige Koordinaten-Parameter "lat" (-90..90) und "lng" (-180..180) erforderlich.',
      });
    }
    try {
      const result = await scienceClient.fetchWeather(lat, lng);
      if (!result.data) {
        return res.status(502).json({ success: false, error: 'Ungültige Antwort von Open-Meteo.' });
      }
      return res.json({
        success: true,
        data: result.data,
        cached: result.cached,
        provenance: 'LIVE-WISSENSCHAFTS-API',
      });
    } catch (err: unknown) {
      console.warn('[AEGIS-SCIENCE] Weather Fehler:', err instanceof Error ? err.message : 'unknown');
      return res.status(502).json({
        success: false,
        error: 'Open-Meteo API ist derzeit nicht erreichbar.',
        provenance: 'LOKALE SIMULATION / DEMO',
      });
    }
  });

  app.get('/api/science/earthquakes', async (req, res) => {
    const minMag = req.query.minMag === '2.5' ? '2.5' : '4.5';
    try {
      const result = await scienceClient.fetchUsgsEarthquakes(minMag);
      return res.json({
        success: true,
        data: result.events,
        count: result.events.length,
        cached: result.cached,
        provenance: result.provenance,
        source: 'USGS Earthquake Hazards Program (GeoJSON)',
      });
    } catch (err: unknown) {
      console.warn('[AEGIS-SCIENCE] USGS Fehler:', err instanceof Error ? err.message : 'unknown');
      return res.status(502).json({
        success: false,
        data: [],
        error: 'USGS Earthquake Feed ist derzeit nicht erreichbar.',
        provenance: 'LOKALE SIMULATION / DEMO',
      });
    }
  });

  app.get('/api/science/eonet', async (req, res) => {
    const parsedLimit = Number.parseInt(String(req.query.limit ?? '25'), 10);
    const limit = Number.isInteger(parsedLimit) && parsedLimit > 0 ? Math.min(50, parsedLimit) : 25;
    try {
      const result = await scienceClient.fetchNasaEonetEvents(limit);
      return res.json({
        success: true,
        data: result.events,
        count: result.events.length,
        cached: result.cached,
        provenance: result.provenance,
        source: 'NASA EONET v3 (Earth Observatory Natural Event Tracker)',
      });
    } catch (err: unknown) {
      console.warn('[AEGIS-SCIENCE] NASA EONET Fehler:', err instanceof Error ? err.message : 'unknown');
      return res.status(502).json({
        success: false,
        data: [],
        error: 'NASA EONET v3 API ist derzeit nicht erreichbar.',
        provenance: 'LOKALE SIMULATION / DEMO',
      });
    }
  });

  // Explicit JSON 404 for unknown API routes
  app.all('/api/*', (_req, res) => {
    res.status(404).json({ success: false, error: 'API-Endpunkt nicht gefunden.' });
  });

  return { app, intelLimiter, scienceLimiter, scienceClient };
}

async function startServer() {
  const { app } = createApp();
  const httpServer = http.createServer(app);
  const parsedPort = process.env.PORT ? Number.parseInt(process.env.PORT, 10) : 3000;
  const port = Number.isInteger(parsedPort) && parsedPort > 0 && parsedPort <= 65535 ? parsedPort : 3000;
  const isProduction = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: { server: httpServer },
      } as Record<string, unknown>,
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`[AEGIS-INTEL] Operations-Zentrale gestartet auf Port ${port}`);
  });
}

const isDirectEntry =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectEntry) {
  startServer().catch((err) => {
    console.error('[AEGIS-INTEL] Serverstart fehlgeschlagen:', err);
    process.exit(1);
  });
}
