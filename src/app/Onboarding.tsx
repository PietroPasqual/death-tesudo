import { useState } from 'react';
import { DrawerLabel } from '../components/ui/DrawerLabel';
import { TileIcon } from '../features/theming/TileIcon';
import { Cabana } from '../features/vista/Cabana';
import { useNow } from '../lib/clock';
import { skyAt } from '../lib/sky';
import { buildSnapshot, TEMPLATES } from '../lib/templates';
import { createHub, setDialog, toast } from '../state/store';
import './entrada.css';
import { carver } from '../features/vista/gravura';

const contents = Object.fromEntries(Object.keys(TEMPLATES).map((id) => [id, buildSnapshot([id]).items]));

const HELLO = {
  amanhecer: 'O dia está nascendo e o café já está passando.',
  dia: 'A porta está destrancada e o sol entra pela janela.',
  entardecer: 'O sol está indo embora, hora de acender as luzes.',
  noite: 'A noite caiu e a luz da entrada já está acesa.',
};

const RULES = [
  ['Aqui ninguém pede seu e-mail', 'Não tem conta, senha nem cadastro. A chave é o seu navegador.'],
  ['O que é seu não sai daqui', 'Apps, notas e listas ficam neste aparelho. Faça um backup de vez em quando.'],
  ['Pode mudar tudo de lugar', 'Pinte as gavetas, troque os puxadores, cole adesivos e encha a prateleira.'],
  ['O céu lá fora é o de verdade', 'Ele segue a hora, a lua está na fase de hoje e a luz acende às 18h.'],
];

const k = carver(23);
/** Chave, baú, pincel e lua, na mesma goiva da cabana. */
const MARKS = [
  `M15 8q10-3 13 5t-5 12l1 3 14 12-1 5-6 1-3-4-4 0 0-4-4 0-6-7q-9 1-12-7T5 11q4-3 10-3zM13 14q-4 1-3 5t6 3 3-6-6-2z`,
  `M7 21Q7 9 24 9t17 12v3H7zM6 27h13v5h10v-5h13l-1 14H8zM22 25h4v5h-4z`,
  `M41 5q3 2 1 5L27 28l-6-5L36 6q3-3 5-1zM18 26l6 5q1 9-8 11-6 1-11-1 6-2 5-8 1-6 8-7z`,
  `M29 6Q12 9 13 25t20 17Q21 44 13 36T8 17 29 6z`,
];
const GLINTS = [k.cut(27, 33, 33, 38, 2.500), k.cut(12, 20, 19, 13, 2.500) + k.cut(11, 38, 17, 38, 2.500), k.cut(29, 23, 38, 11, 2.500) + k.cut(13, 37, 18, 31, 2.500), ''];
const NIGHT = k.cut(33, 12, 33, 22, 4) + k.cut(28, 17, 38, 17, 4) + k.cut(38, 26, 38, 32, 3) + k.cut(35, 29, 41, 29, 3);
/** Veios da frente de cada gaveta. */
const GRAIN = Object.keys(TEMPLATES).map(() => Array.from({ length: 13 }, (_, i) => { const x = k.between(0, 480), y = 5 + (i % 7) * 7.500; return k.cut(x, y, x + k.between(60, 190), y + k.between(-2, 2), k.between(1.400, 2.600), k.between(-3, 3)); }).join(''));

/** Tempo de a porta abrir antes de entrar. */
const DOOR = 700;

export default function Onboarding() {
  const [chosen, setChosen] = useState<string[]>(['dev']);
  const [entering, setEntering] = useState(false);
  const now = useNow();
  const sky = skyAt(now.getHours());
  const go = async (ids: string[]) => {
    if (entering) return;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setEntering(true);
      await new Promise((done) => setTimeout(done, DOOR));
    }
    await createHub(buildSnapshot(ids)).then(() => scrollTo(0, 0)).catch((e: Error) => { setEntering(false); toast(e.message); });
  };
  const toggle = (id: string) => setChosen(chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id]);
  return (
    <main className="entrada" data-sky={sky} data-entering={entering}>
      <div className="chegada">
        <Cabana sky={sky} now={now} lit={chosen} onRoom={toggle} onDoor={() => void go(chosen)} />
        <div className="mudanca">
          <h1>Entre, a Kabin é sua</h1>
          <p>{HELLO[sky]} Escolha as gavetas que vão com você: cada uma acende uma janela.</p>
          <div className="movel">
            <div className="drawers">
              {Object.entries(TEMPLATES).map(([id, t], i) => {
                const open = chosen.includes(id);
                return (
                  <div key={id} className="gaveta" data-open={open}>
                    <label className="front pull">
                      <svg className="veios" aria-hidden="true" viewBox="0 0 600 54" preserveAspectRatio="xMidYMid slice"><path d={GRAIN[i]} /></svg>
                      <DrawerLabel>{t.label}</DrawerLabel>
                      <span className="count">{t.description}</span>
                      <input type="checkbox" checked={open} aria-label={t.label} onChange={() => toggle(id)} />
                    </label>
                    <div className="tray" inert={!open}>
                      <div className="tray-clip">
                        <ul className="preview">
                          {contents[id]!.map((item) => <li key={item.id}><TileIcon item={item} style="color" size={26} /> <span>{item.title}</span></li>)}
                        </ul>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-primary" disabled={!chosen.length} onClick={() => void go(chosen)}>Entrar na Kabin</button>
            <button className="btn" onClick={() => void go([])}>Começar do zero</button>
            <button className="btn" onClick={() => void go([]).then(() => setDialog({ type: 'settings', tab: 'data' }))}>Já tenho um backup</button>
          </div>
        </div>
      </div>
      <section className="regras" aria-labelledby="regras">
        <div className="folha lista">
          <h2 id="regras">Regras da casa</h2>
          <ul>{RULES.map(([rule, why], i) => <li key={rule}><svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><path fillRule="evenodd" d={MARKS[i]} /><path className="claro" d={GLINTS[i]} />{i === 3 && <path d={NIGHT} />}</svg><strong>{rule}</strong><span>{why}</span></li>)}</ul>
        </div>
      </section>
    </main>
  );
}
