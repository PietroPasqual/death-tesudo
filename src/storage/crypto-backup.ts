/** RF-07: AES-256-GCM com chave derivada por PBKDF2-SHA256. */
const ITERATIONS = 600_000;

const b64 = (bytes: Uint8Array) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' }, material,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

export async function encryptText(plain: string, password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ITERATIONS);
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(plain));
  return JSON.stringify({ format: 'hub-enc', v: 1, iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(data)) });
}

export function isEncrypted(text: string): boolean {
  return /^\s*\{\s*"format"\s*:\s*"hub-enc"/.test(text);
}

export async function decryptText(payload: string, password: string): Promise<string> {
  const p = JSON.parse(payload);
  if (p.format !== 'hub-enc' || p.v !== 1 || !(p.iterations >= 100_000 && p.iterations <= 5_000_000)) {
    throw new Error('Formato de arquivo criptografado não reconhecido.');
  }
  try {
    const key = await deriveKey(password, unb64(p.salt), p.iterations);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(p.iv) }, key, unb64(p.data));
    return new TextDecoder().decode(plain);
  } catch {
    throw new Error('Senha incorreta ou arquivo corrompido.');
  }
}
