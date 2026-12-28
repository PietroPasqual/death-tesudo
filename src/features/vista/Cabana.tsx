import type { ReactNode } from 'react';
import { moonPath, moonPhase, NORTH, type Sky } from '../../lib/sky';
import { carver, type Point } from './gravura';

const k = carver(41);
const many = (count: number, draw: (i: number) => string) => Array.from({ length: count }, (_, i) => draw(i)).join('');

/* ---------- o lugar ---------- */

/** O céu escavado: golpes compridos, mais juntos perto do chão. */
const SKY = many(74, (i) => {
  const y = 24 + 456 * (1 - (1 - i / 74) ** 1.7), x = k.between(0, 610), long = k.between(50, 190);
  return k.cut(x, y, Math.min(698, x + long), y + k.between(-2, 2), k.between(1.6, 2.4 + i / 26));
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
const ENDS = [199, 237, 275, 313].map((y) => [[55, y], [386, y]] as const).flat();
const LOG_ENDS = ENDS.map(([x, y]) => k.block([[x! - 5, y - 9], [x! + 5, y - 8], [x! + 9, y - 2], [x! + 8, y + 6], [x! + 2, y + 9], [x! - 6, y + 8], [x! - 9, y + 1]], 0.8)).join('');
const LOG_RINGS = ENDS.map(([x, y]) => k.cut(x! - 5, y - 2, x! + 4, y - 4, 2) + k.cut(x! - 3, y + 3, x! + 5, y + 2, 2)).join('');

const ROOF = k.block([[222, 24], [420, 184], [400, 211], [220, 66], [42, 214], [20, 188]], 2);
const ROOF_EDGE = k.block([[220, 66], [400, 211], [396, 217], [220, 78], [46, 220], [42, 214]], 0.9);
/** Telhas: dentes na borda de baixo e cortes atravessando o telhado. */
const TILES = [-1, 1].map((side) => many(19, (i) => {
  const t = (i + 0.6) / 19.500, x = 220 + side * (6 + t * 186), y = 34 + t * 152, slip = k.between(-2, 2);
  return i % 2 ? k.cut(x, y + slip, x - side * 13, y + 23 + slip, 3.800) : k.cut(x + side * 3, y + 3, x - side * 4, y + 14, 3) + k.cut(x - side * 9, y + 14, x - side * 14, y + 23, 2.600);
})).join('');

const CHIMNEY = k.block([[302, 58], [336, 61], [334, 146], [304, 122]], 1.2);
const CAP = k.block([[295, 49], [342, 52], [341, 63], [296, 60]], 1);
const BRICKS = many(6, (i) => k.cut(303, 73 + i * 11, 335, 74 + i * 11, 2.800) + k.cut(312 + (i % 2) * 10, 74 + i * 11, 312 + (i % 2) * 10, 84 + i * 11, 2.600));
const SMOKE = [[318, 40, 308, 22], [308, 24, 322, 8], [321, 10, 312, -10], [328, 32, 335, 16], [334, 18, 326, 0], [312, -8, 328, -26]].map(([a, b, c, d]) => k.cut(a!, b!, c!, d!, 7)).join('');

const STONES = many(9, (i) => k.block([[54 + i * 37.500, 322], [86 + i * 37.500, 320], [88 + i * 37.500, 335], [55 + i * 37.500, 337]], 1.8, 18));
const FOOT = k.box(48, 316, 346, 23, 1.2);

/** O que se vê por cada janela quando a luz acende. */
const ROOMS: { id: string; x: number; y: number; w: number; h: number; inside: ReactNode; box?: string }[] = [
  { id: 'study', x: 189, y: 118, w: 62, h: 50, inside: <><path d={k.box(5, 27, 6, 23, 0.7) + k.box(12, 23, 7, 27, 0.7) + k.box(20, 30, 5, 20, 0.7) + k.block([[41, 12], [51, 11], [57, 26], [35, 27]], 0.8) + k.box(45, 26, 3, 20, 0.4) + k.box(39, 45, 15, 5, 0.6)} /></> },
  { id: 'dev', x: 85, y: 226, w: 70, h: 58, inside: <><path d={k.block([[4, 24], [32, 22], [33, 45], [5, 46]], 0.8) + k.box(15, 45, 6, 8, 0.4) + k.box(8, 52, 21, 6, 0.6) + k.block([[43, 40], [57, 39], [56, 58], [45, 58]], 0.7)} /><path className="tela" d={k.cut(9, 30, 22, 29, 4) + k.cut(9, 36, 28, 35, 4) + k.cut(9, 41, 18, 41, 4)} /><path d={k.cut(48, 37, 46, 24, 3) + k.cut(54, 36, 53, 22, 3) + k.cut(56, 43, 64, 48, 4) + k.cut(64, 47, 56, 54, 4)} /></> },
  { id: 'personal', x: 286, y: 225, w: 70, h: 59, inside: <><path d={k.block([[9, 59], [10, 42], [16, 34], [14, 18], [22, 25], [29, 24], [36, 16], [36, 33], [42, 43], [44, 59]], 0.8, 40) + k.block([[43, 54], [52, 52], [55, 42], [50, 36], [54, 33], [61, 42], [58, 55], [48, 59]], 0.7, 40)} /><path className="tela" d={k.cut(20, 30, 23, 31, 2.400) + k.cut(30, 30, 33, 29, 2.400) + k.cut(17, 48, 26, 50, 2) + k.cut(18, 53, 27, 54, 2)} /></> },
];
const FRAMES = ROOMS.map(({ x, y, w, h }) => ({
  rays: k.rays(x - 7, y - 7, w + 14, h + 14, 19),
  frame: k.box(x - 7, y - 7, w + 14, h + 14, 1.3), glass: k.box(x, y, w, h, 0.8), sill: k.box(x - 12, y + h + 5, w + 24, 8, 1.1),
  bars: k.box(x + w / 2 - 2.300, y, 4.600, h, 0.6) + k.box(x, y + h * 0.37, w, 4.400, 0.6), sheen: k.cut(x + 7, y + h - 6, x + w * 0.42, y + 6, 4) + k.cut(x + w * 0.62, y + h - 5, x + w * 0.86, y + h * 0.46, 4),
}));
/** Mandacaru e folhas nas jardineiras. */
const POTS = [ROOMS[1]!, ROOMS[2]!].map(({ x, y, w, h }) => ({
  box: k.box(x - 6, y + h + 12, w + 12, 15, 1.1),
  leaves: many(9, (i) => k.cut(x + 2 + i * 8.200, y + h + 14, x + 1 + i * 8.200 + k.between(-6, 6), y + h + k.between(-1, 5), 6)),
  blooms: many(4, (i) => { const bx = x + 9 + i * 17.500, by = y + h + (i % 2 ? 5 : 2); return k.block([[bx - 4, by - 4], [bx - 1, by - 1], [bx, by - 6], [bx + 2, by - 1], [bx + 5, by - 4], [bx + 3, by + 4], [bx - 2, by + 4]], 0.4); }),
}));

const DOOR = { frame: k.box(180, 216, 80, 120, 1.3), hole: k.box(187, 224, 66, 111, 0.8), leaf: k.box(187, 224, 66, 111, 0.8), planks: k.cut(203, 226, 204, 334, 3.400) + k.cut(220, 262, 219, 334, 3.400) + k.cut(236, 226, 236, 334, 3.400), eye: k.block([[208, 236], [232, 235], [233, 259], [207, 260]], 0.8), cross: k.box(218.500, 235, 3, 25, 0.4) + k.box(207, 246, 26, 3, 0.4), iron: k.cut(187, 275, 212, 274, 6) + k.cut(187, 317, 212, 318, 6), knob: k.block([[241, 281], [246, 279], [249, 284], [245, 288], [240, 286]], 0.5) };
/** A luz que sai quando a porta abre. */
const BEAM = many(13, (i) => k.cut(190 + i * 5, 346, 120 + i * 17, 346 + k.between(26, 48), 6));
const SIGN = k.block([[163, 187], [266, 186], [280, 200], [267, 214], [164, 213]], 1.3);
const CHAIN = k.cut(186, 174, 186, 191, 3.400) + k.cut(250, 174, 251, 191, 3.400);
const LAMP = { body: k.block([[264, 238], [277, 238], [280, 243], [276, 244], [275, 259], [278, 263], [263, 263], [266, 259], [265, 244], [261, 243]], 0.5), flame: k.block([[267, 245], [274, 245], [273, 258], [268, 258]], 0.4) };
const STEP = k.box(170, 334, 101, 11, 1.2);
const BUSH = [[18, 340, 62], [350, 341, 66]].map(([x, y, w]) => ({ body: k.block([[x!, y!], [x! + 3, y! - 17], [x! + 14, y! - 20], [x! + 21, y! - 31], [x! + 38, y! - 32], [x! + 46, y! - 21], [x! + w! - 5, y! - 17], [x! + w!, y!]], 1.800, 12), cuts: many(12, () => { const cx = x! + k.between(8, w! - 12), cy = y! - k.between(5, 20); return k.cut(cx, cy, cx + k.between(-4, 5), cy - k.between(5, 9), 2.600); }) }));
const TUFTS = [[92, 344], [128, 350], [306, 349], [334, 343]].map(([x, y]) => k.cut(x!, y!, x! - 5, y! - 10, 3) + k.cut(x! + 3, y!, x! + 3, y! - 13, 3) + k.cut(x! + 6, y!, x! + 11, y! - 9, 3)).join('');
const WORN = k.specks(30, 60, 370, 270, 90);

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
        <path className="madeira" d={LOG_ENDS} /><path className="tinta" d={LOG_RINGS} />
        <path className="pedra" d={STONES} />
        <path className="papel" d={ROOF} transform="translate(-2.500 2)" /><path className="tinta" d={ROOF_EDGE + TILES} />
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
              {pot && <><path className="verde" d={pot.leaves} /><path className="tinta" d={pot.box} /><path className="papel" d={pot.blooms} /></>}
            </g>
          );
        })}
        <path className="l-facho" d={BEAM} />
        <g className="l-porta" onClick={onDoor}>
          <path className="tinta" d={DOOR.frame} transform="translate(3 0)" /><path className="papel" d={DOOR.frame} /><path className="l-clarao" d={DOOR.hole} />
          <g className="l-folha"><path className="verde" d={DOOR.leaf} /><path className="tinta" d={DOOR.planks} /><path className="l-clarao" d={DOOR.eye} /><path className="tinta" d={DOOR.cross + DOOR.iron} /><path className="papel" d={DOOR.knob} /></g>
        </g>
        <path className="tinta" d={CHAIN} />
        <path className="tinta" d={SIGN} transform="translate(3 3)" /><path className="papel" d={SIGN} />
        <text className="l-nome" x="219" y="208" textAnchor="middle">Kabin</text>
        <g className="l-lampiao"><path className="tinta" d={LAMP.body} /><path className="l-chama" d={LAMP.flame} /></g>
        <path className="papel" d={STEP} />
        {BUSH.map((b) => <g key={b.body}><path className="moita" d={b.body} /><path className="l-perto-c" d={b.cuts} /></g>)}
        <path className="verde" d={TUFTS} />
      </svg>
    </div>
  );
}
