import { sanitizeUrl } from './url-guard';

/** Abre uma URL sanitizada. Retorna false se o navegador bloqueou a janela. */
export function openUrl(raw: string, newTab = true): boolean {
  const url = sanitizeUrl(raw);
  if (!url) return false;
  if (!newTab) {
    location.assign(url);
    return true;
  }
  // Com "noopener" o retorno é sempre null; abrimos em branco para detectar bloqueio.
  const win = window.open('about:blank', '_blank');
  if (!win) return false;
  win.opener = null;
  const a = win.document.createElement('a');
  a.href = url;
  a.rel = 'noreferrer';
  win.document.body.append(a);
  a.click();
  return true;
}
