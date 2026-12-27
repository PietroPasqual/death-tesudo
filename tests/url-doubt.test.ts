import { describe, expect, it } from 'vitest';
import { urlDoubt } from '../src/lib/url-doubt';

const doubt = (url: string) => urlDoubt(url);

describe('urlDoubt', () => {
  it('asks about a host without a dot and suggests where it goes', () => {
    expect(doubt('https://githubcom/')).toEqual({ host: 'githubcom', reason: 'não tem ponto', suggestion: 'https://github.com/' });
    expect(doubt('https://wwwgooglecombr/x?a=1')?.suggestion).toBe('https://wwwgoogle.com.br/x?a=1');
  });
  it('asks without a suggestion when there is no known ending', () => {
    expect(doubt('http://intranet:8080/')).toEqual({ host: 'intranet', reason: 'não tem ponto', suggestion: undefined });
  });
  it('catches common ending typos, commas and double dots', () => {
    expect(doubt('https://github.con/a')?.suggestion).toBe('https://github.com/a');
    expect(doubt('https://wikipedia.ogr/')?.suggestion).toBe('https://wikipedia.org/');
    expect(doubt('https://github..com/')?.suggestion).toBe('https://github.com/');
    expect(doubt('https://github,com/')?.suggestion).toBe('https://github.com/');
  });
  it('stays quiet for ordinary addresses', () => {
    for (const url of ['https://github.com/', 'http://localhost:3000/', 'http://192.168.0.1/', 'http://[::1]/', 'https://site.com.br/', 'https://app.dev/']) {
      expect(doubt(url)).toBeNull();
    }
  });
});
