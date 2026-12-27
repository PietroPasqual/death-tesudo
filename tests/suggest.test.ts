import { describe, expect, it } from 'vitest';
import { appNamed, linkIn, suggestApps } from '../src/features/grid/suggest';

const titles = (typed: string) => suggestApps(typed).map((s) => s.title);

describe('sugestões ao adicionar', () => {
  it('acha pelo começo do nome, por apelido e sem repetir', () => {
    expect(titles('you')).toEqual(['YouTube']);
    expect(titles('zap')).toEqual(['WhatsApp']);
    expect(titles('google').length).toBe(3);
    expect(titles('g')).toEqual([]);
    expect(titles('intranet')).toEqual([]);
    expect(titles('github.com')).toEqual([]);
  });
  it('usa o nome exato como endereço', () => {
    expect(appNamed(' YouTube ')?.url).toBe('https://youtube.com/');
    expect(appNamed('google')?.url).toBe('https://google.com/');
    expect(appNamed('you')).toBeUndefined();
  });
  it('tira o endereço do texto copiado', () => {
    expect(linkIn('Veja: https://exemplo.com/a?b=1.')).toBe('https://exemplo.com/a?b=1');
    expect(linkIn('https://pt.wikipedia.org/wiki/Casa_(filme)')).toBe('https://pt.wikipedia.org/wiki/Casa_(filme)');
    expect(linkIn('(https://exemplo.com/a)')).toBe('https://exemplo.com/a');
    expect(linkIn(' exemplo.com ')).toBe('exemplo.com');
    expect(linkIn('')).toBe('');
  });
});
