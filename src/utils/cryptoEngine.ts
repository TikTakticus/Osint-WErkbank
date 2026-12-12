export interface AesGcmEnvelope {
  version: 1;
  algorithm: 'AES-256-GCM';
  ivBase64: string;
  ciphertextBase64: string;
}

function getSubtleCrypto(): SubtleCrypto {
  if (!globalThis.crypto || !globalThis.crypto.subtle) {
    throw new Error('Web Crypto SubtleCrypto API ist in dieser Laufzeitumgebung nicht verfügbar.');
  }
  return globalThis.crypto.subtle;
}

export function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const cleaned = b64.trim();
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(cleaned, 'base64'));
  }
  const binary = atob(cleaned);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export async function computeSha256Hex(input: string | Uint8Array | ArrayBuffer): Promise<string> {
  const subtle = getSubtleCrypto();
  let bytes: Uint8Array;
  if (typeof input === 'string') {
    bytes = new TextEncoder().encode(input);
  } else if (input instanceof Uint8Array) {
    bytes = input;
  } else {
    bytes = new Uint8Array(input);
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function generateAes256KeyBase64(): Promise<string> {
  const raw = new Uint8Array(32);
  globalThis.crypto.getRandomValues(raw);
  return bytesToBase64(raw);
}

async function importAes256Key(keyBase64: string, usages: KeyUsage[]): Promise<CryptoKey> {
  const subtle = getSubtleCrypto();
  const raw = base64ToBytes(keyBase64);
  if (raw.byteLength !== 32) {
    throw new Error('Ungültige AES-256-Schlüssellänge: Erwartet werden exakt 32 Byte (256 Bit).');
  }
  const copy = new Uint8Array(32);
  copy.set(raw);
  return subtle.importKey('raw', copy.buffer, { name: 'AES-GCM', length: 256 }, false, usages);
}

/**
 * Encrypts UTF-8 plaintext using AES-256-GCM with a freshly generated 96-bit random IV.
 */
export async function encryptAes256Gcm(plaintext: string, keyBase64: string): Promise<AesGcmEnvelope> {
  const subtle = getSubtleCrypto();
  const key = await importAes256Key(keyBase64, ['encrypt']);
  const iv = new Uint8Array(12); // 96-bit standard GCM IV
  globalThis.crypto.getRandomValues(iv);
  const encoded = new TextEncoder().encode(plaintext);

  const cipherBuf = await subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return {
    version: 1,
    algorithm: 'AES-256-GCM',
    ivBase64: bytesToBase64(iv),
    ciphertextBase64: bytesToBase64(new Uint8Array(cipherBuf)),
  };
}

/**
 * Decrypts and authenticates an AES-256-GCM envelope. Throws if the key, IV, or ciphertext was tampered with.
 */
export async function decryptAes256Gcm(
  envelope: Pick<AesGcmEnvelope, 'ivBase64' | 'ciphertextBase64'>,
  keyBase64: string
): Promise<string> {
  const subtle = getSubtleCrypto();
  const key = await importAes256Key(keyBase64, ['decrypt']);
  const iv = base64ToBytes(envelope.ivBase64);
  if (iv.byteLength !== 12) {
    throw new Error('Ungültige IV-Länge: AES-256-GCM erfordert einen 96-Bit-IV (12 Byte).');
  }
  const ciphertext = base64ToBytes(envelope.ciphertextBase64);
  const ivCopy = new Uint8Array(12);
  ivCopy.set(iv);
  const ctCopy = new Uint8Array(ciphertext.byteLength);
  ctCopy.set(ciphertext);

  const plainBuf = await subtle.decrypt({ name: 'AES-GCM', iv: ivCopy }, key, ctCopy.buffer);
  return new TextDecoder().decode(plainBuf);
}
