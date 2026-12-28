import { BrushIcon, CloseIcon } from '../components/ui/icons';
import { useState } from 'react';
import { Modal, ModalHeader, tabKeys } from '../components/ui';
import DataPanel from '../features/import-export/DataPanel';
import { uid, type SearchEngine } from '../lib/model';
import * as ops from '../lib/ops';
import { sanitizeUrl } from '../lib/url-guard';
import { move } from '../state/motion';
import { apply, setDialog, toast, useHub } from '../state/store';

function General() {
  const settings = useHub((s) => s.snapshot!.settings);
  const engines = useHub((s) => s.snapshot!.searchEngines);
  const [draft, setDraft] = useState({ prefix: '', name: '', template: '' });
  const set = (changes: Partial<typeof settings.behavior>) => apply((s) => ({ ...s, settings: { ...s.settings, behavior: { ...s.settings.behavior, ...changes } } }));
  const { behavior } = settings;
  const [days, setDays] = useState<string | null>(null);
  return (
    <div className="stack">
      <section>
      <button className="btn justify-self-start" onClick={() => setDialog({ type: 'look' })}><BrushIcon size={16} /> Personalizar o visual</button>
      <label className="tap flex items-center gap-2 text-sm"><input type="checkbox" checked={behavior.openInNewTab} onChange={(e) => set({ openInNewTab: e.target.checked })} /> Abrir links em nova aba</label>
      <label className="tap flex items-center gap-2 text-sm"><input type="checkbox" checked={behavior.trackFrecency} onChange={(e) => set({ trackFrecency: e.target.checked })} /> Contar usos para ordenar a busca (fica só neste dispositivo)</label>
      <label className="tap flex items-center gap-2 text-sm"><input type="checkbox" checked={behavior.showDesk !== false} onChange={(e) => set({ showDesk: e.target.checked })} /> Mostrar notas e checklist abaixo das gavetas (só em telas largas)</label>
      <label className="label">Lembrar de fazer backup após (dias)
        <input className="field" type="number" min={1} max={3650} value={days ?? behavior.backupReminderDays} onBlur={() => setDays(null)} onChange={(e) => {
          setDays(e.target.value);
          const n = Math.round(Number(e.target.value));
          if (n >= 1 && n <= 3650) set({ backupReminderDays: n });
        }} />
      </label>
      </section>
      <section>
        <h3>Atalhos da busca na web</h3>
        <p className="muted text-sm">Digite <code>!gh termo</code> na busca para pesquisar direto no site.</p>
        {engines.map((e) => (
          <div key={e.id} className="flex items-center gap-2 text-sm">
            <code>!{e.prefix}</code><span className="mr-auto min-w-0 truncate" title={e.template}>{e.name}</span>
            <button className="btn btn-quiet btn-icon" aria-label={`Remover !${e.prefix}`} onClick={() => apply((s) => ({ ...s, searchEngines: s.searchEngines.filter((x) => x.id !== e.id) }))}><CloseIcon size={16} /></button>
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
          <button className="btn justify-self-start">Salvar atalho</button>
        </form>
      </section>
      <section>
        <h3>Teclado</h3>
        <dl className="keys">
          <dt><kbd>Ctrl</kbd> <kbd>K</kbd> ou <kbd>/</kbd></dt><dd>Buscar</dd>
          <dt><kbd>E</kbd></dt><dd>Entrar e sair da edição</dd>
          <dt><kbd>1</kbd> a <kbd>9</kbd></dt><dd>Trocar de workspace</dd>
        </dl>
      </section>
    </div>
  );
}

const TABS = { general: ['Geral', General], data: ['Portabilidade & Vault', DataPanel] } as const;

export default function SettingsDialog({ initial = 'general' }: { initial?: keyof typeof TABS }) {
  const [tab, setTab] = useState<keyof typeof TABS>(initial);
  const Panel = TABS[tab][1];
  const close = () => setDialog(null);
  return (
    <Modal title="Configurações" onClose={close}>
      <ModalHeader title="Configurações" onClose={close} />
      <div className="tabs" role="tablist" aria-label="Seções" onKeyDown={tabKeys}>
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map((k) => <button key={k} role="tab" aria-selected={tab === k} tabIndex={tab === k ? 0 : -1} onClick={() => void move('dialog', () => setTab(k))}>{TABS[k][0]}</button>)}
      </div>
      <Panel />
    </Modal>
  );
}
