import React, { useState, useEffect, useRef } from 'react';
import {
  Lock,
  Unlock,
  Send,
  Key,
  Clock,
  Copy,
  Check,
  Terminal,
  ShieldCheck,
  ShieldAlert,
  AlertTriangle,
} from 'lucide-react';
import type { AgencyId } from '../types/intel';
import {
  AesGcmEnvelope,
  base64ToBytes,
  bytesToBase64,
  decryptAes256Gcm,
  encryptAes256Gcm,
  generateAes256KeyBase64,
} from '../utils/cryptoEngine';

interface EncryptedDispatchItem {
  id: string;
  sender: string;
  recipient: string;
  timestamp: string;
  envelope: AesGcmEnvelope;
  decryptedText: string | null;
  decryptError: string | null;
  isDecrypted: boolean;
  selfDestructInSeconds?: number;
}

function base64KeyToHex(keyBase64: string): string {
  try {
    const bytes = base64ToBytes(keyBase64);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join('');
  } catch {
    return '';
  }
}

function hexKeyToBase64(hexInput: string): string {
  const cleaned = hexInput.replace(/[^a-fA-F0-9]/g, '');
  if (cleaned.length !== 64) {
    throw new Error('Hex-Schlüssel muss exakt 64 Hex-Zeichen (256 Bit) enthalten.');
  }
  const bytes = new Uint8Array(32);
  for (let i = 0; i < 32; i += 1) {
    bytes[i] = Number.parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return bytesToBase64(bytes);
}

export const EncryptedCommunication: React.FC<{ selectedAgency: AgencyId }> = ({ selectedAgency }) => {
  const [messages, setMessages] = useState<EncryptedDispatchItem[]>([]);
  const [inputMessage, setInputMessage] = useState('');
  const [inputRecipient, setInputRecipient] = useState('OSINT-Analyse-Knoten');
  const [selfDestructTime, setSelfDestructTime] = useState<number>(0);

  // Real 256-bit AES-GCM Key State
  const [activeKeyBase64, setActiveKeyBase64] = useState<string>('');
  const [keyFormat, setKeyFormat] = useState<'BASE64' | 'HEX'>('BASE64');
  const [keyImportInput, setKeyImportInput] = useState<string>('');
  const [keyError, setKeyError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Built-in Decryption & Integrity Verifier State
  const [verifyPayloadInput, setVerifyPayloadInput] = useState<string>('');
  const [verifyResult, setVerifyResult] = useState<{ ok: boolean; text: string } | null>(null);

  const destructTimersRef = useRef<number[]>([]);
  const copyTimerRef = useRef<number | null>(null);

  const handleGenerateKey = async () => {
    try {
      const keyB64 = await generateAes256KeyBase64();
      setActiveKeyBase64(keyB64);
      setKeyError(null);
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'Schlüsselgenerierung fehlgeschlagen.');
    }
  };

  useEffect(() => {
    void handleGenerateKey();
    return () => {
      destructTimersRef.current.forEach((id) => window.clearTimeout(id));
      destructTimersRef.current = [];
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const copyTextSafe = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedId(null);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      setCopiedId(null);
    }
  };

  const handleImportKey = () => {
    const trimmed = keyImportInput.trim();
    if (!trimmed) return;
    try {
      let nextB64: string;
      if (/^[a-fA-F0-9\s-]+$/.test(trimmed) && trimmed.replace(/[^a-fA-F0-9]/g, '').length === 64) {
        nextB64 = hexKeyToBase64(trimmed);
      } else {
        const bytes = base64ToBytes(trimmed);
        if (bytes.byteLength !== 32) {
          throw new Error('Ungültige Schlüssellänge: Erforderlich sind 32 Byte (256 Bit) als Base64 oder 64 Hex-Zeichen.');
        }
        nextB64 = bytesToBase64(bytes);
      }
      setActiveKeyBase64(nextB64);
      setKeyImportInput('');
      setKeyError(null);
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'Ungültiges Schlüsselformat.');
    }
  };

  const handleEncryptAndSend = async () => {
    if (!inputMessage.trim() || !activeKeyBase64) return;
    try {
      const plaintext = inputMessage;
      const envelope = await encryptAes256Gcm(plaintext, activeKeyBase64);
      const messageId =
        typeof window.crypto.randomUUID === 'function'
          ? `GCM-${window.crypto.randomUUID().slice(0, 8).toUpperCase()}`
          : `GCM-${Date.now()}`;

      const newItem: EncryptedDispatchItem = {
        id: messageId,
        sender: selectedAgency === 'ALL' ? 'LOKALER-CLIENT' : selectedAgency,
        recipient: inputRecipient,
        timestamp: new Date().toISOString().substring(11, 19) + ' UTC',
        envelope,
        decryptedText: plaintext,
        decryptError: null,
        isDecrypted: false, // Default to ciphertext view so user sees real AES-GCM output
        selfDestructInSeconds: selfDestructTime > 0 ? selfDestructTime : undefined,
      };

      setMessages((prev) => [newItem, ...prev]);
      setVerifyPayloadInput(JSON.stringify(envelope, null, 2));
      setVerifyResult(null);
      setInputMessage('');
      setKeyError(null);

      if (selfDestructTime > 0) {
        const timerId = window.setTimeout(() => {
          setMessages((prev) => prev.filter((m) => m.id !== messageId));
          destructTimersRef.current = destructTimersRef.current.filter((t) => t !== timerId);
        }, selfDestructTime * 1000);
        destructTimersRef.current.push(timerId);
      }
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : 'AES-256-GCM Verschlüsselung fehlgeschlagen.');
    }
  };

  const toggleDecryptMessage = async (item: EncryptedDispatchItem) => {
    if (item.isDecrypted) {
      setMessages((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, isDecrypted: false, decryptError: null } : m))
      );
      return;
    }

    try {
      const plaintext = await decryptAes256Gcm(item.envelope, activeKeyBase64);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === item.id ? { ...m, isDecrypted: true, decryptedText: plaintext, decryptError: null } : m
        )
      );
    } catch {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === item.id
            ? {
                ...m,
                isDecrypted: false,
                decryptError: 'GCM Auth-Tag fehlgeschlagen (falscher Schlüssel oder manipulierter Ciphertext).',
              }
            : m
        )
      );
    }
  };

  const handleVerifyAndDecrypt = async () => {
    const raw = verifyPayloadInput.trim();
    if (!raw) {
      setVerifyResult({ ok: false, text: 'Bitte ein verschlüsseltes AES-256-GCM-JSON-Paket einfügen.' });
      return;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<AesGcmEnvelope>;
      if (!parsed.ivBase64 || !parsed.ciphertextBase64) {
        throw new Error('Paket muss "ivBase64" und "ciphertextBase64" enthalten.');
      }
      const plaintext = await decryptAes256Gcm(
        { ivBase64: parsed.ivBase64, ciphertextBase64: parsed.ciphertextBase64 },
        activeKeyBase64
      );
      setVerifyResult({ ok: true, text: plaintext });
    } catch (err) {
      setVerifyResult({
        ok: false,
        text:
          err instanceof SyntaxError
            ? 'Ungültiges JSON-Format im Paket.'
            : 'GCM-INTEGRITÄTSPRÜFUNG FEHLGESCHLAGEN: Ciphertext, IV oder Schlüssel wurde manipuliert (Authentication Tag mismatch).',
      });
    }
  };

  const handleTamperOneChar = () => {
    try {
      const parsed = JSON.parse(verifyPayloadInput) as Partial<AesGcmEnvelope>;
      if (!parsed.ciphertextBase64 || parsed.ciphertextBase64.length < 4) return;
      const bytes = base64ToBytes(parsed.ciphertextBase64);
      bytes[0] = bytes[0] ^ 0x01; // Flip exactly 1 bit
      const tampered = { ...parsed, ciphertextBase64: bytesToBase64(bytes) };
      setVerifyPayloadInput(JSON.stringify(tampered, null, 2));
      setVerifyResult(null);
    } catch {
      setVerifyResult({ ok: false, text: 'Zuerst ein gültiges verschlüsseltes Paket laden.' });
    }
  };

  const displayedKey = keyFormat === 'BASE64' ? activeKeyBase64 : base64KeyToHex(activeKeyBase64);

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-mono text-sm font-bold text-white tracking-wider flex flex-wrap items-center gap-2">
              <span>WEB-CRYPTO KRYPTOGRAPHIE-TERMINAL (AES-256-GCM)</span>
              <span className="px-2 py-0.5 rounded text-[10px] bg-cyan-500/15 text-cyan-300 border border-cyan-500/40">
                LOKALE CLIENT-SIDE-KRYPTOGRAFIE • KEIN SERVER-E2EE
              </span>
            </h3>
            <p className="text-xs text-slate-400">
              Echte standardkonforme AES-256-GCM-Verschlüsselung via <code className="text-emerald-300">window.crypto.subtle</code> mit frischem 96-Bit-IV pro Nachricht und 128-Bit-GCM-Authentifizierungstag (100 % lokal im Browser, bunkerfähig).
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 font-mono text-xs">
          <span className="px-2.5 py-1 rounded bg-slate-950 border border-emerald-500/40 text-emerald-300 font-bold">
            AES-256-GCM • 96-BIT IV • SHA-256
          </span>
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Composer & Encrypted Dispatch Log (7 cols) */}
        <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-xl p-5 shadow-xl flex flex-col space-y-4">
          <div className="flex items-center justify-between font-mono text-xs border-b border-slate-800 pb-2">
            <span className="font-bold text-white flex items-center space-x-1.5">
              <Terminal className="w-4 h-4 text-emerald-400" />
              <span>VERSCHLÜSSELTES NACHRICHTEN-LOGBUCH ({messages.length})</span>
            </span>
            <span className="text-slate-400 text-[10px]">LOKALER RAM-SPEICHER</span>
          </div>

          {/* Composer */}
          <div className="space-y-3 font-mono text-xs bg-slate-950/70 p-3.5 rounded-lg border border-slate-800">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-slate-500 block mb-1">EMPFÄNGER-KENNUNG (LOKAL):</label>
                <input
                  type="text"
                  value={inputRecipient}
                  onChange={(e) => setInputRecipient(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="text-[10px] text-slate-500 block mb-1">SELBSTZERSTÖRUNG (LOKALER TIMER):</label>
                <select
                  value={selfDestructTime}
                  onChange={(e) => setSelfDestructTime(Number(e.target.value))}
                  className="w-full bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-slate-200 focus:outline-none focus:border-emerald-500"
                >
                  <option value="0">Keine (bis Seitenreload)</option>
                  <option value="10">10 Sekunden</option>
                  <option value="30">30 Sekunden</option>
                  <option value="60">60 Sekunden</option>
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={inputMessage}
                onChange={(e) => setInputMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && void handleEncryptAndSend()}
                placeholder="Klartext eingeben, um ihn real mit AES-256-GCM zu verschlüsseln..."
                className="flex-1 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 font-sans"
              />
              <button
                onClick={() => void handleEncryptAndSend()}
                disabled={!inputMessage.trim() || !activeKeyBase64}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-800 text-white font-bold rounded-lg flex items-center space-x-1.5 transition shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                <span>VERSCHLÜSSELN</span>
              </button>
            </div>
          </div>

          {/* Encrypted Messages Feed */}
          <div className="space-y-3 min-h-[260px] max-h-[460px] overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <div className="p-8 text-center font-mono text-xs text-slate-500 bg-slate-950 rounded-xl border border-slate-800">
                Noch keine AES-256-GCM-Nachrichten erzeugt. Gib oben einen Klartext ein, um ein authentifiziertes Ciphertext-Paket mit 96-Bit-IV zu erstellen.
              </div>
            ) : (
              messages.map((msg) => {
                const payloadJson = JSON.stringify(msg.envelope);
                return (
                  <div
                    key={msg.id}
                    className="p-3.5 bg-slate-950 rounded-xl border border-slate-800 font-mono text-xs space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                      <div className="flex items-center space-x-2">
                        <span className="text-emerald-400 font-bold">{msg.sender}</span>
                        <span>→</span>
                        <span className="text-white">{msg.recipient}</span>
                        <span className="text-slate-600">({msg.id})</span>
                      </div>
                      <div className="flex items-center space-x-1.5">
                        <span className="text-slate-500">{msg.timestamp}</span>
                        <button
                          onClick={() => copyTextSafe(JSON.stringify(msg.envelope, null, 2), msg.id)}
                          className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px] flex items-center space-x-1"
                          title="Vollständiges Base64-Paket kopieren"
                        >
                          {copiedId === msg.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedId === msg.id ? 'KOPIERT' : 'PAKET'}</span>
                        </button>
                        <button
                          onClick={() => {
                            setVerifyPayloadInput(JSON.stringify(msg.envelope, null, 2));
                            setVerifyResult(null);
                          }}
                          className="px-2 py-0.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-[10px]"
                        >
                          IN PRÜFER LADEN
                        </button>
                        <button
                          onClick={() => void toggleDecryptMessage(msg)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border transition flex items-center space-x-1 ${
                            msg.isDecrypted
                              ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                          }`}
                        >
                          {msg.isDecrypted ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                          <span>{msg.isDecrypted ? 'KLARTEXT' : 'ENTSCHLÜSSELN'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="p-2.5 rounded bg-slate-900/80 border border-slate-800/80 space-y-1.5">
                      {msg.isDecrypted ? (
                        <div className="text-slate-100 font-sans text-xs leading-relaxed">
                          {msg.decryptedText}
                        </div>
                      ) : (
                        <div className="space-y-1 text-[10px] break-all">
                          <div className="text-cyan-300">
                            <span className="text-slate-500">IV (96-Bit Base64): </span>
                            {msg.envelope.ivBase64}
                          </div>
                          <div className="text-emerald-400/90">
                            <span className="text-slate-500">CIPHERTEXT + 128-Bit TAG: </span>
                            {msg.envelope.ciphertextBase64}
                          </div>
                        </div>
                      )}
                      {msg.decryptError && (
                        <div className="text-rose-400 text-[10px] pt-1 border-t border-rose-500/30">
                          {msg.decryptError}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500">
                      <span>Paketgröße: {payloadJson.length} Bytes • {msg.envelope.algorithm}</span>
                      {msg.selfDestructInSeconds && (
                        <span className="text-rose-400 flex items-center space-x-1">
                          <Clock className="w-3 h-3" />
                          <span>Selbstzerstörung nach {msg.selfDestructInSeconds}s</span>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right: AES-256 Key Management & Decryption/Tamper Verifier (5 cols) */}
        <div className="lg:col-span-5 space-y-4 font-mono text-xs">
          {/* 256-Bit Key Manager */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-white font-bold">
                <Key className="w-4 h-4 text-emerald-400" />
                <span>AES-256 SCHLÜSSELVERWALTUNG (CSPRNG)</span>
              </div>
              <div className="flex items-center space-x-1 text-[10px]">
                <button
                  onClick={() => setKeyFormat('BASE64')}
                  className={`px-2 py-0.5 rounded border ${
                    keyFormat === 'BASE64'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  Base64
                </button>
                <button
                  onClick={() => setKeyFormat('HEX')}
                  className={`px-2 py-0.5 rounded border ${
                    keyFormat === 'HEX'
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50 font-bold'
                      : 'bg-slate-950 text-slate-400 border-slate-800'
                  }`}
                >
                  Hex
                </button>
              </div>
            </div>

            <div className="p-2.5 bg-slate-950 rounded-lg border border-slate-800 text-emerald-400 text-[11px] break-all select-all">
              {displayedKey}
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => copyTextSafe(displayedKey, 'active-key')}
                className="flex-1 py-1.5 bg-slate-950 border border-slate-800 hover:border-slate-700 text-slate-300 rounded flex items-center justify-center space-x-1"
              >
                {copiedId === 'active-key' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedId === 'active-key' ? 'KOPIERT' : 'SCHLÜSSEL KOPIEREN'}</span>
              </button>
              <button
                onClick={() => void handleGenerateKey()}
                className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 rounded font-bold"
              >
                NEUER 256-BIT KEY
              </button>
            </div>

            {/* Key Import */}
            <div className="pt-2 border-t border-slate-800 space-y-1.5">
              <label className="text-[10px] text-slate-400 block">SCHLÜSSEL IMPORTIEREN (BASE64 ODER 64 HEX-ZEICHEN):</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={keyImportInput}
                  onChange={(e) => setKeyImportInput(e.target.value)}
                  placeholder="Base64 oder Hex-Schlüssel einfügen..."
                  className="flex-1 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 text-[11px] text-slate-200 focus:outline-none focus:border-emerald-500"
                />
                <button
                  onClick={handleImportKey}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded text-[11px] font-bold"
                >
                  IMPORT
                </button>
              </div>
              {keyError && <p className="text-rose-400 text-[10px]">{keyError}</p>}
            </div>
          </div>

          {/* Built-in Decryption & Tamper Verifier */}
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-cyan-300 font-bold flex items-center space-x-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>ENTSCHLÜSSELUNGS- & INTEGRITÄTSPRÜFER</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-sans">
              Füge ein AES-256-GCM-Paket ein, um es mit dem aktiven Schlüssel zu entschlüsseln — oder kippe per Button genau 1 Bit im Ciphertext, um die GCM-Authentifizierung live zu prüfen.
            </p>

            <textarea
              rows={5}
              value={verifyPayloadInput}
              onChange={(e) => setVerifyPayloadInput(e.target.value)}
              placeholder='{"version":1,"algorithm":"AES-256-GCM","ivBase64":"...","ciphertextBase64":"..."}'
              className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-[10px] text-emerald-300 focus:outline-none focus:border-cyan-500 font-mono"
            />

            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => void handleVerifyAndDecrypt()}
                className="flex-1 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white rounded font-bold text-[11px] transition"
              >
                PRÜFEN & ENTSCHLÜSSELN
              </button>
              <button
                onClick={handleTamperOneChar}
                className="px-3 py-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 rounded font-bold text-[11px] flex items-center space-x-1 transition"
                title="Ändert genau 1 Bit im Ciphertext, um die Ablehnung durch den GCM Auth-Tag zu demonstrieren"
              >
                <AlertTriangle className="w-3 h-3" />
                <span>1-BIT MANIPULIEREN</span>
              </button>
            </div>

            {verifyResult && (
              <div
                className={`p-3 rounded-lg border text-xs ${
                  verifyResult.ok
                    ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                    : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                }`}
              >
                <div className="flex items-center space-x-1.5 font-bold mb-1">
                  {verifyResult.ok ? (
                    <>
                      <ShieldCheck className="w-4 h-4 text-emerald-400" />
                      <span>AUTH-TAG GÜLTIG — KLARTEXT VERIFIZIERT:</span>
                    </>
                  ) : (
                    <>
                      <ShieldAlert className="w-4 h-4 text-rose-400" />
                      <span>ABGELEHNT (MANIPULATION / FALSCHER KEY):</span>
                    </>
                  )}
                </div>
                <p className="font-sans text-xs break-words">{verifyResult.text}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
