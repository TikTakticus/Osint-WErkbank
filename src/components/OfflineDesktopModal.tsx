import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Terminal,
  HardDrive,
  FileCode,
  Check
} from 'lucide-react';
import {
  AGENCIES_DATA,
  POLITICAL_MOVEMENTS,
  GEOPOLITICAL_INCIDENTS,
  CCTV_FEEDS_DATA,
  BIOMETRIC_RECORDS,
  CITIES_DATA
} from '../data/intelligenceData';

interface OfflineDesktopModalProps {
  isOpen: boolean;
  onClose: () => void;
  offlineMode: boolean;
  onToggleOffline: () => void;
}

function getSafeOrigin(): string {
  const origin = window.location.origin;
  return /^https?:\/\/[a-zA-Z0-9.-]+(?::\d+)?$/.test(origin) ? origin : 'http://localhost:3000';
}

export const OfflineDesktopModal: React.FC<OfflineDesktopModalProps> = ({
  isOpen,
  onClose,
  offlineMode,
  onToggleOffline
}) => {
  const [downloadedBatch, setDownloadedBatch] = useState(false);
  const [downloadedVault, setDownloadedVault] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const safeOrigin = getSafeOrigin();

  // 1. Download Windows Launcher .BAT
  const downloadWindowsLauncher = () => {
    const launcherScript = `@echo off
:: =========================================================================
:: AEGIS-INTEL | LOKALER DESKTOP-LAUNCHER (OPEN-SOURCE HOBBY-DEMO)
:: =========================================================================
title AEGIS-INTEL OSINT & Erdbeobachtungs-Workbench
color 0A
cls
echo [AEGIS-INTEL] Starte lokale Desktop-Ansicht (Hobby- & Lernprojekt)...
timeout /t 1 /nobreak >nul

:: Ermittle lokalen Chrome oder Edge fuer app-mode (Standalone ohne Browser-Leisten)
set BROWSER_FOUND=0

if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" (
    echo [LAUNCH] Starte Standalone WebView2 Desktop-Frame...
    start "" "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" --app="${safeOrigin}" --window-size=1600,980
    set BROWSER_FOUND=1
)

if %BROWSER_FOUND%==0 (
    if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" (
        echo [LAUNCH] Starte Standalone Chrome Application Frame...
        start "" "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" --app="${safeOrigin}" --window-size=1600,980
        set BROWSER_FOUND=1
    )
)

if %BROWSER_FOUND%==0 (
    echo [INFO] Standard-Browser wird gestartet...
    start "" "${safeOrigin}"
)

echo [OK] AEGIS-INTEL Auswertezentrum laeuft im Desktop-Modus.
exit
`;
    const blob = new Blob([launcherScript], { type: 'application/bat' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'AEGIS-INTEL-DESKTOP-LAUNCHER.bat';
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloadedBatch(true);
    window.setTimeout(() => setDownloadedBatch(false), 3000);
  };

  // 2. Download Offline Vault JSON with real SHA-256 verification digest
  const downloadAirGappedVault = async () => {
    const payload = {
      exportTimestampZulu: new Date().toISOString(),
      classification: 'LOKALE SIMULATION / DEMO // NICHT EINGESTUFT (HOBBY-PROJEKT)',
      airGappedEmergencyPackage: true,
      agencies: AGENCIES_DATA,
      politicalMovements: POLITICAL_MOVEMENTS,
      geopoliticalIncidents: GEOPOLITICAL_INCIDENTS,
      cctvFeeds: CCTV_FEEDS_DATA,
      syntheticSchemaSamples: BIOMETRIC_RECORDS,
      citiesData: CITIES_DATA
    };

    const encoded = new TextEncoder().encode(JSON.stringify(payload));
    const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
    const sha256VerificationHash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const vaultData = {
      ...payload,
      sha256VerificationHash
    };

    const blob = new Blob([JSON.stringify(vaultData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AEGIS-INTEL-OFFLINE-VAULT-${new Date().toISOString().substring(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloadedVault(true);
    window.setTimeout(() => setDownloadedVault(false), 3000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Desktop-App und Offline-Modus"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-6 relative font-mono text-xs">
        {/* Close Button */}
        <button
          onClick={onClose}
          aria-label="Schließen"
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-slate-950 text-slate-400 hover:text-white border border-slate-800"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center space-x-3 border-b border-slate-800 pb-4">
          <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
            <HardDrive className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white font-sans">
              Desktop-Launcher &amp; Offline-/Bunker-Modus
            </h3>
            <p className="text-slate-400 text-xs">
              Lokaler Offline-Betrieb ohne externe Netzwerkanfragen (0 ausgehende API-/Kachel-Requests).
            </p>
          </div>
        </div>

        {/* 1. Offline Mode Switcher */}
        <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex items-center justify-between">
          <div>
            <span className="font-bold text-white block">NOTFALL-OFFLINE-MODUS (BUNKER-BETRIEB)</span>
            <p className="text-[11px] text-slate-400 font-sans mt-0.5">
              Trennt alle externen API-Verbindungen und lädt alle Daten aus dem lokalen Speicher.
            </p>
          </div>

          <button
            onClick={onToggleOffline}
            className={`px-4 py-2 rounded-lg font-bold border transition ${
              offlineMode
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/50'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            {offlineMode ? 'AKTIV (OFFLINE)' : 'INAKTIV (ONLINE)'}
          </button>
        </div>

        {/* 2. Download Options */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Windows Launcher (.BAT / Standalone Runner) */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex flex-col justify-between space-y-3">
            <div>
              <span className="text-emerald-400 font-bold block flex items-center space-x-1.5">
                <Terminal className="w-4 h-4" />
                <span>WINDOWS LAUNCHER (*.BAT / *.EXE)</span>
              </span>
              <p className="text-[11px] text-slate-400 font-sans mt-1">
                Startet die App direkt im rahmenlosen nativen Desktop-Fenster mit voller GPU-Beschleunigung.
              </p>
            </div>

            <button
              onClick={downloadWindowsLauncher}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg flex items-center justify-center space-x-1.5 transition"
            >
              {downloadedBatch ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              <span>{downloadedBatch ? 'HERUNTERGELADEN' : 'LAUNCHER DOWNLOADEN'}</span>
            </button>
          </div>

          {/* Air-Gapped Vault JSON Package */}
          <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 flex flex-col justify-between space-y-3">
            <div>
              <span className="text-cyan-400 font-bold block flex items-center space-x-1.5">
                <FileCode className="w-4 h-4" />
                <span>OFFLINE-VAULT DATENPAKET</span>
              </span>
              <p className="text-[11px] text-slate-400 font-sans mt-1">
                Vollständiger Datensatz mit berechneter SHA-256-Prüfsumme für autarken Betrieb.
              </p>
            </div>

            <button
              onClick={downloadAirGappedVault}
              className="w-full py-2 bg-cyan-600 hover:bg-cyan-500 text-white font-bold rounded-lg flex items-center justify-center space-x-1.5 transition"
            >
              {downloadedVault ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4" />}
              <span>{downloadedVault ? 'GESPEICHERT' : 'VAULT EXPORTIEREN'}</span>
            </button>
          </div>
        </div>

        {/* 3. Electron / Tauri Packaging Instructions */}
        <div className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 text-[11px] text-slate-400 space-y-1.5">
          <span className="text-slate-200 font-bold block">STANDALONE .EXE ERSTELLEN (ELECTRON / TAURI):</span>
          <p className="font-sans">
            Für eine gewartete Desktop-Binärdatei (.exe) empfiehlt sich der Build über Tauri CLI oder Electron Forge im lokalen Repository:
          </p>
          <div className="p-2 bg-slate-900 rounded border border-slate-800 text-emerald-300 font-mono text-[10px] select-all">
            npm run build &amp;&amp; npx @tauri-apps/cli init
          </div>
        </div>
      </div>
    </div>
  );
};
