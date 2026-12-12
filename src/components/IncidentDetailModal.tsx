import React, { useEffect } from 'react';
import {
  X,
  MapPin,
  ShieldAlert,
  Clock,
  FileCheck2
} from 'lucide-react';
import { GeopoliticalIncident, ThreatLevel } from '../types/intel';

interface IncidentDetailModalProps {
  incident: GeopoliticalIncident | null;
  onClose: () => void;
}

export const IncidentDetailModal: React.FC<IncidentDetailModalProps> = ({ incident, onClose }) => {
  useEffect(() => {
    if (!incident) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [incident, onClose]);

  if (!incident) return null;

  const getSeverityBadge = (sev: ThreatLevel) => {
    switch (sev) {
      case 'CRITICAL':
        return 'bg-rose-500/20 text-rose-300 border-rose-500/50';
      case 'HIGH':
        return 'bg-orange-500/20 text-orange-300 border-orange-500/40';
      case 'ELEVATED':
        return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
      default:
        return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Vorfallsdetails: ${incident.title}`}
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
        <div className="border-b border-slate-800 pb-4 space-y-2">
          <div className="flex items-center space-x-2">
            <span className={`px-2 py-0.5 rounded font-bold border ${getSeverityBadge(incident.severity)}`}>
              {incident.severity}
            </span>
            <span className="text-emerald-400 font-bold">{incident.agency}</span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-400">{incident.category}</span>
            <span className="text-slate-600">ID: {incident.id}</span>
          </div>

          <h3 className="text-base font-bold text-white font-sans">
            {incident.title}
          </h3>

          <div className="flex items-center space-x-4 text-[11px] text-slate-400">
            <span className="flex items-center space-x-1">
              <MapPin className="w-3.5 h-3.5 text-slate-500" />
              <span>{incident.region} ({incident.country})</span>
            </span>
            <span className="flex items-center space-x-1">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>{incident.timestamp}</span>
            </span>
          </div>
        </div>

        {/* Detailed Description */}
        <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
          <span className="text-emerald-400 font-bold block text-[11px]">
            VORFALLS-BESCHREIBUNG & SITUATIONSANALYSE:
          </span>
          <p className="text-slate-200 text-xs font-sans leading-relaxed">
            {incident.description}
          </p>
        </div>

        {/* Actions Taken */}
        <div className="p-4 bg-slate-950 rounded-xl border border-slate-800 space-y-1.5">
          <span className="text-amber-400 font-bold block text-[11px] flex items-center space-x-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <span>EINGELEITETE GEGENMASSNAHMEN & KRÄFTEEINSATZ:</span>
          </span>
          <p className="text-slate-200 text-xs font-sans leading-relaxed">
            {incident.actionTaken}
          </p>
        </div>

        {/* Verification Source */}
        <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
          <div className="flex items-center space-x-2">
            <FileCheck2 className="w-4 h-4 text-emerald-400" />
            <span>QUELLEN-VERIFIKATION: <strong className="text-slate-200">{incident.sourceVerification}</strong></span>
          </div>
          <span className="text-emerald-400 font-bold">VERIFIZIERT (CONFIDENCE 99%)</span>
        </div>
      </div>
    </div>
  );
};
