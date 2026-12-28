import type { ReactNode } from 'react';
import { moonPath, moonPhase, NORTH, type Sky } from '../../lib/sky';
import { carver, type Point } from './gravura';

const k = carver(41);
const many = (count: number, draw: (i: number) => string) => Array.from({ length: count }, (_, i) => draw(i)).join('');

/* ---------- o lugar ---------- */

/** O céu escavado: golpes compridos, mais juntos perto do chão. */
const SKY = many(74, (i) => {
  const y = 24 + 456 * (1 - (1 - i / 74) ** 1.7), x = k.between(0, 610), long = k.between(50, 190);
  return k.cut(x, y, Math.min(698, x + long), y + k.between(-2, 2), k.between(1.6, 2.2 + i / 30), k.between(-5, 2));
});
const FAR = k.woods([[34, 128], [92, 96], [146, 150], [206, 112], [262, 88], [318, 138], [380, 104], [436, 156], [498, 118], [552, 92], [610, 144], [664, 110]], 190);
const NEAR = k.woods([[46, 78], [118, 122], [186, 58], [330, 92], [404, 134], [476, 70], [560, 108], [712, 84], [786, 126], [850, 62]], 190);
const RIDGE: Point[] = [[0, 118], [90, 66], [160, 112], [282, 26], [376, 100], [458, 54], [590, 142], [708, 74], [800, 118], [930, 22], [1040, 98], [1120, 60], [1200, 108], [1200, 212], [0, 212]];
const HILLS = k.block(RIDGE, 3, 60);
/** Sulcos na encosta que recebe a luz. */
const SLOPES = [[90, 66], [282, 26], [458, 54], [708, 74], [930, 22], [1120, 60]].map(([x, y]) => many(6, (i) => k.cut(x! + 6 + i * 11, y! + 12 + i * 10, x! + 22 + i * 17, y! + 44 + i * 17, 4))).join('');
const EARTH = many(46, (i) => { const x = k.between(0, 820), y = 8 + (i / 46) * 150; return k.cut(x, y, x + k.between(24, 90), y + k.between(-1.500, 1.500), k.between(1.4, 2.8)); });
/** O clarão da lua: golpes em roda, em duas voltas. */
const RING = many(23, (i) => { const outer = i > 8, turn = outer ? (i - 9) / 14 : i / 9, a = turn * Math.PI * 2, far = outer ? 46 : 35, half = outer ? 0.15 : 0.24; return k.cut(Math.cos(a - half) * far, Math.sin(a - half) * far, Math.cos(a + half) * far, Math.sin(a + half) * far, 3); });
const STARS = [[60, 44], [168, 118], [236, 30], [318, 92], [402, 158], [470, 52], [548, 126], [612, 28], [660, 190], [110, 204], [286, 226]].map(([x, y], i) => {
  const s = i % 3 ? 3.4 : 6;
  return `M${x} ${y! - s}l${s * 0.28} ${s * 0.72} ${s * 0.72} ${s * 0.28} ${-s * 0.72} ${s * 0.28} ${-s * 0.28} ${s * 0.72} ${-s * 0.28} ${-s * 0.72} ${-s * 0.72} ${-s * 0.28} ${s * 0.72} ${-s * 0.28}z`;
}).join('');
const GLORY = many(22, (i) => { const a = (i / 22) * Math.PI * 2, far = i % 2 ? 43 : 50; return k.cut(Math.cos(a) * 31, Math.sin(a) * 31, Math.cos(a) * far, Math.sin(a) * far, 4.6); });
const SUN = k.block(Array.from({ length: 14 }, (_, i): Point => { const a = (i / 14) * Math.PI * 2; return [Math.cos(a) * 25, Math.sin(a) * 25]; }), 1);

/* ---------- a casa ---------- */

const WALL = k.block([[62, 188], [220, 58], [379, 186], [376, 333], [64, 335]], 1.6);
/** As juntas das toras: linhas pretas que engrossam e somem. */
const SEAMS = many(8, (i) => { const y = 190 + i * 19; return k.cut(56, y, k.between(180, 240), y + k.between(-2, 2), 5) + k.cut(k.between(196, 250), y + 1, 384, y + k.between(-2, 2), 5.500); })
  + many(5, (i) => { const y = 171 - i * 19, half = (y - 58) * 1.18; return half > 14 ? k.cut(222 - half, y, 218 + half, y + k.between(-1.500, 1.500), 4.600) : ''; });
const GRAIN = many(46, () => { const x = k.between(70, 340), y = 199 + 19 * Math.floor(k.between(0, 7)) + k.between(-3, 4); return k.cut(x, y, x + k.between(12, 36), y + k.between(-1, 1), 1.700); });
const ENDS = [199, 237, 275, 313].flatMap((y) => [[53, y], [388, y]] as const);
const round = (x: number, y: number, r: number) => k.block(Array.from({ length: 9 }, (_, i): Point => { const a = (i / 9) * Math.PI * 2; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), 0.5);
const LOG_RIMS = ENDS.map(([x, y]) => round(x, y, 11.500)).join('');
const LOG_ENDS = ENDS.map(([x, y]) => round(x, y, 9)).join('');
/** Os anéis da madeira. */
const LOG_RINGS = ENDS.map(([x, y]) => k.cut(x - 5, y + 2, x + 4, y - 4, 1.800, -6) + k.cut(x + 5, y - 1, x - 3, y + 5, 1.800, -5) + round(x, y, 1.700)).join('');

const ROOF = k.block([[221, 24], [420, 184], [401, 211], [220, 66], [41, 214], [20, 188]], 1.3, 46);
const ROOF_EDGE = k.block([[220, 58], [403, 203], [396, 219], [220, 80], [46, 222], [39, 206]], 0.8, 60);
/** Duas fiadas de telhas de madeira, desencontradas, de cada lado da cumeeira. */
const TILES = [[[221, 24], [420, 184], [220, 66], [401, 211]], [[221, 24], [20, 188], [220, 66], [41, 214]]].map(([a, b, c, d]) => {
  const at = (t: number, u: number) => [0, 1].map((o) => (a![o]! + (b![o]! - a![o]!) * t) * (1 - u) + (c![o]! + (d![o]! - c![o]!) * t) * u) as [number, number];
  const slit = (t: number, u: number, t2: number, u2: number, wide: number) => k.cut(...at(t, u), ...at(t2, u2), wide);
  return many(7, (i) => slit(0.015 + i * 0.14, 0.5, 0.165 + i * 0.14, 0.51, 2.600))
    + many(14, (i) => slit(0.055 + i * 0.07, 0.06, 0.055 + i * 0.07, 0.5, 2.400) + slit(0.02 + i * 0.07, 0.5, 0.02 + i * 0.07, 1, 3));
}).join('');

const CHIMNEY = k.block([[302, 58], [336, 61], [334, 146], [304, 122]], 1.2);
const CAP = k.block([[295, 49], [342, 52], [341, 63], [296, 60]], 1);
const BRICKS = many(6, (i) => k.cut(303, 73 + i * 11, 335, 74 + i * 11, 2.200) + k.cut(311 + (i % 2) * 11, 74 + i * 11, 311 + (i % 2) * 11, 84 + i * 11, 2));
const SMOKE = 'M317 45C302 34 306 23 317 13 328 3 326-9 313-20 330-11 336 3 325 16 316 26 311 34 317 45ZM329 43C341 33 340 23 334 13 329 4 332-5 341-11 336-2 336 5 341 13 348 25 343 37 329 43Z';

const STONES = many(9, (i) => k.block([[54 + i * 37.500, 322], [86 + i * 37.500, 320], [88 + i * 37.500, 335], [55 + i * 37.500, 337]], 1.8, 18));
const FOOT = k.box(48, 316, 346, 23, 1.2);

/** O que se vê por cada janela quando a luz acende: cada coisa cabe em uma folha do vidro. */
const ROOMS: { id: string; x: number; y: number; w: number; h: number; inside: ReactNode }[] = [
  { id: 'study', x: 189, y: 118, w: 62, h: 50, inside: <>
    <path d={k.box(4, 28, 6, 23, 0.5) + k.box(11, 25, 7, 26, 0.5) + k.block([[19, 30], [24, 28], [29, 50], [23, 51]], 0.5)} /><path className="tela" d={k.cut(12, 30, 17, 30, 2) + k.cut(12, 34, 17, 34, 2) + k.cut(5, 33, 9, 33, 2)} />
    <path d="M39 27q6-2 12 0 4 5 6 11-12 3-23 0 1-6 5-11ZM44 38h3.500l.5 9q4 0 6 3H37q2-3 6.500-3z" />
  </> },
  { id: 'dev', x: 85, y: 226, w: 70, h: 58, inside: <>
    <path d={k.block([[4, 29], [31, 28], [31, 48], [5, 48]], 0.6) + 'M15 47h6l1 6h5l1 3H8l1-3h5z'} /><path className="tela" d={k.block([[7, 32], [28, 31], [28, 45], [8, 45]], 0.4)} /><path d={k.cut(10, 35, 19, 35, 2) + k.cut(12, 38.500, 25, 38, 2) + k.cut(12, 42, 20, 42, 2)} />
    <path fillRule="evenodd" d="M41 41q8 1.500 16 0v2q8-1 7 5t-8 6l-1 4H43q-2-8-2-17zM57 46v5q4 0 4-3t-4-2z" /><path d={k.cut(46, 39, 47, 29, 2.200, 4) + k.cut(52, 39, 53, 28, 2.200, -4)} />
  </> },
  { id: 'personal', x: 286, y: 225, w: 70, h: 59, inside: <>
    <path d={k.block([[10, 46], [27, 46], [24, 60], [13, 60]], 0.6) + k.cut(18, 48, 8, 30, 5, -3) + k.cut(18, 48, 17, 26, 5) + k.cut(19, 48, 29, 31, 5, 3) + k.cut(18, 48, 4, 40, 4.500, -3) + k.cut(19, 48, 31, 41, 4.500, 3)} />
    <path d="M41 60C38 50 42 43 46 40 43 36 44 31 44 27l5 5h6l5-5c0 4 1 9-2 13 6 4 8 12 6 20zM62 58c7 0 8-7 5-12 5 3 6 15-3 16z" /><path className="tela" d={k.cut(46.500, 35, 50.500, 36.500, 2.200) + k.cut(57.500, 35, 53.500, 36.500, 2.200) + k.cut(44, 53, 50, 55, 1.600) + k.cut(44, 57, 50, 58, 1.600)} />
  </> },
];
const FRAMES = ROOMS.map(({ x, y, w, h }) => ({
  rays: k.rays(x - 7, y - 7, w + 14, h + 14, 19),
  frame: k.box(x - 7, y - 7, w + 14, h + 14, 1.3), glass: k.box(x, y, w, h, 0.8), sill: k.box(x - 12, y + h + 5, w + 24, 8, 1.1),
  bars: k.box(x + w / 2 - 2.300, y, 4.600, h, 0.6) + k.box(x, y + h * 0.37, w, 4.400, 0.6), sheen: k.cut(x + 7, y + h - 6, x + w * 0.42, y + 6, 4) + k.cut(x + w * 0.62, y + h - 5, x + w * 0.86, y + h * 0.46, 4),
}));
/** Tulipas na jardineira. */
const POTS = [ROOMS[1]!, ROOMS[2]!].map(({ x, y, w, h }) => {
  const stems = Array.from({ length: 5 }, (_, i) => [x + 5 + i * 15, y + h + (i % 2 ? 7 : 3)] as const), soil = y + h + 14;
  return {
    box: k.box(x - 6, y + h + 12, w + 12, 16, 0.9), notch: many(6, (i) => k.cut(x - 1 + i * 13, y + h + 16, x + 5 + i * 13, y + h + 24, 2.200) + k.cut(x + 11 + i * 13, y + h + 16, x + 5 + i * 13, y + h + 24, 2.200)),
    leaves: stems.map(([bx, by]) => k.cut(bx, soil, bx, by, 3) + k.cut(bx - 1, soil, bx - 7, by + 3, 4.500, -2) + k.cut(bx + 1, soil, bx + 7, by + 4, 4.500, 2)).join(''),
    blooms: stems.map(([bx, by]) => `M${bx - 4.500} ${by - 8}l3 2.500 1.500-4 1.500 4 3-2.500q1.500 9-4.500 10-6-1-4.500-10z`).join(''),
  };
});

const DOOR = { frame: k.box(180, 216, 80, 120, 1.3), hole: k.box(188.500, 225.500, 63, 108, 0.4), leaf: k.box(187, 224, 66, 111, 0.6), planks: k.cut(202, 226, 203, 334, 2.600) + k.cut(238, 226, 237, 334, 2.600), flower: many(8, (i) => { const a = (i / 8) * Math.PI * 2; return k.cut(220 + Math.cos(a) * 4, 299 + Math.sin(a) * 4, 220 + Math.cos(a) * (i % 2 ? 12 : 16), 299 + Math.sin(a) * (i % 2 ? 12 : 16), 4.500); }), eye: k.block([[208, 236], [232, 235], [233, 259], [207, 260]], 0.8), cross: k.box(218.500, 235, 3, 25, 0.4) + k.box(207, 246, 26, 3, 0.4), iron: k.cut(184, 274, 209, 274, 4.500) + k.cut(184, 322, 209, 322, 4.500), knob: k.block([[241, 281], [246, 279], [249, 284], [245, 288], [240, 286]], 0.5) };
/** A luz que sai quando a porta abre. */
const BEAM = many(13, (i) => k.cut(190 + i * 5, 346, 120 + i * 17, 346 + k.between(26, 48), 6));
const SIGN = k.block([[163, 187], [266, 186], [280, 200], [267, 214], [164, 213]], 1.3);
const CHAIN = k.cut(186, 179, 186, 192, 3) + k.cut(250, 179, 251, 192, 3);
const LAMP = { body: k.block([[264, 236], [274, 236], [277, 242], [276, 262], [262, 262], [261, 242]], 0.4) + k.cut(269, 226, 269, 238, 3), flame: k.block([[264, 243], [274, 243], [273, 259], [265, 259]], 0.4) };
const STEP = k.box(170, 334, 101, 11, 1.2);
const BUSH = [[16, 341, 1], [424, 342, -1]].map(([x, y, s]) => {
  const at = (px: number, py: number) => `${x! + px * s!} ${y! - py}`;
  return {
    body: `M${at(0, 0)}Q${at(-6, 17)} ${at(9, 19)}Q${at(11, 33)} ${at(25, 30)}Q${at(38, 42)} ${at(45, 26)}Q${at(58, 28)} ${at(58, 15)}Q${at(69, 12)} ${at(65, 0)}Z`,
    cuts: many(15, (i) => { const px = 6 + (i % 5) * 11 + k.between(-2, 2), py = 5 + Math.floor(i / 5) * 8, on = i < 10 || (px > 16 && px < 46); return on ? k.cut(x! + px * s!, y! - py, x! + (px + k.between(3, 6)) * s!, y! - py - k.between(5, 7), 3, 1.500) : ''; }),
  };
});
const TUFTS = [[92, 344], [128, 350], [306, 349], [334, 343]].map(([x, y]) => k.cut(x!, y!, x! - 5, y! - 10, 3) + k.cut(x! + 3, y!, x! + 3, y! - 13, 3) + k.cut(x! + 6, y!, x! + 11, y! - 9, 3)).join('');
const WORN = k.specks(72, 190, 300, 126, 46);

export function Cabana({ sky, now, lit, onRoom, onDoor }: { sky: Sky; now: Date; lit: string[]; onRoom: (id: string) => void; onDoor: () => void }) {
  return (
    // Tocar nas janelas e na porta é um atalho: os mesmos controles estão nas gavetas e nos botões.
    <div className="lugar" aria-hidden="true">
      <svg className="l-ceu" width="100%" height="480"><pattern id="l-ceu" width="700" height="480" patternUnits="userSpaceOnUse"><path className="l-sulcos" d={SKY} />{sky === 'noite' && <path className="l-estrelas" d={STARS} />}</pattern><rect width="100%" height="480" fill="url(#l-ceu)" /></svg>
      <svg className="l-astro" viewBox="-52 -52 104 104">
        {sky !== 'noite' && <path className="l-raios" d={GLORY} />}
        {sky === 'noite' ? <><path className="l-aro" d={RING} /><circle className="lua-sombra" r="25" /><path className="lua" d={moonPath(moonPhase(now), 25, !NORTH)} /></> : <path className="sol" d={SUN} />}
      </svg>
      <svg className="l-serra" viewBox="0 0 1200 200" preserveAspectRatio="none"><path d={HILLS} /><path className="l-encosta" d={SLOPES} /></svg>
      <svg className="l-mata" width="100%" height="190">
        <pattern id="l-longe" width="700" height="190" patternUnits="userSpaceOnUse"><path className="l-longe" d={FAR.shape} /><path className="l-longe-c" d={FAR.cuts} /></pattern>
        <pattern id="l-perto" width="900" height="190" patternUnits="userSpaceOnUse"><path className="l-perto" d={NEAR.shape} /><path className="l-perto-c" d={NEAR.cuts} /></pattern>
        <rect width="100%" height="190" fill="url(#l-longe)" /><rect width="100%" height="190" fill="url(#l-perto)" />
      </svg>
      <svg className="l-chao" width="100%"><pattern id="l-terra" width="900" height="170" patternUnits="userSpaceOnUse"><path className="l-sulcos" d={EARTH} /></pattern><rect width="100%" height="100%" fill="url(#l-terra)" /></svg>
      <svg className="l-casa" viewBox="0 0 440 372">
        <path className="l-fumaca" d={SMOKE} />
        {/* a cor, um tiquinho fora do lugar, como sai de duas matrizes */}
        <g transform="translate(-2.500 2)"><path className="papel" d={CHIMNEY} /><path className="barro" d={WALL} /><path className="tinta" d={FOOT} /></g>
        <path className="tinta" d={BRICKS + CAP} />
        <path className="tinta" d={SEAMS} /><path className="tinta l-veios" d={GRAIN} />
        <path className="tinta" d={LOG_RIMS} /><path className="madeira" d={LOG_ENDS} /><path className="tinta" d={LOG_RINGS} />
        <path className="pedra" d={STONES} />
        <path className="tinta" d={ROOF_EDGE} /><path className="papel" d={ROOF} /><path className="tinta" d={TILES} />
        <path className="papel l-falhas" d={WORN} />
        {ROOMS.map(({ id, x, y, inside }, i) => {
          const f = FRAMES[i]!, pot = POTS[i - 1];
          return (
            <g key={id} className="l-janela" data-on={lit.includes(id)} onClick={() => onRoom(id)}>
              <path className="l-luz" d={f.rays} />
              <path className="tinta" d={f.frame} transform="translate(3 3)" /><path className="papel" d={f.frame} />
              <path className="l-vidro" d={f.glass} /><path className="l-reflexo" d={f.sheen} />
              <g className="l-dentro" transform={`translate(${x} ${y})`}>{inside}</g>
              <path className="papel" d={f.bars} /><path className="papel" d={f.sill} />
              {pot && <><path className="verde" d={pot.leaves} /><path className="barro" d={pot.blooms} /><path className="tinta" d={pot.box} /><path className="papel" d={pot.notch} /></>}
            </g>
          );
        })}
        <path className="l-facho" d={BEAM} />
        <g className="l-porta" onClick={onDoor}>
          <path className="tinta" d={DOOR.frame} transform="translate(3 0)" /><path className="papel" d={DOOR.frame} /><path className="l-clarao" d={DOOR.hole} />
          <g className="l-folha"><path className="verde" d={DOOR.leaf} /><path className="tinta" d={DOOR.planks} /><path className="l-clarao" d={DOOR.eye} /><path className="tinta" d={DOOR.cross + DOOR.iron} /><path className="papel" d={DOOR.knob + DOOR.flower} /></g>
        </g>
        <path className="tinta" d={CHAIN} />
        <path className="tinta" d={SIGN} transform="translate(3 3)" /><path className="papel" d={SIGN} />
        <text className="l-nome" x="219" y="208" textAnchor="middle">Kabin</text>
        <g className="l-lampiao"><path className="tinta" d={LAMP.body} /><path className="l-chama" d={LAMP.flame} /></g>
        <path className="papel" d={STEP} />
        {BUSH.map((b) => <g key={b.body}><path className="moita" d={b.body} /><path className="l-folhagem" d={b.cuts} /></g>)}
        <path className="verde" d={TUFTS} />
      </svg>
    </div>
  );
}
