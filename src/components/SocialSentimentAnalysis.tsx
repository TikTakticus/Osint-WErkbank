import React, { useState } from 'react';
import {
  MessageSquare,
  Sparkles,
  RefreshCw,
  ShieldAlert,
  BarChart3,
  Bot
} from 'lucide-react';
import type { SentimentReport } from '../types/intel';
import { ScientificMetaBar } from './ScientificMetaBar';

interface SocialSentimentAnalysisProps {
  offlineMode?: boolean;
}

const INITIAL_DEMO_SENTIMENT: SentimentReport = {
  overallSentimentScore: 48,
  publicMoodSummary:
    'Lokales Demonstrations-Profil (keine Live-Social-Media-Vollerhebung): Illustriert typische Diskurslinien zur Ausfallsicherheit von Bahn-, Energie- und Kommunikationsnetzen sowie zur Debatte über Desinformation.',
  tensionsIndex: 64,
  dominantNarratives: [
    {
      narrative: 'Verstärkter Wunsch nach spürbarem Schutz kritischer Infrastruktur (KRITIS) & Zivilschutz',
      frequency: 'Demo-Beispiel (hoch)',
      origin: 'Öffentliche Diskursräume (illustrative Modellierung)',
      polarization: 'Mittel'
    },
    {
      narrative: 'Sorge vor Sabotage an Unterseekabeln & Energieversorgung',
      frequency: 'Demo-Beispiel (mittel-hoch)',
      origin: 'Öffentliche Foren & Messenger-Debatten',
      polarization: 'Hoch'
    },
    {
      narrative: 'Abwägung zwischen Sicherheitsbefugnissen und Datenschutz / Grundrechten',
      frequency: 'Demo-Beispiel (mittel)',
      origin: 'Netzpolitische Foren & Zivilgesellschaft',
      polarization: 'Sehr Hoch'
    }
  ],
  disinformationCampaigns: [
    {
      topic: 'Beispielmuster: Gefälschte Behördenwarnungen vor angeblichem Total-Stromausfall',
      threatLevel: 'HIGH',
      vector: 'Nachgebaute Nachrichtenportale & koordinierte Accounts',
      status: 'Illustrative Beispielkategorie (Faktencheck-Verifikation erforderlich)'
    },
    {
      topic: 'Beispielmuster: Kontextlos recycelte oder KI-generierte Militär-Kurzvideos',
      threatLevel: 'ELEVATED',
      vector: 'Kurzvideo-Plattformen mit synthetischen Audiospuren',
      status: 'Illustrative Beispielkategorie'
    }
  ],
  extremismTrends: {
    rechtsextremismus: 'Demo-Einordnung: Kanalisierung wirtschaftlicher Unsicherheit in staatsfeindliche Narrative.',
    linksextremismus: 'Demo-Einordnung: Fokus auf Kritik an Verkehrs- und Rechenzentrumsinfrastruktur.',
    auslaenderExtremismus: 'Demo-Einordnung: Mobilisierung entlang geopolitischer Konflikte.',
    desinformationsGefahr: 'Demo-Einordnung: Niedrige Hürden für generative KI-Falschmeldungen.'
  },
  trendingHashtags: ['#Sicherheitslage', '#KRITIS', '#Zivilschutz', '#CyberSicherheit', '#OSINT'],
  provenance: 'LOKALE SIMULATION / DEMO',
  admiralty: {
    reliability: 'F',
    credibility: '6',
    code: 'F6',
    rationale: 'Statisches Demonstrations-Startprofil ohne Live-Plattform-API-Anbindung.'
  },
  icd203: {
    confidence: 'Niedrig',
    probabilityBand: 'Etwa gleich wahrscheinlich (45–55 %)',
    basis: 'Illustrative Beispielmodellierung ohne empirische Live-Stichprobe.'
  },
  ach: {
    primaryHypothesis: 'Öffentliche Sicherheits- und Infrastrukturdebatten werden sowohl durch reale Sorgen als auch durch punktuelle Desinformation geprägt.',
    alternativeHypotheses: [
      'Debatten verlaufen überwiegend organisch ohne messbaren Einfluss koordinierter Fremdkampagnen.'
    ],
    disconfirmingEvidence: [
      'Im Demo-Bestand existieren keine real erhobenen Social-Media-Rohdaten oder Bot-Metriken.'
    ],
    intelligenceGaps: [
      'Keine direkte Anbindung an wissenschaftliche Plattform-APIs (DSA Researcher Access).',
      'Fehlende repräsentative Bevölkerungsumfragen als Kontrollgröße.'
    ]
  }
};

export const SocialSentimentAnalysis: React.FC<SocialSentimentAnalysisProps> = ({ offlineMode = false }) => {
  const [topicInput, setTopicInput] = useState('Infrastruktur, Zivilschutz & Cyber-Bedrohungen');
  const [countryInput, setCountryInput] = useState('Deutschland / DACH');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [sentimentData, setSentimentData] = useState<SentimentReport>(INITIAL_DEMO_SENTIMENT);

  const runAnalysis = async () => {
    if (offlineMode) {
      setErrorMsg('Bunker-Modus aktiv: Externe OSINT-Stimmungsabfragen sind gesperrt.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/intel/social-sentiment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic: topicInput, country: countryInput })
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.data) {
        throw new Error(json?.error || `Serverfehler (HTTP ${res.status})`);
      }
      setSentimentData(json.data as SentimentReport);
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : 'Verbindungsfehler zur OSINT-Engine.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-emerald-400 font-mono text-xs">
            <Bot className="w-4 h-4" />
            <span>OSINT DISKURS- & NARRATIV-ANALYSE // STANAG 2511 · ICD-203 · ACH</span>
          </div>
          <h2 className="text-lg font-bold text-white mt-1">
            Stimmungs- & Narrativ-Hypothesenanalyse
          </h2>
          <p className="text-xs text-slate-400">
            Strukturierte Hypothesenbildung zu öffentlichen Diskursräumen und Desinformationsmustern (ohne unbewiesene Live-Scraping-Behauptungen).
          </p>
        </div>

        <div className="flex items-center space-x-4 font-mono text-xs">
          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-center">
            <span className="text-[10px] text-slate-500 block">MODELL-INDEX</span>
            <span className={`text-xl font-bold ${
              sentimentData.overallSentimentScore < 40 ? 'text-rose-400' : 'text-amber-400'
            }`}>
              {sentimentData.overallSentimentScore}/100
            </span>
            <span className="text-[9px] text-slate-400 block">QUALITATIV</span>
          </div>

          <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-center">
            <span className="text-[10px] text-slate-500 block">SPANNUNGS-INDIKATOR</span>
            <span className="text-xl font-bold text-rose-400">
              {sentimentData.tensionsIndex}/100
            </span>
            <span className="text-[9px] text-slate-400 block">HYPOTHESE</span>
          </div>
        </div>
      </div>

      {/* Interactive Query Form */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3 font-mono text-xs">
        <div className="text-white font-bold flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-emerald-400" />
          <span>NEUE DISKURS- & ACH-ANALYSE STARTEN:</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6">
            <label className="text-[11px] text-slate-400 block mb-1">THEMENSCHWERPUNKT / DISKURS:</label>
            <input
              type="text"
              value={topicInput}
              onChange={(e) => setTopicInput(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
              placeholder="z.B. Bahnstreik, Wehrpflicht, Energieversorgung, Inflation..."
            />
          </div>
          <div className="md:col-span-4">
            <label className="text-[11px] text-slate-400 block mb-1">REGION / ZIELGRUPPE:</label>
            <input
              type="text"
              value={countryInput}
              onChange={(e) => setCountryInput(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
              placeholder="z.B. Deutschland, Berlin, EU..."
            />
          </div>
          <div className="md:col-span-2 flex items-end">
            <button
              onClick={runAnalysis}
              disabled={loading}
              className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white font-bold rounded flex items-center justify-center space-x-1 transition"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>ANALYSIERE...</span>
                </>
              ) : (
                <span>ANALYSE STARTEN</span>
              )}
            </button>
          </div>
        </div>
        {errorMsg && (
          <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs font-mono">
            FEHLER: {errorMsg}
          </div>
        )}
      </div>

      {/* Provenance, NATO Admiralty, ICD-203, ACH & Export */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl">
        <ScientificMetaBar
          dossierType="SENTIMENT"
          title={`Diskursanalyse ${countryInput} - ${topicInput}`}
          provenance={sentimentData.provenance || 'LOKALE SIMULATION / DEMO'}
          admiralty={sentimentData.admiralty}
          icd203={sentimentData.icd203}
          ach={sentimentData.ach}
          payload={sentimentData}
          generatedAtUtc={sentimentData.generatedAtUtc}
        />
      </div>

      {/* Analysis Result Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
            <div className="flex items-center space-x-2 text-white font-mono text-xs font-bold">
              <MessageSquare className="w-4 h-4 text-emerald-400" />
              <span>IDENTIFIZIERTE NARRATIVE:</span>
            </div>

            <div className="p-3 bg-slate-950 rounded-lg border border-slate-800 text-slate-300 text-xs font-sans leading-relaxed">
              <span className="text-emerald-400 font-mono font-bold block mb-1">ZUSAMMENFASSUNG:</span>
              {sentimentData.publicMoodSummary}
            </div>

            <div className="space-y-3">
              {sentimentData.dominantNarratives?.map((item, idx) => (
                <div key={idx} className="p-3.5 bg-slate-950 rounded-lg border border-slate-800/80 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-emerald-400 font-bold">{item.frequency}</span>
                    <span className="text-slate-400">Polarisierung: <span className="text-amber-400">{item.polarization}</span></span>
                  </div>
                  <h4 className="text-xs font-bold text-white font-sans">{item.narrative}</h4>
                  <p className="text-[11px] text-slate-400 font-mono">Kontext: {item.origin}</p>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-800">
              <span className="text-[11px] font-mono text-slate-400 block mb-2">DISKURS-STICHWORTE / HASHTAGS:</span>
              <div className="flex flex-wrap gap-2">
                {sentimentData.trendingHashtags?.map((tag, i) => (
                  <span key={i} className="px-2.5 py-1 bg-slate-950 border border-slate-800 rounded text-emerald-300 text-xs font-mono">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-xl space-y-4">
            <div className="flex items-center space-x-2 text-rose-400 font-mono text-xs font-bold">
              <ShieldAlert className="w-4 h-4" />
              <span>DESINFORMATIONSMUSTER & PRÜFPUNKTE:</span>
            </div>

            <div className="space-y-3">
              {sentimentData.disinformationCampaigns?.map((camp, idx) => (
                <div key={idx} className="p-3 bg-rose-950/20 border border-rose-500/30 rounded-lg space-y-1 text-xs">
                  <div className="flex items-center justify-between font-mono text-[10px] gap-2">
                    <span className="text-rose-400 font-bold uppercase">{camp.threatLevel}</span>
                    <span className="text-slate-400 truncate">VEKTOR: {camp.vector}</span>
                  </div>
                  <h4 className="font-bold text-slate-200">{camp.topic}</h4>
                  <p className="text-[11px] text-emerald-400 font-mono">Status: {camp.status}</p>
                </div>
              ))}
            </div>
          </div>

          {sentimentData.extremismTrends && (
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-xl space-y-3 font-mono text-xs">
              <div className="text-amber-400 font-bold flex items-center space-x-2">
                <BarChart3 className="w-4 h-4" />
                <span>EXTREMISMUS- & RADIKALISIERUNGS-EINORDNUNG:</span>
              </div>

              <div className="space-y-2 text-[11px]">
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-rose-400 font-bold block">Rechtsextremismus:</span>
                  <span className="text-slate-300 font-sans">{sentimentData.extremismTrends.rechtsextremismus}</span>
                </div>
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-rose-400 font-bold block">Linksextremismus:</span>
                  <span className="text-slate-300 font-sans">{sentimentData.extremismTrends.linksextremismus}</span>
                </div>
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-rose-400 font-bold block">Ausländischer Extremismus / Islamismus:</span>
                  <span className="text-slate-300 font-sans">{sentimentData.extremismTrends.auslaenderExtremismus}</span>
                </div>
                <div className="p-2 rounded bg-slate-950 border border-slate-800">
                  <span className="text-rose-400 font-bold block">KI-Desinformation:</span>
                  <span className="text-slate-300 font-sans">{sentimentData.extremismTrends.desinformationsGefahr}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
