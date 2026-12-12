import React, { useState } from 'react';
import {
  Info,
  Download,
  FileJson,
  FileText,
  Scale,
  AlertCircle,
  HelpCircle,
  CheckCircle2,
} from 'lucide-react';
import type {
  AchAnalysis,
  AdmiraltyRating,
  Icd203Assessment,
  ProvenanceTag,
} from '../types/intel';
import {
  buildReproducibleDossierJson,
  formatAdmiraltyTooltip,
  formatDossierMarkdown,
  getProvenanceStyle,
  triggerFileDownload,
} from '../utils/analyticalStandards';

interface ProvenanceBadgeProps {
  tag: ProvenanceTag;
  compact?: boolean;
}

export const ProvenanceBadge: React.FC<ProvenanceBadgeProps> = ({ tag, compact = false }) => (
  <span
    className={`inline-flex items-center px-2 py-0.5 rounded border font-mono font-bold tracking-tight ${
      compact ? 'text-[9px]' : 'text-[10px]'
    } ${getProvenanceStyle(tag)}`}
  >
    [{tag}]
  </span>
);

interface ScientificMetaBarProps<T> {
  dossierType: 'SITREP' | 'SENTIMENT' | 'LOCATION_DOSSIER';
  title: string;
  provenance: ProvenanceTag;
  admiralty?: AdmiraltyRating;
  icd203?: Icd203Assessment;
  ach?: AchAnalysis;
  payload: T;
  generatedAtUtc?: string;
}

export function ScientificMetaBar<T>({
  dossierType,
  title,
  provenance,
  admiralty,
  icd203,
  ach,
  payload,
  generatedAtUtc,
}: ScientificMetaBarProps<T>) {
  const [showAdmiraltyDetail, setShowAdmiraltyDetail] = useState(false);
  const [exportStatus, setExportStatus] = useState<string | null>(null);

  const safeSlug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'dossier';

  const handleExportJson = async () => {
    try {
      const exportObj = await buildReproducibleDossierJson({
        dossierType,
        title,
        provenance,
        admiralty,
        icd203,
        ach,
        payload,
      });
      triggerFileDownload(
        `aegis-${dossierType.toLowerCase()}-${safeSlug}.json`,
        JSON.stringify(exportObj, null, 2),
        'application/json;charset=utf-8'
      );
      setExportStatus(`JSON exportiert (SHA-256: ${exportObj.integritySha256.slice(0, 12)}…)`);
    } catch {
      setExportStatus('JSON-Export fehlgeschlagen.');
    }
  };

  const handleExportMarkdown = async () => {
    try {
      const exportObj = await buildReproducibleDossierJson({
        dossierType,
        title,
        provenance,
        admiralty,
        icd203,
        ach,
        payload,
      });
      const md = formatDossierMarkdown(exportObj);
      triggerFileDownload(
        `aegis-${dossierType.toLowerCase()}-${safeSlug}.md`,
        md,
        'text/markdown;charset=utf-8'
      );
      setExportStatus(`Markdown exportiert (SHA-256: ${exportObj.integritySha256.slice(0, 12)}…)`);
    } catch {
      setExportStatus('Markdown-Export fehlgeschlagen.');
    }
  };

  return (
    <div className="space-y-3 font-mono text-xs">
      {/* Top Epistemic Provenance + Admiralty + ICD-203 + Export Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-900/80 border border-slate-800">
        <div className="flex flex-wrap items-center gap-2">
          <ProvenanceBadge tag={provenance} />

          {admiralty && (
            <button
              type="button"
              onClick={() => setShowAdmiraltyDetail((prev) => !prev)}
              title={formatAdmiraltyTooltip(admiralty)}
              className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-slate-950 border border-emerald-500/40 text-emerald-300 hover:bg-slate-900 text-[10px] font-bold transition"
            >
              <Scale className="w-3 h-3" />
              <span>STANAG 2511: {admiralty.code}</span>
              <Info className="w-3 h-3 text-slate-400" />
            </button>
          )}

          {icd203 && (
            <span
              title={`ICD-203 Basis: ${icd203.basis}`}
              className="inline-flex items-center space-x-1 px-2 py-0.5 rounded bg-slate-950 border border-blue-500/40 text-blue-300 text-[10px] font-bold"
            >
              <span>ICD-203: {icd203.confidence}</span>
              <span className="text-slate-500">|</span>
              <span className="text-slate-200">{icd203.probabilityBand}</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center space-x-1 px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[10px] transition"
            title="Reproduzierbares JSON inkl. Schema-Version, UTC-Zeitstempel und SHA-256-Integritätshash"
          >
            <FileJson className="w-3 h-3 text-emerald-400" />
            <span>JSON + SHA-256</span>
          </button>
          <button
            type="button"
            onClick={handleExportMarkdown}
            className="inline-flex items-center space-x-1 px-2 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[10px] transition"
            title="Als strukturiertes Markdown-Protokoll exportieren"
          >
            <FileText className="w-3 h-3 text-cyan-400" />
            <span>Markdown</span>
          </button>
        </div>
      </div>

      {/* Expandable STANAG 2511 & ICD-203 Methodological Explanation */}
      {showAdmiraltyDetail && admiralty && (
        <div className="p-3 rounded-lg bg-slate-950 border border-emerald-500/30 text-[11px] space-y-1.5 text-slate-300">
          <div className="flex items-center justify-between text-emerald-400 font-bold">
            <span>NATO ADMIRALTY SYSTEM (STANAG 2511) – CODE {admiralty.code}</span>
            {generatedAtUtc && <span className="text-[10px] text-slate-500">UTC: {generatedAtUtc}</span>}
          </div>
          <p className="whitespace-pre-line font-sans text-xs text-slate-300">
            {formatAdmiraltyTooltip(admiralty)}
          </p>
          {icd203 && (
            <p className="text-[11px] text-blue-300 pt-1 border-t border-slate-800 font-sans">
              <strong>ICD-203 Grundlage:</strong> {icd203.basis}
            </p>
          )}
        </div>
      )}

      {exportStatus && (
        <div className="flex items-center space-x-1.5 text-[10px] text-emerald-400 px-1">
          <Download className="w-3 h-3" />
          <span>{exportStatus}</span>
        </div>
      )}

      {/* Structured Analytic Technique: ACH (Analysis of Competing Hypotheses) */}
      {ach && (
        <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-1.5">
            <span className="text-[11px] font-bold text-cyan-300 tracking-wide">
              STRUCTURED ANALYTIC TECHNIQUE // ACH (ANALYSIS OF COMPETING HYPOTHESES)
            </span>
            <span className="text-[10px] text-slate-500">HEUER-METHODIK</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-[11px]">
            <div className="p-2.5 rounded bg-slate-900/70 border border-emerald-500/25 space-y-1">
              <div className="flex items-center space-x-1.5 text-emerald-400 font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>HAUPTHYPOTHESE (H1)</span>
              </div>
              <p className="text-slate-200 font-sans text-xs leading-relaxed">{ach.primaryHypothesis}</p>
            </div>

            <div className="p-2.5 rounded bg-slate-900/70 border border-blue-500/25 space-y-1">
              <div className="flex items-center space-x-1.5 text-blue-400 font-bold">
                <Scale className="w-3.5 h-3.5 shrink-0" />
                <span>ALTERNATIVHYPOTHESEN (H2+)</span>
              </div>
              <ul className="list-disc list-inside text-slate-300 font-sans text-xs space-y-0.5">
                {ach.alternativeHypotheses.map((alt, idx) => (
                  <li key={idx}>{alt}</li>
                ))}
              </ul>
            </div>

            <div className="p-2.5 rounded bg-slate-900/70 border border-amber-500/25 space-y-1">
              <div className="flex items-center space-x-1.5 text-amber-400 font-bold">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>WIDERLEGENDE EVIDENZ / UNSICHERHEITEN</span>
              </div>
              <ul className="list-disc list-inside text-slate-300 font-sans text-xs space-y-0.5">
                {ach.disconfirmingEvidence.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>

            <div className="p-2.5 rounded bg-slate-900/70 border border-rose-500/25 space-y-1">
              <div className="flex items-center space-x-1.5 text-rose-400 font-bold">
                <HelpCircle className="w-3.5 h-3.5 shrink-0" />
                <span>OFFENE INFORMATIONSLÜCKEN (INTELLIGENCE GAPS)</span>
              </div>
              <ul className="list-disc list-inside text-slate-300 font-sans text-xs space-y-0.5">
                {ach.intelligenceGaps.map((gap, idx) => (
                  <li key={idx}>{gap}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
