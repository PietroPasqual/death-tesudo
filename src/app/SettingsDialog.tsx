import { useState } from 'react';
import { Modal, ModalHeader } from '../components/ui';
import DataPanel from '../features/import-export/DataPanel';
import ThemePanel from '../features/theming/ThemePanel';
import { uid, type SearchEngine } from '../lib/model';
import * as ops from '../lib/ops';
import { sanitizeUrl } from '../lib/url-guard';
import { apply, setDialog, toast, useHub } from '../state/store';

function General() {
  const settings = useHub((s) => s.snapshot!.settings);
  const engines = useHub((s) => s.snapshot!.searchEngines);
  const [draft, setDraft] = useState({ prefix: '', name: '', template: '' });
  const set = (changes: Partial<typeof settings.behavior>) => apply((s) => ({ ...s, settings: { ...s.settings, behavior: { ...s.settings.behavior, ...changes } } }));
  const { behavior } = settings;
  const [days, setDays] = useState<string | null>(null);
  return (
    <div className="grid gap-4">
      <label className="tap flex items-center gap-2 text-sm"><input type="checkbox" checked={behavior.openInNewTab} onChange={(e) => set({ openInNewTab: e.target.checked })} /> Abrir links em nova aba</label>
      <label className="tap flex items-center gap-2 text-sm"><input type="checkbox" checked={behavior.trackFrecency} onChange={(e) => set({ trackFrecency: e.target.checked })} /> Contar usos para ordenar a busca (fica só neste dispositivo)</label>
      <label className="label">Lembrar de fazer backup após (dias)
        <input className="field" type="number" min={1} max={3650} value={days ?? behavior.backupReminderDays} onBlur={() => setDays(null)} onChange={(e) => {
          setDays(e.target.value);
          const n = Math.round(Number(e.target.value));
          if (n >= 1 && n <= 3650) set({ backupReminderDays: n });
        }} />
      </label>
      <section className="grid gap-2">
        <h3 className="font-semibold">Bangs da busca</h3>
        {engines.map((e) => (
          <div key={e.id} className="flex items-center gap-2 text-sm">
            <code>!{e.prefix}</code><span className="mr-auto min-w-0 truncate" title={e.template}>{e.name}</span>
            <button className="btn btn-icon" aria-label={`Remover !${e.prefix}`} onClick={() => apply((s) => ({ ...s, searchEngines: s.searchEngines.filter((x) => x.id !== e.id) }))}>✕</button>
          </div>
        ))}
        <form className="grid gap-1" onSubmit={(ev) => {
          ev.preventDefault();
          const prefix = draft.prefix.replace(/^!/, '').toLowerCase();
          if (!/^[a-z0-9]{1,20}$/.test(prefix) || !draft.template.includes('{q}') || !sanitizeUrl(draft.template.replace('{q}', 'x'))) {
            return toast('Use um prefixo com letras/números e uma URL http(s) com {q} no lugar do termo.');
          }
          const existing = engines.find((e) => e.prefix === prefix);
          const record: SearchEngine = { id: existing?.id ?? uid(), prefix, name: draft.name.trim() || prefix, template: draft.template.trim() };
          apply((s) => ({ ...s, searchEngines: ops.upsert(s.searchEngines, record) }));
          setDraft({ prefix: '', name: '', template: '' });
        }}>
          <input className="field" aria-label="Prefixo" placeholder="prefixo (ex.: npm)" value={draft.prefix} onChange={(e) => setDraft({ ...draft, prefix: e.target.value })} />
          <input className="field" aria-label="Nome do buscador" placeholder="Nome" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
          <input className="field" aria-label="URL do buscador" placeholder="https://site.com/search?q={q}" value={draft.template} onChange={(e) => setDraft({ ...draft, template: e.target.value })} />
          <button className="btn justify-self-start">Salvar bang</button>
        </form>
      </section>
      <p className="muted text-xs">Atalhos: Ctrl/⌘+K ou / busca · E edita · 1–9 troca de workspace.</p>
    </div>
  );
}

const TABS = { theme: ['Aparência', ThemePanel], data: ['Portabilidade & Vault', DataPanel], general: ['Geral', General] } as const;

export default function SettingsDialog({ initial = 'theme' }: { initial?: keyof typeof TABS }) {
  const [tab, setTab] = useState<keyof typeof TABS>(initial);
  const Panel = TABS[tab][1];
  const close = () => setDialog(null);
  return (
    <Modal title="Configurações" onClose={close}>
      <ModalHeader title="Configurações" onClose={close} />
      <div className="flex flex-wrap gap-1 px-4" role="tablist">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((k) => <button key={k} role="tab" aria-selected={tab === k} className="btn" onClick={() => setTab(k)}>{TABS[k][0]}</button>)}
      </div>
      <div className="p-4"><Panel /></div>
    </Modal>
  );
}
