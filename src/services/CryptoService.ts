/**
 * CryptoService - Lightweight encryption for hackathon demo.
 * Uses XOR cipher with a shared key + Base64 encoding.
 *
 * In production, this would be replaced with proper AES-256-GCM
 * with Diffie-Hellman key exchange for forward secrecy.
 */

// Shared demo key (in production: per-session DH-derived keys)
const SHARED_KEY = 'VartaLab-S3cur3-K3y-2026!@#$';

function xorEncrypt(text: string, key: string): string {
  let result = '';
  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i) ^ key.charCodeAt(i % key.length);
    result += String.fromCharCode(charCode);
  }
  return result;
}

function toBase64(str: string): string {
  // Simple base64 encoding using built-in btoa or manual
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  let i = 0;

  while (i < str.length) {
    const a = str.charCodeAt(i++) || 0;
    const b = str.charCodeAt(i++) || 0;
    const c = str.charCodeAt(i++) || 0;

    const bitmap = (a << 16) | (b << 8) | c;

    result +=
      chars.charAt((bitmap >> 18) & 63) +
      chars.charAt((bitmap >> 12) & 63) +
      chars.charAt((bitmap >> 6) & 63) +
      chars.charAt(bitmap & 63);
  }

  // Handle padding
  const padding = str.length % 3;
  if (padding === 1) {
    result = result.slice(0, -2) + '==';
  } else if (padding === 2) {
    result = result.slice(0, -1) + '=';
  }

  return result;
}

function fromBase64(b64: string): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let result = '';
  const clean = b64.replace(/=/g, '');

  let i = 0;
  while (i < clean.length) {
    const a = chars.indexOf(clean.charAt(i++));
    const b = chars.indexOf(clean.charAt(i++));
    const c = chars.indexOf(clean.charAt(i++));
    const d = chars.indexOf(clean.charAt(i++));

    const bitmap = (a << 18) | (b << 12) | ((c >= 0 ? c : 0) << 6) | (d >= 0 ? d : 0);

    result += String.fromCharCode((bitmap >> 16) & 255);
    if (c >= 0) {result += String.fromCharCode((bitmap >> 8) & 255);}
    if (d >= 0) {result += String.fromCharCode(bitmap & 255);}
  }

  return result;
}

export const CryptoService = {
  encrypt(plaintext: string): string {
    const xored = xorEncrypt(plaintext, SHARED_KEY);
    return toBase64(xored);
  },

  decrypt(ciphertext: string): string {
    const decoded = fromBase64(ciphertext);
    return xorEncrypt(decoded, SHARED_KEY); // XOR is symmetric
  },
};
