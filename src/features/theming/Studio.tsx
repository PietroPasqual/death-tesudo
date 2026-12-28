import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Modal, ModalHeader, tabKeys } from '../../components/ui';
import { CloseIcon } from '../../components/ui/icons';
import { DrawerLabel } from '../../components/ui/DrawerLabel';
import { Symbol, symbolName } from '../../components/ui/symbols';
import { defaultTheme, effectiveTheme, GRADIENTS, PATTERNS, SYMBOLS, uid, WALL_COLOR, type Asset, type Group, type HubSnapshot, type Lettering, type Metal, type Settings, type Theme, type Wallpaper } from '../../lib/model';
import * as ops from '../../lib/ops';
import { apply, setDialog, toast, useHub } from '../../state/store';
import { toWebp } from '../grid/image';
import { drawerPaint, furniture, luminance, paint, PRESETS } from './apply';
import { CLOCKS, fromCode, HANDLES, LETTERINGS, VIEWS, MATERIALS, METALS, PAPERS, RECIPES, SHAPES, toLink } from './looks';
import { own, painted, PARTS, surprise, type Part } from './scenes';
import { dayTheme, isNightNow } from './night';
import { photoColors } from './photo';
import { Choice, Colors, OwnColor, Photo, Pieces, Segment } from './controls';
import { DecorTab } from '../decor/DecorTab';
import { SAMPLES, VIEW_ART } from './samples';
import './studio.css';

const TABS = { estilo: 'Estilo', cores: 'Cores', pecas: 'Peças', gavetas: 'Gavetas', enfeites: 'Enfeites', ajustes: 'Ajustes' } as const;
type Tab = keyof typeof TABS;
type Scope = 'global' | 'night' | 'workspace';

/** Miniatura do móvel com um visual. */
function Mini({ theme }: { theme: Theme }) {
  const { data, vars } = paint(theme);
  return (
    <span className="mini" aria-hidden="true" style={{ '--label': 'initial', '--label-ink': 'initial', ...vars } as CSSProperties} {...Object.fromEntries(Object.entries(data).map(([k, v]) => [`data-${k}`, v]))}>
      <span className="material"><b /><span className="handle" /></span><span className="material"><b /><span className="handle" /></span>
    </span>
  );
}
const Letter = ({ id }: { id: Lettering }) => <span className="paper-sample"><svg viewBox="0 0 30 26" height="24"><path d={SAMPLES[id]} fill="currentColor" /></svg></span>;

/** Uma peça da gaveta: fechada diz o que vale agora, aberta mostra as opções. */
const OwnPiece = ({ title, now, children }: { title: string; now?: string; children: ReactNode }) => (
  <details className="own-piece" name="peca-gaveta"><summary>{title}<span>{now ?? SAME[1]}</span></summary><div>{children}</div></details>
);

const TAB_DOTS = [['#86b3d1', 'Guia azul', 'azul'], ['#e08a6d', 'Guia coral', 'coral'], ['#a3b86c', 'Guia musgo', 'musgo'], ['#b9a0d6', 'Guia lilás', 'lilas'], ['#dd93ab', 'Guia rosa', 'rosa'], ['#d8c9a3', 'Guia areia', 'areia']] as const;
const PATTERN_NAMES = { azulejo: 'Azulejo', folhas: 'Folhas', ondas: 'Ondas', bolinhas: 'Bolinhas', listras: 'Listras', xadrez: 'Xadrez' };
const SAME = ['', 'Igual ao móvel'] as const;
const DRAWER_COLORS = RECIPES.map((r) => [r.base, r.name] as const);

export default function Studio({ groupId, code: received }: { groupId?: string; code?: string }) {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const workspace = snapshot.workspaces.find((w) => w.id === workspaceId)!;
  const { settings } = snapshot;
  const { night } = settings;
  const [tab, setTab] = useState<Tab>(groupId ? 'gavetas' : 'estilo');
  const [wanted, setScope] = useState<Scope>(workspace.themeOverride ? 'workspace' : isNightNow(night) ? 'night' : 'global');
  const scope: Scope = wanted === 'night' && !night ? 'global' : wanted;
  const [drawer, setDrawer] = useState(groupId ?? '');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(false);
  const [offer, setOffer] = useState<Theme | null>(null);
  const [past, setPast] = useState<((s: HubSnapshot) => HubSnapshot)[]>([]);
  const [scene, setScene] = useState('');
  const last = useRef({ what: '', at: 0 });
  const errorId = useId();
  const panelId = useId();

  // Com dia e noite ligados, o hub mostra o período que está sendo mexido, seja que horas forem.
  useEffect(() => { useHub.setState({ night: !night || scope === 'workspace' ? null : scope === 'night' }); }, [scope, !night]);
  useEffect(() => () => useHub.setState({ night: null }), []);
  useEffect(() => {
    if (!received) return;
    void fromCode(received).then((theme) => { setOffer(theme); if (!theme) toast('Esse link de visual não vale. Peça outro para quem mandou.'); });
  }, [received]);

  const theme = scope === 'night' && night ? night.theme : scope === 'workspace' ? effectiveTheme(dayTheme(settings, isNightNow(night)), workspace.themeOverride) : settings.globalTheme;
  const looks = settings.looks ?? [];
  const suggested = scene || `Visual ${looks.length + 1}`;
  const wall = theme.wallpaper;
  const groups = ops.groupsOf(snapshot, workspaceId);
  const group = groups.find((g) => g.id === drawer) ?? groups[0];
  const pull = group?.handle ?? theme.handle ?? 'shell';
  /** As amostras da aba Gavetas vestem a cor da própria gaveta. */
  const dressed = group && drawerPaint(group);
  const worn = { className: 'material', style: dressed?.style as CSSProperties, 'data-theme': dressed?.data['data-theme'], 'data-material': group?.material };
  const image = wall.kind === 'image' && snapshot.assets.find((a) => a.id === wall.assetId)?.blob;
  const close = () => setDialog(null);

  // O que a pessoa arrumou à mão começa protegido do sorteio; ela marca se quiser arriscar.
  const [asked, setAsked] = useState<Partial<Record<Part, boolean>>>({});
  const arranged = own([...(workspace.niche?.pieces ?? []), ...groups.flatMap((g) => g.stickers ?? [])]).length > 0;
  const can: Record<Part, boolean> = { cores: true, pecas: true, enfeites: !arranged, parede: wall.kind === 'none' || wall.kind === 'pattern', ...asked };

  /** Guarda como estava antes de mudar. Arrastar um controle (barra ou seletor de cor) conta como uma mudança só. */
  const remember = (what: string) => {
    const now = Date.now();
    const dragging = document.activeElement?.matches('input[type=range], input[type=color], .piece-tools input');
    const same = dragging && last.current.what === what && now - last.current.at < 1000;
    last.current = { what, at: now };
    if (same) return;
    const { globalTheme, night } = settings;
    const spaces = snapshot.workspaces.map(({ id, themeOverride, color, niche }) => ({ id, themeOverride, color, niche }));
    const painted = snapshot.groups.map(({ id, color, symbol, material, handle, metal, lettering, label, stickers }) => ({ id, color, symbol, material, handle, metal, lettering, label, stickers }));
    setPast((p) => [...p.slice(-49), (s) => ({
      ...s,
      settings: { ...s.settings, globalTheme, night },
      workspaces: s.workspaces.map((w) => ({ ...w, ...spaces.find((p) => p.id === w.id) })),
      groups: s.groups.map((g) => ({ ...g, ...painted.find((p) => p.id === g.id) })),
    })]);
  };
  const undo = () => {
    last.current = { what: '', at: 0 };
    setPast(past.slice(0, -1));
    setScene('');
    apply(past.at(-1)!);
  };
  const setSettings = (changes: Partial<Settings>) => apply((s) => ({ ...s, settings: { ...s.settings, ...changes } }));
  const wear = (s: HubSnapshot, next: Partial<Theme> | undefined): HubSnapshot => {
    if (scope === 'workspace') return { ...s, workspaces: ops.patch(s.workspaces, workspaceId, { themeOverride: next && { ...s.workspaces.find((w) => w.id === workspaceId)!.themeOverride, ...next } }) };
    if (scope === 'night' && s.settings.night) return { ...s, settings: { ...s.settings, night: { ...s.settings.night, theme: { ...s.settings.night.theme, ...next } } } };
    return { ...s, settings: { ...s.settings, globalTheme: { ...s.settings.globalTheme, ...next } } };
  };
  const put = (next: Partial<Theme> | undefined, asset?: Asset) => {
    remember(scope + Object.keys(next ?? {}).join());
    apply((s) => wear(asset ? { ...s, assets: [...s.assets, asset] } : s, next));
  };
  const setWall = (changes: Partial<Wallpaper>, asset?: Asset) => put({ wallpaper: { ...wall, ...changes } }, asset);
  /** Troca o visual inteiro. O tamanho do texto é de quem lê: só volta com o visual original. */
  const whole = (next: Theme, scale = theme.scale ?? 'normal'): Theme => ({ base: '', label: '', handle: 'shell', metal: 'accent', lettering: 'condensed', material: 'plain', shape: 'folder', clock: 'digital', view: 'none', ...next, scale });
  const swap = (next: Theme) => put(whole(next));
  /** Gavetas e enfeites são os mesmos de dia e de noite: o sorteio da noite não mexe neles. */
  const offered = (Object.keys(PARTS) as Part[]).filter((part) => part !== 'enfeites' || scope !== 'night');
  const free = offered.filter((part) => can[part]);
  const draw = () => {
    const { name, theme: next, colors, niche, stickers } = surprise(theme, free, groups, workspace.niche);
    const night = scope === 'night';
    const at = (id: string) => groups.findIndex((g) => g.id === id);
    remember('sorteio');
    setScene(name);
    const root = document.documentElement;
    root.removeAttribute('data-drawn');
    void root.offsetWidth;
    root.setAttribute('data-drawn', '');
    setTimeout(() => root.removeAttribute('data-drawn'), 900);
    apply((before) => {
      const s = wear(before, whole(next));
      return night ? s : {
        ...s,
        workspaces: niche ? ops.patch(s.workspaces, workspaceId, { niche }) : s.workspaces,
        groups: s.groups.map((g) => (at(g.id) < 0 ? g : { ...g, ...(colors && !painted(g.color) && { color: colors[at(g.id)] }), ...(stickers && { stickers: stickers[at(g.id)] }) })),
      };
    });
  };
  /** Volta o visual e desfaz o que o sorteio pôs nas gavetas; os enfeites de quem usa ficam. */
  const reset = (next: Theme | undefined) => {
    remember('original');
    setScene('');
    const mine = (id: string) => scope === 'global' || id === workspaceId;
    apply((before) => {
      const s = wear(before, next);
      return scope === 'night' ? s : {
        ...s,
        workspaces: s.workspaces.map((w) => { if (!mine(w.id) || !w.niche) return w; const pieces = own(w.niche.pieces); return { ...w, niche: pieces.length || !w.niche.pieces.length ? { ...w.niche, pieces } : undefined }; }),
        groups: s.groups.map((g) => (mine(g.workspaceId) ? { ...g, ...(!painted(g.color) && { color: '' }), ...(g.stickers && { stickers: own(g.stickers) }) } : g)),
      };
    });
  };
  const paintDrawer = (changes: Partial<Group>) => {
    if (!group) return;
    remember(group.id + Object.keys(changes).join());
    apply((s) => ({ ...s, groups: ops.patch(s.groups, group.id, changes) }));
  };
  const paintAll = (color: (i: number) => string) => {
    remember('todas');
    apply((s) => ({ ...s, groups: s.groups.map((g) => { const i = groups.findIndex((x) => x.id === g.id); return i < 0 ? g : { ...g, color: color(i) }; }) }));
  };
  const setNight = (when: 'never' | 'system' | 'hours') => {
    remember('noite');
    if (when === 'never') { setSettings({ night: undefined }); if (scope === 'night') setScope('global'); return; }
    const day = settings.globalTheme;
    const dark = paint(day).data.theme === 'dark';
    setSettings({ night: { from: '18:00', to: '07:00', theme: dark ? day : { ...day, preset: 'gaveta', base: '', label: '', accent: '#d0a85c' }, ...night, when } });
    if (!night) setScope('night');
  };
  const useWallpaper = async (file: File) => {
    const blob = await toWebp(file, 2560);
    const assetId = uid();
    setWall({ kind: 'image', value: '', assetId }, { id: assetId, kind: 'wallpaper', blob });
  };

  const tuned = theme.base && furniture(theme.base);
  const adjusted = tuned && tuned.vars['--s2'] !== theme.base;
  const scopes: [Scope, string][] = [
    ['global', night ? 'Todos os workspaces, de dia' : 'Todos os workspaces'],
    ...(night ? [['night', 'Todos os workspaces, de noite'] as [Scope, string]] : []),
    ['workspace', `Só “${workspace.name}”`],
  ];

  return (
    <Modal title="Personalizar" className="drawer studio" onClose={close}>
      <div className="studio-head">
        <ModalHeader title="Personalizar" onClose={close}>
          <button type="button" className="btn" disabled={!past.length} onClick={(e) => { if (past.length === 1) (e.currentTarget.nextElementSibling as HTMLElement).focus(); undo(); }}>Desfazer</button>
        </ModalHeader>
        <div className="tabs" role="tablist" aria-label="O que personalizar" onKeyDown={tabKeys}>
          {(Object.keys(TABS) as Tab[]).map((k) => <button key={k} type="button" role="tab" aria-selected={tab === k} aria-controls={panelId} tabIndex={tab === k ? 0 : -1} onClick={(e) => { setTab(k); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); e.currentTarget.closest('dialog')!.scrollTop = 0; }}>{TABS[k]}</button>)}
        </div>
      </div>
      <div className="stack" role="tabpanel" id={panelId} aria-label={TABS[tab]}>
        {offer && (
          <section>
            <h3>Mandaram um visual para você</h3>
            <div className="look"><Mini theme={offer} /><span className="hint">Usar troca o visual de {scopes.find(([id]) => id === scope)![1].toLowerCase()}. Dá para desfazer.</span></div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={() => { swap(offer); setOffer(null); }}>Usar este visual</button>
              <button type="button" className="btn" onClick={() => setOffer(null)}>Agora não</button>
            </div>
          </section>
        )}
        {tab !== 'estilo' && tab !== 'gavetas' && tab !== 'enfeites' && scope !== 'global' && <section><p className="hint">Mudando: {scopes.find(([id]) => id === scope)?.[1]}</p></section>}

        {tab === 'estilo' && (
          <>
            <section>
              <Choice label="Aplicar em" value={scope} onChange={setScope} options={scopes} />
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary" disabled={!free.length} onClick={draw}>Me surpreenda</button>
                {scope === 'workspace' && workspace.themeOverride
                  ? <button type="button" className="btn" onClick={() => { reset(undefined); setScope('global'); }}>Usar o visual geral</button>
                  : <button type="button" className="btn" onClick={() => reset(whole(defaultTheme(), 'normal'))}>Visual original</button>}
              </div>
              <p role="status" className={scene ? 'scene' : 'sr-only'}>{scene && <>Saiu <strong key={past.length}>{scene}</strong></>}</p>
              <fieldset className="draw-parts">
                <legend>O sorteio pode mudar</legend>
                {offered.map((part) => (
                  <label key={part} className="tap"><input type="checkbox" checked={can[part]} onChange={(e) => setAsked({ ...asked, [part]: e.target.checked })} /> {PARTS[part]}</label>
                ))}
              </fieldset>
              {scope === 'global' && snapshot.workspaces.length > 1 && <p className="hint">Gavetas e enfeites mudam só em “{workspace.name}”.</p>}
            </section>
            <section>
              <h3>Temas prontos</h3>
              <div className="presets" role="group" aria-label="Temas prontos">
                {PRESETS.map((p) => (
                  <button key={p.id} type="button" className="preset" aria-pressed={!theme.base && theme.preset === p.id} onClick={() => put({ preset: p.id, base: '' })}>
                    <Mini theme={{ ...theme, preset: p.id, base: '' }} />
                    {p.label}
                  </button>
                ))}
              </div>
            </section>
            <section>
              <h3>Seus visuais</h3>
              {looks.map((look) => (
                <div key={look.id} className="look">
                  <button type="button" className="look-use" onClick={() => swap(look.theme)}><Mini theme={look.theme} /><span className="truncate">{look.name}</span></button>
                  <button type="button" className="btn btn-quiet btn-icon" aria-label={`Remover o visual ${look.name}`} onClick={() => {
                    setSettings({ looks: looks.filter((l) => l.id !== look.id) });
                    document.getElementById('nome-visual')?.focus();
                    toast(`Visual “${look.name}” removido`, { label: 'Desfazer', run: () => apply((s) => ({ ...s, settings: { ...s.settings, looks: [...(s.settings.looks ?? []), look] } })) });
                  }}><CloseIcon size={16} /></button>
                </div>
              ))}
              <form className="flex gap-1" onSubmit={(e) => {
                e.preventDefault();
                setSettings({ looks: [...looks, { id: uid(), name: name.trim() || suggested, theme }] });
                setName('');
              }}>
                <input id="nome-visual" className="field" aria-label="Nome do visual" placeholder={suggested} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
                <button className="btn">Guardar o atual</button>
              </form>
              <button type="button" className="btn justify-self-start" onClick={() => {
                const link = toLink(theme);
                navigator.clipboard.writeText(link).then(
                  () => toast(wall.kind === 'image' ? 'Link copiado, sem a imagem de fundo' : 'Link copiado'),
                  () => { setCode(link); toast('Não deu para copiar. O link está no campo abaixo.'); },
                );
              }}>Copiar link deste visual</button>
              <form className="flex gap-1" onSubmit={(e) => {
                e.preventDefault();
                void fromCode(code).then((next) => {
                  setCodeError(!next);
                  if (!next) return;
                  swap(next);
                  setCode('');
                });
              }}>
                <input className="field" aria-label="Link de um visual" placeholder="Cole um link recebido" value={code} aria-invalid={codeError} aria-describedby={codeError ? errorId : undefined} onChange={(e) => { setCode(e.target.value); setCodeError(false); }} />
                <button className="btn" disabled={!code.trim()}>Usar</button>
              </form>
              {codeError && <p id={errorId} className="text-sm" role="alert">Esse link não tem um visual que valha. Copie de novo o endereço inteiro.</p>}
            </section>
            <section>
              <h3>Dia e noite</h3>
              <Choice label="Trocar o visual sozinho" value={night?.when ?? 'never'} onChange={setNight} options={[['never', 'Não trocar'], ['system', 'Junto com o modo escuro do aparelho'], ['hours', 'Por horário']]} />
              {night?.when === 'hours' && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="label">A noite começa às<input className="field" type="time" value={night.from} onChange={(e) => e.target.value && setSettings({ night: { ...night, from: e.target.value } })} /></label>
                  <label className="label">E vai até<input className="field" type="time" value={night.to} onChange={(e) => e.target.value && setSettings({ night: { ...night, to: e.target.value } })} /></label>
                </div>
              )}
              {night && <p className="hint">Escolha em “Aplicar em” se você está mexendo no visual do dia ou no da noite. Um workspace com visual próprio usa o dele o tempo todo.</p>}
            </section>
          </>
        )}

        {tab === 'cores' && (
          <>
            <section>
              <h3>Cor do móvel</h3>
              <Colors label="Cor do móvel" shape="frente" value={theme.base ?? ''} fallback="#2b3637" options={DRAWER_COLORS} onChange={(base) => put({ base })} />
              {adjusted && <p className="hint" role="status">{tuned.mode === 'dark' ? 'Escureci' : 'Ajustei'} um pouco essa cor para o texto continuar legível.</p>}
            </section>
            <section>
              <h3>Cor de destaque</h3>
              <Colors label="Cor de destaque" shape="botao" value={theme.accent} fallback="#d0a85c" options={[['#d0a85c', 'Dourado'], ...RECIPES.slice(1).map((r) => [r.accent, `Destaque ${r.name}`] as const)]} onChange={(accent) => put({ accent })} />
            </section>
            <section>
              <h3>Papel da etiqueta</h3>
              <Colors label="Papel da etiqueta" shape="papel" value={theme.label ?? ''} fallback="var(--paper)" options={[['', 'Do móvel'], ...PAPERS]} onChange={(label) => put({ label })} />
            </section>
            <section>
              <h3>Cor da guia de “{workspace.name}”</h3>
              <Colors label="Cor da guia" shape="guia" value={TAB_DOTS.find(([, , id]) => id === ops.tabColor(workspace))?.[0] ?? ops.tabColor(workspace)} fallback="#86b3d1" options={TAB_DOTS.map(([hex, name]) => [hex, name] as const)} onChange={(hex) => { remember('guia'); apply((s) => ({ ...s, workspaces: ops.patch(s.workspaces, workspaceId, { color: TAB_DOTS.find(([color]) => color === hex)?.[2] ?? hex }) })); }} />
            </section>
            <section>
              <h3>Cores de uma foto</h3>
              <p className="hint">O móvel e o destaque saem das cores da foto. Ela não sai deste aparelho.</p>
              <div className="flex flex-wrap gap-2">
                <Photo onPick={async (file) => {
                  put(await photoColors(file));
                  toast('Cores da foto aplicadas', { label: 'Pôr a foto de fundo', run: () => void useWallpaper(file).catch(() => toast('Não foi possível ler essa imagem.')) }, 9000);
                }}>Escolher foto</Photo>
                {image && <button type="button" className="btn" onClick={() => void photoColors(image).then(put, () => toast('Não foi possível ler essa imagem.'))}>Combinar com o fundo atual</button>}
              </div>
            </section>
          </>
        )}

        {tab === 'pecas' && (
          <>
            <section>
              <h3>Material do móvel</h3>
              <Pieces label="Material do móvel" attr="material" value={theme.material ?? 'plain'} options={MATERIALS} onPick={(material) => put({ material })}>{(id) => <span className="material" data-material={id} />}</Pieces>
            </section>
            <section>
              <h3>Puxadores</h3>
              <Pieces label="Formato do puxador" attr="handle" value={theme.handle ?? 'shell'} options={HANDLES} onPick={(handle) => put({ handle })}>{() => <span className="material"><span className="handle" /></span>}</Pieces>
              <Pieces label="Metal" attr="metal" value={(theme.metal ?? 'accent') as Metal} options={METALS} onPick={(metal) => put({ metal })}>{() => <span className="material"><span className="handle" data-handle={theme.handle === 'cut' ? 'knob' : theme.handle ?? 'shell'} /></span>}</Pieces>
              <OwnColor label="Outra cor de metal" value={theme.metal?.startsWith('#') ? theme.metal : ''} fallback="#d0a85c" onChange={(metal) => put({ metal })} />
            </section>
            <section>
              <h3>Letra dos títulos</h3>
              <Pieces label="Letra dos títulos" attr="letter" className="letters" value={theme.lettering ?? 'condensed'} options={LETTERINGS} onPick={(lettering) => put({ lettering })}>
                {(id) => <Letter id={id} />}
              </Pieces>
              <label className="label">Sua placa, no topo do móvel
                <input className="field" maxLength={40} placeholder="Seu nome ou uma frase curta" value={settings.plaque ?? ''} onChange={(e) => setSettings({ plaque: e.target.value })} />
              </label>
            </section>
            <section>
              <h3>Paisagem atrás das abas</h3>
              <Pieces label="Paisagem" attr="view" className="views-pick" value={theme.view ?? 'none'} options={VIEWS} onPick={(view) => put({ view })}>
                {(id) => <svg viewBox="0 0 60 30" width="60" height="30"><path d={VIEW_ART[id]} fill="currentColor" fillRule="evenodd" /></svg>}
              </Pieces>
              {(theme.view ?? 'none') !== 'none' && <p className="hint">Usa as cores do seu móvel e muda com a hora.</p>}
            </section>
            <section>
              <h3>Ícones dos apps</h3>
              <Pieces label="Formato dos ícones" attr="shape" className="" value={theme.shape ?? 'folder'} options={SHAPES} onPick={(shape) => put({ shape })}>
                {() => (
                  <svg width="30" height="30" viewBox="0 0 40 40" className="folder">
                    <path className="folder-back" d="M2 8a3 3 0 0 1 3-3h10.5a3 3 0 0 1 2.3 1.1L20.5 9H35a3 3 0 0 1 3 3v10H2z" />
                    <rect className="folder-chip" x="1" y="1" width="38" height="38" />
                    <path className="folder-front" d="M2 13h36v20a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" />
                  </svg>
                )}
              </Pieces>
              <Choice label="Cor dos ícones" value={theme.iconStyle} onChange={(iconStyle) => put({ iconStyle })} options={[['color', 'Colorido'], ['mono', 'Monocromático'], ['monogram', 'Monograma']]} />
            </section>
            <section>
              <Choice label="Relógio (aparece em telas largas)" value={theme.clock ?? 'digital'} onChange={(clock) => put({ clock })} options={CLOCKS} />
            </section>
          </>
        )}

        {tab === 'gavetas' && (group ? (
          <>
            <section>
              <h3 id={`${panelId}-gavetas`}>Gavetas de “{workspace.name}”</h3>
              <div className="drawer-picks" role="group" aria-labelledby={`${panelId}-gavetas`}>
                {groups.map((g) => {
                  const { data, style } = drawerPaint(g, theme.handle);
                  return (
                    <button key={g.id} type="button" className="drawer-pick" aria-pressed={g.id === group.id} onClick={() => setDrawer(g.id)}>
                      <span className="material" {...data} style={style as CSSProperties}><DrawerLabel symbol={g.symbol}>{g.name}</DrawerLabel><span className="handle" aria-hidden="true" /></span>
                    </button>
                  );
                })}
              </div>
              <p className="label">Cor da frente</p>
              <Colors label="Cor da gaveta" shape="frente" value={group.color ?? ''} fallback="var(--s2)" options={[['', 'A do móvel'], ...DRAWER_COLORS]} onChange={(color) => paintDrawer({ color })} />
              <p className="label">Símbolo na etiqueta</p>
              <div className="symbols" role="group" aria-label="Símbolo da gaveta">
                <button type="button" className="symbol-pick" aria-label="Sem símbolo" title="Sem símbolo" aria-pressed={!group.symbol} onClick={() => paintDrawer({ symbol: undefined })}><CloseIcon size={16} /></button>
                {SYMBOLS.map((id) => <button key={id} type="button" className="symbol-pick" aria-label={symbolName(id)} title={symbolName(id)} aria-pressed={group.symbol === id} onClick={() => paintDrawer({ symbol: id })}><Symbol id={id} size={22} /></button>)}
              </div>
            </section>
            <section>
              <h3>Peças só desta gaveta</h3>
              <OwnPiece title="Material" now={MATERIALS.find(([id]) => id === group.material)?.[1]}>
                <Pieces label="Material da gaveta" attr="material" className="six" value={group.material ?? ''} options={[SAME, ...MATERIALS]} onPick={(v) => paintDrawer({ material: v || undefined })}>{(id) => <span {...worn} data-material={id || undefined} />}</Pieces>
              </OwnPiece>
              <OwnPiece title="Puxador" now={HANDLES.find(([id]) => id === group.handle)?.[1]}>
                <Pieces label="Puxador da gaveta" attr="handle" className="six" value={group.handle ?? ''} options={[SAME, ...HANDLES]} onPick={(v) => paintDrawer({ handle: v || undefined })}>{(id) => <span {...worn} data-metal={group.metal}><span className="handle" data-handle={id || theme.handle || 'shell'} /></span>}</Pieces>
              </OwnPiece>
              <OwnPiece title="Metal" now={METALS.find(([id]) => id === group.metal)?.[1]}>
                <Pieces label="Metal da gaveta" attr="metal" className="six" value={group.metal ?? ''} options={[SAME, ...METALS]} onPick={(v) => paintDrawer({ metal: v || undefined })}>{() => <span {...worn}><span className="handle" data-handle={pull === 'cut' ? 'knob' : pull} /></span>}</Pieces>
              </OwnPiece>
              <OwnPiece title="Letra" now={LETTERINGS.find(([id]) => id === group.lettering)?.[1]}>
                <Pieces label="Letra da etiqueta" attr="letter" className="letters" value={group.lettering ?? ''} options={[SAME, ...LETTERINGS]} onPick={(v) => paintDrawer({ lettering: v || undefined })}>{(id) => <Letter id={id || theme.lettering || 'condensed'} />}</Pieces>
              </OwnPiece>
              <p className="label">Papel da etiqueta</p>
              <Colors label="Papel desta gaveta" shape="papel" value={group.label ?? ''} fallback="var(--label, var(--paper))" options={[['', 'Igual ao móvel'], ...PAPERS]} onChange={(label) => paintDrawer({ label })} />
            </section>
            <section>
              <h3>Todas de uma vez</h3>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="btn" disabled={groups.length < 2} onClick={() => {
                  remember('iguais');
                  const { color, material, handle, metal, lettering, label } = group;
                  apply((s) => ({ ...s, groups: s.groups.map((g) => (g.workspaceId === workspaceId ? { ...g, color, material, handle, metal, lettering, label } : g)) }));
                }}>Deixar todas como esta</button>
                <button type="button" className="btn" onClick={() => {
                  const dark = paint(theme).data.theme === 'dark';
                  const colors = RECIPES.filter((r) => luminance(r.base) < 0.3 === dark && r.base !== theme.base).map((r) => r.base);
                  const start = Math.floor(Math.random() * colors.length);
                  paintAll((i) => colors[(start + i) % colors.length]!);
                }}>Uma cor para cada</button>
                <button type="button" className="btn" disabled={!groups.some((g) => g.color || g.material || g.handle || g.metal || g.lettering || g.label)} onClick={() => {
                  remember('limpar');
                  apply((s) => ({ ...s, groups: s.groups.map((g) => (g.workspaceId === workspaceId ? { ...g, color: '', label: '', material: undefined, handle: undefined, metal: undefined, lettering: undefined } : g)) }));
                }}>Todas iguais ao móvel</button>
              </div>
            </section>
          </>
        ) : <section><p className="muted">Este workspace ainda não tem gavetas. Crie um grupo e volte aqui para dar cor e símbolo a ele.</p></section>)}

        {tab === 'enfeites' && <DecorTab workspace={workspace} groups={groups} remember={remember} />}

        {tab === 'ajustes' && (
          <>
            <section>
              <Segment label="Tamanho do texto" value={theme.scale ?? 'normal'} onChange={(scale) => put({ scale })} options={[['normal', 'Normal'], ['large', 'Grande'], ['larger', 'Maior']]} />
              <Segment label="Densidade" value={theme.density} onChange={(density) => put({ density })} options={[['compact', 'Compacta'], ['comfortable', 'Confortável'], ['spacious', 'Espaçosa']]} />
              <Segment label="Superfície" value={theme.surface} onChange={(surface) => put({ surface })} options={[['solid', 'Sólida'], ['soft', 'Tingida'], ['glass', 'Vidro']]} />
              <label className="label">Raio da borda: {theme.radius}px<input type="range" min={0} max={28} value={theme.radius} onChange={(e) => put({ radius: Number(e.target.value) })} /></label>
            </section>
            <section>
              <h3>Fundo da página</h3>
              <Choice label="Wallpaper" value={wall.kind} onChange={(kind) => setWall({ kind, value: kind === 'color' ? WALL_COLOR : kind === 'gradient' ? GRADIENTS[0]! : kind === 'pattern' ? PATTERNS[0] : '', ...(kind === 'pattern' && { scrim: 0.6 }) })} options={[['none', 'Nenhum'], ['color', 'Cor'], ['gradient', 'Gradiente'], ['pattern', 'Estampa'], ['image', 'Imagem']]} />
              {wall.kind === 'color' && <label className="label">Cor de fundo<input className="field" type="color" value={wall.value || WALL_COLOR} onChange={(e) => setWall({ value: e.target.value })} /></label>}
              {wall.kind === 'gradient' && (
                <div className="flex gap-2">
                  {GRADIENTS.map((g, i) => <button key={g} type="button" className="btn !w-16" style={{ background: g }} aria-label={`Gradiente ${i + 1}`} aria-pressed={wall.value === g} onClick={() => setWall({ value: g })} />)}
                </div>
              )}
              {wall.kind === 'pattern' && (
                <div className="options" role="group" aria-label="Estampa">
                  {PATTERNS.map((id) => <button key={id} type="button" className="option" aria-pressed={wall.value === id} onClick={() => setWall({ value: id })}><span className="pattern pattern-sample" data-pattern={id} aria-hidden="true" />{PATTERN_NAMES[id]}</button>)}
                </div>
              )}
              {wall.kind === 'image' && <div><Photo onPick={useWallpaper}>{image ? 'Trocar imagem' : 'Escolher imagem'}</Photo></div>}
              {wall.kind !== 'none' && (
                <>
                  {wall.kind !== 'pattern' && <label className="label">Desfoque: {wall.blur}px<input type="range" min={0} max={24} value={wall.blur} onChange={(e) => setWall({ blur: Number(e.target.value) })} /></label>}
                  <label className="label">Véu de contraste: {Math.round(wall.scrim * 100)}%<input type="range" min={0.2} max={0.9} step={0.05} value={wall.scrim} onChange={(e) => setWall({ scrim: Number(e.target.value) })} /></label>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </Modal>
  );
}
