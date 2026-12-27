import { describe, expect, it } from 'vitest';
import { sanitizeUrl } from '../src/lib/url-guard';

describe('sanitizeUrl', () => {
  it('adds https when the protocol is missing', () => {
    expect(sanitizeUrl('github.com/pulls')).toBe('https://github.com/pulls');
  });
  it('treats host:port as a host, not a protocol', () => {
    expect(sanitizeUrl('localhost:3000/x')).toBe('http://localhost:3000/x');
    expect(sanitizeUrl('exemplo.com:8080')).toBe('https://exemplo.com:8080/');
  });
  it.each(['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'vbscript:x',
    'mailto:a@b.com', 'java\tscript:alert(1)', '', '   ', 'https://', 'duas palavras'])('rejects %j', (raw) => {
    expect(sanitizeUrl(raw)).toBeNull();
  });
});
