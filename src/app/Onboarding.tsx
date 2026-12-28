import { useState } from 'react';
import { DrawerLabel } from '../components/ui/DrawerLabel';
import { TileIcon } from '../features/theming/TileIcon';
import { Cabana } from '../features/vista/Cabana';
import { useNow } from '../lib/clock';
import { skyAt } from '../lib/sky';
import { buildSnapshot, TEMPLATES } from '../lib/templates';
import { createHub, setDialog, toast } from '../state/store';
import './entrada.css';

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
              {Object.entries(TEMPLATES).map(([id, t]) => {
                const open = chosen.includes(id);
                return (
                  <div key={id} className="gaveta" data-open={open}>
                    <label className="front pull">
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
          <ul>{RULES.map(([rule, why]) => <li key={rule}><strong>{rule}</strong><span>{why}</span></li>)}</ul>
        </div>
      </section>
    </main>
  );
}
