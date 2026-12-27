/** RN-01: só http/https. Retorna a URL normalizada ou null. */
export function sanitizeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (!value || /[\u0000-\u001f\u007f]/.test(value)) return null;

  const hostWithPort = /^[^/?#:@]+:\d+([/?#]|$)/.test(value);
  const scheme = hostWithPort ? null : /^([a-z][a-z0-9+.-]*):/i.exec(value);
  if (scheme && !/^https?$/i.test(scheme[1]!)) return null;

  const local = /^(localhost|127\.|0\.0\.0\.0|192\.168\.|10\.|\[::1\])/i.test(value);
  const withScheme = scheme ? value : `${local ? 'http' : 'https'}://${value}`;
  if (/\s/.test(withScheme.split(/[/?#]/)[2] ?? '')) return null;

  try {
    const url = new URL(withScheme);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname ? url.href : null;
  } catch {
    return null;
  }
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
