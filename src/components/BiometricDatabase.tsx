import React, { useState, useEffect, useRef } from 'react';
import {
  Upload,
  FileSearch,
  ShieldCheck,
  AlertTriangle,
  Fingerprint,
  Camera,
  Sliders,
  BarChart3,
  FileJson,
  FileText,
  Sparkles,
  Info,
} from 'lucide-react';
import { computeSha256Hex } from '../utils/cryptoEngine';
import {
  CanvasDimensionBounds,
  computeBoundedCanvasDimensions,
  computeElaPixelDiff,
  computeRgbLuminanceHistogram,
  detectMagicBytes,
  ElaComputationResult,
  ExifMetadataResult,
  formatAspectRatio,
  HistogramResult,
  MagicBytesResult,
  MAX_ELA_CANVAS_EDGE,
  parseJpegExif,
} from '../utils/mediaForensics';
import { decimalToDms, formatCoordinate } from '../utils/gisMath';
import {
  buildReproducibleDossierJson,
  formatDossierMarkdown,
  triggerFileDownload,
} from '../utils/analyticalStandards';

interface BiometricDatabaseProps {
  offlineMode?: boolean;
}

interface ForensicsAnalysisState {
  fileName: string;
  fileSizeBytes: number;
  declaredMime: string;
  sha256: string;
  magic: MagicBytesResult;
  exif: ExifMetadataResult;
  width: number;
  height: number;
  aspectRatio: string;
  analyzedAtUtc: string;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const BiometricDatabase: React.FC<BiometricDatabaseProps> = ({ offlineMode = false }) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<ForensicsAnalysisState | null>(null);
  const [elaResult, setElaResult] = useState<ElaComputationResult | null>(null);
  const [elaDimensions, setElaDimensions] = useState<CanvasDimensionBounds | null>(null);
  const [histogram, setHistogram] = useState<HistogramResult | null>(null);
  const [elaQuality, setElaQuality] = useState<number>(90);
  const [elaScale, setElaScale] = useState<number>(15);
  const [processing, setProcessing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [exportMsg, setExportMsg] = useState<string | null>(null);

  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const elaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);

  // Clean up object URL on unmount (preserves ERR-08 fix)
  useEffect(() => {
    return () => {
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }
    };
  }, []);

  const runCanvasForensics = (img: HTMLImageElement, qualityPct: number, scale: number) => {
    const bounds = computeBoundedCanvasDimensions(
      img.naturalWidth || 1,
      img.naturalHeight || 1,
      MAX_ELA_CANVAS_EDGE
    );
    const targetW = bounds.width;
    const targetH = bounds.height;
    setElaDimensions(bounds);

    const origCanvas = originalCanvasRef.current;
    const elaCanvas = elaCanvasRef.current;
    if (!origCanvas || !elaCanvas) return;

    origCanvas.width = targetW;
    origCanvas.height = targetH;
    const origCtx = origCanvas.getContext('2d', { willReadFrequently: true });
    if (!origCtx) return;

    origCtx.clearRect(0, 0, targetW, targetH);
    origCtx.drawImage(img, 0, 0, targetW, targetH);
    const origImgData = origCtx.getImageData(0, 0, targetW, targetH);

    // Compute real RGB & Luminance Histogram
    const hist = computeRgbLuminanceHistogram(origImgData.data);
    setHistogram(hist);

    // Recompress to JPEG at configured quality to compute Error Level Analysis (ELA)
    const recompressedDataUrl = origCanvas.toDataURL('image/jpeg', qualityPct / 100);
    const recompressedImg = new Image();
    recompressedImg.onload = () => {
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = targetW;
      tempCanvas.height = targetH;
      const tempCtx = tempCanvas.getContext('2d', { willReadFrequently: true });
      if (!tempCtx) return;
      tempCtx.drawImage(recompressedImg, 0, 0, targetW, targetH);
      const recompImgData = tempCtx.getImageData(0, 0, targetW, targetH);

      const ela = computeElaPixelDiff(origImgData.data, recompImgData.data, scale);
      setElaResult(ela);

      elaCanvas.width = targetW;
      elaCanvas.height = targetH;
      const elaCtx = elaCanvas.getContext('2d');
      if (elaCtx) {
        const outImgData = elaCtx.createImageData(targetW, targetH);
        outImgData.data.set(ela.diffRgba);
        elaCtx.putImageData(outImgData, 0, 0);
      }
    };
    recompressedImg.src = recompressedDataUrl;
  };

  // Recompute ELA when quality or scale changes on an already loaded image
  useEffect(() => {
    if (loadedImageRef.current && analysis) {
      runCanvasForensics(loadedImageRef.current, elaQuality, elaScale);
    }
  }, [elaQuality, elaScale]);

  const analyzeFileBlob = async (file: Blob, fileName: string, declaredMime: string) => {
    setProcessing(true);
    setErrorMsg(null);
    setExportMsg(null);
    try {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const [sha256, magic, exif] = await Promise.all([
        computeSha256Hex(bytes),
        Promise.resolve(detectMagicBytes(bytes, declaredMime)),
        Promise.resolve(parseJpegExif(bytes)),
      ]);

      // Safely revoke previous object URL before creating new one (ERR-08)
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
      const nextUrl = URL.createObjectURL(file);
      activeObjectUrlRef.current = nextUrl;
      setPreviewUrl(nextUrl);

      const img = new Image();
      img.onload = () => {
        loadedImageRef.current = img;
        setAnalysis({
          fileName,
          fileSizeBytes: bytes.byteLength,
          declaredMime: declaredMime || 'unbekannt',
          sha256,
          magic,
          exif,
          width: img.naturalWidth,
          height: img.naturalHeight,
          aspectRatio: formatAspectRatio(img.naturalWidth, img.naturalHeight),
          analyzedAtUtc: new Date().toISOString(),
        });
        runCanvasForensics(img, elaQuality, elaScale);
        setProcessing(false);
      };
      img.onerror = () => {
        setErrorMsg('Datei konnte nicht als Bild im Browser dekodiert werden.');
        setProcessing(false);
      };
      img.src = nextUrl;
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Forensische Analyse fehlgeschlagen.');
      setProcessing(false);
    }
  };

  // Generates a purely local synthetic JPEG sample with a deliberately patched high-contrast square for offline ELA demonstration
  const generateLocalTestSample = () => {
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 400;
    const ctx = c.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 640, 400);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.5, '#1e3a5f');
    grad.addColorStop(1, '#064e3b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 400);

    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    for (let x = 0; x < 640; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 400);
      ctx.stroke();
    }

    // High-frequency text/patch to show clear ELA edge energy
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(420, 120, 160, 110);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('ELA TEST-PATCH', 432, 170);
    ctx.fillText('LOKAL GENERIERT', 428, 196);

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('AEGIS-INTEL FORENSIK-REFERENZBILD', 30, 50);

    c.toBlob(
      (blob) => {
        if (blob) {
          void analyzeFileBlob(blob, 'aegis-forensik-testmuster.jpg', 'image/jpeg');
        }
      },
      'image/jpeg',
      0.85
    );
  };

  const handleExportForensicReport = async (format: 'json' | 'md') => {
    if (!analysis) return;
    try {
      const payload = {
        chainOfCustody: {
          fileName: analysis.fileName,
          fileSizeBytes: analysis.fileSizeBytes,
          declaredMime: analysis.declaredMime,
          detectedMagicFormat: analysis.magic.format,
          expectedMime: analysis.magic.expectedMime,
          mimeMatchesSignature: analysis.magic.mimeMatches,
          signatureHex: analysis.magic.signatureHex,
          sha256: analysis.sha256,
          dimensions: `${analysis.width}x${analysis.height}`,
          aspectRatio: analysis.aspectRatio,
          analyzedAtUtc: analysis.analyzedAtUtc,
        },
        exifMetadata: analysis.exif,
        elaMetrics: elaResult
          ? {
              jpegQualityPct: elaQuality,
              scaleFactor: elaScale,
              analysisResolution: elaDimensions ? `${elaDimensions.width}x${elaDimensions.height}` : undefined,
              downscaledForCanvas: elaDimensions?.scaled ?? false,
              meanErrorEnergy: elaResult.meanErrorEnergy,
              maxErrorEnergy: elaResult.maxErrorEnergy,
              highVarianceRatioPct: elaResult.highVarianceRatioPct,
            }
          : null,
        histogramSummary: histogram
          ? {
              pixelCount: histogram.pixelCount,
              meanLuma: histogram.meanLuma,
              clippedShadowsPct: histogram.clippedShadowsPct,
              clippedHighlightsPct: histogram.clippedHighlightsPct,
            }
          : null,
        methodologicalNote:
          'Error Level Analysis (ELA) und fehlende EXIF-Metadaten sind rein heuristische Indikatoren (z. B. durch Social-Media-Re-Kompression oder Kamera-Export) und stellen keinen eigenständigen Manipulationsbeweis dar.',
      };

      const exportObj = await buildReproducibleDossierJson({
        dossierType: 'LOCATION_DOSSIER',
        title: `Medienforensik ${analysis.fileName}`,
        provenance: 'LOKALE SIMULATION / DEMO',
        admiralty: {
          reliability: 'A',
          credibility: '2',
          code: 'A2',
          rationale:
            'SHA-256, Magic-Bytes, EXIF-Header und ELA/Histogramm wurden deterministisch lokal auf der Originaldatei berechnet; Interpretation erfordert forensischen Kontext.',
        },
        payload,
      });

      const slug = analysis.fileName.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 40);
      if (format === 'json') {
        triggerFileDownload(
          `aegis-forensik-${slug}.json`,
          JSON.stringify(exportObj, null, 2),
          'application/json;charset=utf-8'
        );
        setExportMsg(`Forensik-JSON exportiert (SHA-256: ${exportObj.integritySha256.slice(0, 12)}…)`);
      } else {
        const md = formatDossierMarkdown(exportObj);
        triggerFileDownload(`aegis-forensik-${slug}.md`, md, 'text/markdown;charset=utf-8');
        setExportMsg(`Forensik-Markdown exportiert (SHA-256: ${exportObj.integritySha256.slice(0, 12)}…)`);
      }
    } catch {
      setExportMsg('Export fehlgeschlagen.');
    }
  };

  const maxHistBin = histogram
    ? Math.max(1, ...histogram.bins32.r, ...histogram.bins32.g, ...histogram.bins32.b, ...histogram.bins32.luma)
    : 1;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
            <FileSearch className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-mono text-sm font-bold text-white tracking-wider flex flex-wrap items-center gap-2">
              <span>OSINT-MEDIENFORENSIK- & VERIFIKATIONS-LABOR</span>
              <span className="px-2 py-0.5 rounded text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                100 % LOKAL IM BROWSER • BUNKERFÄHIG {offlineMode ? '(AIR-GAP AKTIV)' : ''}
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Client-seitige Chain-of-Custody (SHA-256 & Magic-Bytes), binärer JPEG-EXIF-/GPS-Parser, Canvas Error Level Analysis (ELA) & RGB-/Luminanz-Histogramm ohne Server-Upload.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={generateLocalTestSample}
            className="px-3 py-1.5 bg-slate-950 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 rounded-lg text-xs font-mono flex items-center space-x-1.5 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>TESTMUSTER GENERIEREN</span>
          </button>

          <label className="cursor-pointer px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-mono font-bold flex items-center space-x-2 transition">
            <Upload className="w-3.5 h-3.5" />
            <span>BILD LOKAL ANALYSIEREN</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  void analyzeFileBlob(file, file.name, file.type);
                  e.target.value = '';
                }
              }}
            />
          </label>
        </div>
      </div>

      {/* Scientific Method Notice */}
      <div className="p-3 rounded-xl bg-slate-900/80 border border-cyan-500/30 flex items-start space-x-2.5 text-xs text-slate-300">
        <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong className="text-cyan-300 font-mono">WISSENSCHAFTLICHE METHODEN-EINORDNUNG:</strong>{' '}
          Alle Berechnungen erfolgen vollständig lokal im Arbeitsspeicher Ihres Browsers (0 ausgehende Netzwerk-Requests).{' '}
          <strong>Error Level Analysis (ELA)</strong> und fehlende <strong>EXIF-Metadaten</strong> liefern forensische Prüfhinweise (z. B. unterschiedliche Kompressionsstufen oder Plattform-Stripping), sind jedoch <em>kein alleiniger Manipulationsbeweis</em>.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs font-mono">
          FEHLER: {errorMsg}
        </div>
      )}

      {/* Main Forensics Workspace */}
      {!analysis ? (
        <div className="bg-slate-900/80 border border-dashed border-slate-700 rounded-xl p-10 text-center space-y-3">
          <FileSearch className="w-10 h-10 text-emerald-400 mx-auto opacity-80" />
          <h4 className="font-mono text-sm font-bold text-white">
            KEINE MEDIENDATEI GELADEN
          </h4>
          <p className="text-xs text-slate-400 max-w-lg mx-auto">
            Wähle eine lokale Bilddatei (JPEG, PNG, WebP, GIF) über „Bild lokal analysieren“ oder klicke auf „Testmuster generieren“, um SHA-256 Chain-of-Custody, Magic-Bytes-Prüfung, EXIF-Extraktion, Error Level Analysis (ELA) und RGB-/Luminanz-Histogramm lokal auszuführen.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Export & Summary Bar */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                CHAIN OF CUSTODY ERSTELLT
              </span>
              <span className="text-white font-bold">{analysis.fileName}</span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-400">
                {analysis.width} × {analysis.height} px ({analysis.aspectRatio})
              </span>
              <span className="text-slate-500">•</span>
              <span className="text-slate-400">{formatByteSize(analysis.fileSizeBytes)}</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => void handleExportForensicReport('json')}
                className="px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] flex items-center space-x-1"
              >
                <FileJson className="w-3.5 h-3.5 text-emerald-400" />
                <span>BERICHT JSON + SHA-256</span>
              </button>
              <button
                onClick={() => void handleExportForensicReport('md')}
                className="px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] flex items-center space-x-1"
              >
                <FileText className="w-3.5 h-3.5 text-cyan-400" />
                <span>BERICHT MARKDOWN</span>
              </button>
            </div>
          </div>

          {exportMsg && (
            <div className="px-3 py-2 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 font-mono text-xs">
              {exportMsg}
            </div>
          )}

          {/* Visual Side-by-Side: Original vs ELA Canvas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between font-mono text-xs">
                <span className="text-white font-bold">1. ORIGINALBILD (LOKAL DEKODIERT)</span>
                <span className="text-slate-400 text-[11px]">
                  {analysis.magic.format} ({analysis.width}×{analysis.height})
                </span>
              </div>
              <div className="bg-slate-950 rounded-lg border border-slate-800 overflow-hidden flex items-center justify-center min-h-[260px]">
                <canvas ref={originalCanvasRef} className="max-w-full max-h-[380px] object-contain" />
              </div>
              {previewUrl && (
                <div className="text-[10px] font-mono text-slate-500 flex justify-between">
                  <span>MIME (Browser): {analysis.declaredMime}</span>
                  <span>Magic-Bytes: {analysis.magic.signatureHex.slice(0, 23)}</span>
                </div>
              )}
            </div>

            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                <span className="text-cyan-300 font-bold flex items-center space-x-1.5">
                  <Sliders className="w-3.5 h-3.5" />
                  <span>2. ERROR LEVEL ANALYSIS (ELA DIFFERENZBILD)</span>
                </span>
                {elaResult && (
                  <span className="text-[10px] text-amber-300">
                    Ø Energie: {elaResult.meanErrorEnergy} • Max: {elaResult.maxErrorEnergy} • &gt;15: {elaResult.highVarianceRatioPct}%
                  </span>
                )}
              </div>

              <div className="bg-slate-950 rounded-lg border border-slate-800 overflow-hidden flex items-center justify-center min-h-[260px]">
                <canvas ref={elaCanvasRef} className="max-w-full max-h-[380px] object-contain" />
              </div>

              {elaDimensions && (
                <div className="text-[10px] font-mono px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-slate-400">
                  <span>
                    Analyse-Auflösung:{' '}
                    <strong className="text-cyan-300">
                      {elaDimensions.width} × {elaDimensions.height} px
                    </strong>{' '}
                    {elaDimensions.scaled
                      ? `(proportional skaliert auf max. ${MAX_ELA_CANVAS_EDGE} px aus ${analysis.width} × ${analysis.height} px)`
                      : '(1:1 Originalauflösung)'}
                  </span>
                  <span className="text-emerald-400">SHA-256 &amp; EXIF auf Original-Bytes</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[11px] bg-slate-950 p-2.5 rounded-lg border border-slate-800">
                <label className="flex items-center justify-between gap-2 text-slate-400">
                  <span>JPEG-Qualität:</span>
                  <input
                    type="range"
                    min={50}
                    max={98}
                    step={2}
                    value={elaQuality}
                    onChange={(e) => setElaQuality(Number(e.target.value))}
                    className="w-24 accent-cyan-500"
                  />
                  <span className="text-white font-bold w-9 text-right">{elaQuality}%</span>
                </label>
                <label className="flex items-center justify-between gap-2 text-slate-400">
                  <span>Verstärkung:</span>
                  <input
                    type="range"
                    min={5}
                    max={30}
                    step={1}
                    value={elaScale}
                    onChange={(e) => setElaScale(Number(e.target.value))}
                    className="w-24 accent-emerald-500"
                  />
                  <span className="text-white font-bold w-8 text-right">{elaScale}x</span>
                </label>
              </div>
            </div>
          </div>

          {/* Chain-of-Custody, EXIF & RGB/Luminance Histogram */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 font-mono text-xs">
            {/* Chain of Custody & Magic Bytes (4 cols) */}
            <div className="lg:col-span-4 bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center space-x-2 text-emerald-400 font-bold border-b border-slate-800 pb-2">
                <Fingerprint className="w-4 h-4" />
                <span>CHAIN-OF-CUSTODY & SIGNATUR</span>
              </div>

              <div className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-[10px] text-slate-500 block">SHA-256 DATEI-FINGERABDRUCK:</span>
                <span className="text-[10px] text-emerald-300 break-all select-all">{analysis.sha256}</span>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Erkanntes Binärformat:</span>
                  <span className="text-white font-bold">{analysis.magic.format}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Erwarteter MIME:</span>
                  <span className="text-slate-200">{analysis.magic.expectedMime}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">MIME-Signatur-Abgleich:</span>
                  <span className={analysis.magic.mimeMatches ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                    {analysis.magic.mimeMatches ? 'KONSISTENT' : 'ABWEICHUNG (SPOOFING PRÜFEN)'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Zeitpunkt (UTC):</span>
                  <span className="text-slate-300">{analysis.analyzedAtUtc.slice(0, 19)}Z</span>
                </div>
              </div>
            </div>

            {/* JPEG EXIF Parser Results (4 cols) */}
            <div className="lg:col-span-4 bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-cyan-300 font-bold flex items-center space-x-2">
                  <Camera className="w-4 h-4" />
                  <span>JPEG APP1 / EXIF-PARSER</span>
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                    analysis.exif.hasExif
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  }`}
                >
                  {analysis.exif.hasExif ? `${analysis.exif.rawTagCount} TAGS` : 'KEIN EXIF'}
                </span>
              </div>

              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Hersteller (Make):</span>
                  <span className="text-white truncate">{analysis.exif.make || '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Kamera-Modell:</span>
                  <span className="text-white truncate">{analysis.exif.model || '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Software-Tag:</span>
                  <span className="text-amber-300 truncate">{analysis.exif.software || '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Aufnahmedatum:</span>
                  <span className="text-slate-200 truncate">
                    {analysis.exif.dateTimeOriginal || analysis.exif.dateTime || '—'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">Orientierung:</span>
                  <span className="text-slate-200">{analysis.exif.orientation ?? '—'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-400">EXIF GPS:</span>
                  <span className="text-cyan-300 truncate">
                    {analysis.exif.gpsLat !== undefined && analysis.exif.gpsLng !== undefined
                      ? `${formatCoordinate(analysis.exif.gpsLat, 'N', 'S')}, ${formatCoordinate(analysis.exif.gpsLng, 'E', 'W')}`
                      : 'Nicht vorhanden'}
                  </span>
                </div>
                {analysis.exif.gpsLat !== undefined && analysis.exif.gpsLng !== undefined && (
                  <div className="text-[10px] text-slate-400">
                    DMS: {decimalToDms(analysis.exif.gpsLat, true)}, {decimalToDms(analysis.exif.gpsLng, false)}
                  </div>
                )}
              </div>

              <div className="p-2 rounded bg-amber-950/30 border border-amber-500/30 text-[11px] text-amber-200 font-sans flex items-start space-x-1.5">
                {analysis.exif.hasExif ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                )}
                <span>{analysis.exif.warning}</span>
              </div>
            </div>

            {/* RGB & Luminance Histogram (4 cols) */}
            <div className="lg:col-span-4 bg-slate-900/90 border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                <span className="text-white font-bold flex items-center space-x-2">
                  <BarChart3 className="w-4 h-4 text-emerald-400" />
                  <span>RGB- & LUMINANZ-HISTOGRAMM</span>
                </span>
                {histogram && <span className="text-[10px] text-slate-400">Ø Luma: {histogram.meanLuma}</span>}
              </div>

              {histogram ? (
                <>
                  <div className="bg-slate-950 rounded-lg border border-slate-800 p-2.5">
                    <svg viewBox="0 0 320 110" className="w-full h-28">
                      {histogram.bins32.luma.map((val, idx) => {
                        const hL = (val / maxHistBin) * 100;
                        const hR = (histogram.bins32.r[idx] / maxHistBin) * 100;
                        const hG = (histogram.bins32.g[idx] / maxHistBin) * 100;
                        const hB = (histogram.bins32.b[idx] / maxHistBin) * 100;
                        const x = idx * 10;
                        return (
                          <g key={idx}>
                            <rect x={x} y={105 - hL} width={8} height={hL} fill="rgba(148, 163, 184, 0.25)" />
                            <rect x={x + 1} y={105 - hR} width={2} height={hR} fill="rgba(244, 63, 94, 0.85)" />
                            <rect x={x + 3.5} y={105 - hG} width={2} height={hG} fill="rgba(16, 185, 129, 0.85)" />
                            <rect x={x + 6} y={105 - hB} width={2} height={hB} fill="rgba(56, 189, 248, 0.85)" />
                          </g>
                        );
                      })}
                    </svg>
                    <div className="flex justify-between text-[9px] text-slate-500 mt-1">
                      <span>0 (Schatten)</span>
                      <span className="text-rose-400">R</span>
                      <span className="text-emerald-400">G</span>
                      <span className="text-sky-400">B</span>
                      <span className="text-slate-300">Luma (BT.709)</span>
                      <span>255 (Lichter)</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div className="p-2 rounded bg-slate-950 border border-slate-800">
                      <span className="text-slate-500 block">TIEFEN-CLIPPING (≤4)</span>
                      <span className="text-white font-bold">{histogram.clippedShadowsPct} %</span>
                    </div>
                    <div className="p-2 rounded bg-slate-950 border border-slate-800">
                      <span className="text-slate-500 block">LICHTER-CLIPPING (≥251)</span>
                      <span className="text-white font-bold">{histogram.clippedHighlightsPct} %</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-slate-500 text-xs py-6 text-center">
                  {processing ? 'Berechne Pixel-Histogramm...' : 'Keine Daten'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
