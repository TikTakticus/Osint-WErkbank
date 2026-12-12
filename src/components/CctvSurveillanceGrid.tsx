import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  Eye,
  Scan,
  Video,
  ThermometerSnowflake,
  Sun,
  Radio,
} from 'lucide-react';
import { CCTV_FEEDS_DATA } from '../data/intelligenceData';
import type { CctvFeed } from '../types/intel';

interface CctvSurveillanceGridProps {
  offlineMode?: boolean;
  isVisible?: boolean;
}

interface DeterministicTelemetry {
  seedHex: string;
  snrDb: string;
  resolutionProfile: string;
  codecProfile: string;
  bitrateMbps: string;
}

/**
 * Computes reproducible, deterministic simulation parameters strictly derived from the feed ID.
 */
function getDeterministicTelemetry(feed: CctvFeed): DeterministicTelemetry {
  let hash = 2166136261;
  for (let i = 0; i < feed.id.length; i += 1) {
    hash ^= feed.id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const u = hash >>> 0;
  const seedHex = `0x${u.toString(16).padStart(8, '0').toUpperCase()}`;
  const snrDb = (28.4 + (u % 140) / 10).toFixed(1);
  const resolutions = ['1920×1080 (FHD)', '2560×1440 (QHD)', '1280×720 (HD-LowBit)'];
  const resolutionProfile = resolutions[u % resolutions.length];
  const bitrateMbps = (2.4 + ((u >>> 8) % 60) / 10).toFixed(1);

  return {
    seedHex,
    snrDb: `${snrDb} dB`,
    resolutionProfile,
    codecProfile: 'H.265/HEVC (Simuliert)',
    bitrateMbps: `${bitrateMbps} Mbit/s`,
  };
}

export const CctvSurveillanceGrid: React.FC<CctvSurveillanceGridProps> = ({
  offlineMode = false,
  isVisible = true,
}) => {
  const [selectedFeed, setSelectedFeed] = useState<CctvFeed>(CCTV_FEEDS_DATA[0]);
  const [visionMode, setVisionMode] = useState<'NORMAL' | 'NIGHT' | 'THERMAL'>('NORMAL');
  const [aiOverlayActive, setAiOverlayActive] = useState<boolean>(true);
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordingSeconds, setRecordingSeconds] = useState<number>(0);
  const [filterType, setFilterType] = useState<string>('ALL');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const telemetry = getDeterministicTelemetry(selectedFeed);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    if (isRecording && isVisible) {
      timer = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } else if (!isRecording) {
      setRecordingSeconds(0);
    }
    return () => {
      if (timer !== undefined) clearInterval(timer);
    };
  }, [isRecording, isVisible]);

  // Reset unsupported sensor modes when switching feeds (preserves ERR-14)
  useEffect(() => {
    if (visionMode === 'NIGHT' && !selectedFeed.nightVisionAvailable) {
      setVisionMode('NORMAL');
    } else if (visionMode === 'THERMAL' && !selectedFeed.thermalAvailable) {
      setVisionMode('NORMAL');
    }
  }, [selectedFeed, visionMode]);

  useEffect(() => {
    if (!isVisible) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationId: number;
    let frame = 0;

    // Seed-derived deterministic synthetic target trajectories
    const seedNum = Number.parseInt(telemetry.seedHex.slice(2, 6), 16) || 1;
    const targets = [
      {
        x: 110 + (seedNum % 80),
        y: 130 + (seedNum % 40),
        w: 60,
        h: 96,
        label: 'SIM-OBJEKT A [SYNTHETISCH]',
        color: '#f59e0b',
      },
      {
        x: 320 + ((seedNum >> 2) % 90),
        y: 210 + ((seedNum >> 3) % 45),
        w: 92,
        h: 50,
        label: 'SIM-FAHRZEUG B [DEMO-BOX]',
        color: '#10b981',
      },
      {
        x: 490 + ((seedNum >> 4) % 70),
        y: 150 + ((seedNum >> 5) % 40),
        w: 52,
        h: 88,
        label: 'SIM-OBJEKT C [DEMO-BOX]',
        color: '#06b6d4',
      },
    ];

    const render = () => {
      frame += 1;
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      if (visionMode === 'NIGHT') {
        ctx.fillStyle = 'rgba(6, 78, 59, 0.35)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      } else if (visionMode === 'THERMAL') {
        ctx.fillStyle = 'rgba(88, 28, 135, 0.45)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.strokeStyle = visionMode === 'NIGHT' ? 'rgba(52, 211, 153, 0.2)' : 'rgba(16, 185, 129, 0.15)';
      ctx.lineWidth = 1;

      for (let y = 0; y < canvas.height; y += 4) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.14)';
        ctx.fillRect(0, y, canvas.width, 1);
      }

      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy);
      ctx.lineTo(cx + 20, cy);
      ctx.moveTo(cx, cy - 20);
      ctx.lineTo(cx, cy + 20);
      ctx.stroke();

      if (aiOverlayActive) {
        targets.forEach((tgt, idx) => {
          const offsetX = Math.sin(frame * 0.02 + idx + (seedNum % 7)) * 18;
          const offsetY = Math.cos(frame * 0.025 + idx) * 10;
          const x = tgt.x + offsetX;
          const y = tgt.y + offsetY;

          const color = visionMode === 'THERMAL' ? '#f59e0b' : tgt.color;
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;

          const bSize = 12;
          ctx.beginPath();
          ctx.moveTo(x, y + bSize);
          ctx.lineTo(x, y);
          ctx.lineTo(x + bSize, y);
          ctx.moveTo(x + tgt.w - bSize, y);
          ctx.lineTo(x + tgt.w, y);
          ctx.lineTo(x + tgt.w, y + bSize);
          ctx.moveTo(x + tgt.w, y + tgt.h - bSize);
          ctx.lineTo(x + tgt.w, y + tgt.h);
          ctx.lineTo(x + tgt.w - bSize, y + tgt.h);
          ctx.moveTo(x + bSize, y + tgt.h);
          ctx.lineTo(x, y + tgt.h);
          ctx.lineTo(x, y + tgt.h - bSize);
          ctx.stroke();

          ctx.fillStyle = color;
          ctx.font = '10px monospace';
          ctx.fillText(tgt.label, x, y - 6);

          ctx.strokeStyle = 'rgba(255,255,255,0.1)';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(x + tgt.w / 2, y + tgt.h / 2);
          ctx.stroke();
        });
      }

      animationId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [visionMode, aiOverlayActive, selectedFeed, telemetry.seedHex, isVisible]);

  const filteredFeeds = CCTV_FEEDS_DATA.filter((f) => {
    if (filterType === 'ALL') return true;
    return f.feedType === filterType;
  });

  return (
    <div className="space-y-6">
      {/* Control Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400 border border-amber-500/40">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-mono text-sm font-bold text-white tracking-wider flex flex-wrap items-center gap-2">
              <span>SENSORIK-TESTBENCH // REPRODUZIERBARE KANAL-SIMULATION</span>
              <span className="px-2 py-0.5 rounded text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/40 font-bold">
                [LOKALE SENSOR-SIMULATION]
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Deterministische Canvas-Testumgebung für Sensor-Overlays (keine echten Live-Überwachungskameras; reproduzierbare Parameter je Kanal-Seed).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
          {['ALL', 'REGIERUNGSVIERTEL', 'KRITIS', 'HAFEN', 'STRASSE', 'GRENZE'].map((type) => (
            <button
              key={type}
              onClick={() => setFilterType(type)}
              className={`px-2.5 py-1 rounded border transition ${
                filterType === type
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                  : 'bg-slate-950 text-slate-400 border-slate-800 hover:text-slate-200'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      {/* Main View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Simulated Feed (8 cols) */}
        <div className="lg:col-span-8 bg-slate-900/90 border border-slate-800 rounded-xl overflow-hidden shadow-2xl flex flex-col">
          <div className="bg-slate-950 px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
            <div className="flex items-center space-x-2">
              <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-bold">
                [LOKALE SENSOR-SIMULATION]
              </span>
              <span className="text-emerald-400 font-bold">{selectedFeed.id}</span>
              <span className="text-white font-bold">{selectedFeed.title}</span>
              <span className="text-slate-500">|</span>
              <span className="text-slate-400">{selectedFeed.coordinates}</span>
            </div>

            <div className="flex items-center space-x-2 text-[11px]">
              <span className="text-cyan-300">SEED: {telemetry.seedHex}</span>
              <span className="text-slate-600">|</span>
              <span className="text-emerald-400">ZIEL-FPS: {selectedFeed.fps}</span>
              <span className="text-slate-600">|</span>
              <span className="text-amber-300">SNR: {telemetry.snrDb}</span>
            </div>
          </div>

          {/* Deterministic Telemetry Strip */}
          <div className="bg-slate-950/90 px-4 py-1.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-400">
            <div className="flex items-center space-x-3">
              <span className="flex items-center space-x-1 text-amber-300">
                <Radio className="w-3 h-3" />
                <span>PROFIL: {telemetry.resolutionProfile}</span>
              </span>
              <span>CODEC: {telemetry.codecProfile}</span>
              <span>BITRATE: {telemetry.bitrateMbps}</span>
            </div>
            <span>MODUS: {offlineMode ? 'AIR-GAP (0 EXTERNE REQUESTS)' : 'LOKALE CANVAS-SIMULATION'}</span>
          </div>

          {/* Video / Canvas Container */}
          <div className="relative aspect-[16/9] w-full bg-slate-950 overflow-hidden flex items-center justify-center">
            <div
              className={`absolute inset-0 bg-cover bg-center transition-all duration-300 ${
                visionMode === 'NIGHT'
                  ? 'grayscale brightness-125 contrast-150'
                  : visionMode === 'THERMAL'
                  ? 'hue-rotate-180 invert brightness-110'
                  : ''
              }`}
              style={{
                transform: `scale(${1 + (zoomLevel - 1) * 0.25})`,
                backgroundImage: offlineMode
                  ? 'radial-gradient(circle at center, rgba(16, 185, 129, 0.14) 0, rgba(2, 6, 23, 0.98) 70%)'
                  : selectedFeed.sampleVideoType === 'street'
                  ? 'url(https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?w=1200&auto=format&fit=crop&q=80)'
                  : selectedFeed.sampleVideoType === 'port'
                  ? 'url(https://images.unsplash.com/photo-1578575437130-527eed3abbec?w=1200&auto=format&fit=crop&q=80)'
                  : selectedFeed.sampleVideoType === 'traffic'
                  ? 'url(https://images.unsplash.com/photo-1506521781263-d8422e82f27a?w=1200&auto=format&fit=crop&q=80)'
                  : 'url(https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=1200&auto=format&fit=crop&q=80)',
              }}
            />

            <canvas
              ref={canvasRef}
              width={800}
              height={450}
              className="absolute inset-0 w-full h-full pointer-events-none"
            />

            {/* Transparent Simulation Watermark */}
            <div className="absolute top-3 left-4 font-mono text-[11px] text-amber-300/95 pointer-events-none space-y-0.5 drop-shadow bg-slate-950/60 px-2 py-1 rounded border border-amber-500/30">
              <div className="font-bold">[LOKALE SENSOR-SIMULATION] // KEIN ECHTER LIVE-FEED</div>
              <div className="text-emerald-300">
                SEED: {telemetry.seedHex} | SNR: {telemetry.snrDb} | {selectedFeed.fps} FPS
              </div>
              <div className="text-slate-300">DIGITAL-ZOOM: {zoomLevel}X ({telemetry.resolutionProfile})</div>
            </div>

            {isRecording && (
              <div className="absolute top-3 right-4 flex items-center space-x-1.5 font-mono text-xs bg-rose-600/90 text-white px-2.5 py-1 rounded shadow-lg animate-pulse">
                <span className="w-2 h-2 rounded-full bg-white"></span>
                <span>
                  SIM-REC {String(Math.floor(recordingSeconds / 60)).padStart(2, '0')}:
                  {String(recordingSeconds % 60).padStart(2, '0')}
                </span>
              </div>
            )}
          </div>

          {/* Controls Toolbar */}
          <div className="bg-slate-950 p-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
            <div className="flex items-center space-x-1.5">
              <span className="text-slate-500 mr-1 text-[11px]">SENSOR-MODUS:</span>
              <button
                onClick={() => setVisionMode('NORMAL')}
                className={`px-2.5 py-1 rounded border transition flex items-center space-x-1 ${
                  visionMode === 'NORMAL'
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                    : 'bg-slate-900 text-slate-400 border-slate-800'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>FARBE</span>
              </button>
              <button
                onClick={() => setVisionMode('NIGHT')}
                disabled={!selectedFeed.nightVisionAvailable}
                title={selectedFeed.nightVisionAvailable ? 'Nachtsicht-Simulation aktivieren' : 'Bei diesem Kanal-Profil nicht verfügbar'}
                className={`px-2.5 py-1 rounded border transition flex items-center space-x-1 disabled:opacity-40 disabled:cursor-not-allowed ${
                  visionMode === 'NIGHT'
                    ? 'bg-emerald-500/30 text-emerald-300 border-emerald-400'
                    : 'bg-slate-900 text-slate-400 border-slate-800'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>NACHTSICHT</span>
              </button>
              <button
                onClick={() => setVisionMode('THERMAL')}
                disabled={!selectedFeed.thermalAvailable}
                title={selectedFeed.thermalAvailable ? 'Thermal-Simulation aktivieren' : 'Bei diesem Kanal-Profil nicht verfügbar'}
                className={`px-2.5 py-1 rounded border transition flex items-center space-x-1 disabled:opacity-40 disabled:cursor-not-allowed ${
                  visionMode === 'THERMAL'
                    ? 'bg-purple-500/30 text-purple-300 border-purple-400'
                    : 'bg-slate-900 text-slate-400 border-slate-800'
                }`}
              >
                <ThermometerSnowflake className="w-3.5 h-3.5" />
                <span>THERMAL-SIM</span>
              </button>
            </div>

            <div className="flex items-center space-x-2">
              <button
                onClick={() => setAiOverlayActive(!aiOverlayActive)}
                className={`px-2.5 py-1 rounded border transition flex items-center space-x-1.5 ${
                  aiOverlayActive
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50 font-bold'
                    : 'bg-slate-900 text-slate-500 border-slate-800'
                }`}
              >
                <Scan className="w-3.5 h-3.5" />
                <span>SIM-BOXEN {aiOverlayActive ? 'EIN' : 'AUS'}</span>
              </button>

              <div className="flex items-center border border-slate-800 rounded bg-slate-900 px-1">
                {[1, 2, 4].map((z) => (
                  <button
                    key={z}
                    onClick={() => setZoomLevel(z)}
                    className={`px-2 py-0.5 rounded text-[11px] ${
                      zoomLevel === z ? 'bg-emerald-500/30 text-emerald-300 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {z}x
                  </button>
                ))}
              </div>

              <button
                onClick={() => setIsRecording(!isRecording)}
                className={`px-3 py-1 rounded border font-bold transition flex items-center space-x-1 ${
                  isRecording
                    ? 'bg-rose-600 text-white border-rose-500 animate-pulse'
                    : 'bg-slate-900 text-rose-400 border-slate-800 hover:border-rose-500/50'
                }`}
              >
                <Video className="w-3.5 h-3.5" />
                <span>{isRecording ? 'STOP' : 'TIMER'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Feeds Directory (4 cols) */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="font-bold text-slate-300">SIMULATIONS-KANÄLE ({filteredFeeds.length}):</span>
            <span className="text-amber-400 text-[10px]">[LOKALE SENSOR-SIMULATION]</span>
          </div>

          <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
            {filteredFeeds.map((feed) => {
              const isSelected = selectedFeed.id === feed.id;
              const feedTel = getDeterministicTelemetry(feed);
              return (
                <div
                  key={feed.id}
                  onClick={() => setSelectedFeed(feed)}
                  className={`p-3 rounded-xl border cursor-pointer transition flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-slate-900 border-emerald-500/60 shadow-lg shadow-emerald-950/40'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center space-x-2 font-mono text-[10px]">
                      <span className="text-emerald-400 font-bold">{feed.id}</span>
                      <span className="text-slate-500">•</span>
                      <span className="text-slate-400">{feed.feedType}</span>
                      <span className="text-slate-600">•</span>
                      <span className="text-cyan-400">{feedTel.seedHex}</span>
                    </div>
                    <h4 className="text-xs font-bold text-white font-sans truncate">{feed.title}</h4>
                    <p className="text-[11px] text-slate-400 font-mono truncate">{feed.location} ({feed.city})</p>
                  </div>

                  <div className="text-right font-mono text-[10px] shrink-0">
                    <span className="text-amber-300 block font-bold">SIM</span>
                    <span className="text-slate-400 block">{feed.fps} FPS</span>
                    <span className="text-slate-500">{feedTel.snrDb}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
