import { CATALOG, type BrandIcon } from '../../lib/icons-catalog';

export interface Suggestion { title: string; url: string }

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
/** Domínios que só servem para reconhecer o ícone: abrir a raiz deles não leva ao app. */
const NOT_A_HOME = new Set(['atlassian.net', 'youtu.be', 'twitter.com']);

const names = ([, icon, aliases = '']: [string, BrandIcon, string?]) => [plain(icon.title), ...plain(icon.title).split(' '), ...aliases.split(' ')];

/** Apps conhecidos cujo nome ou apelido começa com o que foi digitado. */
export function suggestApps(typed: string, limit = 3): Suggestion[] {
  const query = plain(typed);
  if (query.length < 2) return [];
  const found = new Map<string, Suggestion>();
  for (const entry of CATALOG) {
    const [domain, { title }] = entry;
    if (!NOT_A_HOME.has(domain) && !found.has(title) && names(entry).some((n) => n.startsWith(query))) found.set(title, { title, url: `https://${domain}/` });
  }
  const exact = (s: Suggestion) => Number(plain(s.title) === query);
  return [...found.values()].sort((a, b) => exact(b) - exact(a)).slice(0, limit);
}

/** O app cujo nome é exatamente o que foi digitado: “youtube” vale como endereço. */
export const appNamed = (typed: string): Suggestion | undefined => suggestApps(typed, 1).find((s) => plain(s.title) === plain(typed));

/** Tira o endereço de um texto copiado, que costuma vir com o título junto. */
export function linkIn(text: string): string {
  let link = /https?:\/\/[^\s<>"]+/i.exec(text)?.[0];
  if (!link) return text.trim().split(/\s/)[0] ?? '';
  // O parêntese final só sai se não foi aberto no próprio endereço, como em /wiki/Casa_(filme).
  while (/[,.;!?]$/.test(link) || (link.endsWith(')') && link.split(')').length > link.split('(').length)) link = link.slice(0, -1);
  return link;
}
