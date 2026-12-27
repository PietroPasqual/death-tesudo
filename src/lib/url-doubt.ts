export interface UrlDoubt { host: string; reason: string; suggestion?: string }

const ENDINGS = ['com.br', 'com', 'org'];
const TYPOS: Record<string, string> = { con: 'com', cmo: 'com', ocm: 'com', comm: 'com', vom: 'com', xom: 'com', ogr: 'org', rog: 'org', nte: 'net', ent: 'net' };

const addDot = (host: string): string | undefined => {
  for (const ending of ENDINGS) {
    const glued = ending.replace('.', '');
    if (host.length > glued.length + 1 && host.endsWith(glued)) return `${host.slice(0, -glued.length)}.${ending}`;
  }
  return undefined;
};

export function urlDoubt(href: string): UrlDoubt | null {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return null;
  }
  const host = url.hostname;
  if (host === 'localhost' || host.startsWith('[')) return null;

  const ending = host.slice(host.lastIndexOf('.') + 1);
  let reason: string;
  let fixed: string | undefined;
  if (host.includes(',') || host.includes('..')) {
    reason = 'tem pontuação estranha';
    fixed = host.replace(/[.,]+/g, '.');
  } else if (!host.includes('.')) {
    reason = 'não tem ponto';
    fixed = addDot(host);
  } else if (TYPOS[ending]) {
    reason = `termina em .${ending}`;
    fixed = host.slice(0, -ending.length) + TYPOS[ending];
  } else {
    return null;
  }

  if (fixed) url.hostname = fixed;
  return { host, reason, suggestion: fixed ? url.href : undefined };
}
