import { describe, expect, it } from 'vitest';
import { contrast, furniture, onAccent, drawerPaint, tabPaint } from '../src/features/theming/apply';
import { isNight } from '../src/lib/night';
import { settle } from '../src/features/decor/settle';
import { pickColors } from '../src/features/theming/photo';
import { own, painted, PARTS, SCENES, surprise, type Part } from '../src/features/theming/scenes';
import { fromCode, RECIPES, toCode } from '../src/features/theming/looks';
import { defaultTheme, GRADIENTS } from '../src/lib/model';

const ALL = Object.keys(PARTS) as Part[];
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
      const look = surprise({ ...defaultTheme(), wallpaper: { kind: 'gradient', value: GRADIENTS[i % 3]!, blur: 4, scrim: 0.35 } }, ['cores', 'pecas']).theme;
      expect(await fromCode(` ${toCode(look)}\n`)).toEqual({ ...look, clock: 'digital' });
    }
  });
  it('aceita o link inteiro e códigos sem as peças mais novas', async () => {
    const look = surprise(defaultTheme(), ALL).theme;
    expect(await fromCode(`https://exemplo.com/hub/#visual=${toCode(look)}`)).toEqual({ ...look, clock: 'digital' });
    const seaside = { ...look, view: 'sea' as const, lettering: 'trail' as const };
    expect(await fromCode(toCode(seaside))).toEqual({ ...seaside, clock: 'digital' });
    expect((await fromCode(`${toCode(defaultTheme())}.lua`))!.view).toBeUndefined();
    const short = toCode(look).split('.').slice(0, 15).join('.');
    expect(await fromCode(short)).toMatchObject({ base: look.base, handle: look.handle, lettering: look.lettering });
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
});

describe('cores de uma foto', () => {
  const photo = (...parts: [number, number[]][]) => new Uint8ClampedArray(parts.flatMap(([n, rgb]) => Array.from({ length: n }, () => [...rgb, 255]).flat()));
  it('usa a cor que mais aparece no móvel e a mais viva no destaque', () => {
    expect(pickColors(photo([700, [20, 60, 90]], [100, [240, 150, 40]], [200, [120, 120, 120]]))).toEqual({ base: '#143c5a', accent: '#f09628' });
  });
  it('foto de uma cor só, ou transparente, ainda dá um destaque visível', () => {
    for (const pixels of [photo([100, [10, 10, 10]]), photo([100, [250, 250, 250]]), new Uint8ClampedArray(400)]) {
      const { base, accent } = pickColors(pixels);
      expect(contrast(accent, furniture(base).vars['--s2']!)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('dia e noite', () => {
  it('a faixa vira a meia-noite', () => {
    const night = { when: 'hours' as const, from: '18:00', to: '07:00' };
    for (const [now, expected] of [['17:59', false], ['18:00', true], ['23:59', true], ['00:00', true], ['06:59', true], ['07:00', false]] as const) expect(isNight(night, now, false), now).toBe(expected);
  });
  it('também serve para quem dorme de dia, e para seguir o sistema', () => {
    const night = { when: 'hours' as const, from: '08:00', to: '16:00' };
    expect(isNight(night, '12:00', false)).toBe(true);
    expect(isNight(night, '20:00', true)).toBe(false);
    expect(isNight({ ...night, when: 'system' }, '20:00', true)).toBe(true);
  });
});

describe('peças livres', () => {
  it('metal e estampa livres vão e voltam pelo link', async () => {
    const look = { ...defaultTheme(), metal: '#a1b2c3', wallpaper: { kind: 'pattern' as const, value: 'azulejo', blur: 0, scrim: 0.6 } };
    expect(await fromCode(toCode(look))).toMatchObject({ metal: '#a1b2c3', wallpaper: look.wallpaper });
    expect(await fromCode(toCode(look).replace('pazulejo', 'poutra'))).toMatchObject({ wallpaper: { kind: 'none' } });
  });
  it('gaveta sem nada próprio não muda; trocar só o metal repete o puxador do móvel', () => {
    const plain = drawerPaint({});
    expect(Object.values(plain.data).every((v) => v === undefined)).toBe(true);
    expect(plain.style).toEqual({});
    expect(drawerPaint({ metal: 'copper' }, 'bar').data).toMatchObject({ 'data-metal': 'copper', 'data-handle': 'bar' });
  });
  it('a letra da guia se lê em qualquer cor livre', () => {
    for (const color of ['#000000', '#ffffff', '#808080', '#ff0000', '#2040ff']) expect(contrast(tabPaint(color).style!['--on-tab']!, color)).toBeGreaterThanOrEqual(4.5);
    expect(tabPaint('coral')).toEqual({ 'data-tab': 'coral' });
  });
});

describe('enfeites na fileira', () => {
  const row = (...xs: number[]) => xs.map((x) => ({ x, width: 60 }));
  it('na largura cheia ficam onde foram postos, até um sobre o outro', () => {
    expect(settle(row(0.2, 0.5, 0.52), 1000, 1000)).toEqual({ at: [200, 500, 520], scale: 1 });
  });
  it('no celular se afastam, e ninguém sai da fileira', () => {
    const { at, scale } = settle(row(0.1, 0.18, 0.26, 0.9), 320, 1080);
    expect(scale).toBe(1);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeGreaterThan(54);
    expect(at[0]).toBeGreaterThanOrEqual(30);
    expect(at[3]).toBeLessThanOrEqual(290);
  });
  it('sem espaço, encolhem juntos', () => {
    const { at, scale } = settle(row(...Array.from({ length: 12 }, (_, i) => i / 11)), 320, 1080);
    expect(scale).toBeLessThan(0.6);
    expect(Math.max(...at) + 30 * scale).toBeLessThanOrEqual(320.01);
    expect(Math.min(...at) - 30 * scale).toBeGreaterThanOrEqual(-0.01);
  });
  it('fileira vazia ou sem largura não quebra', () => {
    expect(settle([], 300, 1000).at).toEqual([]);
    expect(settle(row(0.5), 0, 1000).at).toEqual([0]);
  });
});

describe('me surpreenda', () => {
  const drawers = [{}, {}, {}, {}];
  it('todo ambiente passa por todos antes de repetir, e nunca repete a cor atual', () => {
    let now = defaultTheme();
    const names: string[] = [];
    for (let i = 0; i < SCENES.length * 6; i++) {
      const next = surprise(now, ALL, drawers);
      expect(next.theme.base).not.toBe(now.base);
      expect(next.name).not.toBe(names.at(-1));
      names.push(next.name);
      now = next.theme;
    }
    for (const { name } of SCENES) expect(names.filter((n) => n === name).length).toBeGreaterThanOrEqual(5);
  });
  it('o destaque de cada ambiente aparece sobre o móvel, e o metal também', () => {
    for (const s of SCENES) for (const [base, accent] of s.colors) {
      const { vars } = furniture(base);
      for (const wall of ['--s0', '--s1', '--s2']) expect(contrast(accent, vars[wall]!), `${s.name} ${accent} em ${wall}`).toBeGreaterThanOrEqual(3);
    }
  });
  it('só muda o que a pessoa deixou', () => {
    const mine = { ...defaultTheme(), base: '#123456', material: 'steel' as const };
    for (let i = 0; i < 30; i++) {
      expect(surprise(mine, ['pecas'], drawers)).toMatchObject({ theme: { base: '#123456', accent: mine.accent, wallpaper: mine.wallpaper } });
      expect(surprise(mine, ['pecas'], drawers).colors).toBeUndefined();
      const colors = surprise(mine, ['cores'], drawers);
      expect(colors.theme.material).toBe('steel');
      expect([colors.niche, colors.stickers]).toEqual([undefined, undefined]);
      expect(surprise(mine, ['enfeites'], drawers).theme).toEqual(mine);
    }
  });
  it('os enfeites cabem no móvel, valem no backup e se distinguem dos de quem usa', () => {
    for (let i = 0; i < 200; i++) {
      const { niche, stickers, colors } = surprise(defaultTheme(), ALL, drawers, { at: 'bottom', pieces: [] });
      expect(niche!.at).toBe('bottom');
      expect(niche!.pieces.length).toBeGreaterThanOrEqual(4);
      expect(niche!.pieces.filter((p) => p.kind === 'luminaria').length).toBeLessThanOrEqual(1);
      const all = [...niche!.pieces, ...stickers!.flat()];
      for (const p of all) expect(p.x >= 0 && p.x <= 1 && Math.abs(p.angle) <= 180, JSON.stringify(p)).toBe(true);
      expect(own(all)).toEqual([]);
      expect(stickers).toHaveLength(4);
      expect(colors).toHaveLength(4);
      for (const c of colors!) { expect(c).toMatch(/^(#[0-9a-f]{6})?$/); expect(painted(c)).toBe(false); }
    }
    expect(painted('#123456')).toBe(true);
  });
  it('sem gavetas também funciona', () => {
    expect(surprise(defaultTheme(), ALL)).toMatchObject({ colors: [], stickers: [] });
  });
});
