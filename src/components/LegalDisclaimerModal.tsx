import React, { useEffect } from 'react';
import { X, Scale, ShieldAlert, Info, Copyright, Globe2, Lock } from 'lucide-react';

interface LegalDisclaimerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const LegalDisclaimerModal: React.FC<LegalDisclaimerModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Rechtlicher Hinweis, Datenschutz und Quellen-Attributionen"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4"
    >
      <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 relative text-xs">
        <button
          onClick={onClose}
          aria-label="Schließen"
          className="absolute top-4 right-4 p-1.5 rounded-lg bg-slate-950 text-slate-400 hover:text-white border border-slate-800"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center space-x-3 border-b border-slate-800 pb-4">
          <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400 border border-amber-500/40">
            <Scale className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-bold text-white font-sans">
              Rechtlicher Hinweis, Datenschutz &amp; Quellen-Attributionen
            </h3>
            <p className="text-slate-400 font-mono text-[11px]">
              Privates, nicht-kommerzielles Hobby- &amp; Open-Source-Projekt • Copyright © 2026 [DEIN-GITHUB-HANDLE]
            </p>
          </div>
        </div>

        {/* Content */}
        <div className="space-y-3 text-slate-300 leading-relaxed max-h-[62vh] overflow-y-auto pr-1">
          <div className="p-3.5 bg-amber-950/25 border border-amber-500/30 rounded-xl space-y-1">
            <div className="flex items-center space-x-2 text-amber-300 font-mono font-bold text-[11px]">
              <Info className="w-4 h-4 shrink-0" />
              <span>PRIVATES, NICHT-KOMMERZIELLES HOBBY- &amp; OPEN-SOURCE-PROJEKT</span>
            </div>
            <p className="text-xs text-slate-200">
              Diese Anwendung ist ein privates, nicht-kommerzielles Hobby-, Lern- und Forschungsprojekt von{' '}
              <strong className="text-white">[DEIN-GITHUB-HANDLE]</strong> (MIT-Lizenz). Sie dient der Demonstration
              von Open-Source-Geoinformatik, lokaler Medienforensik und strukturierter Lageanalyse ohne behördliche
              oder kommerzielle Absicht.
            </p>
          </div>

          <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center space-x-2 text-emerald-400 font-mono font-bold text-[11px]">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>ABGRENZUNG: KEINE BEHÖRDE, KEINE ÜBERWACHUNG, KEINE BIOMETRIE</span>
            </div>
            <ul className="list-disc list-inside space-y-1.5 text-slate-300">
              <li>
                Es besteht <strong>keinerlei Verbindung</strong> zu staatlichen Behörden, Polizeidienststellen oder
                Nachrichtendiensten (z. B. BND, BfV, MAD, BKA, Bundespolizei, BSI, Interpol oder NATO).
              </li>
              <li>
                Es existieren <strong>keine echten Überwachungskameras (CCTV)</strong> und{' '}
                <strong>keine Personen-Biometrie-Datenbank</strong>. Der Sensor-Tab ist eine deterministische lokale
                Canvas-Simulation; das Medienforensik-Labor analysiert ausschließlich vom Nutzer lokal gewählte Dateien.
              </li>
              <li>
                KI-gestützte Texte und Demo-Datensätze stellen keine amtliche Lagebewertung, keine Rechtsberatung und
                keinen forensischen Beweis dar.
              </li>
            </ul>
          </div>

          <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center space-x-2 text-cyan-300 font-mono font-bold text-[11px]">
              <Lock className="w-4 h-4 shrink-0" />
              <span>DATENSCHUTZ- &amp; NETZWERK-TRANSPARENZ</span>
            </div>
            <ul className="list-disc list-inside space-y-1.5 text-slate-300">
              <li>
                <strong>Bunker-Modus (Air-Gap):</strong> Aktiviert = <strong>0 ausgehende Netzwerkanfragen</strong>{' '}
                (externe Kartenkacheln, Bilder und API-Proxy-Abrufe sind vollständig gesperrt).
              </li>
              <li>
                <strong>100 % lokal im Browser:</strong> Medienforensik (SHA-256, Magic-Bytes, EXIF/GPS, ELA,
                Histogramm), AES-256-GCM-Kryptografie und GIS-Messungen laufen ohne Server-Upload auf dem Endgerät.
              </li>
              <li>
                <strong>Online-Modus:</strong> Bei deaktiviertem Bunker-Modus werden ausschließlich öffentliche
                Wissenschafts- und Kartendienste (über den SSRF-gehärteten Proxy bzw. Leaflet-Kacheln) sowie optional
                bei serverseitig gesetztem <code className="text-emerald-400">GEMINI_API_KEY</code> die Google Gemini API
                kontaktiert.
              </li>
            </ul>
          </div>

          <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
            <div className="flex items-center space-x-2 text-emerald-300 font-mono font-bold text-[11px]">
              <Globe2 className="w-4 h-4 shrink-0" />
              <span>DATENQUELLEN &amp; PFLICHT-ATTRIBUTIONEN</span>
            </div>
            <ul className="list-disc list-inside space-y-1 text-slate-300 text-[11px]">
              <li>
                <strong>OpenStreetMap &amp; Nominatim:</strong> © OpenStreetMap contributors (ODbL).
              </li>
              <li>
                <strong>Open-Meteo:</strong> Wetterdaten von Open-Meteo.com (CC BY 4.0).
              </li>
              <li>
                <strong>NASA GIBS / EOSDIS / EONET &amp; NOAA STAR:</strong> Erdbeobachtungs- und Naturereignisdaten
                (Public Domain / U.S. Government Works).
              </li>
              <li>
                <strong>USGS Earthquake Hazards Program:</strong> Seismische GeoJSON-Feeds (Public Domain).
              </li>
              <li>
                <strong>Esri World Imagery, CARTO Labels &amp; Leaflet:</strong> Zivile Kartenkacheln bzw.
                BSD-2-Clause-Kartenbibliothek.
              </li>
            </ul>
          </div>

          <div className="p-3.5 bg-slate-950 border border-slate-800 rounded-xl space-y-1.5">
            <div className="flex items-center space-x-2 text-slate-200 font-mono font-bold text-[11px]">
              <Copyright className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>URHEBERRECHT, MIT-LIZENZ &amp; HAFTUNGSAUSSCHLUSS</span>
            </div>
            <p>
              <strong>Copyright © 2026 [DEIN-GITHUB-HANDLE].</strong> Veröffentlicht unter der MIT-Lizenz (siehe{' '}
              <code className="text-emerald-400">LICENSE</code> im Repository). Die Software wird „wie besehen“ (
              <em>AS IS</em>) ohne jegliche Gewährleistung für Richtigkeit, Aktualität oder Vollständigkeit
              bereitgestellt. Jegliche Haftung für Schäden sowie jede rechtswidrige Nutzung ist ausgeschlossen.
            </p>
          </div>
        </div>

        {/* Footer action */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800 font-mono text-[11px]">
          <span className="text-slate-400">© 2026 [DEIN-GITHUB-HANDLE] • MIT License</span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold transition"
          >
            VERSTANDEN &amp; SCHLIESSEN
          </button>
        </div>
      </div>
    </div>
  );
};
