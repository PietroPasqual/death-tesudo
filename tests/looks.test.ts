import { describe, expect, it } from 'vitest';
import { contrast, furniture, onAccent } from '../src/features/theming/apply';
import { fromCode, RECIPES, surprise, toCode } from '../src/features/theming/looks';
import { defaultTheme, GRADIENTS } from '../src/lib/model';

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

describe('cor do móvel', () => {
  it('mantém todo texto legível com qualquer cor', () => {
    const colors = ['#000000', '#ffffff', '#808080', '#ff0000', '#00ff00', '#0000ff', '#ffff00', ...RECIPES.map((r) => r.base)];
    for (let n = 0; n < 0xffffff; n += 40_503) colors.push(hex(n));
    for (const color of colors) {
      const { vars } = furniture(color);
      for (const wall of ['--s0', '--s1', '--s2', '--s3']) {
        for (const text of ['--text', '--muted', '--ok', '--warn']) expect(contrast(vars[text]!, vars[wall]!), `${color} ${text} em ${wall}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(vars['--line-field']!, vars[wall]!), `${color} campo em ${wall}`).toBeGreaterThanOrEqual(3);
      }
      expect(contrast(vars['--ink']!, vars['--paper']!), `${color} etiqueta`).toBeGreaterThanOrEqual(4.5);
      expect(new Set(['--s0', '--s1', '--s2', '--s3'].map((s) => vars[s])).size, `${color} tem superfícies iguais`).toBe(4);
    }
  });
  it('não mexe na cor que já funciona', () => {
    expect(furniture('#1f3a5f').vars['--s2']).toBe('#1f3a5f');
  });
  it('escolhe a tinta legível para qualquer etiqueta', () => {
    for (let n = 0; n < 0xffffff; n += 40_503) expect(contrast(hex(n), onAccent(hex(n)))).toBeGreaterThanOrEqual(4.5);
  });
});

describe('código do visual', () => {
  it('vai e volta igual', async () => {
    for (let i = 0; i < 30; i++) {
      const look = surprise({ ...defaultTheme(), wallpaper: { kind: 'gradient', value: GRADIENTS[i % 3]!, blur: 4, scrim: 0.35 } });
      expect(await fromCode(` ${toCode(look)}\n`)).toEqual(look);
    }
  });
  it('visual antigo, sem os campos novos, também serve', async () => {
    expect(await fromCode(toCode(defaultTheme()))).toMatchObject(defaultTheme());
  });
  it('não leva imagem de fundo', async () => {
    const theme = { ...defaultTheme(), wallpaper: { kind: 'image' as const, value: '', assetId: 'x', blur: 0, scrim: 0.5 } };
    expect((await fromCode(toCode(theme)))!.wallpaper).toEqual({ kind: 'none', value: '', blur: 0, scrim: 0.5 });
  });
  it('recusa texto que não é um código', async () => {
    for (const bad of ['', 'oi', 'gaveta1', 'gaveta1.nordic.zzzzzz.10', 'gaveta2.x', toCode(defaultTheme()).replace('10', '999')]) expect(await fromCode(bad), bad).toBeNull();
  });
  it('surpresa nunca repete a cor atual', () => {
    let now = defaultTheme();
    for (let i = 0; i < 50; i++) { const next = surprise(now); expect(next.base).not.toBe(now.base); now = next; }
  });
});
