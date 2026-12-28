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
/** Toras em dois tons, com a ponta de uma sim, outra não, passando da quina. */
const PALE = Array.from({ length: 7 }, (_, i) => `M40 ${69 + i * 38}h360v19H40z`).join('');
const ENDS = [221, 259, 297].map((y) => `M54 ${y + 1}h8v17h-8q-6-1.500-6-8.500t6-8.500zM386 ${y + 1}h-8v17h8q6-1.500 6-8.500t-6-8.500z`).join('');
const STONES = [[54, 30], [88, 24], [116, 34], [154, 22], [264, 26], [294, 34], [332, 22], [358, 28]].map(([x, w]) => `M${x} 321.500q0-1.500 1.500-1.500h${w! - 3}q1.500 0 1.500 1.500v9q0 1.500-1.500 1.500h${3 - w!}q-1.500 0-1.500-1.500z`).join('');
const BRICKS = 'M304 80h11v7h-11zM318 80h12v7h-12zM304 90h17v7h-17zM324 90h6v7h-6zM304 100h8v7h-8zM315 100h15v7h-15zM304 110h15v7h-15zM322 110h8v7h-8z';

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
        <linearGradient id="l-nevoa" x2="0" y2="1"><stop offset=".3" stopColor="var(--serra)" stopOpacity="0" /><stop offset="1" stopColor="var(--serra)" stopOpacity=".55" /></linearGradient>
        <pattern id="l-longe" width="700" height="400" patternUnits="userSpaceOnUse"><path className="l-longe" d={pines(BIG_FAR, 190)} /></pattern>
        <pattern id="l-perto" width="888" height="400" patternUnits="userSpaceOnUse"><path className="l-perto" d={pines(BIG_NEAR, 190)} /></pattern>
        <rect width="100%" height="190" fill="url(#l-longe)" /><rect width="100%" height="190" fill="url(#l-nevoa)" /><rect width="100%" height="190" fill="url(#l-perto)" />
      </svg>
      <div className="l-chao" />
      <svg className="l-casa" viewBox="0 0 440 372">
        <defs>
          <clipPath id="l-parede"><path d="M60 190 220 60l160 130v142H60z" /></clipPath>
          <linearGradient id="l-luz" x2="0" y2="1"><stop stopColor="#ffd883" stopOpacity=".5" /><stop offset="1" stopColor="#ffd883" stopOpacity="0" /></linearGradient>
        </defs>
        <path className="l-fumaca" d="M317 52c-12-12 9-20 0-32s9-20 2-32" />
        <path className="l-chamine" d="M301 66h32v84h-32z" /><path className="l-tijolo" d={BRICKS} /><path className="l-tampa" d="M296 60h42v10h-42z" />
        <path className="l-tora" d="M60 190 220 60l160 130v142H60z" />
        <g clipPath="url(#l-parede)"><path className="l-clara" d={PALE} /><path className="l-frestas" d={LOGS} /></g>
        <path className="l-ponta" d={ENDS} />
        <path className="l-beiral" d="M60 190 220 60l160 130v16L220 78 60 206z" />
        <path className="l-telhado" d="M220 30 26 188l16 20L220 64l178 144 16-20z" /><path className="l-quina" d="M220 30 26 188l4.500 5.500L220 39.500l189.500 154 4.500-5.500z" />
        <path className="l-pedra" d="M52 318h336v16H52z" /><path className="l-pedras" d={STONES} />
        {ROOMS.map(({ id, x, y, w, h, inside }) => (
          <g key={id} className="l-janela" data-on={lit.includes(id)} transform={`translate(${x} ${y})`} onClick={() => onRoom(id)}>
            <path className="l-halo" d={`M-14 -14h${w + 28}v${h + 28}h${-w - 28}z`} />
            <path className="l-moldura" d={`M-6 -6h${w + 12}v${h + 12}h${-w - 12}z`} />
            <path className="l-vidro" d={`M0 0h${w}v${h}H0z`} />
            <path className="l-reflexo" d={`M${w * 0.14} ${h}L${w * 0.5} 0h${w * 0.16}L${w * 0.3} ${h}z`} />
            <g className="l-dentro">{inside}<path className="l-cortina" d={`M0 0h${w}v5H0zM0 0h${w * 0.2}q-2 ${h * 0.42}-${w * 0.2} ${h * 0.6}zM${w * 0.8} 0h${w * 0.2}v${h * 0.6}q${2 - w * 0.2} ${-h * 0.18} ${-w * 0.2} ${-h * 0.6}z`} /></g>
            <path className="l-caixilho" d={`M${w / 2} 0v${h}M0 ${h * 0.36}h${w}`} />
            <path className="l-peitoril" d={`M-10 ${h + 4}h${w + 20}v7h${-w - 20}z`} />
            {id !== 'study' && <><path className="l-floreira" d={`M-4 ${h + 11}h${w + 8}l-4 13H0z`} /><path className="l-folhas" d={`M-4 ${h + 12}q3-11 10-4 5-10 12-1 6-10 13 0 6-10 13-1 6-9 13 1 6-8 11 0 6-7 10 5z`} /><path className="l-flores" d={`M7 ${h + 5}h.01M22 ${h + 2}h.01M37 ${h + 5}h.01M52 ${h + 2}h.01M67 ${h + 5}h.01`} /></>}
          </g>
        ))}
        <path className="l-facho" d="M188 334h64l58 38H130z" />
        <g className="l-porta" onClick={onDoor}>
          <path className="l-moldura" d="M180 218h80v116h-80z" />
          <path className="l-clarao" d="M187 225h66v109h-66z" />
          <g className="l-folha"><path className="l-madeira" d="M187 225h66v109h-66z" /><path className="l-frestas" d="M203.500 225v109M220 225v109M236.500 225v109" /><path className="l-vigia" d="M205 236h30v25h-30z" /><path className="l-caixilho" d="M220 236v25M205 248h30" /><path className="l-ferro" d="M187 272h20v5h-20zM187 314h20v5h-20z" /><circle className="l-macaneta" cx="244" cy="284" r="4" /></g>
        </g>
        <path className="l-corrente" d="M188 186v8M252 186v8" />
        <path className="l-placa" d="M168 190h96l10 12-10 12h-96q-4 0-4-4v-16q0-4 4-4z" />
        <text className="l-nome" x="217" y="208.500" textAnchor="middle">Kabin</text>
        <g className="l-lampiao"><circle className="l-brilho" cx="270" cy="250" r="22" /><path className="l-tampa" d="M264 238h12v4h-12zM264 256h12v4h-12z" /><path className="l-chama" d="M265.500 242h9v14h-9z" /></g>
        <path className="l-degrau" d="M168 334h104v9H168z" /><path className="l-moita" d="M22 338q-4-19 13-21 4-15 19-9 15-6 19 11 13 4 9 19zM352 338q-2-15 11-16 5-12 17-6 13-5 16 9 11 3 7 13z" />
      </svg>
    </div>
  );
}
