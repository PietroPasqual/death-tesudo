export type Trees = readonly (readonly [x: number, height: number])[];

const pine = (x: number, h: number, floor: number) => {
  const w = h * 0.26;
  const n = (v: number) => Math.round(v * 10) / 10;
  const at = (up: number) => n(floor - h * up);
  return `M${x} ${at(1)}L${n(x + w * 0.62)} ${at(0.62)}H${n(x + w * 0.3)}L${n(x + w * 0.84)} ${at(0.32)}H${n(x + w * 0.42)}L${n(x + w)} ${at(0)}H${n(x - w)}L${n(x - w * 0.42)} ${at(0.32)}H${n(x - w * 0.84)}L${n(x - w * 0.3)} ${at(0.62)}H${n(x - w * 0.62)}Z`;
};
/** Uma fileira de pinheiros de pé em `floor`. */
export const pines = (trees: Trees, floor: number) => trees.map(([x, h]) => pine(x, h, floor)).join('');

const HEIGHTS_FAR = [150, 118, 176, 132, 104, 164, 126, 182, 112, 146, 170, 122];
const HEIGHTS_NEAR = [84, 128, 66, 0, 98, 140, 74, 112, 0, 90, 58, 120];
/** As fileiras grandes, da tela de entrada. */
export const BIG_FAR: Trees = HEIGHTS_FAR.map((h, i) => [42 + i * 56, h]);
export const BIG_NEAR: Trees = HEIGHTS_NEAR.map((h, i) => [40 + i * 74, h] as const).filter(([, h]) => h);
