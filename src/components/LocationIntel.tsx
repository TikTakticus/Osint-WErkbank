import React, { useState } from 'react';
import {
  MapPin,
  Building,
  Search,
  Sparkles,
  ShieldCheck,
  Activity,
  Compass,
  RefreshCw,
  CloudSun,
  Wind,
  Gauge,
  Droplets,
  Globe,
} from 'lucide-react';
import { CITIES_DATA } from '../data/intelligenceData';
import type { LocationDetail, LocationDossierResponse, ThreatLevel } from '../types/intel';
import { ProvenanceBadge, ScientificMetaBar } from './ScientificMetaBar';

interface LocationIntelProps {
  offlineMode?: boolean;
}

const DEFAULT_DEMO_LOCATIONS: LocationDetail[] = CITIES_DATA.map((loc) => ({
  ...loc,
  provenance: 'LOKALE SIMULATION / DEMO',
  admiralty: {
    reliability: 'F',
    credibility: '6',
    code: 'F6',
    rationale: 'Kuratierter lokaler Demonstrations-Bestand ohne Live-API-Abruf.',
  },
  icd203: {
    confidence: 'Niedrig',
    probabilityBand: 'Etwa gleich wahrscheinlich (45–55 %)',
    basis: 'Statischer Demo-Datensatz; für verifizierte Geokoordinaten & Wetterdaten Live-Abruf starten.',
  },
  ach: {
    primaryHypothesis: `${loc.city} ist als wirtschaftlicher bzw. administrativer Knotenpunkt strukturell relevant für KRITIS-Resilienz.`,
    alternativeHypotheses: [
      'Ohne aktuelle Ereignisdaten besteht reguläre zivile Grundlage ohne akute Sondergefährdung.',
    ],
    disconfirmingEvidence: [
      'Statischer Demo-Datensatz bildet keine tagesaktuellen Vorfälle oder Echtzeit-Messwerte ab.',
    ],
    intelligenceGaps: [
      'Keine Live-Geokodierung oder atmosphärische Telemetrie für diesen Datensatz geladen.',
      'Keine tagesaktuellen Behörden-Lageberichte angebunden.',
    ],
  },
}));

export const LocationIntel: React.FC<LocationIntelProps> = ({ offlineMode = false }) => {
  const [locations, setLocations] = useState<LocationDetail[]>(DEFAULT_DEMO_LOCATIONS);
  const [selectedLocation, setSelectedLocation] = useState<LocationDetail>(DEFAULT_DEMO_LOCATIONS[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const queryCustomLocation = async (queryText: string) => {
    const trimmed = queryText.trim();
    if (!trimmed) return;
    if (offlineMode) {
      setErrorMsg('Bunker-Modus aktiv: Externe Ortsaufklärungs- und Wissenschafts-API-Abfragen sind gesperrt.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/intel/location-dossier', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ locationQuery: trimmed }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.data) {
        throw new Error(json?.error || `Serverfehler (HTTP ${res.status})`);
      }
      const d = json.data as LocationDossierResponse;
      const geo = d.scientificTelemetry?.geocode;
      const newLoc: LocationDetail = {
        city: d.locationName || trimmed,
        country: geo?.country ? `${geo.country} (${geo.countryCode})` : 'Standort-Dossier',
        coordinates: d.coordinates || 'Nicht verfügbar',
        kritisIndex: typeof d.threatScore === 'number' ? d.threatScore : 50,
        threatLevel: (d.threatScore > 80 ? 'CRITICAL' : d.threatScore > 60 ? 'HIGH' : 'ELEVATED') as ThreatLevel,
        overview: d.strategicSignificance || 'Standortdossier generiert.',
        criticalInfrastructures: Array.isArray(d.criticalInfrastructure)
          ? d.criticalInfrastructure.map((item) => ({
              name: item.name || 'Kritische Infrastruktur',
              type: item.type || 'Infrastruktur',
              protectionStatus: item.protectionStatus || item.status || 'UNVERIFIED',
            }))
          : [],
        intelligenceHubs: Array.isArray(d.intelligencePresence)
          ? d.intelligencePresence.map((p) => `${p.agency}: ${p.role}`)
          : [],
        activeSensors: d.scientificTelemetry?.weather ? 2 : d.scientificTelemetry?.geocode ? 1 : 0,
        recentEvents: Array.isArray(d.historicalIntelligenceEvents) ? d.historicalIntelligenceEvents : [],
        provenance: d.provenance || 'LOKALE SIMULATION / DEMO',
        admiralty: d.admiralty,
        icd203: d.icd203,
        ach: d.ach,
        scientificTelemetry: d.scientificTelemetry,
        generatedAtUtc: d.generatedAtUtc,
      };
      setLocations((prev) => [
        newLoc,
        ...prev.filter((item) => item.city.toLowerCase() !== newLoc.city.toLowerCase()),
      ]);
      setSelectedLocation(newLoc);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Verbindungsfehler bei der Ortsaufklärung.');
    } finally {
      setLoading(false);
    }
  };

  const getThreatBadge = (sev: ThreatLevel) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/40';
      case 'HIGH':
        return 'bg-orange-500/20 text-orange-300 border-orange-500/40';
      case 'ELEVATED':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      default:
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
    }
  };

  const geo = selectedLocation.scientificTelemetry?.geocode;
  const weather = selectedLocation.scientificTelemetry?.weather;

  return (
    <div className="space-y-6">
      {/* Top Search & Command Bar */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Compass className="w-5 h-5 text-emerald-400" />
            <h3 className="font-mono text-sm font-bold text-white tracking-wide">
              GEO-INTELLIGENCE // ORTSAUFKLÄRUNG & LIVE-WISSENSCHAFTS-TELEMETRIE
            </h3>
          </div>
          <div className="flex items-center space-x-2">
            <ProvenanceBadge tag="LIVE-WISSENSCHAFTS-API" compact />
            <span className="text-[11px] font-mono text-slate-400">
              Nominatim (OSM) + Open-Meteo + STANAG 2511 / ACH
            </span>
          </div>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-500 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && queryCustomLocation(searchQuery)}
              placeholder="Beliebigen Ort abfragen (z.B. München, Reykjavik, Tokio, Genf, Rostock)..."
              className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-9 pr-3 py-2 text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button
            onClick={() => queryCustomLocation(searchQuery)}
            disabled={loading}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white font-mono text-xs font-bold rounded-lg transition flex items-center space-x-1.5 shrink-0"
          >
            {loading ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>RUFE DATEN AB...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>ORT & TELEMETRIE ABRUFEN</span>
              </>
            )}
          </button>
        </div>
        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs font-mono">
            FEHLER: {errorMsg}
          </div>
        )}
      </div>

      {/* Grid: Location Selector & In-Depth Dossier */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Location List (4 cols) */}
        <div className="lg:col-span-4 space-y-3">
          <h4 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
            Verfügbare Standorte & Zielobjekte ({locations.length}):
          </h4>
          <div className="space-y-2">
            {locations.map((loc) => {
              const isSelected = selectedLocation.city.toLowerCase() === loc.city.toLowerCase();
              return (
                <div
                  key={`${loc.city.toLowerCase()}-${loc.country}`}
                  onClick={() => setSelectedLocation(loc)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition ${
                    isSelected
                      ? 'bg-slate-900 border-emerald-500/60 shadow-lg shadow-emerald-950/40'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center space-x-2 min-w-0">
                      <MapPin className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-emerald-400' : 'text-slate-500'}`} />
                      <span className="font-mono text-xs font-bold text-white truncate">{loc.city}</span>
                      <span className="text-[11px] text-slate-400 truncate">({loc.country})</span>
                    </div>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border shrink-0 ${getThreatBadge(loc.threatLevel)}`}>
                      {loc.threatLevel}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span>KRITIS-Score: <strong className="text-emerald-400">{loc.kritisIndex}/100</strong></span>
                    <span className="text-[10px] text-cyan-400">
                      {loc.scientificTelemetry?.geocode ? 'OSM+METEO LIVE' : 'DEMO-CACHE'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right: Detailed Dossier (8 cols) */}
        <div className="lg:col-span-8 bg-slate-900/90 border border-slate-800 rounded-xl p-6 shadow-xl space-y-6">
          {/* Header Info */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-2xl font-black font-mono text-white">
                  {selectedLocation.city}
                </span>
                <span className="text-sm font-semibold text-emerald-400">
                  {selectedLocation.country}
                </span>
                <button
                  type="button"
                  onClick={() => queryCustomLocation(selectedLocation.city)}
                  disabled={loading || offlineMode}
                  className="px-2 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 border border-cyan-500/40 text-cyan-300 font-mono text-[10px] transition"
                  title="Live-Geokodierung & Open-Meteo Wetter für diesen Standort abrufen"
                >
                  LIVE-TELEMETRIE AKTUALISIEREN
                </button>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-1">
                KOORDINATEN: <span className="text-slate-200">{selectedLocation.coordinates}</span>
              </p>
            </div>

            <div className="flex items-center space-x-3 font-mono text-xs">
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-center">
                <span className="text-[10px] text-slate-500 block">MODELL-SCORE</span>
                <span className="text-emerald-400 font-bold text-sm">{selectedLocation.kritisIndex} / 100</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-center">
                <span className="text-[10px] text-slate-500 block">EINSTUFUNG</span>
                <span className={`inline-block mt-0.5 px-2 py-0.5 rounded border font-bold text-xs ${getThreatBadge(selectedLocation.threatLevel)}`}>
                  {selectedLocation.threatLevel}
                </span>
              </div>
            </div>
          </div>

          {/* LIVE SCIENTIFIC TELEMETRY PANEL (Nominatim + Open-Meteo) */}
          {(geo || weather) && (
            <div className="p-4 rounded-xl bg-cyan-950/20 border border-cyan-500/35 space-y-3 font-mono text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/20 pb-2">
                <div className="flex items-center space-x-2 text-cyan-300 font-bold">
                  <Globe className="w-4 h-4" />
                  <span>VERIFIZIERTE GEODATEN & ATMOSPHÄRISCHE MESSDATEN</span>
                </div>
                <ProvenanceBadge tag="LIVE-WISSENSCHAFTS-API" compact />
              </div>

              {geo && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] bg-slate-950/70 p-3 rounded-lg border border-slate-800">
                  <div>
                    <span className="text-slate-500 block">OSM NOMINATIM VERORTUNG:</span>
                    <span className="text-slate-200 font-sans">{geo.displayName}</span>
                  </div>
                  <div className="space-y-0.5">
                    <div className="flex justify-between">
                      <span className="text-slate-500">WGS84 (Lat / Lng):</span>
                      <span className="text-cyan-300 font-bold">{geo.lat.toFixed(5)}, {geo.lng.toFixed(5)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Land / ISO:</span>
                      <span className="text-slate-200">{geo.country} ({geo.countryCode})</span>
                    </div>
                    {geo.boundingBox && (
                      <div className="flex justify-between">
                        <span className="text-slate-500">Bounding-Box (S/N/W/E):</span>
                        <span className="text-slate-300">
                          {geo.boundingBox.map((n) => n.toFixed(2)).join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {weather && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                      <span className="text-[10px] text-slate-500 flex items-center space-x-1">
                        <CloudSun className="w-3 h-3 text-cyan-400" />
                        <span>TEMPERATUR</span>
                      </span>
                      <span className="text-base font-bold text-white block mt-0.5">{weather.temperatureC.toFixed(1)} °C</span>
                      <span className="text-[10px] text-cyan-300">{weather.weatherLabel}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                      <span className="text-[10px] text-slate-500 flex items-center space-x-1">
                        <Wind className="w-3 h-3 text-cyan-400" />
                        <span>WIND (10m)</span>
                      </span>
                      <span className="text-base font-bold text-white block mt-0.5">{weather.windSpeedKmh.toFixed(1)} km/h</span>
                      <span className="text-[10px] text-slate-400">Open-Meteo</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                      <span className="text-[10px] text-slate-500 flex items-center space-x-1">
                        <Gauge className="w-3 h-3 text-cyan-400" />
                        <span>LUFTDRUCK</span>
                      </span>
                      <span className="text-base font-bold text-white block mt-0.5">{weather.surfacePressureHpa.toFixed(0)} hPa</span>
                      <span className="text-[10px] text-slate-400">
                        {weather.elevationM !== undefined ? `Höhe: ${weather.elevationM} m` : 'Bodendruck'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-950/80 border border-slate-800">
                      <span className="text-[10px] text-slate-500 flex items-center space-x-1">
                        <Droplets className="w-3 h-3 text-cyan-400" />
                        <span>LUFTFEUCHTE</span>
                      </span>
                      <span className="text-base font-bold text-white block mt-0.5">{weather.relativeHumidityPct} %</span>
                      <span className="text-[10px] text-slate-400">Stand: {weather.observedAt}</span>
                    </div>
                  </div>

                  {weather.hourly.length > 0 && (
                    <div className="p-2.5 rounded-lg bg-slate-950/60 border border-slate-800">
                      <span className="text-[10px] text-slate-400 block mb-1.5">
                        ZEITREIHE (OPEN-METEO 2h-SCHRITTE, TEMPERATUR / NIEDERSCHLAG):
                      </span>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-[10px]">
                        {weather.hourly.map((pt, i) => (
                          <div key={i} className="p-1.5 rounded bg-slate-900 border border-slate-800 text-center">
                            <span className="text-slate-500 block">{pt.time.slice(11, 16)} UTC</span>
                            <span className="text-white font-bold">{pt.temperatureC.toFixed(1)}°C</span>
                            <span className="text-cyan-400 block">{pt.precipitationProbabilityPct}%</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Analytical Metadata: Provenance, NATO Admiralty, ICD-203, ACH & Export */}
          <ScientificMetaBar
            dossierType="LOCATION_DOSSIER"
            title={`Standortdossier ${selectedLocation.city}`}
            provenance={selectedLocation.provenance || 'LOKALE SIMULATION / DEMO'}
            admiralty={selectedLocation.admiralty}
            icd203={selectedLocation.icd203}
            ach={selectedLocation.ach}
            payload={selectedLocation}
            generatedAtUtc={selectedLocation.generatedAtUtc}
          />

          {/* Overview Statement */}
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
            <span className="text-xs font-mono text-emerald-400 font-bold block mb-1">
              STRATEGISCHE EINORDNUNG:
            </span>
            <p className="text-xs text-slate-200 leading-relaxed font-sans">
              {selectedLocation.overview}
            </p>
          </div>

          {/* Critical Infrastructure (KRITIS) */}
          <div>
            <h4 className="text-xs font-mono font-bold text-white mb-2 flex items-center space-x-2">
              <Building className="w-3.5 h-3.5 text-emerald-400" />
              <span>KRITISCHE INFRASTRUKTUR (KRITIS):</span>
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
              {selectedLocation.criticalInfrastructures.map((kritis, idx) => (
                <div key={idx} className="p-2.5 bg-slate-950 rounded border border-slate-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-200">{kritis.name}</span>
                  </div>
                  <div className="flex items-center justify-between mt-1 text-[11px]">
                    <span className="text-slate-400">{kritis.type}</span>
                    <span className="text-emerald-400 font-bold">{kritis.protectionStatus}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Intelligence Hubs */}
          <div>
            <h4 className="text-xs font-mono font-bold text-white mb-2 flex items-center space-x-2">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>BEHÖRDEN- & INSTITUTIONSPRÄSENZ:</span>
            </h4>
            <div className="space-y-1.5 text-xs font-mono">
              {selectedLocation.intelligenceHubs.map((hub, idx) => (
                <div key={idx} className="p-2 bg-slate-950 rounded border border-slate-800 text-slate-300 flex items-center space-x-2">
                  <span className="text-emerald-400 font-bold">›</span>
                  <span>{hub}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Events */}
          <div>
            <h4 className="text-xs font-mono font-bold text-white mb-2 flex items-center space-x-2">
              <Activity className="w-3.5 h-3.5 text-amber-400" />
              <span>HISTORISCHE & RELEVANTE EREIGNISSE:</span>
            </h4>
            <div className="space-y-1.5 text-xs font-mono">
              {selectedLocation.recentEvents.map((evt, idx) => (
                <div key={idx} className="p-2 bg-slate-950 rounded border border-slate-800 text-slate-300 flex items-center space-x-2">
                  <span className="text-amber-400 font-bold">●</span>
                  <span>{evt}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
