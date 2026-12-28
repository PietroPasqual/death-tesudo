export type Sky = 'amanhecer' | 'dia' | 'entardecer' | 'noite';

export const skyAt = (hour: number): Sky => (hour < 5 || hour >= 19 ? 'noite' : hour < 8 ? 'amanhecer' : hour < 17 ? 'dia' : 'entardecer');
/** Quando as luzes ficam acesas: a janela da cabana e a luminária do nicho. */
export const isDark = (hour: number) => hour >= 18 || hour < 6;

const MONTH = 29.530588853;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
/** Fase da lua: 0 é nova, 0,25 crescente, 0,5 cheia e 0,75 minguante. */
export const moonPhase = (now: Date) => ((((now.getTime() - NEW_MOON) / 86_400_000 / MONTH) % 1) + 1) % 1;

/** Contorno da parte iluminada, em um disco de raio `r` com centro em 0,0. No sul, a lua crescente acende pela esquerda. */
export function moonPath(phase: number, r: number, south = true): string {
  const side = (phase < 0.5) !== south ? 1 : 0;
  const bulge = Math.abs(Math.cos(phase * 2 * Math.PI)) * r;
  const crescent = phase < 0.25 || phase > 0.75;
  return `M0 ${-r}A${r} ${r} 0 0 ${side} 0 ${r}A${bulge.toFixed(2)} ${r} 0 0 ${crescent ? 1 - side : side} 0 ${-r}`;
}

/** No hemisfério norte a lua se vê ao contrário. */
export const NORTH = /^(Europe|Asia|Africa\/(Cairo|Casablanca)|America\/(New_York|Chicago|Denver|Los_Angeles|Toronto))/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);
