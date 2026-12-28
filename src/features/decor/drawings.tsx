import type { ReactNode } from 'react';
import type { StickerId, ThingId } from '../../lib/model';

/** O que muda em um objeto conforme o uso e a hora. */
export interface Life { url?: string; growth: 0 | 1 | 2; asleep: boolean; lit: boolean; steam: boolean }
export interface Drawing { name: string; w: number; h: number; color: string; draw: (life: Life) => ReactNode }

// Classes: c cor escolhida, d mais escura, l mais clara, p papel, k tinta, m metal do móvel, g folha, gd folha escura.
const pot = <><path className="c" d="M10 46h26l-3 18H13z" /><path className="d" d="M8 41h30v7H8z" /></>;
const ears = <path className="c" d="M16 14 15 0l10 7zM40 14 41 0 31 7z" />;

export const THING: Record<ThingId, Drawing> = {
  gato: {
    name: 'Gato', w: 58, h: 54, color: '#d98e4a',
    draw: ({ asleep }) => asleep ? (
      <>
        <g className="breathe"><path className="c" d="M6 54c-4-18 10-28 27-28 18 0 25 14 21 28z" /><path className="d" d="M30 26c3 3 3 7 1 10l5-1c1-3 1-6 0-9zM41 28c3 4 3 7 1 11l5 0c1-3 0-6-1-9z" /></g>
        <path className="c" d="M4 32 5 20l8 6h7l8-6 1 12c0 9-5 14-12.5 14S4 41 4 32z" />
        <path className="line" d="M9 35q2.5 2.5 5 0M19 35q2.5 2.5 5 0M15 40l1.5 1.5L18 40" />
        <path className="tail-line" d="M51 50H27" />
      </>
    ) : (
      <>
        <path className="tail-line tail" d="M42 50c13 1 14-12 8-17" />
        <path className="c" d="M13 54c-3-15 2-26 15-26s18 11 15 26z" /><path className="p" d="M22 54c-1-9 1-15 6-15s7 6 6 15z" />
        {ears}<path className="c" d="M14 16c0-8 6-12 14-12s14 4 14 12-6 13-14 13-14-5-14-13z" />
        <path className="d" d="M26 4h4v7h-4zM20 5.5l3 .2v4.5l-2-.5zM36 5.5l-3 .2v4.5l2-.5z" />
        <path className="k eyes" d="M20 15h4v5h-4zM32 15h4v5h-4z" /><path className="k" d="M26 21h4l-2 2.5z" />
      </>
    ),
  },
  planta: {
    name: 'Planta', w: 46, h: 64, color: '#c26a48',
    draw: ({ growth }) => (
      <>
        {growth > 0 && <><path className="gd" d="M23 42C14 33 14 19 23 8c9 11 9 25 0 34z" /><path className="g" d="M23 42C21 28 13 22 2 21c1 12 8 20 21 21z" /><path className="g" d="M23 42c2-14 10-20 21-21-1 12-8 20-21 21z" /></>}
        <path className="g" d="M23 42c-1-8-6-12-13-12 0 7 5 12 13 12z" /><path className="gd" d="M23 42c1-8 6-12 13-12 0 7-5 12-13 12z" />
        {growth > 1 && <><path className="a" d="M23 0a4 4 0 0 1 4 4 4 4 0 0 1 2 7 4 4 0 0 1-6 2.5A4 4 0 0 1 17 11a4 4 0 0 1 2-7 4 4 0 0 1 4-4z" /><circle className="p" cx="23" cy="7.5" r="2.6" /></>}
        {pot}
      </>
    ),
  },
  cacto: { name: 'Cacto', w: 46, h: 62, color: '#e0b04a', draw: () => <g transform="translate(0 -2)"><path className="g" d="M16 44V14a7 7 0 0 1 14 0v30z" /><path className="arm" d="M16 31h-5a4 4 0 0 1-4-4v-5M30 27h5a4 4 0 0 0 4-4v-7" /><path className="gd" d="M20 12h1.5v29H20zM25 12h1.5v29H25z" /><path className="a" d="M18 7c0-3 2-5 5-5s5 2 5 5z" />{pot}</g> },
  luminaria: {
    name: 'Luminária', w: 52, h: 70, color: '#d9c39a',
    draw: ({ lit }) => <><path className="m" d="M24 34h4v27h-4z" /><path className="d" d="M13 60h26a3 3 0 0 1 3 3v7H10v-7a3 3 0 0 1 3-3z" /><path className="m" d="M37 34h1.5v11H37z" /><circle className="m" cx="37.7" cy="46" r="2.2" /><path className={lit ? 'on' : 'c'} d="M13 4h26l9 31H4z" /><path className={lit ? 'p' : 'd'} d="M4 31.5h44V36H4z" /></>,
  },
  livros: { name: 'Livros', w: 62, h: 48, color: '#a8443c', draw: () => <><path className="c" d="M0 6h12v42H0z" /><path className="d" d="M0 12h12v3H0zM0 38h12v3H0z" /><path className="p" d="M13 0h9v48h-9z" /><path className="k" d="M15 8h5v14h-5z" /><path className="l" d="M23 11h13v37H23z" /><path className="c" d="M27 17h5v18h-5z" /><path className="d" d="m38 11.5 9.6-2.6L58 47.5 48.4 48z" /><path className="p" d="m40 19 9.6-2.6.8 3L40.8 22z" /></> },
  caneca: { name: 'Caneca', w: 40, h: 46, color: '#3f7fa6', draw: ({ steam }) => <>{steam && <path className="steam" d="M11 14c-3-4 3-5 0-10M20 14c-3-4 3-5 0-10" />}<path className="ring" d="M28 24h4a5 5 0 0 1 0 12h-4" /><path className="c" d="M2 18h28v21a7 7 0 0 1-7 7H9a7 7 0 0 1-7-7z" /><path className="d" d="M2 18h28v4H2z" /><path className="l" d="M6 26h3v12H6z" /></> },
  radio: { name: 'Rádio', w: 68, h: 52, color: '#5f8f7a', draw: () => <><path className="wire" d="M52 14 62 0" /><path className="ring" d="M16 14V8h30v6" /><path className="c" d="M6 13h56a6 6 0 0 1 6 6v25a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6V19a6 6 0 0 1 6-6z" /><path className="d" d="M8 49h8v3H8zM52 49h8v3h-8z" /><circle className="d" cx="21" cy="31.5" r="13" /><path className="l" d="M12 26h18v2H12zM10 31h22v2H10zM12 36h18v2H12z" /><path className="p" d="M39 20h23v11H39z" /><path className="k" d="M42 26h2v3h-2zM47 26h2v3h-2zM57 26h2v3h-2z" /><path className="a" d="M52 21.5h1.8v8H52z" /><circle className="m" cx="44" cy="40" r="4" /><circle className="m" cx="57" cy="40" r="4" /></> },
  globo: { name: 'Globo', w: 50, h: 64, color: '#4a86a8', draw: () => <><path className="m" d="M22.5 50h5v9h-5zM12 58h26v6H12z" /><circle className="c" cx="25" cy="26" r="19" /><path className="g" d="M12 15c4-5 9-7 14-7l2 5-6 3-1 6-6 1-3 6-4-4c0-4 1-7 4-10zM30 22l8-2 5 5-3 9-7 6-3-6 2-5-4-3z" /><path className="orbit" d="M37 3.5A25.5 25.5 0 1 1 9 46" /></> },
  retrato: {
    name: 'Porta-retrato', w: 48, h: 58, color: '#8a5f3a',
    draw: ({ url }) => <><path className="d" d="M30 30h9l7 28h-9z" /><path className="c" d="M0 2h44v56H0z" /><path className="p" d="M5 7h34v46H5z" />{url ? <image href={url} x="7.5" y="9.5" width="29" height="41" preserveAspectRatio="xMidYMid slice" /> : <><path className="sky" d="M7.5 9.5h29v41h-29z" /><circle className="a" cx="28" cy="19" r="4.5" /><path className="gd" d="m7.5 42 10-15 9 13 4-5 6 8v7.5h-29z" /></>}</>,
  },
  trofeu: { name: 'Troféu', w: 48, h: 58, color: '#4a3527', draw: () => <><path className="orbit" d="M12 8H4c0 10 4 15 10 16M36 8h8c0 10-4 15-10 16" /><path className="m" d="M10 2h28v14c0 9-6 15-14 15S10 25 10 16zM21.5 30h5v13h-5z" /><path className="shine" d="M15 5h4v14h-4z" /><path className="c" d="M11 43h26v15H11z" /><path className="m" d="M17 48h14v5H17z" /></> },
  controle: { name: 'Controle', w: 64, h: 42, color: '#7a5bb5', draw: () => <><path className="c" d="M15 6h34c10 0 15 20 14 30-1 8-9 7-13 0l-4-6H18l-4 6c-4 7-12 8-13 0C0 26 5 6 15 6z" /><path className="d" d="M12 2h10v4H12zM42 2h10v4H42z" /><path className="k" d="M15 12h5v5h5v5h-5v5h-5v-5h-5v-5h5z" /><circle className="a" cx="50" cy="15" r="3.3" /><circle className="p" cx="43" cy="21" r="3.3" /><path className="l" d="M28 12h8v3h-8z" /></> },
  robo: { name: 'Robô', w: 48, h: 62, color: '#c8503c', draw: () => <><path className="m" d="M22.5 3h3v8h-3z" /><circle className="a" cx="24" cy="4" r="4" /><path className="c" d="M12 10h24a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z" /><path className="p" d="M12 15h24v11H12z" /><path className="k eyes" d="M16 18h5v5h-5zM27 18h5v5h-5z" /><path className="m" d="M20 32h8v3h-8zM4 38h6v13H4zM38 38h6v13h-6zM15 54h7v8h-7zM26 54h7v8h-7z" /><path className="d" d="M11 35h26v20H11z" /><path className="l" d="M16 40h8v4h-8z" /><circle className="a" cx="31" cy="42" r="2.5" /></> },
  violao: { name: 'Violão', w: 34, h: 74, color: '#c98a4b', draw: () => <><path className="k" d="M13 0h8v10h-8zM15 10h4v32h-4z" /><path className="c" d="M17 33c9 0 11 6 9 13 8 4 9 28-9 28S0 50 8 46c-2-7 0-13 9-13z" /><circle className="k" cx="17" cy="49" r="4.5" /><path className="k" d="M10 61h14v3H10z" /><path className="p" d="M16.5 10h1v51h-1z" /></> },
};

const star = 'M24 5l5.6 12 13 1.5-9.7 8.9 2.6 13L24 34l-11.5 6.4 2.6-13L5.4 18.5l13-1.5z';
const heart = 'M24 42 7.5 25.5A10.5 10.5 0 0 1 24 12.5a10.5 10.5 0 0 1 16.5 13z';
const petals = [0, 72, 144, 216, 288].map((turn) => <circle key={turn} className="c" cx="24" cy="12.5" r="8" transform={`rotate(${turn} 24 24)`} />);

/** Adesivos recortados: o contorno branco vem do próprio traço. */
export const STICKER: Record<Exclude<StickerId, 'fita' | 'imagem'>, { name: string; color: string; art: ReactNode; cut: ReactNode }> = {
  estrela: { name: 'Estrela', color: '#e8b43a', cut: <path d={star} />, art: <><path className="c" d={star} /><path className="l" d="M24 5v29l-11.5 6.4 2.6-13L5.4 18.5l13-1.5z" /></> },
  raio: { name: 'Raio', color: '#f0c22e', cut: <path d="M28 4 9 27h11l-4 17 22-25H26z" />, art: <><path className="c" d="M28 4 9 27h11l-4 17 22-25H26z" /><path className="d" d="M38 19 16 44l3-13 9-9h-4z" /></> },
  sorriso: { name: 'Sorriso', color: '#f2c53d', cut: <circle cx="24" cy="24" r="19" />, art: <><circle className="c" cx="24" cy="24" r="19" /><path className="k" d="M15 15h4.5v8H15zM28.5 15H33v8h-4.5z" /><path className="k" d="M12 27h24c-1 7-6 11-12 11s-11-4-12-11z" /></> },
  flor: { name: 'Flor', color: '#e58aa8', cut: petals, art: <>{petals}<circle className="y" cx="24" cy="24" r="6.5" /></> },
  amor: { name: 'Coração', color: '#d9483f', cut: <path d={heart} />, art: <><path className="c" d={heart} /><path className="l" d="M13 17.5a5 5 0 0 1 6-1.5l-1.5 3.5c-2 0-3 1-3.2 3.5l-3.8-.5c0-2 .8-3.7 2.5-5z" /></> },
  foguete: { name: 'Foguete', color: '#d9583f', cut: <path d="M24 3c8 6 10 14 9 21l6 7v7l-9-4H18l-9 4v-7l6-7c-1-7 1-15 9-21zM19 34h10l-5 11z" />, art: <><path className="y" d="M19 34h10l-5 11z" /><path className="c" d="m15 24-6 7v7l10-5zM33 24l6 7v7l-10-5z" /><path className="p" d="M24 3c9 7 11 17 7 31H17C13 20 15 10 24 3z" /><path className="c" d="M24 3c4 3 6.5 6.5 7.7 10H16.3C17.5 9.5 20 6 24 3z" /><circle className="sea" cx="24" cy="21" r="4" /></> },
  arcoiris: { name: 'Arco-íris', color: '#d9483f', cut: <path d="M4 38a20 20 0 0 1 40 0H33a9 9 0 0 0-18 0z" />, art: <><path className="c" d="M4 38a20 20 0 0 1 40 0H33a9 9 0 0 0-18 0z" /><path className="y" d="M8 38a16 16 0 0 1 32 0h-7a9 9 0 0 0-18 0z" /><path className="sea" d="M11.8 38a12.2 12.2 0 0 1 24.4 0H33a9 9 0 0 0-18 0z" /></> },
  cogumelo: { name: 'Cogumelo', color: '#cf4438', cut: <path d="M4 26C4 13 13 6 24 6s20 7 20 20H31l2 16H15l2-16z" />, art: <><path className="p" d="M17 24h14l2 18H15z" /><path className="c" d="M4 26C4 13 13 6 24 6s20 7 20 20z" /><circle className="p" cx="15" cy="18" r="3.5" /><circle className="p" cx="27" cy="12.5" r="3" /><circle className="p" cx="34" cy="20.5" r="3" /></> },
  disco: { name: 'Disco', color: '#e08a3c', cut: <circle cx="24" cy="24" r="19" />, art: <><circle className="k" cx="24" cy="24" r="19" /><path className="groove" d="M24 9.5a14.5 14.5 0 0 1 14.5 14.5M24 38.5A14.5 14.5 0 0 1 9.5 24M24 13.5A10.5 10.5 0 0 1 34.5 24M24 34.5A10.5 10.5 0 0 1 13.5 24" /><circle className="c" cx="24" cy="24" r="7" /><circle className="p" cx="24" cy="24" r="1.8" /></> },
  planeta: { name: 'Planeta', color: '#7a6bc4', cut: <><circle cx="24" cy="24" r="14" /><ellipse cx="24" cy="24" rx="22" ry="6" transform="rotate(-22 24 24)" /></>, art: <><circle className="c" cx="24" cy="24" r="14" /><path className="l" d="M13 16c5 2 12 1 17-4.8l3 2C27 20 18 22 11 20z" /><path className="hoop" d="M12 25.5C5 30 2.5 33 4 34.5c3 3 14 0 24-4.5S45 17 43.6 14.5C42.8 12.8 39.5 13 35 14.5" /></> },
  pata: { name: 'Patinha', color: '#4d443c', cut: <path d="M24 22c8 0 13 7 13 13s-6 7-13 7-13-1-13-7 5-13 13-13zM10 14a5 6 0 1 0 .1 0zM19 6a5 6 0 1 0 .1 0zM29 6a5 6 0 1 0 .1 0zM38 14a5 6 0 1 0 .1 0z" />, art: <><path className="c" d="M24 22c8 0 13 7 13 13s-6 7-13 7-13-1-13-7 5-13 13-13z" /><ellipse className="c" cx="10" cy="20" rx="5" ry="6" /><ellipse className="c" cx="19" cy="12" rx="5" ry="6" /><ellipse className="c" cx="29" cy="12" rx="5" ry="6" /><ellipse className="c" cx="38" cy="20" rx="5" ry="6" /></> },
};

export const isThing = (kind: string): kind is ThingId => kind in THING;
export const pieceName = (kind: ThingId | StickerId): string =>
  isThing(kind) ? THING[kind].name : kind === 'fita' ? 'Fita' : kind === 'imagem' ? 'Imagem' : STICKER[kind].name;
