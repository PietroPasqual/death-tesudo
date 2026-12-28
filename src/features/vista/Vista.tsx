import { useEffect, useState } from 'react';
import { isDark, moonPath, moonPhase, skyAt } from '../../lib/sky';
import './vista.css';

/** Pinheiros de cada fileira: posição e altura, em um trecho que se repete sem emenda. */
const NEAR = [[14, 30], [38, 46], [60, 26], [96, 38], [118, 54], [142, 34], [190, 24], [212, 42], [262, 32], [284, 50], [306, 28], [352, 40], [376, 22]] as const;
const FAR = [[8, 48], [30, 62], [54, 44], [78, 70], [104, 52], [130, 66], [158, 46], [182, 74], [206, 54], [232, 64], [258, 48], [282, 68]] as const;
const pine = (x: number, h: number, floor: number) => {
  const w = h * 0.26;
  const at = (up: number) => floor - h * up;
  return `M${x} ${at(1)}L${x + w * 0.62} ${at(0.62)}H${x + w * 0.3}L${x + w * 0.84} ${at(0.32)}H${x + w * 0.42}L${x + w} ${at(0)}H${x - w}L${x - w * 0.42} ${at(0.32)}H${x - w * 0.84}L${x - w * 0.3} ${at(0.62)}H${x - w * 0.62}Z`;
};
const row = (trees: readonly (readonly [number, number])[], floor: number) => trees.map(([x, h]) => pine(x, h, floor)).join('');
const FLOOR = 112;
const STARS = 'M40 22h.01M118 54h.01M176 12h.01M238 40h.01M300 18h.01M352 58h.01M410 8h.01';

const north = /^(Europe|Asia|Africa\/(Cairo|Casablanca)|America\/(New_York|Chicago|Denver|Los_Angeles|Toronto))/.test(Intl.DateTimeFormat().resolvedOptions().timeZone);

/** O lado de fora: uma cabana entre pinheiros, na hora e com a lua de agora, sobre o tampo do móvel. */
export default function Vista() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow((was) => { const next = new Date(); return next.getHours() === was.getHours() ? was : next; }), 30_000);
    return () => clearInterval(timer);
  }, []);
  const hour = now.getHours();
  const sky = skyAt(hour);
  return (
    <div className="vista" data-sky={sky} data-lit={isDark(hour)} aria-hidden="true">
      <svg className="vista-astro" width="36" height="36" viewBox="-18 -18 36 36">
        {sky === 'noite'
          ? <><circle className="lua-sombra" r="11" /><path className="lua" d={moonPath(moonPhase(now), 11, !north)} /></>
          : <circle className="sol" r="10" />}
      </svg>
      <svg className="vista-mata" width="100%" height={FLOOR}>
        <defs>
          <pattern id="vista-longe" width="296" height={FLOOR} patternUnits="userSpaceOnUse"><path className="longe" d={row(FAR, FLOOR)} /></pattern>
          <pattern id="vista-perto" width="396" height={FLOOR} patternUnits="userSpaceOnUse"><path className="perto" d={row(NEAR, FLOOR)} /></pattern>
          <pattern id="vista-estrelas" width="440" height={FLOOR} patternUnits="userSpaceOnUse"><path className="estrelas" d={STARS} /></pattern>
        </defs>
        {sky === 'noite' && <rect className="ceu" height="72" fill="url(#vista-estrelas)" />}
        <rect width="100%" height={FLOOR} fill="url(#vista-longe)" />
        <rect width="100%" height={FLOOR} fill="url(#vista-perto)" />
      </svg>
      <svg className="vista-cabana" width="78" height="84" viewBox="0 0 78 84">
        <path className="fumaca" d="M55 32c-5-5 4-8 0-13s4-8 1-13" />
        <path className="chamine" d="M51 34h8v18h-8z" />
        <path className="parede" d="M15 58 39 38l24 20v26H15z" />
        <path className="tabuas" d="M15 66h48M15 75h48" />
        <path className="telhado" d="M39 32 8 58l4 5 27-23 27 23 4-5z" />
        <path className="porta" d="M44 66h10v18H44z" />
        <path className="janela" d="M23 63h14v12H23z" />
        <path className="caixilho" d="M30 63v12M23 69h14" />
      </svg>
    </div>
  );
}
