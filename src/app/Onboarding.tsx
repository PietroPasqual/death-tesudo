import { useState } from 'react';
import { buildSnapshot, TEMPLATES } from '../lib/templates';
import { createHub, toast } from '../state/store';

export function Onboarding() {
  const [chosen, setChosen] = useState<string[]>(['dev']);
  const go = (ids: string[]) => createHub(buildSnapshot(ids)).catch((e: Error) => toast(e.message));
  return (
    <main className="mx-auto grid max-w-xl gap-4 p-6">
      <h1 className="text-2xl font-bold">Seu hub, só neste dispositivo</h1>
      <p className="muted">Sem conta e sem servidor. Comece por um modelo ou em branco; dá para mudar tudo depois.</p>
      {Object.entries(TEMPLATES).map(([id, t]) => (
        <label key={id} className="panel flex cursor-pointer items-center gap-3 p-4">
          <input type="checkbox" checked={chosen.includes(id)} onChange={() => setChosen(chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id])} />
          <span><strong className="block">{t.label}</strong><span className="muted text-sm">{t.description}</span></span>
        </label>
      ))}
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-primary" disabled={!chosen.length} onClick={() => go(chosen)}>Usar modelos</button>
        <button className="btn" onClick={() => go([])}>Começar do zero</button>
      </div>
      <p className="muted text-sm">Já tem um backup? Comece do zero e importe em Configurações → Portabilidade.</p>
    </main>
  );
}
