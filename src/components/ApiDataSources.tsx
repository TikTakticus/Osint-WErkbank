import React, { useState } from 'react';
import {
  Network,
  RefreshCw
} from 'lucide-react';

interface DataSource {
  id: string;
  name: string;
  agency: string;
  description: string;
  endpoint: string;
  status: 'ONLINE' | 'SYNCHRON' | 'AUTHENTICATED';
  latencyMs: number;
  recordsToday: number;
  protocol: 'REST / JSON' | 'WEBSOCKET' | 'MQTT' | 'GRPC';
  classification: string;
}

export const ApiDataSources: React.FC = () => {
  const [sources, setSources] = useState<DataSource[]>([
    {
      id: 'API-BSI-CERT',
      name: 'BSI CSIRT / CERT-Bund Echtzeit-Feed',
      agency: 'BSI (Bundesamt für Sicherheit in der Informationstechnik)',
      description: 'Zero-Day Schwachstellen, Ransomware-Bedrohungen und Cyber-Angriffswellen auf deutsche Bundesnetze und KRITIS.',
      endpoint: 'https://cert-bund.de/api/v2/csirt/alerts',
      status: 'SYNCHRON',
      latencyMs: 18,
      recordsToday: 4210,
      protocol: 'REST / JSON',
      classification: 'OFFEN / TLP:AMBER'
    },
    {
      id: 'API-GEMINI-AI',
      name: 'Google Gemini 4 Hydrogen Neural Engine',
      agency: 'KI-Analyse-Schnittstelle (Demo-Lageberichte & OSINT)',
      description: 'Echtzeit-KI-Synthese für geopolitische Lageberichte, Volksempfinden, Desinformationserkennung und Ortsaufklärung.',
      endpoint: 'https://generativelanguage.googleapis.com/v1beta',
      status: 'ONLINE',
      latencyMs: 140,
      recordsToday: 890,
      protocol: 'REST / JSON',
      classification: 'AUTORISIERT'
    },
    {
      id: 'API-ADSB-AIR',
      name: 'OpenSky Network / Militärisches ADS-B',
      agency: 'Eurocontrol & Allied Air Command Ramstein',
      description: 'Globale Flugbewegungen, Regierungsflieger, Tankflugzeuge und AWACS-Aufklärer im NATO-Operationsgebiet.',
      endpoint: 'wss://opensky-network.org/api/feed',
      status: 'SYNCHRON',
      latencyMs: 32,
      recordsToday: 189400,
      protocol: 'WEBSOCKET',
      classification: 'TLP:CLEAR'
    },
    {
      id: 'API-AIS-MARINE',
      name: 'AIS Maritim Live-Tracker (Bundesmarine & BPOL See)',
      agency: 'Wasserstraßen- und Schifffahrtsverwaltung / BPOL See',
      description: 'Seeverkehrsströme in Nordsee, Ostsee, Bosporus und Suezkanal zur Entdeckung von Schiffen mit manipuliertem Peilsender.',
      endpoint: 'https://maritime-traffic.bund.de/api/v1/stream',
      status: 'SYNCHRON',
      latencyMs: 44,
      recordsToday: 65120,
      protocol: 'REST / JSON',
      classification: 'VS-NFD'
    },
    {
      id: 'API-ACLED-CONFLICT',
      name: 'ACLED Konflikt- & Gewalt-Ereignisdatenbank',
      agency: 'Armed Conflict Location & Event Data Project',
      description: 'Geolokalisierte Dokumentation von Gefechten, Demonstrationen, Sabotageakten und Milizenaktivitäten weltweit.',
      endpoint: 'https://api.acleddata.com/acled/read',
      status: 'AUTHENTICATED',
      latencyMs: 82,
      recordsToday: 1240,
      protocol: 'REST / JSON',
      classification: 'BEHÖRDEN-ZUGANG'
    },
    {
      id: 'API-SIS-INTERPOL',
      name: 'Interpol NCB Wiesbaden / SIS II Schleuse',
      agency: 'Bundeskriminalamt (BKA) & Interpol',
      description: 'Fahndungsabgleich für Red Notices, Gefährderdaten und biometrische Gesichts- und Fingerabdruck-Hashes.',
      endpoint: 'https://bka-interpol.bund.de/api/sis2/v4',
      status: 'SYNCHRON',
      latencyMs: 25,
      recordsToday: 19800,
      protocol: 'GRPC',
      classification: 'STRENG GEHEIM'
    }
  ]);

  const [testingPing, setTestingPing] = useState(false);

  const runPingTest = () => {
    setTestingPing(true);
    setTimeout(() => {
      setSources(prev =>
        prev.map(s => ({
          ...s,
          latencyMs: Math.floor(Math.random() * 30) + 12,
          recordsToday: s.recordsToday + Math.floor(Math.random() * 15)
        }))
      );
      setTestingPing(false);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
            <Network className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-mono text-sm font-bold text-white tracking-wider flex items-center space-x-2">
              <span>AUTORISIERTE DATENQUELLEN & API-SCHNITTSTELLEN-HUB</span>
              <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                TAGESSYNCHRONISIERT // 6 VON 6 SCHNITTSTELLEN ONLINE
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Direktzugriff auf BSI-Warnlagen, Flugradar, Maritim-AIS, Interpol-Fahndung und Gemini KI-Endpunkte.
            </p>
          </div>
        </div>

        <button
          onClick={runPingTest}
          disabled={testingPing}
          className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white font-mono text-xs font-bold rounded-lg transition flex items-center space-x-2"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${testingPing ? 'animate-spin' : ''}`} />
          <span>LATENZ-TEST & SYNC PRÜFEN</span>
        </button>
      </div>

      {/* Sources Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {sources.map((src) => (
          <div
            key={src.id}
            className="p-4 bg-slate-900/90 border border-slate-800 hover:border-emerald-500/50 rounded-xl transition shadow-lg flex flex-col justify-between space-y-3 font-mono text-xs"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-emerald-400 font-bold">{src.id}</span>
                <span className="flex items-center space-x-1 text-emerald-400 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>{src.status}</span>
                </span>
              </div>

              <h4 className="text-sm font-bold text-white font-sans mt-1">{src.name}</h4>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">{src.agency}</p>

              <p className="text-xs text-slate-300 font-sans mt-2 line-clamp-3 leading-relaxed">
                {src.description}
              </p>
            </div>

            {/* Metrics Footer */}
            <div className="pt-3 border-t border-slate-800 space-y-1.5 text-[11px] text-slate-400">
              <div className="flex justify-between">
                <span>Endpunkt:</span>
                <span className="text-slate-200 truncate max-w-[150px]">{src.endpoint}</span>
              </div>
              <div className="flex justify-between">
                <span>Latenz:</span>
                <span className="text-emerald-400 font-bold">{src.latencyMs} ms</span>
              </div>
              <div className="flex justify-between">
                <span>Datensätze heute:</span>
                <span className="text-white font-bold">{src.recordsToday.toLocaleString('de-DE')}</span>
              </div>
              <div className="flex justify-between">
                <span>Klassifizierung:</span>
                <span className="text-amber-400 font-bold">{src.classification}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
