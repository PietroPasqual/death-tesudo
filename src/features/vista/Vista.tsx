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
/** Uma camada que se repete para os lados: largura do trecho, classe e desenho. */
type Layer = readonly [width: number, className: string, path: string];
const WOODS: Layer[] = [[308, 'longe', FAR], [396, 'perto', NEAR]];
const LAYERS: Record<Exclude<View, 'none'>, Layer[]> = {
  pines: WOODS,
  cabin: WOODS,
  peaks: [
    [420, 'longe', k.block(PEAKS, 1.4, 34)],
    [420, 'neve', 'M48 60 33 68l9-1 6 4 6-4 8 0zM128 50l-18 9 10 1 8 5 7-5 9 0zM316 54l-16 9 9 0 7 5 8-5 7 0z'],
    [396, 'perto', NEAR],
  ],
  sea: [
    [900, 'longe', 'M560 76q40-16 86-14 34-10 72 0 38 0 62 14z'],
    [120, 'perto', 'M0 76h120v36H0z'],
    [120, 'onda', 'M8 84h26M64 88h18M96 82h16M34 95h30M86 99h26M6 105h20M58 107h16'],
  ],
  city: [[342, 'longe', city(FAR_CITY)], [396, 'perto', city(NEAR_CITY)], [396, 'acesas', windows(NEAR_CITY)]],
};

/** O que fica de pé perto dos botões: só a cabana e o mar têm. */
const LANDMARK: Partial<Record<View, ReactNode>> = {
  cabin: <g transform="translate(10)">
    <path className="fumaca" d="M55 32c-5-5 4-8 0-13s4-8 1-13" />
    <path className="chamine" d="M51 34h8v18h-8z" />
    <path className="parede" d="M15 58 39 38l24 20v26H15z" />
    <path className="tabuas" d="M15 66h48M15 75h48" />
    <path className="telhado" d="M39 32 8 58l4 5 27-23 27 23 4-5z" />
    <path className="porta" d="M44 66h10v18H44z" />
    <path className="janela" d="M23 63h14v12H23z" />
    <path className="caixilho" d="M30 63v12M23 69h14" />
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
      <svg className="vista-astro" width="36" height="36" viewBox="-18 -18 36 36">
        {sky === 'noite'
          ? <><circle className="lua-sombra" r="11" /><path className="lua" d={moonPath(moonPhase(now), 11, !NORTH)} /></>
          : <circle className="sol" r="10" />}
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
