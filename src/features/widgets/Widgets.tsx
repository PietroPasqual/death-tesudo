import { CloseIcon } from '../../components/ui/icons';
import { useEffect, useRef, useState } from 'react';
import { Modal, ModalHeader, InlineName } from '../../components/ui';
import { newItem, uid, type InboxItem, type Scratchpad } from '../../lib/model';
import { openUrl } from '../../lib/open';
import * as ops from '../../lib/ops';
import { urlDoubt, type UrlDoubt } from '../../lib/url-doubt';
import { UrlDoubtPrompt } from '../../components/ui/UrlDoubtPrompt';
import { hostOf, sanitizeUrl } from '../../lib/url-guard';
import { zoneCity, zoneDiff, zoneExists } from '../../lib/zones';
import { apply, setDialog, toast, useHub } from '../../state/store';
import { Markdown } from './Markdown';
import { MODES, clock, pause, reset, start, usePomodoro, type Mode } from './pomodoro';

function Notes({ focus }: { focus?: boolean }) {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const [global, setGlobal] = useState(false);
  const [preview, setPreview] = useState(false);
  const owner = global ? null : workspaceId;
  const pad = snapshot.scratchpads.find((p) => p.workspaceId === owner);
  const save = (content: string) => {
    const record: Scratchpad = { id: pad?.id ?? uid(), workspaceId: owner, content, updatedAt: Date.now() };
    apply((s) => ({ ...s, scratchpads: ops.upsert(s.scratchpads, record) }));
  };
  return (
    <section className="widget">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="mr-auto">Bloco de notas</h3>
        <button className="btn btn-quiet" aria-pressed={global} title="Usar uma nota única em todos os workspaces" onClick={() => setGlobal(!global)}>Global</button>
        <button className="btn btn-quiet" aria-pressed={preview} onClick={() => setPreview(!preview)}>Prévia</button>
        <button className="btn btn-quiet" disabled={!pad?.content} onClick={() => void navigator.clipboard?.writeText(pad!.content).then(() => toast('Nota copiada'), () => toast('Não foi possível copiar'))}>Copiar</button>
      </div>
      {preview ? <div className="field min-h-32"><Markdown source={pad?.content ?? ''} /></div> : (
        <textarea className="field min-h-32" aria-label="Bloco de notas" data-focus={focus ? '' : undefined} placeholder="Markdown: # título, - lista, **negrito**" value={pad?.content ?? ''} onChange={(e) => save(e.target.value)} />
      )}
    </section>
  );
}

function Inbox() {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const [value, setValue] = useState('');
  const [doubt, setDoubt] = useState<UrlDoubt | null>(null);
  const store = (url: string) => {
    apply((s) => ({ ...s, inboxItems: [{ id: uid(), url, title: hostOf(url), createdAt: Date.now() }, ...s.inboxItems] }));
    setValue('');
    setDoubt(null);
  };
  const groups = ops.groupsOf(snapshot, workspaceId);
  const [target, setTarget] = useState('');
  const groupId = groups.some((g) => g.id === target) ? target : groups[0]?.id;
  const drop = (id: string) => apply((s) => ({ ...s, inboxItems: s.inboxItems.filter((i) => i.id !== id) }));
  const discard = (entry: InboxItem) => {
    drop(entry.id);
    document.querySelector<HTMLElement>('dialog [aria-label="URL para a Inbox"]')?.focus();
    toast('Link descartado', { label: 'Desfazer', run: () => apply((s) => ({ ...s, inboxItems: ops.upsert(s.inboxItems, entry) })) });
  };
  const promote = (entry: InboxItem) =>
    apply((s) => {
      let next = s;
      let gid = groupId;
      if (!gid) ({ snapshot: next, id: gid } = ops.addGroup(s, workspaceId, 'Favoritos'));
      const sortOrder = Math.max(-1, ...ops.itemsOf(next, gid).map((i) => i.sortOrder)) + 1;
      return {
        ...next,
        items: [...next.items, newItem({ workspaceId, groupId: gid, title: entry.title, url: entry.url, sortOrder })],
        inboxItems: next.inboxItems.filter((i) => i.id !== entry.id),
      };
    });
  return (
    <section className="widget">
      <h3>Inbox de links</h3>
      <form className="flex gap-1" onSubmit={(e) => {
        e.preventDefault();
        const url = sanitizeUrl(value);
        if (!url) return toast('URL inválida.');
        const found = urlDoubt(url);
        if (found) return setDoubt(found);
        store(url);
      }}>
        <input className="field" aria-label="URL para a Inbox" placeholder="Cole uma URL" value={value} onChange={(e) => { setValue(e.target.value); setDoubt(null); }} />
        <button className="btn btn-primary">Guardar</button>
      </form>
      {doubt && <UrlDoubtPrompt doubt={doubt} onUse={store} onKeep={() => store(sanitizeUrl(value)!)} onFix={() => { setDoubt(null); document.querySelector<HTMLInputElement>('[aria-label="URL para a Inbox"]')?.focus(); }} />}
      {snapshot.inboxItems.length > 0 && groups.length > 1 && (
        <label className="label">Grupo de destino
          <select className="field" value={groupId} onChange={(e) => setTarget(e.target.value)}>{groups.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
        </label>
      )}
      {[...snapshot.inboxItems].sort((a, b) => b.createdAt - a.createdAt).map((entry) => (
        <div key={entry.id} className="panel flex flex-wrap items-center gap-1 p-2">
          <span className="min-w-0 flex-[1_0_calc(100%-52px)] w-0 truncate text-sm" title={entry.url}>{entry.url}</span>
          <button className="btn btn-quiet btn-icon" aria-label="Descartar" onClick={() => discard(entry)}><CloseIcon size={16} /></button>
          <button className="btn" onClick={() => promote(entry)}>Adicionar ao grupo</button>
          <button className="btn" onClick={() => { if (openUrl(entry.url)) drop(entry.id); else toast('Pop-up bloqueado.'); }}>Abrir e descartar</button>
        </div>
      ))}
    </section>
  );
}

function Pomodoro() {
  const { mode, left, running } = usePomodoro();
  return (
    <section className="widget">
      <h3>Pomodoro</h3>
      <div className="segment" role="group" aria-label="Duração">
        {(Object.keys(MODES) as Mode[]).map((m) => <button key={m} type="button" aria-pressed={mode === m} onClick={() => reset(m)}>{MODES[m][0]} {MODES[m][1]}′</button>)}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <p className="timer" role="timer">{clock(left)}</p>
        <button className="btn btn-primary ml-auto" disabled={!left} onClick={running ? pause : start}>{running ? 'Pausar' : 'Iniciar'}</button>
        <button className="btn btn-quiet" onClick={() => reset()}>Zerar</button>
      </div>
      <div className="gauge" aria-hidden="true"><span style={{ transform: `scaleX(${1 - left / (MODES[mode][1] * 60)})` }} /></div>
    </section>
  );
}

function Clocks() {
  const zones = useHub((s) => s.snapshot!.settings.timezones);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const set = (timezones: string[]) => apply((s) => ({ ...s, settings: { ...s.settings, timezones } }));
  return (
    <section className="widget">
      <h3>Fusos</h3>
      {zones.filter(zoneExists).map((z) => (
        <div key={z} className="zone">
          <span className="mr-auto min-w-0">{zoneCity(z)} <span className="muted">{zoneDiff(z, now)}</span></span>
          <span className="zone-time">{now.toLocaleTimeString('pt-BR', { timeZone: z, hour: '2-digit', minute: '2-digit' })}</span>
          <button className="btn btn-quiet btn-icon" aria-label={`Remover ${z}`} onClick={() => set(zones.filter((x) => x !== z))}><CloseIcon size={16} /></button>
        </div>
      ))}
      <select className="field" aria-label="Adicionar fuso" value="" onChange={(e) => e.target.value && !zones.includes(e.target.value) && set([...zones, e.target.value])}>
        <option value="">Adicionar fuso</option>
        {Intl.supportedValuesOf('timeZone').map((z) => <option key={z}>{z}</option>)}
      </select>
    </section>
  );
}

function Checklist() {
  const list = useHub((s) => s.snapshot!.settings.checklist);
  const [adding, setAdding] = useState(0);
  const section = useRef<HTMLElement>(null);
  const set = (checklist: typeof list) => apply((s) => ({ ...s, settings: { ...s.settings, checklist } }));
  return (
    <section ref={section} className="widget">
      <h3>Checklist</h3>
      {list.map((c, at) => (
        <div key={c.id} className="flex items-center gap-2">
          <label className="mr-auto flex min-h-11 items-center gap-2 text-sm">
            <input type="checkbox" checked={c.done} onChange={() => set(list.map((x) => (x.id === c.id ? { ...x, done: !x.done } : x)))} />
            <span className={c.done ? 'muted line-through' : ''}>{c.text}</span>
          </label>
          <button className="btn btn-quiet btn-icon" aria-label={`Remover ${c.text}`} onClick={() => {
            set(list.filter((x) => x.id !== c.id));
            section.current?.querySelector<HTMLElement>('form input')?.focus();
            toast(`"${c.text}" removido`, { label: 'Desfazer', run: () => apply((s) => ({ ...s, settings: { ...s.settings, checklist: s.settings.checklist.toSpliced(at, 0, c) } })) });
          }}><CloseIcon size={16} /></button>
        </div>
      ))}
      <InlineName key={adding} label="Novo item do checklist" submit="Adicionar" focus={adding > 0} onSave={(text) => { set([...list, { id: uid(), text, done: false }]); setAdding(adding + 1); }} />
    </section>
  );
}

/** Em telas largas, o que se consulta o dia todo fica à vista, abaixo das gavetas. */
export function Desk() {
  return (
    <aside className="mesa" aria-label="Notas e checklist">
      <Notes />
      <Checklist />
    </aside>
  );
}

export default function Widgets({ focus }: { focus?: 'notes' }) {
  const close = () => setDialog(null);
  return (
    <Modal title="Widgets" className="drawer" onClose={close}>
      <ModalHeader title="Widgets" onClose={close} />
      <div className="stack">
        <Inbox />
        <Notes focus={focus === 'notes'} />
        <Checklist />
        <Pomodoro />
        <Clocks />
      </div>
    </Modal>
  );
}
