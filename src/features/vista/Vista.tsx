import type { ReactNode } from 'react';
import { useNow } from '../../lib/clock';
import type { View } from '../../lib/model';
import { isDark, moonPath, moonPhase, NORTH, skyAt } from '../../lib/sky';
import { carver, type Point } from './gravura';
import './vista.css';

const FLOOR = 112;
const k = carver(17);
/** Pinheiros de cada fileira: posição e altura, em um trecho que se repete sem emenda. */
const NEAR = k.woods([[14, 30], [38, 46], [60, 26], [96, 38], [118, 54], [142, 34], [190, 24], [212, 42], [262, 32], [284, 50], [306, 28], [352, 40], [376, 22]], FLOOR).shape;
const FAR = k.woods([[14, 48], [36, 62], [60, 44], [84, 70], [110, 52], [136, 66], [164, 46], [188, 74], [212, 54], [238, 64], [264, 48], [288, 68]], FLOOR).shape;
const STARS = 'M40 22h.01M118 54h.01M176 12h.01M238 40h.01M300 18h.01M352 58h.01M410 8h.01';

/** O sol, com raios de goiva, e os riscos do céu em volta dele. */
const SUN = k.block(Array.from({ length: 11 }, (_, i): Point => { const a = (i / 11) * Math.PI * 2; return [Math.cos(a) * 9, Math.sin(a) * 9]; }), 0.4) + Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return k.cut(Math.cos(a) * 11.500, Math.sin(a) * 11.500, Math.cos(a) * (i % 2 ? 15 : 17.500), Math.sin(a) * (i % 2 ? 15 : 17.500), 1.300); }).join('');
const GROOVES = Array.from({ length: 13 }, (_, i) => { const x = k.between(0, 230); return k.cut(x, 6 + i * 6.200, x + k.between(40, 130), 6 + i * 6.200, k.between(0.7, 1.200), k.between(-1.500, 0)); }).join('');

/** Prédios: posição, largura, altura e, em alguns, o que há no telhado. */
type Block = readonly [x: number, w: number, h: number, top?: 'agua' | 'antena' | 'ponta'];
const FAR_CITY: Block[] = [[0, 34, 40], [36, 26, 62, 'antena'], [64, 38, 48], [104, 24, 70, 'ponta'], [130, 40, 42], [172, 28, 58], [202, 36, 50, 'agua'], [240, 26, 66, 'antena'], [268, 40, 44], [310, 30, 60]];
const NEAR_CITY: Block[] = [[6, 40, 28], [48, 30, 44, 'agua'], [92, 46, 32], [140, 28, 48], [184, 38, 26], [224, 32, 42, 'antena'], [270, 44, 34], [316, 28, 46, 'agua'], [358, 36, 30]];
const TOPS = {
  agua: (x: number, y: number) => `M${x - 6} ${y}v-5h2v5zM${x + 4} ${y}v-5h2v5zM${x - 8} ${y - 5}v-8l8-4 8 4v8z`,
  antena: (x: number, y: number) => `M${x - 1} ${y}v-13h2v13z`,
  ponta: (x: number, y: number) => `M${x - 12} ${y}L${x} ${y - 11}l12 11z`,
};
const city = (blocks: Block[]) => blocks.map(([x, w, h, top]) => `${k.box(x, FLOOR - h, w, h + 4, 1)}${top ? TOPS[top](x + w / 2, FLOOR - h) : ''}`).join('');
/** Janelas acesas: umas sim, outras não, sempre as mesmas. */
const windows = (blocks: Block[]) => blocks.map(([x, w, h], b) => {
  let path = '';
  for (let col = 0; col * 8 + 9 < w; col++) for (let row = 0; row * 9 + 10 < h; row++) if ((b * 5 + col * 3 + row * 7) % 5 < 2) path += `M${x + 5 + col * 8} ${FLOOR - h + 6 + row * 9}h4v4h-4z`;
  return path;
}).join('');

const PEAKS: Point[] = [[0, 90], [48, 60], [78, 75], [128, 50], [172, 78], [206, 63], [258, 88], [316, 54], [360, 79], [386, 69], [420, 90], [420, 118], [0, 118]];
const SUMMITS = [[48, 60], [128, 50], [206, 63], [316, 54]];
/** Uma camada que se repete para os lados: largura do trecho, classe e desenho. */
type Layer = readonly [width: number, className: string, path: string];
const WOODS: Layer[] = [[308, 'longe', FAR], [396, 'perto', NEAR]];
const LAYERS: Record<Exclude<View, 'none'>, Layer[]> = {
  pines: WOODS,
  cabin: WOODS,
  peaks: [
    [420, 'longe', k.block(PEAKS, 1.4, 34)],
    [420, 'neve', SUMMITS.map(([x, y]) => [0, 1, 2, 3, 4].map((i) => k.cut(x! + 1 + i * 2, y! + 2 + i * 3, x! + 8 + i * 8, y! + 17 + i * 5, 2.600)).join('')).join('')],
    [396, 'perto', NEAR],
  ],
  sea: [
    [900, 'longe', 'M560 76q40-16 86-14 34-10 72 0 38 0 62 14z'],
    [120, 'perto', 'M0 76h120v36H0z'],
    [120, 'onda', [[8, 84, 26], [64, 88, 18], [96, 82, 16], [34, 95, 30], [86, 99, 26], [6, 105, 20], [58, 107, 16]].map(([x, y, w]) => k.cut(x!, y!, x! + w!, y!, 1.300, -1.500)).join('')],
  ],
  city: [[342, 'longe', city(FAR_CITY)], [396, 'perto', city(NEAR_CITY)], [396, 'acesas', windows(NEAR_CITY)]],
};

/** O que fica de pé perto dos botões: só a cabana e o mar têm. */
const LANDMARK: Partial<Record<View, ReactNode>> = {
  cabin: <g transform="translate(6)">
    <path className="fumaca" d="M66 26C58 20 60 14 65 9 70 4 69 0 63-6 73-1 75 5 70 11 65 17 63 20 66 26Z" />
    <path className="chamine" d={k.box(60, 28, 10, 22, 0.4, 60)} />
    <path className="parede" d={k.block([[16, 54], [43, 32], [70, 54], [69, 84], [17, 84]], 0.5, 60)} />
    <path className="tabuas" d={[50, 57, 64, 71, 78].map((y) => k.cut(15, y, 71, y, 1)).join('')} />
    <path className="clarao" d={[24, 31, 38].map((x) => k.cut(x, 54, x + (x - 31) / 3, 48, 1)).join('') + [60, 67, 73].map((y) => k.cut(19.500, y, 13, y + (y - 67) / 4, 1)).join('')} />
    <path className="telhado" d={k.block([[43, 20], [84, 53], [79, 60], [43, 32], [7, 60], [2, 53]], 0.4, 60)} />
    <path className="telhas" d={[-1, 1].map((s) => Array.from({ length: 7 }, (_, i) => k.cut(43 + s * (4 + i * 5.500), 24.500 + i * 4.400, 43 + s * (3 + i * 5.500), 31 + i * 4.400, 1)).join('')).join('')} />
    <path className="batente" d={k.box(46, 56, 17, 28, 0.4, 60) + k.box(21, 56, 20, 19, 0.4, 60)} /><path className="porta" d={k.box(48.500, 58.500, 12, 25.500, 0.3, 60)} />
    <path className="janela" d={k.box(23.500, 58.500, 15, 14, 0.3, 60)} />
    <path className="caixilho" d="M31 58v15M23 65.500h16" />
  </g>,
  sea: <g transform="translate(14 21) scale(.75)">
    <path className="facho" d="M44 18-150 2v34z" />
    <path className="chamine" d="M22 84q4-12 18-12h16q14 0 18 12z" />
    <path className="torre" d="M41 26h14l5 48H36z" /><path className="faixa" d="M39.500 38h17l1 11H38.500zM37.300 60h21.400l1 11H36.300z" />
    <path className="chamine" d="M38 23h20v3H38zM41 12l7-7 7 7z" /><path className="janela" d="M43 12h10v11H43z" />
  </g>,
};

/** A paisagem que a pessoa escolheu, na hora e com a lua de agora, nas cores do móvel dela. */
export default function Vista({ view }: { view: View }) {
  const now = useNow();
  if (view === 'none') return null;
  const hour = now.getHours();
  const sky = skyAt(hour);
  const landmark = LANDMARK[view];
  return (
    <div className="vista" data-view={view} data-sky={sky} data-lit={isDark(hour)} aria-hidden="true">
      <svg className="vista-riscos" width="340" height="90" viewBox="0 0 340 90"><path d={GROOVES} /></svg>
      <svg className="vista-astro" width="36" height="36" viewBox="-18 -18 36 36">
        {sky === 'noite'
          ? <><circle className="lua-sombra" r="11" /><path className="lua" d={moonPath(moonPhase(now), 11, !NORTH)} /></>
          : <path className="sol" d={SUN} />}
      </svg>
      <svg className="vista-longe" width="100%" height={FLOOR}>
        <defs>
          <pattern id="vista-estrelas" width="440" height={FLOOR} patternUnits="userSpaceOnUse"><path className="estrelas" d={STARS} /></pattern>
          {LAYERS[view].map(([width, className, path]) => <pattern key={className} id={`vista-${className}`} width={width} height={FLOOR} patternUnits="userSpaceOnUse"><path className={className} d={path} /></pattern>)}
        </defs>
        {sky === 'noite' && <rect className="ceu" height="72" fill="url(#vista-estrelas)" />}
        {LAYERS[view].map(([, className]) => <rect key={className} width="100%" height={FLOOR} fill={`url(#vista-${className})`} />)}
      </svg>
      {landmark && <svg className="vista-marco" width="98" height="84" viewBox="0 0 98 84">{landmark}</svg>}
    </div>
  );
}
