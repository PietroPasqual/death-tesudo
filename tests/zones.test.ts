import { describe, expect, it } from 'vitest';
import { zoneCity, zoneDiff, zoneExists } from '../src/lib/zones';

const at = new Date('2026-12-27T21:20:00Z');

describe('zones', () => {
  it('shows only the city', () => {
    expect(zoneCity('America/Sao_Paulo')).toBe('Sao Paulo');
    expect(zoneCity('America/Argentina/Buenos_Aires')).toBe('Buenos Aires');
    expect(zoneCity('UTC')).toBe('UTC');
  });
  it('compares with the local time, across days and half hours', () => {
    expect(zoneDiff('UTC', at, 'America/Sao_Paulo')).toBe('+3 h');
    expect(zoneDiff('America/Sao_Paulo', at, 'UTC')).toBe('−3 h');
    expect(zoneDiff('Asia/Tokyo', at, 'America/Sao_Paulo')).toBe('+12 h');
    expect(zoneDiff('Asia/Kolkata', at, 'UTC')).toBe('+5 h 30 min');
    expect(zoneDiff('UTC', at, 'UTC')).toBe('mesma hora');
  });
  it('rejects unknown zones', () => expect(zoneExists('Marte/Base')).toBe(false));
});
