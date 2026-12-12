export type AgencyId = 'ALL' | 'BND' | 'BfV' | 'MAD' | 'BKA' | 'BUNDESPOLIZEI' | 'NATO';

export type ThreatLevel = 'LOW' | 'GUARDED' | 'ELEVATED' | 'HIGH' | 'CRITICAL';

export type ProvenanceTag =
  | 'LIVE-WISSENSCHAFTS-API'
  | 'KI-SYNTHESE / HYPOTHESE'
  | 'LOKALE SIMULATION / DEMO';

// NATO Admiralty System (STANAG 2511)
export type AdmiraltyReliability = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';
export type AdmiraltyCredibility = '1' | '2' | '3' | '4' | '5' | '6';

export interface AdmiraltyRating {
  reliability: AdmiraltyReliability;
  credibility: AdmiraltyCredibility;
  code: string; // e.g. "B2", "F6"
  rationale: string;
}

// ICD-203 Analytic Standards
export type Icd203Confidence = 'Niedrig' | 'Mittel' | 'Hoch';

export type Icd203ProbabilityBand =
  | 'Nahezu sicher (95–99 %)'
  | 'Sehr wahrscheinlich (80–95 %)'
  | 'Wahrscheinlich (55–80 %)'
  | 'Etwa gleich wahrscheinlich (45–55 %)'
  | 'Unwahrscheinlich (20–45 %)'
  | 'Sehr unwahrscheinlich (5–20 %)'
  | 'Nahezu ausgeschlossen (1–5 %)';

export interface Icd203Assessment {
  confidence: Icd203Confidence;
  probabilityBand: Icd203ProbabilityBand;
  basis: string;
}

// Structured Analytic Technique: Analysis of Competing Hypotheses (ACH)
export interface AchAnalysis {
  primaryHypothesis: string;
  alternativeHypotheses: string[];
  disconfirmingEvidence: string[];
  intelligenceGaps: string[];
}

export interface ScientificGeocode {
  displayName: string;
  lat: number;
  lng: number;
  country: string;
  countryCode: string;
  boundingBox?: [number, number, number, number]; // [south, north, west, east]
  provenance: ProvenanceTag;
  sourceName: string;
}

export interface ScientificWeatherHourlyPoint {
  time: string;
  temperatureC: number;
  precipitationProbabilityPct: number;
}

export interface ScientificWeather {
  temperatureC: number;
  relativeHumidityPct: number;
  surfacePressureHpa: number;
  windSpeedKmh: number;
  weatherCode: number;
  weatherLabel: string;
  observedAt: string;
  elevationM?: number;
  hourly: ScientificWeatherHourlyPoint[];
  provenance: ProvenanceTag;
  sourceName: string;
}

export interface GeoScientificTelemetry {
  geocode?: ScientificGeocode;
  weather?: ScientificWeather;
}

export interface UsgsEarthquakeEvent {
  id: string;
  title: string;
  place: string;
  magnitude: number;
  depthKm: number;
  lat: number;
  lng: number;
  timeIso: string;
  url: string;
  tsunami: boolean;
  provenance: ProvenanceTag;
}

export interface NasaEonetEvent {
  id: string;
  title: string;
  category: string;
  categoryId: string;
  lat: number;
  lng: number;
  dateIso: string;
  link: string;
  provenance: ProvenanceTag;
}

export interface SitrepReport {
  classification: string;
  threatLevel: ThreatLevel;
  defconLevel: number;
  summary: string;
  geopoliticalDevelopments: string[];
  intelligenceAgenciesAssessment: {
    BND: string;
    BfV: string;
    MAD: string;
    BKA_Polizei: string;
  };
  criticalInfrastructureRisks: string[];
  recommendedCountermeasures: string[];
  confidenceScore: number;
  provenance: ProvenanceTag;
  admiralty: AdmiraltyRating;
  icd203: Icd203Assessment;
  ach: AchAnalysis;
  generatedAtUtc?: string;
}

export interface SentimentNarrative {
  narrative: string;
  frequency: string;
  origin: string;
  polarization: string;
}

export interface DisinformationCampaign {
  topic: string;
  threatLevel: string;
  vector: string;
  status: string;
}

export interface SentimentReport {
  overallSentimentScore: number;
  publicMoodSummary: string;
  tensionsIndex: number;
  dominantNarratives: SentimentNarrative[];
  disinformationCampaigns: DisinformationCampaign[];
  extremismTrends: {
    rechtsextremismus: string;
    linksextremismus: string;
    auslaenderExtremismus: string;
    desinformationsGefahr: string;
  };
  trendingHashtags: string[];
  provenance: ProvenanceTag;
  admiralty: AdmiraltyRating;
  icd203: Icd203Assessment;
  ach: AchAnalysis;
  generatedAtUtc?: string;
}

export interface LocationDossierResponse {
  locationName: string;
  coordinates: string;
  strategicSignificance: string;
  threatScore: number;
  intelligencePresence: { agency: string; role: string }[];
  criticalInfrastructure: { name: string; type: string; status?: string; protectionStatus?: string }[];
  knownSurveillanceVectors: string[];
  historicalIntelligenceEvents: string[];
  provenance: ProvenanceTag;
  admiralty: AdmiraltyRating;
  icd203: Icd203Assessment;
  ach: AchAnalysis;
  scientificTelemetry?: GeoScientificTelemetry;
  generatedAtUtc?: string;
}

export interface GeopoliticalIncident {
  id: string;
  title: string;
  region: string;
  country: string;
  coordinates: [number, number]; // [lat, lng]
  timestamp: string;
  severity: ThreatLevel;
  agency: AgencyId;
  category: 'CYBER' | 'TERROR' | 'SPIONAGE' | 'MILITAER' | 'KRITIS' | 'DESINFORMATION' | 'UNRUHE';
  description: string;
  actionTaken: string;
  sourceVerification: string;
  isLive: boolean;
}

export interface AgencyDossier {
  id: AgencyId;
  name: string;
  fullName: string;
  ministry: string;
  hqLocation: string;
  jurisdiction: string;
  focusAreas: string[];
  headcountEst: string;
  currentAlertStatus: ThreatLevel;
  recentOperations: string[];
  politicalThreatsTracked: string[];
  legalBasis: string;
}

export interface PoliticalMovement {
  id: string;
  name: string;
  category: 'RECHTSEXTREMISMUS' | 'LINKSEXTREMISMUS' | 'ISLAMISMUS' | 'HYBRID_DESINFORMATION' | 'REICHSBUERGER';
  threatLevel: ThreatLevel;
  memberEstimate: string;
  violencePotential: 'Gering' | 'Mittel' | 'Hoch' | 'Sehr Hoch';
  keyChannels: string[];
  coreNarratives: string[];
  currentWatchlistAlert: string;
}

export interface CctvFeed {
  id: string;
  title: string;
  location: string;
  city: string;
  country: string;
  coordinates: string;
  feedType: 'STRASSE' | 'REGIERUNGSVIERTEL' | 'HAFEN' | 'FLUGHAFEN' | 'KRITIS' | 'GRENZE';
  status: 'ONLINE' | 'INTERMITTENT' | 'ENCRYPTED';
  fps: number;
  detectedObjects: {
    label: string;
    count: number;
    threatScore: number;
  }[];
  nightVisionAvailable: boolean;
  thermalAvailable: boolean;
  sampleVideoType: 'street' | 'crowd' | 'port' | 'traffic' | 'building' | 'border';
}

export interface BiometricRecord {
  id: string;
  targetCode: string;
  alias: string;
  realNameEncrypted: string;
  nationality: string;
  status: 'WANTED_INTERPOL' | 'OBSERVED_BfV' | 'ARRESTED' | 'SUSPECT_TERROR' | 'CLEARED';
  threatLevel: ThreatLevel;
  facialMeshPoints: number;
  pupilDistanceMm: number;
  biometricMatchConfidence: number;
  lastKnownCoordinates: string;
  affiliations: string[];
  fingerprintHash: string;
  photoUrl: string;
  notes: string;
}

export interface LocationDetail {
  city: string;
  country: string;
  coordinates: string;
  kritisIndex: number; // 0-100
  threatLevel: ThreatLevel;
  overview: string;
  criticalInfrastructures: {
    name: string;
    type: string;
    protectionStatus: string;
  }[];
  intelligenceHubs: string[];
  activeSensors: number;
  recentEvents: string[];
  provenance?: ProvenanceTag;
  admiralty?: AdmiraltyRating;
  icd203?: Icd203Assessment;
  ach?: AchAnalysis;
  scientificTelemetry?: GeoScientificTelemetry;
  generatedAtUtc?: string;
}
