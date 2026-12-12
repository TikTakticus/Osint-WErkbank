import React, { useState } from 'react';
import {
  Building2,
  ShieldCheck,
  AlertOctagon,
  Scale,
  Radio,
  Target,
  ChevronRight,
  ShieldAlert
} from 'lucide-react';
import { AGENCIES_DATA, POLITICAL_MOVEMENTS } from '../data/intelligenceData';
import { AgencyId, ThreatLevel } from '../types/intel';

interface AgenciesAndPoliticsProps {
  selectedAgency: AgencyId;
  onSelectAgency: (agency: AgencyId) => void;
}

export const AgenciesAndPolitics: React.FC<AgenciesAndPoliticsProps> = ({
  selectedAgency,
  onSelectAgency
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'AGENCIES' | 'POLITICS'>('AGENCIES');
  const [selectedMovementId, setSelectedMovementId] = useState<string>(POLITICAL_MOVEMENTS[0].id);

  const currentAgencyDossier = AGENCIES_DATA.find(a => a.id === selectedAgency) || AGENCIES_DATA[0];
  const selectedMovement = POLITICAL_MOVEMENTS.find(m => m.id === selectedMovementId) || POLITICAL_MOVEMENTS[0];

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

  return (
    <div className="space-y-6">
      {/* Subtab Bar */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setActiveSubTab('AGENCIES')}
            className={`px-4 py-2 rounded-lg font-mono text-xs font-bold transition flex items-center space-x-2 ${
              activeSubTab === 'AGENCIES'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-950'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>NACHRICHTENDIENSTE & BEHÖRDEN (BND, BfV, MAD, BKA)</span>
          </button>

          <button
            onClick={() => setActiveSubTab('POLITICS')}
            className={`px-4 py-2 rounded-lg font-mono text-xs font-bold transition flex items-center space-x-2 ${
              activeSubTab === 'POLITICS'
                ? 'bg-rose-600 text-white shadow-lg shadow-rose-950'
                : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
            }`}
          >
            <AlertOctagon className="w-4 h-4" />
            <span>POLITISCHE STRÖMUNGEN & EXTREMISMUS-RADAR</span>
          </button>
        </div>

        <div className="hidden md:flex items-center space-x-2 text-xs font-mono text-slate-400">
          <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
            [LOKALE SIMULATION / DEMO]
          </span>
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>ÖFFENTLICHE REFERENZ-ÜBERSICHT (KEINE BEHÖRDE)</span>
        </div>
      </div>

      {activeSubTab === 'AGENCIES' ? (
        /* ================= AGENCIES SECTION ================= */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Agency Navigation List (4 cols) */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
              Dienste des Bundes & Bündnispartner:
            </h3>
            <div className="space-y-2">
              {AGENCIES_DATA.map((agency) => {
                const isSelected = selectedAgency === agency.id;
                return (
                  <div
                    key={agency.id}
                    onClick={() => onSelectAgency(agency.id)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                      isSelected
                        ? 'bg-slate-900 border-emerald-500/60 shadow-lg shadow-emerald-950/40'
                        : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-xs font-bold text-white">{agency.name}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${getThreatBadge(agency.currentAlertStatus)}`}>
                          {agency.currentAlertStatus}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 font-sans line-clamp-1">
                        {agency.fullName}
                      </p>
                    </div>
                    <ChevronRight className={`w-4 h-4 transition ${isSelected ? 'text-emerald-400 translate-x-1' : 'text-slate-600'}`} />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Agency Detailed Dossier (8 cols) */}
          <div className="lg:col-span-8 bg-slate-900/90 border border-slate-800 rounded-xl p-6 shadow-xl space-y-6">
            {/* Header info */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center space-x-3">
                  <span className="text-2xl font-black font-mono text-emerald-400">
                    {currentAgencyDossier.name}
                  </span>
                  <span className="text-sm font-semibold text-slate-200">
                    {currentAgencyDossier.fullName}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono mt-1">
                  Ministerium: <span className="text-white">{currentAgencyDossier.ministry}</span> | Hauptsitz: <span className="text-white">{currentAgencyDossier.hqLocation}</span>
                </p>
              </div>

              <div className="flex items-center space-x-3 font-mono text-xs">
                <div className="text-right">
                  <div className="text-slate-400 text-[10px]">PERSONALSTÄRKE</div>
                  <div className="text-emerald-400 font-bold">{currentAgencyDossier.headcountEst}</div>
                </div>
                <div className="px-3 py-1.5 rounded-lg border bg-slate-950 flex flex-col items-center">
                  <span className="text-[9px] text-slate-500">ALARMSTUFE</span>
                  <span className="font-bold text-amber-400">{currentAgencyDossier.currentAlertStatus}</span>
                </div>
              </div>
            </div>

            {/* Jurisdiction */}
            <div className="p-3 bg-slate-950 rounded-lg border border-slate-800">
              <span className="text-xs font-mono text-emerald-400 font-bold block mb-1">
                ZUSTÄNDIGKEIT & AUFTRAG:
              </span>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                {currentAgencyDossier.jurisdiction}
              </p>
            </div>

            {/* Focus Areas */}
            <div>
              <h4 className="text-xs font-mono font-bold text-white mb-2 flex items-center space-x-1.5">
                <Target className="w-3.5 h-3.5 text-emerald-400" />
                <span>OPERATIVE SCHWERPUNKTE:</span>
              </h4>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs font-mono">
                {currentAgencyDossier.focusAreas.map((area, idx) => (
                  <li key={idx} className="p-2.5 rounded bg-slate-950 border border-slate-800/80 text-slate-300 flex items-start space-x-2">
                    <span className="text-emerald-400 font-bold">›</span>
                    <span>{area}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Recent Operations */}
            <div>
              <h4 className="text-xs font-mono font-bold text-white mb-2 flex items-center space-x-1.5">
                <Radio className="w-3.5 h-3.5 text-amber-400" />
                <span>AKTUELLE EINSÄTZE & OPERATIONEN:</span>
              </h4>
              <div className="space-y-2">
                {currentAgencyDossier.recentOperations.map((op, idx) => (
                  <div key={idx} className="p-2.5 rounded bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200">
                    <span className="text-amber-400 font-bold">● </span>
                    {op}
                  </div>
                ))}
              </div>
            </div>

            {/* Legal Foundation */}
            <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs font-mono text-slate-400">
              <span className="flex items-center space-x-1">
                <Scale className="w-3.5 h-3.5 text-slate-500" />
                <span>Gesetzliche Grundlage: {currentAgencyDossier.legalBasis}</span>
              </span>
              <span className="text-emerald-400">STATUS: EINSATZBEREIT</span>
            </div>
          </div>
        </div>
      ) : (
        /* ================= POLITICS & EXTREMISM SECTION ================= */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Movement List (4 cols) */}
          <div className="lg:col-span-4 space-y-3">
            <h3 className="text-xs font-mono font-bold text-slate-400 uppercase tracking-wider">
              Beobachtete Phänomenbereiche (BfV / GTAZ):
            </h3>
            <div className="space-y-2">
              {POLITICAL_MOVEMENTS.map((movement) => {
                const isSelected = selectedMovementId === movement.id;
                return (
                  <div
                    key={movement.id}
                    onClick={() => setSelectedMovementId(movement.id)}
                    className={`p-3.5 rounded-xl border cursor-pointer transition flex items-center justify-between ${
                      isSelected
                        ? 'bg-slate-900 border-rose-500/60 shadow-lg shadow-rose-950/40'
                        : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div>
                      <div className="flex items-center space-x-2">
                        <span className="font-mono text-xs font-bold text-white">{movement.name}</span>
                        <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${getThreatBadge(movement.threatLevel)}`}>
                          {movement.threatLevel}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 mt-1 font-mono">
                        Personenpotential: {movement.memberEstimate}
                      </p>
                    </div>
                    <ChevronRight className={`w-4 h-4 transition ${isSelected ? 'text-rose-400 translate-x-1' : 'text-slate-600'}`} />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Movement Detailed Dossier (8 cols) */}
          <div className="lg:col-span-8 bg-slate-900/90 border border-slate-800 rounded-xl p-6 shadow-xl space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center space-x-3">
                  <span className="text-xl font-black font-mono text-rose-400">
                    {selectedMovement.name}
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono mt-1">
                  Kategorie: <span className="text-white">{selectedMovement.category}</span>
                </p>
              </div>

              <div className="flex items-center space-x-3 font-mono text-xs">
                <div className="px-3 py-1.5 rounded-lg border bg-slate-950 flex flex-col items-center">
                  <span className="text-[9px] text-slate-500">GEWALTBEREITSCHAFT</span>
                  <span className="font-bold text-rose-400">{selectedMovement.violencePotential}</span>
                </div>
                <div className="px-3 py-1.5 rounded-lg border bg-slate-950 flex flex-col items-center">
                  <span className="text-[9px] text-slate-500">POTENZIAL</span>
                  <span className="font-bold text-amber-400">{selectedMovement.memberEstimate}</span>
                </div>
              </div>
            </div>

            {/* Current Watchlist Alert */}
            <div className="p-3.5 bg-rose-950/30 border border-rose-500/40 rounded-lg">
              <div className="flex items-center space-x-2 text-rose-400 text-xs font-mono font-bold mb-1">
                <ShieldAlert className="w-4 h-4" />
                <span>AKTUELLE VERFASSUNGSSCHUTZ-WARNUNG:</span>
              </div>
              <p className="text-xs text-slate-200 font-sans leading-relaxed">
                {selectedMovement.currentWatchlistAlert}
              </p>
            </div>

            {/* Core Narratives */}
            <div>
              <h4 className="text-xs font-mono font-bold text-white mb-2">
                VERBREITETE NARRATIVE & IDEOLOGIEMUSTER:
              </h4>
              <div className="space-y-2">
                {selectedMovement.coreNarratives.map((nar, idx) => (
                  <div key={idx} className="p-2.5 rounded bg-slate-950 border border-slate-800 text-xs text-slate-300 font-mono flex items-start space-x-2">
                    <span className="text-rose-400 font-bold">›</span>
                    <span>{nar}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Tracked Channels */}
            <div>
              <h4 className="text-xs font-mono font-bold text-white mb-2">
                ÜBERWACHTE KOMMUNIKATIONSKANÄLE:
              </h4>
              <div className="flex flex-wrap gap-2">
                {selectedMovement.keyChannels.map((ch, idx) => (
                  <span key={idx} className="px-3 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300 text-xs font-mono">
                    # {ch}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
