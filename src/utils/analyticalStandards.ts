import {
  AdmiraltyCredibility,
  AdmiraltyRating,
  AdmiraltyReliability,
  AchAnalysis,
  Icd203Assessment,
  ProvenanceTag,
} from '../types/intel';
import { computeSha256Hex } from './cryptoEngine';

export const ADMIRALTY_RELIABILITY_DESC: Record<AdmiraltyReliability, string> = {
  A: 'Vollständig zuverlässig (verifizierte Primärquelle / geeichte Sensorik)',
  B: 'Üblicherweise zuverlässig (etablierte offene/behördliche Quelle)',
  C: 'Ziemlich zuverlässig (mehrfach bestätigte OSINT-Quelle)',
  D: 'Nicht üblicherweise zuverlässig (unbestätigte oder widersprüchliche Quelle)',
  E: 'Unzuverlässig (bekannte Verzerrung / Desinformationsrisiko)',
  F: 'Zuverlässigkeit nicht bewertbar (synthetischer Demo- oder unprüfbarer Datensatz)',
};

export const ADMIRALTY_CREDIBILITY_DESC: Record<AdmiraltyCredibility, string> = {
  '1': 'Durch unabhängige Quellen bestätigt',
  '2': 'Wahrscheinlich zutreffend (konsistent mit vorliegenden Daten)',
  '3': 'Möglicherweise zutreffend (teilweise plausibel, nicht unabhängig verifiziert)',
  '4': 'Zweifelhaft (unbestätigt oder widersprüchliche Indizien)',
  '5': 'Unwahrscheinlich (steht im Widerspruch zu bestätigten Fakten)',
  '6': 'Wahrheitsgehalt nicht bewertbar (Hypothese / Simulation ohne Messbeleg)',
};

export function formatAdmiraltyTooltip(rating: AdmiraltyRating): string {
  const rel = ADMIRALTY_RELIABILITY_DESC[rating.reliability] || 'Unbekannt';
  const cred = ADMIRALTY_CREDIBILITY_DESC[rating.credibility] || 'Unbekannt';
  return `NATO Admiralty (STANAG 2511) ${rating.code}\n• Quelle (${rating.reliability}): ${rel}\n• Inhalt (${rating.credibility}): ${cred}\n• Begründung: ${rating.rationale}`;
}

export function getProvenanceStyle(tag: ProvenanceTag): string {
  switch (tag) {
    case 'LIVE-WISSENSCHAFTS-API':
      return 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40';
    case 'KI-SYNTHESE / HYPOTHESE':
      return 'bg-violet-500/15 text-violet-300 border-violet-500/40';
    case 'LOKALE SIMULATION / DEMO':
    default:
      return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
  }
}

export interface ReproducibleDossierExport<T> {
  schemaVersion: '2.0.0';
  dossierType: 'SITREP' | 'SENTIMENT' | 'LOCATION_DOSSIER';
  title: string;
  exportedAtUtc: string;
  provenance: ProvenanceTag;
  admiralty?: AdmiraltyRating;
  icd203?: Icd203Assessment;
  ach?: AchAnalysis;
  payload: T;
  integritySha256: string;
}

/**
 * Produces a deterministic, verifiable JSON dossier export with SHA-256 digest over the canonical body.
 */
export async function buildReproducibleDossierJson<T>(params: {
  dossierType: 'SITREP' | 'SENTIMENT' | 'LOCATION_DOSSIER';
  title: string;
  provenance: ProvenanceTag;
  admiralty?: AdmiraltyRating;
  icd203?: Icd203Assessment;
  ach?: AchAnalysis;
  payload: T;
  exportedAtUtc?: string;
}): Promise<ReproducibleDossierExport<T>> {
  const exportedAtUtc = params.exportedAtUtc ?? new Date().toISOString();
  const bodyWithoutHash = {
    schemaVersion: '2.0.0' as const,
    dossierType: params.dossierType,
    title: params.title,
    exportedAtUtc,
    provenance: params.provenance,
    admiralty: params.admiralty,
    icd203: params.icd203,
    ach: params.ach,
    payload: params.payload,
  };
  const canonical = JSON.stringify(bodyWithoutHash);
  const integritySha256 = await computeSha256Hex(canonical);
  return {
    ...bodyWithoutHash,
    integritySha256,
  };
}

/**
 * Formats an intelligence dossier as a clean, reproducible Markdown protocol.
 */
export function formatDossierMarkdown<T>(exportObj: ReproducibleDossierExport<T>): string {
  const lines: string[] = [
    `# AEGIS-INTEL Analyseprotokoll: ${exportObj.title}`,
    '',
    `- **Schema-Version:** \`${exportObj.schemaVersion}\``,
    `- **Dossier-Typ:** \`${exportObj.dossierType}\``,
    `- **Exportzeitpunkt (UTC / ISO-8601):** \`${exportObj.exportedAtUtc}\``,
    `- **Provenienz:** \`[${exportObj.provenance}]\``,
    `- **SHA-256 Integritätshash:** \`${exportObj.integritySha256}\``,
    '',
  ];

  if (exportObj.admiralty) {
    lines.push(
      '## NATO Admiralty Bewertung (STANAG 2511)',
      `- **Code:** \`${exportObj.admiralty.code}\``,
      `- **Quelle (${exportObj.admiralty.reliability}):** ${ADMIRALTY_RELIABILITY_DESC[exportObj.admiralty.reliability]}`,
      `- **Inhalt (${exportObj.admiralty.credibility}):** ${ADMIRALTY_CREDIBILITY_DESC[exportObj.admiralty.credibility]}`,
      `- **Begründung:** ${exportObj.admiralty.rationale}`,
      ''
    );
  }

  if (exportObj.icd203) {
    lines.push(
      '## ICD-203 Konfidenz- & Wahrscheinlichkeitsbewertung',
      `- **Konfidenz:** ${exportObj.icd203.confidence}`,
      `- **Wahrscheinlichkeitsband:** ${exportObj.icd203.probabilityBand}`,
      `- **Analytische Grundlage:** ${exportObj.icd203.basis}`,
      ''
    );
  }

  if (exportObj.ach) {
    lines.push(
      '## Analysis of Competing Hypotheses (ACH)',
      `### Haupthypothese`,
      exportObj.ach.primaryHypothesis,
      '',
      '### Konkurrierende Alternativhypothesen',
      ...exportObj.ach.alternativeHypotheses.map((item) => `- ${item}`),
      '',
      '### Widerlegende Evidenz & Unsicherheiten',
      ...exportObj.ach.disconfirmingEvidence.map((item) => `- ${item}`),
      '',
      '### Offene Informationslücken (Intelligence Gaps)',
      ...exportObj.ach.intelligenceGaps.map((item) => `- ${item}`),
      ''
    );
  }

  lines.push(
    '## Strukturierte Rohdaten (JSON)',
    '```json',
    JSON.stringify(exportObj.payload, null, 2),
    '```',
    ''
  );

  return lines.join('\n');
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
