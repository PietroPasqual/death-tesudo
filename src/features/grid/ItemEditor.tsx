import { useState } from 'react';
import { Modal, ModalHeader } from '../../components/ui';
import { newItem, uid, type Item, type Link, type TileSize } from '../../lib/model';
import * as ops from '../../lib/ops';
import { hostOf, sanitizeUrl } from '../../lib/url-guard';
import { apply, setDialog, toast, useHub } from '../../state/store';
import { toWebp } from './image';

function LinkList({ label, addLabel, links, onChange }: { label: string; addLabel: string; links: Link[]; onChange: (l: Link[]) => void }) {
  const set = (id: string, changes: Partial<Link>) => onChange(links.map((l) => (l.id === id ? { ...l, ...changes } : l)));
  return (
    <fieldset className="grid gap-2">
      <legend className="muted mb-1 text-xs">{label}</legend>
      {links.map((l) => (
        <div key={l.id} className="link-row">
          <input className="field link-label" aria-label={`${label}: rótulo`} placeholder="Rótulo" value={l.label} onChange={(e) => set(l.id, { label: e.target.value })} />
          <input className="field" aria-label={`${label}: URL`} placeholder="URL" value={l.url} onChange={(e) => set(l.id, { url: e.target.value })} />
          <button type="button" className="btn btn-icon" aria-label="Remover linha" onClick={() => onChange(links.filter((x) => x.id !== l.id))}>✕</button>
        </div>
      ))}
      <button type="button" className="btn justify-self-start" onClick={() => onChange([...links, { id: uid(), label: '', url: '' }])}>{addLabel}</button>
    </fieldset>
  );
}

export default function ItemEditor({ id, groupId }: { id?: string; groupId?: string }) {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const existing = snapshot.items.find((i) => i.id === id);
  const workspaces = ops.sortedWorkspaces(snapshot);
  const groups = workspaces.flatMap((w) => ops.groupsOf(snapshot, w.id).map((g) => ({ ...g, label: `${w.name} › ${g.name}` })));
  const [draft, setDraft] = useState<Item>(() =>
    existing ?? newItem({ workspaceId, groupId: groupId ?? ops.groupsOf(snapshot, workspaceId)[0]?.id ?? '', title: '', url: '' }),
  );
  const [tags, setTags] = useState(draft.tags.join(', '));
  const [icon, setIcon] = useState<Blob | null | undefined>(undefined);
  const [error, setError] = useState('');
  const [leaving, setLeaving] = useState(false);
  const [initial] = useState(() => JSON.stringify([draft, tags]));
  const set = (changes: Partial<Item>) => setDraft((d) => ({ ...d, ...changes }));
  const close = () => setDialog(null);
  const dismiss = () => (icon !== undefined || JSON.stringify([draft, tags]) !== initial ? setLeaving(true) : close());

  const save = () => {
    const url = sanitizeUrl(draft.url);
    if (!url) return setError('URL inválida. Use um endereço http:// ou https://.');
    const clean = (links: Link[]) => links.filter((l) => l.label.trim() || l.url.trim()).map((l) => ({ ...l, label: l.label.trim() || hostOf(sanitizeUrl(l.url) ?? ''), url: sanitizeUrl(l.url) }));
    const subLinks = clean(draft.subLinks);
    const environments = clean(draft.environments);
    if ([...subLinks, ...environments].some((l) => !l.url)) return setError('Há uma sub-rota ou um ambiente com URL inválida.');
    apply((s) => {
      let next = s;
      let target = next.groups.find((g) => g.id === draft.groupId);
      if (!target) {
        const added = ops.addGroup(next, workspaceId, 'Favoritos');
        next = added.snapshot;
        target = next.groups.find((g) => g.id === added.id)!;
      }
      let iconAssetId = draft.iconAssetId;
      if (icon !== undefined) {
        iconAssetId = undefined;
        if (icon) {
          iconAssetId = uid();
          next = { ...next, assets: [...next.assets, { id: iconAssetId, kind: 'icon', blob: icon }] };
        }
      }
      const moved = !existing || existing.groupId !== target.id;
      const record: Item = {
        ...draft, url, iconAssetId,
        title: draft.title.trim() || hostOf(url),
        tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
        subLinks: subLinks as Link[], environments: environments as Link[],
        activeEnvId: environments.some((e) => e.id === draft.activeEnvId) ? draft.activeEnvId : undefined,
        groupId: target.id, workspaceId: target.workspaceId,
        sortOrder: moved ? Math.max(-1, ...ops.itemsOf(next, target.id).map((i) => i.sortOrder)) + 1 : draft.sortOrder,
      };
      return { ...next, items: ops.upsert(next.items, record) };
    });
    close();
  };

  return (
    <Modal title={existing ? 'Editar app' : 'Novo app'} onClose={dismiss}>
      <ModalHeader title={existing ? 'Editar app' : 'Novo app'} onClose={dismiss} />
      <form className="grid gap-3 p-4" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <label className="label">URL<input className="field" autoFocus={!existing} required value={draft.url} onChange={(e) => set({ url: e.target.value })} placeholder="github.com" /></label>
        <label className="label">Título<input className="field" value={draft.title} maxLength={200} onChange={(e) => set({ title: e.target.value })} /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="label">Grupo
            <select className="field" value={draft.groupId} onChange={(e) => set({ groupId: e.target.value })}>
              {!groups.some((g) => g.id === draft.groupId) && <option value={draft.groupId}>Favoritos (novo)</option>}
              {groups.map((g) => <option key={g.id} value={g.id}>{g.label}</option>)}
            </select>
          </label>
          <label className="label">Tamanho
            <select className="field" value={draft.size} onChange={(e) => set({ size: e.target.value as TileSize })}>
              <option value="1x1">1x1 · linha</option>
              <option value="2x1">2x1 · card</option>
              <option value="2x2">2x2 · card grande</option>
            </select>
          </label>
        </div>
        <label className="label">Nota curta<input className="field" value={draft.note} maxLength={280} onChange={(e) => set({ note: e.target.value })} /></label>
        <label className="label">Tags (separadas por vírgula)<input className="field" value={tags} onChange={(e) => setTags(e.target.value)} /></label>
        <LinkList label="Sub-rotas" addLabel="+ Sub-rota" links={draft.subLinks} onChange={(subLinks) => set({ subLinks })} />
        <LinkList label="Ambientes" addLabel="+ Ambiente" links={draft.environments} onChange={(environments) => set({ environments })} />
        <label className="label">Ícone próprio (imagem)
          <input className="field" type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={async (e) => {
            const file = e.target.files?.[0];
            if (file) await toWebp(file, 128).then(setIcon).catch(() => toast('Não foi possível ler essa imagem.'));
          }} />
        </label>
        {(draft.iconAssetId || icon) && icon !== null && <button type="button" className="btn justify-self-start" onClick={() => setIcon(null)}>Remover ícone próprio</button>}
        <label className="tap flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.isDockPinned} onChange={(e) => set({ isDockPinned: e.target.checked })} /> Fixar no Dock</label>
        {error && <p role="alert" className="text-sm font-semibold">⚠ {error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={close}>Cancelar</button>
          <button className="btn btn-primary">Salvar</button>
        </div>
        {leaving && (
          <div role="alert" ref={(el) => el?.scrollIntoView({ block: 'nearest' })} className="panel flex flex-wrap items-center justify-end gap-2 p-3 text-sm">
            <strong className="mr-auto">Há alterações não salvas.</strong>
            <button type="button" className="btn" onClick={() => setLeaving(false)}>Continuar editando</button>
            <button type="button" className="btn btn-danger" onClick={close}>Descartar</button>
          </div>
        )}
      </form>
    </Modal>
  );
}
