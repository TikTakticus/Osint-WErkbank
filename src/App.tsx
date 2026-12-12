import { useState } from 'react';
import {
  Map,
  Building2,
  MessageSquare,
  Compass,
  Camera,
  Satellite,
  ScanFace,
  Lock,
  Network,
  Download,
  AlertTriangle,
  Scale
} from 'lucide-react';
import { Header } from './components/Header';
import { SitrepDashboard } from './components/SitrepDashboard';
import { AgenciesAndPolitics } from './components/AgenciesAndPolitics';
import { SocialSentimentAnalysis } from './components/SocialSentimentAnalysis';
import { LocationIntel } from './components/LocationIntel';
import { CctvSurveillanceGrid } from './components/CctvSurveillanceGrid';
import { SatelliteReconnaissance } from './components/SatelliteReconnaissance';
import { BiometricDatabase } from './components/BiometricDatabase';
import { EncryptedCommunication } from './components/EncryptedCommunication';
import { ApiDataSources } from './components/ApiDataSources';
import { OfflineDesktopModal } from './components/OfflineDesktopModal';
import { IncidentDetailModal } from './components/IncidentDetailModal';
import { LegalDisclaimerModal } from './components/LegalDisclaimerModal';
import { AgencyId, GeopoliticalIncident } from './types/intel';

type TabId = 'sitrep' | 'agencies' | 'sentiment' | 'locations' | 'cctv' | 'satellite' | 'biometrics' | 'crypto' | 'apis';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('sitrep');
  const [selectedAgency, setSelectedAgency] = useState<AgencyId>('ALL');
  const [offlineMode, setOfflineMode] = useState<boolean>(false);
  const [desktopModalOpen, setDesktopModalOpen] = useState<boolean>(false);
  const [legalModalOpen, setLegalModalOpen] = useState<boolean>(false);
  const [selectedIncident, setSelectedIncident] = useState<GeopoliticalIncident | null>(null);

  const tabs = [
    { id: 'sitrep', label: 'LAGEZENTRUM & SITREP', icon: Map, badge: 'ACH' },
    { id: 'agencies', label: 'DIENSTE & POLITIK', icon: Building2, badge: 'DEMO' },
    { id: 'sentiment', label: 'DISKURS & OSINT', icon: MessageSquare, badge: 'ICD-203' },
    { id: 'locations', label: 'ORTE & GEO-INTEL', icon: Compass, badge: 'OSM+METEO' },
    { id: 'cctv', label: 'SENSOR-SIMULATION (8)', icon: Camera, badge: 'SIM' },
    { id: 'satellite', label: 'ERDBEOBACHTUNG & GIS', icon: Satellite, badge: 'GIBS/USGS' },
    { id: 'biometrics', label: 'OSINT-MEDIENFORENSIK', icon: ScanFace, badge: 'ELA/EXIF' },
    { id: 'crypto', label: 'KRYPTO-LABOR', icon: Lock, badge: 'AES-256-GCM' },
    { id: 'apis', label: 'API-SCHNITTSTELLEN', icon: Network, badge: 'OPEN DATA' },
  ] as const;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500/30 selection:text-emerald-200">
      {/* Unified Sticky Top Header & Navigation */}
      <div className="sticky top-0 z-40">
        <Header
          selectedAgency={selectedAgency}
          onSelectAgency={setSelectedAgency}
          offlineMode={offlineMode}
          onToggleOffline={() => setOfflineMode((prev) => !prev)}
          onOpenDesktopModal={() => setDesktopModalOpen(true)}
        />

        {/* Main Tactical Navigation Bar */}
        <nav className="bg-slate-950/90 border-b border-slate-900 backdrop-blur-md px-4 py-1.5 overflow-x-auto">
          <div className="flex items-center space-x-1 min-w-max">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-2 rounded-lg font-mono text-xs font-bold transition-all flex items-center space-x-2 ${
                    isActive
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/50 shadow-md shadow-emerald-950/40'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-400' : 'text-slate-500'}`} />
                  <span>{tab.label}</span>
                  {tab.badge && (
                    <span className={`px-1.5 py-0.5 rounded text-[9px] ${
                      isActive ? 'bg-emerald-500/30 text-emerald-200' : 'bg-slate-800 text-slate-400'
                    }`}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Main Content Area */}
      <main className="flex-1 p-4 md:p-6 max-w-[1800px] w-full mx-auto">
        {offlineMode && (
          <div className="mb-6 p-3 bg-amber-950/30 border border-amber-500/40 rounded-xl flex items-center justify-between font-mono text-xs text-amber-300">
            <div className="flex items-center space-x-2">
              <AlertTriangle className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>
                <strong>BUNKER-MODUS AKTIV:</strong> Externe API-Abfragen, Kartenkacheln und Remote-Bilder sind gesperrt (lokaler Betrieb).
              </span>
            </div>
            <button
              onClick={() => setDesktopModalOpen(true)}
              className="text-white underline hover:text-amber-200"
            >
              Export & Standalone *.exe
            </button>
          </div>
        )}

        {/* Persistent Tab Panels (preserves runtime state across tab switches) */}
        <div className={activeTab === 'sitrep' ? 'block' : 'hidden'}>
          <SitrepDashboard
            selectedAgency={selectedAgency}
            onSelectIncident={setSelectedIncident}
            offlineMode={offlineMode}
          />
        </div>

        <div className={activeTab === 'agencies' ? 'block' : 'hidden'}>
          <AgenciesAndPolitics
            selectedAgency={selectedAgency}
            onSelectAgency={setSelectedAgency}
          />
        </div>

        <div className={activeTab === 'sentiment' ? 'block' : 'hidden'}>
          <SocialSentimentAnalysis offlineMode={offlineMode} />
        </div>

        <div className={activeTab === 'locations' ? 'block' : 'hidden'}>
          <LocationIntel offlineMode={offlineMode} />
        </div>

        <div className={activeTab === 'cctv' ? 'block' : 'hidden'}>
          <CctvSurveillanceGrid offlineMode={offlineMode} isVisible={activeTab === 'cctv'} />
        </div>

        <div className={activeTab === 'satellite' ? 'block' : 'hidden'}>
          <SatelliteReconnaissance offlineMode={offlineMode} isVisible={activeTab === 'satellite'} />
        </div>

        <div className={activeTab === 'biometrics' ? 'block' : 'hidden'}>
          <BiometricDatabase offlineMode={offlineMode} />
        </div>

        <div className={activeTab === 'crypto' ? 'block' : 'hidden'}>
          <EncryptedCommunication selectedAgency={selectedAgency} />
        </div>

        <div className={activeTab === 'apis' ? 'block' : 'hidden'}>
          <ApiDataSources />
        </div>
      </main>

      {/* Footer Classification, Copyright & Legal Notice */}
      <footer className="mt-auto border-t border-slate-900 bg-slate-950 px-4 py-3 font-mono text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="text-emerald-500 font-bold">AEGIS-INTEL</span>
          <span>•</span>
          <span className="text-slate-300 font-semibold">© 2026 [DEIN-GITHUB-HANDLE] (MIT)</span>
          <span>•</span>
          <span className="text-amber-400/90">
            Privates Open-Source-Hobbyprojekt (keine Behörde)
          </span>
          <span>•</span>
          <span className="text-slate-400">
            Kartendaten © OpenStreetMap contributors (ODbL) • Open-Meteo (CC BY 4.0) • NASA / USGS
          </span>
        </div>

        <div className="flex items-center space-x-4">
          <button
            onClick={() => setLegalModalOpen(true)}
            className="text-amber-300 hover:text-amber-200 hover:underline flex items-center space-x-1"
          >
            <Scale className="w-3 h-3" />
            <span>RECHTLICHER HINWEIS &amp; LIZENZEN</span>
          </button>
          <span>•</span>
          <button
            onClick={() => setDesktopModalOpen(true)}
            className="text-emerald-400 hover:underline flex items-center space-x-1"
          >
            <Download className="w-3 h-3" />
            <span>OFFLINE-EXPORT</span>
          </button>
        </div>
      </footer>

      {/* Modals */}
      <OfflineDesktopModal
        isOpen={desktopModalOpen}
        onClose={() => setDesktopModalOpen(false)}
        offlineMode={offlineMode}
        onToggleOffline={() => setOfflineMode(!offlineMode)}
      />

      <IncidentDetailModal
        incident={selectedIncident}
        onClose={() => setSelectedIncident(null)}
      />

      <LegalDisclaimerModal
        isOpen={legalModalOpen}
        onClose={() => setLegalModalOpen(false)}
      />
    </div>
  );
}
