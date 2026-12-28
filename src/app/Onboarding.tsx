import { useState } from 'react';
import { DrawerLabel } from '../components/ui/DrawerLabel';
import { TileIcon } from '../features/theming/TileIcon';
import { Vista } from '../features/vista';
import { buildSnapshot, TEMPLATES } from '../lib/templates';
import { createHub, setDialog, toast } from '../state/store';

const contents = Object.fromEntries(Object.keys(TEMPLATES).map((id) => [id, buildSnapshot([id]).items]));

export default function Onboarding() {
  const [chosen, setChosen] = useState<string[]>(['dev']);
  const go = (ids: string[]) => createHub(buildSnapshot(ids)).then(() => scrollTo(0, 0)).catch((e: Error) => toast(e.message));
  const toggle = (id: string) => setChosen(chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id]);
  return (
    <main className="welcome">
      <h1>Entre, a Kabin é sua</h1>
      <p className="muted">Um canto só seu para apps, notas e links. Escolha as gavetas para começar; tudo fica neste dispositivo, sem conta.</p>
      <div className="welcome-vista"><Vista /></div>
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
                      {contents[id]!.map((item) => <li key={item.id}><TileIcon item={item} style="color" size={26} /> {item.title}</li>)}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" disabled={!chosen.length} onClick={() => go(chosen)}>Usar modelos</button>
        <button className="btn" onClick={() => go([])}>Começar do zero</button>
        <button className="btn btn-quiet" onClick={() => void go([]).then(() => setDialog({ type: 'settings', tab: 'data' }))}>Já tenho um backup</button>
      </div>
    </main>
  );
}
