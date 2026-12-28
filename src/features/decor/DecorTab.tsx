import { useEffect, useRef, useState } from 'react';
import { CloseIcon } from '../../components/ui/icons';
import { STICKERS, THINGS, uid, type Asset, type Group, type HubSnapshot, type Niche, type Piece, type StickerId, type ThingId, type Workspace } from '../../lib/model';
import * as ops from '../../lib/ops';
import { apply, toast } from '../../state/store';
import { toWebp } from '../grid/image';
import { Choice, Colors, Photo } from '../theming/controls';
import { Arrange, type Placed } from './Arrange';
import { StickerArt, ThingArt } from './Decor';
import { isThing, pieceName, STICKER, THING } from './drawings';

const COLORS = [['', 'Original'], ['#c8503c', 'Tomate'], ['#e0a83e', 'Mostarda'], ['#5f8f5a', 'Folha'], ['#3f7fa6', 'Azul'], ['#7a5bb5', 'Violeta'], ['#d98aa6', 'Rosa'], ['#8a5f3a', 'Madeira'], ['#f1ece0', 'Creme'], ['#2f3438', 'Grafite']] as const;

/** Cantos prontos: um começo para quem não quer arrumar peça por peça. */
const CORNERS: [string, [ThingId, number, string?][]][] = [
  ['Leitura', [['livros', 0.06], ['livros', 0.13, '#3f7fa6'], ['luminaria', 0.24], ['caneca', 0.33, '#c8503c'], ['gato', 0.88]]],
  ['Café', [['radio', 0.08], ['planta', 0.2], ['caneca', 0.78, '#c8503c'], ['caneca', 0.84, '#e0a83e'], ['retrato', 0.94]]],
  ['Jogos', [['controle', 0.07], ['trofeu', 0.17], ['robo', 0.8], ['luminaria', 0.92, '#7a5bb5']]],
  ['Plantas', [['cacto', 0.05], ['planta', 0.13], ['cacto', 0.2, '#3f7fa6'], ['planta', 0.82, '#e0a83e'], ['gato', 0.93, '#5b5f63']]],
  ['Música', [['violao', 0.06], ['radio', 0.16, '#c8503c'], ['livros', 0.84, '#7a5bb5'], ['planta', 0.94]]],
];
const MOST = { niche: 16, front: 10 };

const fresh = (kind: Piece['kind'], more: Partial<Piece> = {}): Piece => ({ id: uid(), kind, x: 0.5, y: 0.5, size: 1, angle: 0, ...more });

/** O ponto mais longe do que já está na fileira. */
const freeSpot = (pieces: Piece[]) => {
  const xs = [0, ...pieces.map((p) => p.x).sort((a, b) => a - b), 1];
  if (!pieces.length) return 0.5;
  let best = 0;
  for (let i = 1; i < xs.length - 1; i++) if (xs[i + 1]! - xs[i]! > xs[best + 1]! - xs[best]!) best = i;
  return best === 0 && xs[1]! > 0.2 ? xs[1]! / 2 : (xs[best]! + xs[best + 1]!) / 2;
};

export function DecorTab({ workspace, groups, remember }: { workspace: Workspace; groups: Group[]; remember: (what: string) => void }) {
  const [selected, setSelected] = useState('');
  const [drawer, setDrawer] = useState('');
  const [text, setText] = useState('');
  const tools = useRef<HTMLElement>(null);
  const [away, setAway] = useState(false);
  const { niche } = workspace;
  const target = groups.find((g) => g.id === drawer) ?? groups[0];
  const placed: Placed[] = [
    ...(niche?.pieces ?? []).map((piece) => ({ piece, place: 'niche', where: 'no nicho' })),
    ...groups.flatMap((g) => (g.stickers ?? []).map((piece) => ({ piece, place: g.id, where: `na gaveta ${g.name}` }))),
  ];
  const now = placed.find((p) => p.piece.id === selected);

  // O que foi escolhido precisa estar à vista, acima do painel no celular.
  useEffect(() => {
    if (!now) return;
    const frame = setTimeout(() => {
      const r = document.querySelector(`[data-piece="${selected}"]`)?.getBoundingClientRect();
      const panel = document.querySelector('dialog.studio')?.getBoundingClientRect();
      if (!r || !panel) return;
      const bottom = panel.top > 80 ? panel.top : innerHeight;
      if (r.top < 60 || r.bottom > bottom - 12) scrollBy({ top: r.top - Math.max(70, bottom / 3), behavior: 'smooth' });
    }, 60);
    return () => clearTimeout(frame);
  }, [selected]);

  // Ao pôr vários seguidos, os ajustes ficam lá em cima: uma barra embaixo leva até eles.
  useEffect(() => {
    if (!tools.current) return setAway(false);
    const watcher = new IntersectionObserver(([entry]) => setAway(!entry!.isIntersecting), { rootMargin: '-110px 0px 0px' });
    watcher.observe(tools.current);
    return () => watcher.disconnect();
  }, [selected, !now]);
  const showTools = () => { document.querySelector('dialog.studio')!.scrollTop = 0; };

  const setNiche = (s: HubSnapshot, next?: Niche) => ({ ...s, workspaces: ops.patch(s.workspaces, workspace.id, { niche: next }) });
  const setRow = (s: HubSnapshot, place: string, change: (pieces: Piece[]) => Piece[]): HubSnapshot => {
    if (place === 'niche') {
      const at = s.workspaces.find((w) => w.id === workspace.id)?.niche;
      return setNiche(s, { at: at?.at ?? 'top', pieces: change(at?.pieces ?? []) });
    }
    return { ...s, groups: s.groups.map((g) => (g.id === place ? { ...g, stickers: change(g.stickers ?? []) } : g)) };
  };
  const add = (piece: Piece, asset?: Asset) => {
    const place = isThing(piece.kind) ? 'niche' : target?.id;
    if (!place) return;
    const row = place === 'niche' ? niche?.pieces ?? [] : target!.stickers ?? [];
    const most = place === 'niche' ? MOST.niche : MOST.front;
    if (row.length >= most) return toast(place === 'niche' ? `O nicho já está cheio, com ${most} objetos.` : `Esta gaveta já tem ${most} adesivos.`);
    remember('novo' + piece.id);
    apply((s) => setRow(asset ? { ...s, assets: [...s.assets, asset] } : s, place, (pieces) => [...pieces, { ...piece, x: freeSpot(pieces) }]));
    setSelected(piece.id);
  };
  const change = (changes: Partial<Piece>, asset?: Asset) => {
    if (!now) return;
    remember(selected + Object.keys(changes).join());
    apply((s) => setRow(asset ? { ...s, assets: [...s.assets, asset] } : s, now.place, (pieces) => pieces.map((p) => (p.id === selected ? { ...p, ...changes, drawn: undefined } : p))));
  };
  const remove = (id: string) => {
    const from = placed.find((p) => p.piece.id === id);
    if (!from) return;
    remember('tirar' + id);
    apply((s) => setRow(s, from.place, (pieces) => pieces.filter((p) => p.id !== id)));
    setSelected('');
    document.querySelector<HTMLElement>('dialog.studio [role=tab][aria-selected=true]')?.focus();
  };
  const move = (id: string, to: { place: string; x: number; y: number }, start: boolean) => {
    const from = placed.find((p) => p.piece.id === id);
    if (!from) return;
    if (start) { remember(`mover${id}${Date.now()}`); setSelected(id); }
    const next = { ...from.piece, x: to.x, y: to.y, drawn: undefined };
    const full = to.place !== from.place && (groups.find((g) => g.id === to.place)?.stickers?.length ?? 0) >= MOST.front;
    apply((s) => (to.place === from.place || full
      ? setRow(s, from.place, (pieces) => pieces.map((p) => (p.id === id ? next : p)))
      : setRow(setRow(s, from.place, (pieces) => pieces.filter((p) => p.id !== id)), to.place, (pieces) => [...pieces, next])));
  };
  const front = () => now && (remember('frente' + selected), apply((s) => setRow(s, now.place, (pieces) => [...pieces.filter((p) => p.id !== selected), now.piece])));
  const image = async (file: File, max: number): Promise<Asset> => ({ id: uid(), kind: 'icon', blob: await toWebp(file, max) });

  return (
    <>
      <Arrange placed={placed} selected={selected} onSelect={(id) => { setSelected(id); showTools(); }} onMove={move} onRemove={remove} />
      {placed.length > 1 && (
        <section>
          <Choice label="Enfeite para ajustar" value={now ? selected : ''} onChange={setSelected} options={[['', 'Toque em um no móvel ou escolha aqui'], ...placed.map(({ piece, where }, i) => [piece.id, `${i + 1}. ${pieceName(piece.kind)}${piece.text ? ` “${piece.text}”` : ''} ${where}`] as const)]} />
        </section>
      )}
      {now && (
        <section ref={tools} className="piece-tools" aria-label={`Ajustar ${pieceName(now.piece.kind)}`}>
          <div className="flex items-center gap-2">
            <h3 className="flex-1">{pieceName(now.piece.kind)} {now.where}</h3>
            <button type="button" className="btn btn-quiet btn-icon" aria-label="Parar de ajustar" onClick={() => setSelected('')}><CloseIcon size={16} /></button>
          </div>
          <p className="hint">Arraste no móvel para mudar de lugar. No teclado, use as setas.</p>
          {now.piece.kind === 'fita' && <label className="label">Texto da fita<input className="field" maxLength={24} value={now.piece.text ?? ''} onChange={(e) => change({ text: e.target.value })} /></label>}
          <label className="label">Tamanho: {Math.round(now.piece.size * 100)}%<input type="range" min={0.6} max={now.place === 'niche' ? 1.3 : 2} step={0.05} value={now.piece.size} onChange={(e) => change({ size: Number(e.target.value) })} /></label>
          {now.place !== 'niche' && <label className="label">Inclinação: {now.piece.angle}°<input type="range" min={-180} max={180} step={3} value={now.piece.angle} onChange={(e) => change({ angle: Number(e.target.value) })} /></label>}
          {now.piece.kind !== 'imagem' && <Colors label="Cor do enfeite" value={now.piece.color ?? ''} fallback={isThing(now.piece.kind) ? THING[now.piece.kind].color : now.piece.kind === 'fita' ? '#1f4f8f' : STICKER[now.piece.kind as 'estrela'].color} options={COLORS} onChange={(color) => change({ color })} />}
          {now.place !== 'niche' && groups.length > 1 && <Choice label="Gaveta" value={now.place} options={groups.map((g) => [g.id, g.name])} onChange={(place) => move(selected, { place, x: now.piece.x, y: now.piece.y }, true)} />}
          <div className="flex flex-wrap gap-2">
            {now.piece.kind === 'retrato' && <Photo onPick={async (file) => { const asset = await image(file, 512); change({ assetId: asset.id }, asset); }}>{now.piece.assetId ? 'Trocar foto' : 'Pôr uma foto'}</Photo>}
            {now.place === 'niche' && <button type="button" className="btn" aria-pressed={!!now.piece.flip} onClick={() => change({ flip: !now.piece.flip })}>Virar</button>}
            <button type="button" className="btn" onClick={front}>Trazer para a frente</button>
            <button type="button" className="btn" onClick={() => remove(selected)}>Tirar</button>
          </div>
        </section>
      )}
      <section>
        <h3>Nicho do móvel</h3>
        <p className="hint">Um vão aberto para as suas coisas. A luminária acende à noite, o gato dorme tarde e a planta cresce conforme você usa a Kabin.</p>
        <Choice label={`Nicho em “${workspace.name}”`} value={niche?.at ?? 'none'} options={[['none', 'Sem nicho'], ['top', 'Em cima das gavetas'], ['bottom', 'Embaixo das gavetas']]} onChange={(at) => { remember('nicho'); setSelected(''); apply((s) => setNiche(s, at === 'none' ? undefined : { at, pieces: niche?.pieces ?? [] })); }} />
        <p className="label">Pôr no nicho</p>
        <div className="pieces" role="group" aria-label="Pôr no nicho">
          {THINGS.map((kind) => <button key={kind} type="button" className="piece-pick" aria-label={THING[kind].name} title={THING[kind].name} onClick={() => add(fresh(kind))}><ThingArt piece={{ kind }} /></button>)}
        </div>
        <p className="label">Ou comece por um canto pronto</p>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Cantos prontos">
          {CORNERS.map(([name, things]) => (
            <button key={name} type="button" className="btn" onClick={() => {
              remember('canto' + name);
              setSelected('');
              apply((s) => setNiche(s, { at: niche?.at ?? 'top', pieces: things.map(([kind, x, color]) => fresh(kind, { x, color })) }));
            }}>{name}</button>
          ))}
        </div>
        {niche && <button type="button" className="btn justify-self-start" onClick={() => {
          remember('todos-nichos');
          apply((s) => ({ ...s, workspaces: s.workspaces.map((w) => (w.id === workspace.id ? w : { ...w, niche: { ...niche, pieces: niche.pieces.map((p) => ({ ...p, id: uid(), drawn: undefined })) } })) }));
          toast('Nicho repetido em todos os workspaces');
        }}>Repetir em todos os workspaces</button>}
      </section>
      <section>
        <h3>Adesivos</h3>
        {target ? (
          <>
            <Choice label="Colar na gaveta" value={target.id} options={groups.map((g) => [g.id, g.name])} onChange={setDrawer} />
            <div className="pieces" role="group" aria-label="Colar adesivo">
              {STICKERS.filter((kind): kind is Exclude<StickerId, 'fita' | 'imagem'> => kind !== 'fita' && kind !== 'imagem').map((kind) => <button key={kind} type="button" className="piece-pick" aria-label={STICKER[kind].name} title={STICKER[kind].name} onClick={() => add(fresh(kind, { angle: Math.round(Math.random() * 8 - 4) * 3 }))}><StickerArt piece={{ kind }} /></button>)}
            </div>
            <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (text.trim()) { add(fresh('fita', { text: text.trim() })); setText(''); } }}>
              <input className="field" aria-label="Texto da fita rotuladora" placeholder="Texto da fita rotuladora" maxLength={24} value={text} onChange={(e) => setText(e.target.value)} />
              <button className="btn" disabled={!text.trim()}>Colar fita</button>
            </form>
            <div><Photo onPick={async (file) => { const asset = await image(file, 256); add(fresh('imagem', { assetId: asset.id }), asset); }}>Colar uma imagem sua</Photo></div>
          </>
        ) : <p className="hint">Crie um grupo neste workspace para ter onde colar.</p>}
      </section>
      {now && away && (
        <div className="piece-bar">
          <span className="truncate flex-1">{pieceName(now.piece.kind)} {now.where}</span>
          <button type="button" className="btn" onClick={() => { showTools(); tools.current!.querySelector<HTMLElement>('input')?.focus(); }}>Ajustar</button>
          <button type="button" className="btn" onClick={() => remove(selected)}>Tirar</button>
        </div>
      )}
    </>
  );
}
