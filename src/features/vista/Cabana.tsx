import type { ReactNode } from 'react';
import { moonPath, moonPhase, NORTH, type Sky } from '../../lib/sky';
import { BIG_FAR, BIG_NEAR, pines } from './pines';

/** O que se vê por cada janela quando a luz acende. */
const ROOMS: { id: string; x: number; y: number; w: number; h: number; inside: ReactNode }[] = [
  { id: 'study', x: 188, y: 122, w: 64, h: 50, inside: <><path d="M4 50V32h6v18zM11 50V28h7v22zM19 50V34h5v16zM25 50l-1-19 6-1 3 20z" /><path d="M46 50v-3h2.500V30h-7l4-12h9l4 12h-7v17H54v3z" /></> },
  { id: 'dev', x: 84, y: 228, w: 72, h: 58, inside: <><path d="M4 25h29v22H4zM15 47h7v6h-7zM9 53h19v5H9z" /><path className="tela" d="M9 31h9M9 36h18M9 41h12" /><path d="M46 44h13v14H46z" /><path d="M59 48h5v6h-5" fill="none" strokeWidth="3" stroke="currentColor" /><path d="M50 40c-3-3 3-5 0-9M56 40c-3-3 3-5 0-9" fill="none" strokeWidth="2" stroke="currentColor" strokeLinecap="round" /></> },
  { id: 'personal', x: 284, y: 228, w: 72, h: 58, inside: <><path d="M14 58c-3-14 2-22 8-25l-2-13 7 6h7l7-6-2 14c7 5 10 13 8 24z" /><path d="M46 56c9 1 11-8 7-13" fill="none" strokeWidth="4" stroke="currentColor" strokeLinecap="round" /><path d="M58 58V46h10v12zM63 46c-6-3-7-9-7-13 5 1 7 5 7 9 0-6 2-10 7-12 0 7-2 12-7 16z" /></> },
];

const LOGS = Array.from({ length: 13 }, (_, i) => `M40 ${88 + i * 19}H400`).join('');

export function Cabana({ sky, now, lit, onRoom, onDoor }: { sky: Sky; now: Date; lit: string[]; onRoom: (id: string) => void; onDoor: () => void }) {
  return (
    // Tocar nas janelas e na porta é um atalho: os mesmos controles estão nas gavetas e nos botões.
    <div className="lugar" aria-hidden="true">
      {sky === 'noite' && <svg className="l-estrelas" width="100%" height="320"><pattern id="l-estrelas" width="460" height="320" patternUnits="userSpaceOnUse"><path d="M36 40h.01M128 122h.01M190 26h.01M262 84h.01M318 170h.01M372 48h.01M430 132h.01M84 204h.01M226 232h.01" /></pattern><rect className="l-ceu" height="320" fill="url(#l-estrelas)" /></svg>}
      <svg className="l-astro" viewBox="-32 -32 64 64">
        {sky === 'noite' ? <><circle className="lua-sombra" r="24" /><path className="lua" d={moonPath(moonPhase(now), 24, !NORTH)} /></> : <circle className="sol" r="24" />}
      </svg>
      <svg className="l-serra" viewBox="0 0 1200 200" preserveAspectRatio="none"><path d="M0 200V120l90-46 70 34 120-84 96 70 84-40 130 86 120-64 90 40 130-92 110 72 80-34 80 46v92z" /></svg>
      <svg className="l-mata" width="100%" height="190">
        <pattern id="l-longe" width="700" height="400" patternUnits="userSpaceOnUse"><path className="l-longe" d={pines(BIG_FAR, 190)} /></pattern>
        <pattern id="l-perto" width="888" height="400" patternUnits="userSpaceOnUse"><path className="l-perto" d={pines(BIG_NEAR, 190)} /></pattern>
        <rect width="100%" height="190" fill="url(#l-longe)" /><rect width="100%" height="190" fill="url(#l-perto)" />
      </svg>
      <div className="l-chao" />
      <svg className="l-casa" viewBox="0 0 440 372">
        <defs>
          <clipPath id="l-parede"><path d="M60 190 220 60l160 130v142H60z" /></clipPath>
          <linearGradient id="l-luz" x2="0" y2="1"><stop stopColor="#ffd883" stopOpacity=".5" /><stop offset="1" stopColor="#ffd883" stopOpacity="0" /></linearGradient>
        </defs>
        <path className="l-fumaca" d="M317 52c-12-12 9-20 0-32s9-20 2-32" />
        <path className="l-chamine" d="M301 66h32v84h-32z" /><path className="l-tampa" d="M296 60h42v10h-42z" />
        <path className="l-tora" d="M60 190 220 60l160 130v142H60z" />
        <path className="l-frestas" d={LOGS} clipPath="url(#l-parede)" />
        <path className="l-beiral" d="M60 190 220 60l160 130v16L220 78 60 206z" />
        <path className="l-telhado" d="M220 30 26 188l16 20L220 64l178 144 16-20z" />
        <path className="l-pedra" d="M52 318h336v16H52z" />
        {ROOMS.map(({ id, x, y, w, h, inside }) => (
          <g key={id} className="l-janela" data-on={lit.includes(id)} transform={`translate(${x} ${y})`} onClick={() => onRoom(id)}>
            <path className="l-halo" d={`M-14 -14h${w + 28}v${h + 28}h${-w - 28}z`} />
            <path className="l-moldura" d={`M-6 -6h${w + 12}v${h + 12}h${-w - 12}z`} />
            <path className="l-vidro" d={`M0 0h${w}v${h}H0z`} />
            <g className="l-dentro">{inside}</g>
            <path className="l-caixilho" d={`M${w / 2} 0v${h}M0 ${h * 0.36}h${w}`} />
            <path className="l-peitoril" d={`M-10 ${h + 4}h${w + 20}v7h${-w - 20}z`} />
          </g>
        ))}
        <path className="l-facho" d="M188 334h64l58 38H130z" />
        <g className="l-porta" onClick={onDoor}>
          <path className="l-moldura" d="M180 218h80v116h-80z" />
          <path className="l-clarao" d="M187 225h66v109h-66z" />
          <g className="l-folha"><path className="l-madeira" d="M187 225h66v109h-66z" /><path className="l-frestas" d="M203.500 225v109M220 225v109M236.500 225v109" /><circle className="l-macaneta" cx="244" cy="284" r="4" /></g>
        </g>
        <path className="l-corrente" d="M188 186v8M252 186v8" />
        <path className="l-placa" d="M172 191h96v22h-96z" />
        <text className="l-nome" x="220" y="207.500" textAnchor="middle">Kabin</text>
        <g className="l-lampiao"><circle className="l-brilho" cx="270" cy="250" r="22" /><path className="l-tampa" d="M264 238h12v4h-12zM264 256h12v4h-12z" /><path className="l-chama" d="M265.500 242h9v14h-9z" /></g>
        <path className="l-degrau" d="M168 334h104v9H168z" />
      </svg>
    </div>
  );
}
