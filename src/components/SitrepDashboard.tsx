import React, { useState } from 'react';
import {
  Shield,
  MapPin,
  Sparkles,
  Radio,
  Search,
  RefreshCw,
  Eye,
  Crosshair,
  FileText
} from 'lucide-react';
import { AgencyId, GeopoliticalIncident, SitrepReport, ThreatLevel } from '../types/intel';
import { GEOPOLITICAL_INCIDENTS } from '../data/intelligenceData';
import { ProvenanceBadge, ScientificMetaBar } from './ScientificMetaBar';

interface SitrepDashboardProps {
  selectedAgency: AgencyId;
  onSelectIncident: (incident: GeopoliticalIncident) => void;
  offlineMode: boolean;
}

export const SitrepDashboard: React.FC<SitrepDashboardProps> = ({
  selectedAgency,
  onSelectIncident,
  offlineMode
}) => {
  const [incidents] = useState<GeopoliticalIncident[]>(GEOPOLITICAL_INCIDENTS);
  const [selectedSeverity, setSelectedSeverity] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMapIncident, setSelectedMapIncident] = useState<GeopoliticalIncident | null>(null);

  // AI Sitrep State
  const [aiSitrepLoading, setAiSitrepLoading] = useState(false);
  const [aiSitrepData, setAiSitrepData] = useState<SitrepReport | null>(null);
  const [aiSitrepError, setAiSitrepError] = useState<string | null>(null);
  const [customRegion, setCustomRegion] = useState('Deutschland & NATO-Ostflanke');
  const [customTopic, setCustomTopic] = useState('Hybride Sabotage an KRITIS & Cyber-Resilienz');

  const filteredIncidents = incidents.filter((inc) => {
    if (selectedAgency !== 'ALL' && inc.agency !== selectedAgency) return false;
    if (selectedSeverity !== 'ALL' && inc.severity !== selectedSeverity) return false;
    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      return (
        inc.title.toLowerCase().includes(q) ||
        inc.region.toLowerCase().includes(q) ||
        inc.description.toLowerCase().includes(q) ||
        inc.category.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const generateLiveSitrep = async () => {
    if (offlineMode) {
      setAiSitrepError('Bunker-Modus aktiv: Externe Lagebericht-Abfragen sind gesperrt.');
      return;
    }
    setAiSitrepLoading(true);
    setAiSitrepError(null);
    try {
      const response = await fetch('/api/intel/sitrep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          region: customRegion,
          agency: selectedAgency === 'ALL' ? 'Integriertes Lagezentrum (BND/BfV/MAD/BKA)' : selectedAgency,
          topic: customTopic,
          timeframe: 'Tagesaktuell 24h'
        })
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success || !result?.data) {
        throw new Error(result?.error || `Serverfehler (HTTP ${response.status})`);
      }
      setAiSitrepData(result.data as SitrepReport);
    } catch (err) {
      setAiSitrepError(err instanceof Error ? err.message : 'Verbindungsfehler zum Lagezentrum-Server.');
    } finally {
      setAiSitrepLoading(false);
    }
  };

  const getSeverityBadge = (sev: ThreatLevel) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/50 animate-pulse';
      case 'HIGH':
        return 'bg-orange-500/20 text-orange-300 border-orange-500/40';
      case 'ELEVATED':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      case 'GUARDED':
        return 'bg-blue-500/20 text-blue-300 border-blue-500/40';
      case 'LOW':
      default:
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
    }
  };

  // Map Hotspots (local illustrative dataset)
  const mapHotspots = [
    { name: 'Berlin (Regierung/GTAZ)', x: '52%', y: '36%', incId: 'INC-2026-0905', sev: 'ELEVATED' },
    { name: 'Frankfurt (DE-CIX/FRA)', x: '49%', y: '44%', incId: 'INC-2026-0902', sev: 'HIGH' },
    { name: 'Ostsee (Kabel-Korridor)', x: '54%', y: '28%', incId: 'INC-2026-0901', sev: 'CRITICAL' },
    { name: 'Munster (Bundeswehr)', x: '50%', y: '37%', incId: 'INC-2026-0903', sev: 'HIGH' },
    { name: 'Kiew (Kriegszone)', x: '63%', y: '40%', incId: 'INC-2026-0907', sev: 'CRITICAL' },
    { name: 'Taiwan-Straße (Marine)', x: '82%', y: '58%', incId: 'INC-2026-0906', sev: 'HIGH' }
  ];

  return (
    <div className="space-y-6">
      {/* Demo Ticker with Explicit Epistemic Provenance */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
        <div className="flex items-center space-x-2 shrink-0">
          <ProvenanceBadge tag="LOKALE SIMULATION / DEMO" compact />
          <span className="font-bold text-amber-300">SZENARIO-FEED</span>
          <span className="text-slate-500">|</span>
        </div>
        <div className="overflow-hidden whitespace-nowrap text-slate-300 truncate text-[11px] flex-1 min-w-[200px]">
          Illustrative Demo-Übungsmeldungen (BND / BfV / MAD / BKA Szenario-Katalog) – Echte Live-Wissenschaftsdaten (USGS, NASA EONET, Nominatim, Open-Meteo) unter „Orte & Geo-Intel“ und „Satelliten-Aufklärung“.
        </div>
        <div className="shrink-0 flex items-center space-x-2 text-[10px] text-slate-400">
          <Radio className="w-3.5 h-3.5 text-amber-400" />
          <span>STANAG 2511: F6</span>
        </div>
      </div>

      {/* Main Grid: Interactive Map & Tactical List */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Left Column: Tactical Map & AI Generator (7 cols) */}
        <div className="xl:col-span-7 space-y-6">
          {/* Tactical Map Container */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden shadow-2xl relative">
            <div className="bg-slate-950/80 px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <Crosshair className="w-4 h-4 text-emerald-400" />
                <h3 className="font-mono text-xs font-bold text-white tracking-wider">
                  SZENARIO-LAGEKARTE // DEMO-HOTSPOTS
                </h3>
              </div>
              <ProvenanceBadge tag="LOKALE SIMULATION / DEMO" compact />
            </div>

            {/* Map Canvas Graphic */}
            <div className="relative aspect-[16/9] w-full bg-slate-950 overflow-hidden flex items-center justify-center border-b border-slate-800/80">
              {/* Radar Grid Overlay */}
              <div
                className="absolute inset-0 opacity-20 pointer-events-none"
                style={{
                  backgroundImage: `radial-gradient(circle at center, rgba(16, 185, 129, 0.25) 0, transparent 70%), linear-gradient(rgba(16, 185, 129, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(16, 185, 129, 0.1) 1px, transparent 1px)`,
                  backgroundSize: '100% 100%, 30px 30px, 30px 30px'
                }}
              />

              {/* World Contour SVG Vector */}
              <svg className="w-full h-full opacity-40 text-slate-700" viewBox="0 0 1000 550" fill="currentColor">
                <path d="M150,120 Q190,80 250,90 T320,130 T280,210 T190,260 T140,200 Z" opacity="0.6" />
                <path d="M220,290 Q270,320 290,400 T260,490 T210,430 T200,320 Z" opacity="0.6" />
                <path d="M470,110 Q540,100 580,140 T560,210 T490,230 T450,160 Z" opacity="0.8" className="text-emerald-900/60" />
                <path d="M580,110 Q700,90 850,140 T890,280 T760,350 T600,240 Z" opacity="0.6" />
                <path d="M480,240 Q570,250 580,360 T510,480 T440,380 T450,260 Z" opacity="0.6" />
              </svg>

              {/* Concentric Radar Circles */}
              <div className="absolute w-[450px] h-[450px] rounded-full border border-emerald-500/20 pointer-events-none animate-pulse"></div>
              <div className="absolute w-[250px] h-[250px] rounded-full border border-emerald-500/30 pointer-events-none"></div>

              {/* Radar Sweep Line */}
              <div
                className="absolute inset-0 pointer-events-none origin-center animate-[spin_10s_linear_infinite]"
                style={{
                  background: 'conic-gradient(from 0deg, rgba(16, 185, 129, 0.25) 0deg, transparent 60deg, transparent 360deg)'
                }}
              />

              {/* Hotspots */}
              {mapHotspots.map((spot, idx) => {
                const targetInc = incidents.find(i => i.id === spot.incId);
                const isCritical = spot.sev === 'CRITICAL';
                return (
                  <button
                    key={idx}
                    onClick={() => {
                      if (targetInc) {
                        setSelectedMapIncident(targetInc);
                        onSelectIncident(targetInc);
                      }
                    }}
                    style={{ left: spot.x, top: spot.y }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 group z-20 focus:outline-none"
                  >
                    <div className="relative flex items-center justify-center">
                      <span className={`animate-ping absolute inline-flex h-6 w-6 rounded-full opacity-75 ${
                        isCritical ? 'bg-rose-500' : 'bg-amber-500'
                      }`} />
                      <div className={`w-3.5 h-3.5 rounded-full border-2 border-slate-950 flex items-center justify-center ${
                        isCritical ? 'bg-rose-500 shadow-rose-500/80 shadow-lg' : 'bg-amber-500 shadow-amber-500/80 shadow-lg'
                      }`}>
                        <div className="w-1.5 h-1.5 rounded-full bg-white" />
                      </div>
                    </div>
                    <div className="absolute left-1/2 -translate-x-1/2 bottom-5 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900/95 border border-emerald-500/40 text-[10px] font-mono px-2 py-1 rounded text-white whitespace-nowrap shadow-xl z-30">
                      <span className="font-bold text-emerald-400">{spot.name}</span>
                      <div className="text-slate-400">{spot.sev} DEMO-SZENARIO</div>
                    </div>
                  </button>
                );
              })}

              {/* Map Footer HUD */}
              <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[10px] font-mono text-slate-400 bg-slate-950/70 backdrop-blur px-3 py-1.5 rounded border border-slate-800">
                <div className="flex items-center space-x-3">
                  <span className="text-emerald-400">REFERENZ: 52.5200° N, 13.4050° E</span>
                  <span className="hidden sm:inline text-slate-500">|</span>
                  <span className="hidden sm:inline">SCHEMATISCHE SZENARIO-ÜBERSICHT</span>
                </div>
                <span className="text-slate-300">KLICK AUF PIN FÜR DETAILS</span>
              </div>
            </div>

            {selectedMapIncident && (
              <div className="p-3 bg-slate-950 border-t border-slate-800 flex items-center justify-between gap-4 font-mono text-xs">
                <div className="flex items-center space-x-3">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${getSeverityBadge(selectedMapIncident.severity)}`}>
                    {selectedMapIncident.severity}
                  </span>
                  <div>
                    <h4 className="text-white font-bold">{selectedMapIncident.title}</h4>
                    <p className="text-[11px] text-slate-400">{selectedMapIncident.region} // {selectedMapIncident.agency}</p>
                  </div>
                </div>
                <button
                  onClick={() => onSelectIncident(selectedMapIncident)}
                  className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded text-xs flex items-center space-x-1"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>VOLLANALYSE</span>
                </button>
              </div>
            )}
          </div>

          {/* Structured Analytical SITREP Generator */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center space-x-2">
                <div className="p-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                  <Sparkles className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-mono text-sm font-bold text-white tracking-wide">
                    STRUKTURIERTE LAGEANALYSE // STANAG 2511 · ICD-203 · ACH
                  </h3>
                  <p className="text-xs text-slate-400">
                    Hypothesenbasierte Lagebewertung (Gemini 4 Hydrogen mit Fallback-Transparenz)
                  </p>
                </div>
              </div>
              <button
                onClick={generateLiveSitrep}
                disabled={aiSitrepLoading}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white font-mono text-xs font-bold transition flex items-center space-x-2 shadow-lg shadow-emerald-950"
              >
                {aiSitrepLoading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-white" />
                    <span>SYNTHETISIERE...</span>
                  </>
                ) : (
                  <>
                    <FileText className="w-4 h-4 text-white" />
                    <span>LAGEBERICHT GENERIEREN</span>
                  </>
                )}
              </button>
            </div>

            {/* Config Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
              <div>
                <label className="text-slate-400 block mb-1">ZIELREGION / LAND / STADT:</label>
                <input
                  type="text"
                  value={customRegion}
                  onChange={(e) => setCustomRegion(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
                  placeholder="z.B. Berlin, Ostsee, Kiew, Taiwan..."
                />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">FOKUS / KRITISCHER SCHWERPUNKT:</label>
                <input
                  type="text"
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
                  placeholder="z.B. Spionage, Cyber-Attacke, Energie..."
                />
              </div>
            </div>

            {/* Error Banner */}
            {aiSitrepError && (
              <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs font-mono">
                FEHLER: {aiSitrepError}
              </div>
            )}

            {/* Generated AI Sitrep Result Card */}
            {aiSitrepData && (
              <div className="bg-slate-950 border border-emerald-500/30 rounded-lg p-4 space-y-4 font-mono text-xs">
                <ScientificMetaBar
                  dossierType="SITREP"
                  title={`SITREP ${customRegion}`}
                  provenance={aiSitrepData.provenance || 'LOKALE SIMULATION / DEMO'}
                  admiralty={aiSitrepData.admiralty}
                  icd203={aiSitrepData.icd203}
                  ach={aiSitrepData.ach}
                  payload={aiSitrepData}
                  generatedAtUtc={aiSitrepData.generatedAtUtc}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                  <div className="flex items-center space-x-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/40">
                      {aiSitrepData.classification}
                    </span>
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${getSeverityBadge(aiSitrepData.threatLevel)}`}>
                      {aiSitrepData.threatLevel}
                    </span>
                    <span className="text-slate-400">DEFCON {aiSitrepData.defconLevel}</span>
                  </div>
                  {aiSitrepData.generatedAtUtc && (
                    <span className="text-[10px] text-slate-500">UTC: {aiSitrepData.generatedAtUtc}</span>
                  )}
                </div>

                <p className="text-slate-200 leading-relaxed font-sans text-xs">
                  {aiSitrepData.summary}
                </p>

                {aiSitrepData.geopoliticalDevelopments?.length > 0 && (
                  <div className="pt-2 border-t border-slate-900">
                    <span className="text-cyan-400 font-bold">GEOPOLITISCHE ENTWICKLUNGEN:</span>
                    <ul className="list-disc list-inside text-slate-300 text-[11px] mt-1 space-y-0.5 font-sans">
                      {aiSitrepData.geopoliticalDevelopments.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {aiSitrepData.intelligenceAgenciesAssessment && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-2 border-t border-slate-900">
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-800">
                      <span className="text-emerald-400 font-bold">BND (Ausland):</span>
                      <p className="text-slate-300 text-[11px] mt-0.5 font-sans">{aiSitrepData.intelligenceAgenciesAssessment.BND}</p>
                    </div>
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-800">
                      <span className="text-emerald-400 font-bold">BfV (Inland & Spionage):</span>
                      <p className="text-slate-300 text-[11px] mt-0.5 font-sans">{aiSitrepData.intelligenceAgenciesAssessment.BfV}</p>
                    </div>
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-800">
                      <span className="text-emerald-400 font-bold">MAD (Bundeswehr):</span>
                      <p className="text-slate-300 text-[11px] mt-0.5 font-sans">{aiSitrepData.intelligenceAgenciesAssessment.MAD}</p>
                    </div>
                    <div className="p-2 rounded bg-slate-900/60 border border-slate-800">
                      <span className="text-emerald-400 font-bold">BKA / Polizei (KRITIS):</span>
                      <p className="text-slate-300 text-[11px] mt-0.5 font-sans">{aiSitrepData.intelligenceAgenciesAssessment.BKA_Polizei}</p>
                    </div>
                  </div>
                )}

                {aiSitrepData.recommendedCountermeasures && (
                  <div className="pt-2 border-t border-slate-900">
                    <span className="text-amber-400 font-bold">EMPFOHLENE MASSNAHMEN:</span>
                    <ul className="list-disc list-inside text-slate-300 text-[11px] mt-1 space-y-0.5 font-sans">
                      {aiSitrepData.recommendedCountermeasures.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Local Demo Incidents Feed (5 cols) */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-xs font-bold text-white flex items-center space-x-2">
                <Shield className="w-4 h-4 text-emerald-400" />
                <span>SZENARIO-VORFÄLLE ({filteredIncidents.length})</span>
              </h3>
              <div className="flex items-center space-x-2">
                <ProvenanceBadge tag="LOKALE SIMULATION / DEMO" compact />
                <span className="text-[11px] font-mono text-slate-400">
                  FILTER: {selectedAgency}
                </span>
              </div>
            </div>

            {/* Filter & Search Bar */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Suche nach Ort, Vorfall, Spionage, Cyber..."
                  className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-mono"
                />
              </div>

              <div className="flex items-center space-x-1 overflow-x-auto text-[10px] font-mono py-1">
                {['ALL', 'CRITICAL', 'HIGH', 'ELEVATED'].map((sev) => (
                  <button
                    key={sev}
                    onClick={() => setSelectedSeverity(sev)}
                    className={`px-2 py-0.5 rounded border transition whitespace-nowrap ${
                      selectedSeverity === sev
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                        : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </div>

            {/* Incidents List */}
            <div className="space-y-2.5 max-h-[720px] overflow-y-auto pr-1">
              {filteredIncidents.length === 0 ? (
                <div className="p-6 text-center font-mono text-xs text-slate-400 bg-slate-950 border border-slate-800/80 rounded-lg">
                  Keine Vorfälle für die gewählten Filterkriterien gefunden.
                </div>
              ) : (
                filteredIncidents.map((incident) => (
                  <div
                    key={incident.id}
                    onClick={() => onSelectIncident(incident)}
                    className="p-3 bg-slate-950 border border-slate-800/80 hover:border-emerald-500/50 rounded-lg cursor-pointer transition group shadow-md"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5 font-mono text-[10px]">
                      <div className="flex items-center space-x-2">
                        <span className={`px-1.5 py-0.5 rounded font-bold border ${getSeverityBadge(incident.severity)}`}>
                          {incident.severity}
                        </span>
                        <span className="text-emerald-400 font-bold">{incident.agency}</span>
                        <span className="text-slate-500">•</span>
                        <span className="text-slate-400">{incident.category}</span>
                      </div>
                      <span className="text-amber-400/80 font-bold">DEMO</span>
                    </div>

                    <h4 className="text-xs font-bold text-slate-100 group-hover:text-emerald-400 transition font-sans">
                      {incident.title}
                    </h4>

                    <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                      {incident.description}
                    </p>

                    <div className="mt-2.5 pt-2 border-t border-slate-900 flex items-center justify-between text-[10px] font-mono text-slate-500">
                      <span className="flex items-center space-x-1">
                        <MapPin className="w-3 h-3 text-slate-400" />
                        <span>{incident.region}</span>
                      </span>
                      <span className="text-slate-400">{incident.timestamp}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
