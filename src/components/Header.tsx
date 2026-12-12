import React, { useState, useEffect } from 'react';
import {
  ShieldAlert,
  Radio,
  Wifi,
  WifiOff,
  Lock,
  Download
} from 'lucide-react';
import { AgencyId } from '../types/intel';

interface HeaderProps {
  selectedAgency: AgencyId;
  onSelectAgency: (agency: AgencyId) => void;
  offlineMode: boolean;
  onToggleOffline: () => void;
  onOpenDesktopModal: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  selectedAgency,
  onSelectAgency,
  offlineMode,
  onToggleOffline,
  onOpenDesktopModal,
}) => {
  const [timeUtc, setTimeUtc] = useState('');
  const [timeBerlin, setTimeBerlin] = useState('');
  const [defconLevel, setDefconLevel] = useState<number>(3);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTimeUtc(now.toISOString().substring(11, 19) + ' Z');
      setTimeBerlin(
        now.toLocaleTimeString('de-DE', {
          hour12: false,
          timeZone: 'Europe/Berlin',
          timeZoneName: 'short',
        })
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  const agencies: { id: AgencyId; label: string; title: string }[] = [
    { id: 'ALL', label: 'LAGEZENTRUM', title: 'Integriertes Gesamtlagezentrum' },
    { id: 'BND', label: 'BND', title: 'Bundesnachrichtendienst (Ausland)' },
    { id: 'BfV', label: 'BfV', title: 'Verfassungsschutz (Inland)' },
    { id: 'MAD', label: 'MAD', title: 'Militärischer Abschirmdienst' },
    { id: 'BKA', label: 'BKA / GTAZ', title: 'Bundeskriminalamt & Terrorabwehr' },
    { id: 'BUNDESPOLIZEI', label: 'BPOL / GSG9', title: 'Bundespolizei & Grenzschutz' },
    { id: 'NATO', label: 'NATO JISD', title: 'NATO Intelligence Division' },
  ];

  return (
    <header className="border-b border-emerald-950/80 bg-slate-950/95 backdrop-blur-md text-xs">
      {/* Top Banner / Classification Bar */}
      <div className="bg-emerald-950/40 border-b border-emerald-900/40 px-4 py-1 flex items-center justify-between text-[11px] font-mono tracking-wider">
        <div className="flex items-center space-x-3">
          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <Lock className="w-3 h-3 mr-1" />
            STRENG GEHEIM // VS-NUR FÜR DEN DIENSTGEBRAUCH
          </span>
          <span className="hidden md:inline-flex text-slate-400">
            SINA-BOX V4 | POST-QUANTUM (CRYSTALS-KYBER 1024)
          </span>
        </div>

        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2 text-slate-300">
            <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
            <span className="text-emerald-400 font-bold">{timeUtc}</span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-300">BERLIN {timeBerlin}</span>
          </div>

          <div className="flex items-center space-x-1.5 pl-3 border-l border-emerald-900/50">
            <span className="text-[10px] text-slate-400 uppercase">DEFCON:</span>
            {[5, 4, 3, 2, 1].map((lvl) => (
              <button
                key={lvl}
                onClick={() => setDefconLevel(lvl)}
                title={`Verteidigungszustand Stufe ${lvl}`}
                className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-all ${
                  defconLevel === lvl
                    ? lvl <= 2
                      ? 'bg-rose-600 text-white shadow-sm shadow-rose-900'
                      : lvl === 3
                      ? 'bg-amber-600 text-white shadow-sm shadow-amber-900'
                      : 'bg-emerald-600 text-white'
                    : 'bg-slate-800/60 text-slate-400 hover:bg-slate-700'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main Header Row */}
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        {/* Brand & Identity */}
        <div className="flex items-center space-x-3">
          <div className="relative flex items-center justify-center w-9 h-9 rounded-lg bg-emerald-950/80 border border-emerald-500/50 shadow-inner">
            <ShieldAlert className="w-5 h-5 text-emerald-400" />
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
          </div>

          <div>
            <div className="flex items-center space-x-2">
              <h1 className="text-base font-black tracking-tight text-white font-mono flex items-center">
                AEGIS<span className="text-emerald-400">-INTEL</span>
              </h1>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono uppercase bg-slate-800 text-slate-300 border border-slate-700">
                BUND-SITREP V5.2
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-sans truncate max-w-xs md:max-w-md">
              Integriertes Führungs- & Auswertesystem (BND • BfV • MAD • BKA)
            </p>
          </div>
        </div>

        {/* Agency Quick Filter Pill Tabs */}
        <div className="hidden lg:flex items-center bg-slate-900/90 border border-slate-800 rounded-lg p-0.5 font-mono text-[11px]">
          {agencies.map((agency) => {
            const active = selectedAgency === agency.id;
            return (
              <button
                key={agency.id}
                onClick={() => onSelectAgency(agency.id)}
                title={agency.title}
                className={`px-2.5 py-1 rounded transition-all flex items-center space-x-1 ${
                  active
                    ? 'bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <span>{agency.label}</span>
              </button>
            );
          })}
        </div>

        {/* Action Controls: Offline Toggle & Desktop EXE */}
        <div className="flex items-center space-x-2">
          {/* Offline Bunker Toggle */}
          <button
            onClick={onToggleOffline}
            className={`px-2.5 py-1.5 rounded-lg border flex items-center space-x-1.5 font-mono text-[11px] transition-all ${
              offlineMode
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/50 shadow-sm'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
            }`}
            title="Schaltet zwischen Online-Echtzeit-Synchronisation und lokalem Offline-Bunker-Modus um"
          >
            {offlineMode ? (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
                <span>OFFLINE-BUNKER</span>
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                <span>ONLINE 24/7</span>
              </>
            )}
          </button>

          {/* Desktop App (*.exe) Modal trigger */}
          <button
            onClick={onOpenDesktopModal}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center space-x-1.5 font-mono text-[11px] transition-all"
            title="Programm als Windows *.exe / Standalone Anwendung herunterladen"
          >
            <Download className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-bold">DESKTOP .EXE</span>
          </button>
        </div>
      </div>

      {/* Mobile Agency Bar */}
      <div className="lg:hidden px-4 py-1.5 border-t border-slate-900 flex overflow-x-auto gap-1 text-[10px] font-mono">
        {agencies.map((agency) => (
          <button
            key={agency.id}
            onClick={() => onSelectAgency(agency.id)}
            className={`px-2 py-0.5 rounded whitespace-nowrap ${
              selectedAgency === agency.id
                ? 'bg-emerald-500/30 text-emerald-300 font-bold'
                : 'text-slate-400 bg-slate-900'
            }`}
          >
            {agency.label}
          </button>
        ))}
      </div>
    </header>
  );
};
