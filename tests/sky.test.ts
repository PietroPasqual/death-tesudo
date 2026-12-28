import { describe, expect, it } from 'vitest';
import { isDark, moonPath, moonPhase, skyAt } from '../src/lib/sky';

describe('céu', () => {
  it('acompanha a hora do dia', () => {
    expect([0, 4, 5, 7, 8, 16, 17, 18, 19, 23].map(skyAt)).toEqual(['noite', 'noite', 'amanhecer', 'amanhecer', 'dia', 'dia', 'entardecer', 'entardecer', 'noite', 'noite']);
    expect([5, 6, 17, 18].map(isDark)).toEqual([true, false, false, true]);
  });
  it('acerta luas conhecidas, com folga de um dia', () => {
    const near = (iso: string, phase: number) => { const d = Math.abs(moonPhase(new Date(iso)) - phase); expect(Math.min(d, 1 - d), iso).toBeLessThan(1 / 29.5); };
    near('2024-04-08T18:21:00Z', 0); // eclipse total do sol
    near('2025-03-14T06:55:00Z', 0.5); // eclipse total da lua
    near('2026-08-12T17:37:00Z', 0); // eclipse total do sol
    near('1999-08-11T11:09:00Z', 0);
  });
  it('desenha a luz do lado certo em cada hemisfério', () => {
    // O primeiro arco vai do topo à base: 1 passa pela direita, 0 pela esquerda.
    const side = (phase: number, south: boolean) => moonPath(phase, 10, south).split('A')[1]!.split(' ')[4];
    expect(side(0.1, true)).toBe('0');
    expect(side(0.1, false)).toBe('1');
    expect(side(0.9, true)).toBe('1');
    for (let p = 0; p < 1; p += 0.05) expect(moonPath(p, 10)).not.toMatch(/NaN/);
  });
});
