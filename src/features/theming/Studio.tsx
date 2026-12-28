import { useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Modal, ModalHeader } from '../../components/ui';

import { CloseIcon } from '../../components/ui/icons';
import { defaultTheme, effectiveTheme, GRADIENTS, uid, WALL_COLOR, type Asset, type Theme, type Wallpaper } from '../../lib/model';
import * as ops from '../../lib/ops';
import { apply, setDialog, toast, useHub } from '../../state/store';
import { toWebp } from '../grid/image';
import { furniture, paint, PRESETS } from './apply';
import { fromCode, HANDLES, LETTERINGS, METALS, PAPERS, RECIPES, surprise, toCode } from './looks';
import { SAMPLES } from './samples';

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <label className="label">{label}
      <select className="field" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}

/** Fileira de cores prontas, com uma livre no fim. */
function Colors({ label, value, options, fallback, onChange }: { label: string; value: string; options: readonly (readonly [string, string])[]; fallback: string; onChange: (color: string) => void }) {
  const own = !!value && !options.some(([color]) => color === value);
  return (
    <div className="dots" role="group" aria-label={label}>
      {options.map(([color, name]) => (
        <button key={name} type="button" className="dot" style={{ '--dot': color || fallback } as CSSProperties} aria-label={name} title={name} aria-pressed={value === color} onClick={() => onChange(color)} />
      ))}
      <label className="dot dot-own" data-on={own} title="Escolher outra cor" style={own ? ({ '--dot': value } as CSSProperties) : undefined}>
        <input type="color" aria-label={`${label}: outra cor`} value={value || fallback} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}

function Option({ on, label, onPick, children, ...data }: { on: boolean; label: string; onPick: () => void; children: ReactNode } & Record<`data-${string}`, string>) {
  return <button type="button" className="option" aria-pressed={on} onClick={onPick} {...data}><span className="option-art" aria-hidden="true">{children}</span>{label}</button>;
}

/** Miniatura do móvel com um visual. */
function Mini({ theme }: { theme: Theme }) {
  const { data, vars } = paint(theme);
  return (
    <span className="mini" aria-hidden="true" style={{ '--label': 'initial', '--label-ink': 'initial', ...vars } as CSSProperties} {...Object.fromEntries(Object.entries(data).map(([k, v]) => [`data-${k}`, v]))}>
      <i><b /><span className="handle" /></i><i><b /><span className="handle" /></i>
    </span>
  );
}

export default function Studio() {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const workspace = snapshot.workspaces.find((w) => w.id === workspaceId)!;
  const [scope, setScope] = useState<'global' | 'workspace'>(workspace.themeOverride ? 'workspace' : 'global');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState(false);
  const errorId = useId();
  const [past, setPast] = useState<{ globalTheme: Theme; workspaceId: string; themeOverride?: Partial<Theme> }[]>([]);
  const last = useRef({ what: '', at: 0 });
  const { settings } = snapshot;
  const theme = scope === 'global' ? settings.globalTheme : effectiveTheme(settings.globalTheme, workspace.themeOverride);
  const looks = settings.looks ?? [];
  const wall = theme.wallpaper;
  const close = () => setDialog(null);

  /** Guarda como estava antes de mudar. Arrastar um controle (barra ou seletor de cor) conta como uma mudança só. */
  const remember = (what: string) => {
    const now = Date.now();
    const dragging = document.activeElement?.matches('input[type=range], input[type=color]');
    const same = dragging && last.current.what === what && now - last.current.at < 1000;
    last.current = { what, at: now };
    if (!same) setPast((p) => [...p.slice(-49), { globalTheme: settings.globalTheme, workspaceId, themeOverride: workspace.themeOverride }]);
  };
  const undo = () => {
    const before = past.at(-1)!;
    last.current = { what: '', at: 0 };
    setPast(past.slice(0, -1));
    apply((s) => ({ ...s, settings: { ...s.settings, globalTheme: before.globalTheme }, workspaces: ops.patch(s.workspaces, before.workspaceId, { themeOverride: before.themeOverride }) }));
  };
  const put = (next: Partial<Theme> | undefined, asset?: Asset) => {
    remember(scope + Object.keys(next ?? {}).join());
    apply((before) => {
      const s = asset ? { ...before, assets: [...before.assets, asset] } : before;
      return scope === 'global'
        ? { ...s, settings: { ...s.settings, globalTheme: { ...s.settings.globalTheme, ...next } } }
        : { ...s, workspaces: ops.patch(s.workspaces, workspaceId, { themeOverride: next && { ...s.workspaces.find((w) => w.id === workspaceId)!.themeOverride, ...next } }) };
    });
  };
  const setWall = (changes: Partial<Wallpaper>, asset?: Asset) => put({ wallpaper: { ...wall, ...changes } }, asset);
  const setSettings = (changes: Partial<typeof settings>) => apply((s) => ({ ...s, settings: { ...s.settings, ...changes } }));
  /** Troca o visual inteiro. */
  const swap = (next: Theme) => {
    last.current.at = 0;
    put({ base: '', label: '', handle: 'shell', metal: 'accent', lettering: 'condensed', ...next });
  };

  const tuned = theme.base && furniture(theme.base);
  const adjusted = tuned && tuned.vars['--s2'] !== theme.base;

  return (
    <Modal title="Personalizar" className="drawer studio" onClose={close}>
      <ModalHeader title="Personalizar" onClose={close} />
      <div className="stack">
        <section>
          <Choice label="Aplicar em" value={scope} onChange={setScope} options={[['global', 'Todos os workspaces'], ['workspace', `Só “${workspace.name}”`]]} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => swap(surprise(theme))}>Me surpreenda</button>
            <button type="button" className="btn" disabled={!past.length} onClick={(e) => { if (past.length === 1) (e.currentTarget.previousElementSibling as HTMLElement).focus(); undo(); }}>Desfazer</button>
            {scope === 'workspace' && workspace.themeOverride
              ? <button type="button" className="btn" onClick={() => { put(undefined); setScope('global'); }}>Usar o visual geral</button>
              : <button type="button" className="btn" onClick={() => swap(defaultTheme())}>Visual original</button>}
          </div>
        </section>

        <section>
          <h3>Móvel</h3>
          <div className="presets" role="group" aria-label="Temas prontos">
            {PRESETS.map((p) => (
              <button key={p.id} type="button" className="preset" aria-pressed={!theme.base && theme.preset === p.id} onClick={() => put({ preset: p.id, base: '' })}>
                <span className="swatch" data-preset={p.id} data-theme={p.mode} aria-hidden="true"><i /><i /><i /></span>
                {p.label}
              </button>
            ))}
          </div>
          <p className="label">Ou escolha a sua cor</p>
          <Colors label="Cor do móvel" value={theme.base ?? ''} fallback="#2b3637" options={RECIPES.map((r) => [r.base, r.name] as const)} onChange={(base) => put({ base })} />
          {adjusted && <p className="muted text-sm" role="status">{tuned.mode === 'dark' ? 'Escureci' : 'Ajustei'} um pouco essa cor para o texto continuar legível.</p>}
          <p className="label">Cor de destaque</p>
          <Colors label="Cor de destaque" value={theme.accent} fallback="#d0a85c" options={[['#d0a85c', 'Dourado'], ...RECIPES.slice(1).map((r) => [r.accent, `Destaque ${r.name}`] as const)]} onChange={(accent) => put({ accent })} />
        </section>

        <section>
          <h3>Puxadores</h3>
          <div className="options" role="group" aria-label="Formato do puxador">
            {HANDLES.map(([id, label]) => <Option key={id} label={label} on={(theme.handle ?? 'shell') === id} onPick={() => put({ handle: id })} data-handle={id}><span className="handle" /></Option>)}
          </div>
          <div className="options metals" role="group" aria-label="Metal">
            {METALS.map(([id, label]) => <Option key={id} label={label} on={(theme.metal ?? 'accent') === id} onPick={() => put({ metal: id })} data-metal={id}><span className="metal" /></Option>)}
          </div>
        </section>

        <section>
          <h3>Etiquetas</h3>
          <Colors label="Papel da etiqueta" value={theme.label ?? ''} fallback="var(--paper)" options={[['', 'Do móvel'], ...PAPERS]} onChange={(label) => put({ label })} />
          <div className="options letters" role="group" aria-label="Letra dos títulos">
            {LETTERINGS.map(([id, label]) => (
              <Option key={id} label={label} on={(theme.lettering ?? 'condensed') === id} onPick={() => put({ lettering: id })}>
                <svg viewBox="0 0 30 26" height="26"><path d={SAMPLES[id]} fill="currentColor" /></svg>
              </Option>
            ))}
          </div>
          <label className="label">Sua placa, no topo do móvel
            <input className="field" maxLength={40} placeholder="Seu nome ou uma frase curta" value={settings.plaque ?? ''} onChange={(e) => setSettings({ plaque: e.target.value })} />
          </label>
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
            setSettings({ looks: [...looks, { id: uid(), name: name.trim() || `Visual ${looks.length + 1}`, theme }] });
            setName('');
          }}>
            <input id="nome-visual" className="field" aria-label="Nome do visual" placeholder={`Visual ${looks.length + 1}`} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            <button className="btn">Guardar o atual</button>
          </form>
          <button type="button" className="btn justify-self-start" onClick={() => {
            navigator.clipboard.writeText(toCode(theme)).then(
              () => toast(wall.kind === 'image' ? 'Código copiado, sem a imagem de fundo' : 'Código copiado'),
              () => { setCode(toCode(theme)); toast('Não deu para copiar. O código está no campo abaixo.'); },
            );
          }}>Copiar código deste visual</button>
          <form className="flex gap-1" onSubmit={(e) => {
            e.preventDefault();
            void fromCode(code).then((next) => {
              setCodeError(!next);
              if (!next) return;
              swap(next);
              setCode('');
            });
          }}>
            <input className="field" aria-label="Código de um visual" placeholder="Cole um código recebido" value={code} aria-invalid={codeError} aria-describedby={codeError ? errorId : undefined} onChange={(e) => { setCode(e.target.value); setCodeError(false); }} />
            <button className="btn" disabled={!code.trim()}>Usar</button>
          </form>
          {codeError && <p id={errorId} className="text-sm" role="alert">Esse código não vale. Copie de novo o texto inteiro, que começa com “gaveta1”.</p>}
        </section>

        <section>
          <details className="more">
            <summary>Mais ajustes</summary>
            <div className="grid grid-cols-2 gap-3">
              <label className="label">Raio da borda: {theme.radius}px<input type="range" min={0} max={28} value={theme.radius} onChange={(e) => put({ radius: Number(e.target.value) })} /></label>
              <Choice label="Densidade" value={theme.density} onChange={(density) => put({ density })} options={[['compact', 'Compacta'], ['comfortable', 'Confortável'], ['spacious', 'Espaçosa']]} />
              <Choice label="Superfície" value={theme.surface} onChange={(surface) => put({ surface })} options={[['solid', 'Sólida'], ['soft', 'Tingida'], ['glass', 'Vidro']]} />
              <Choice label="Ícones" value={theme.iconStyle} onChange={(iconStyle) => put({ iconStyle })} options={[['color', 'Colorido'], ['mono', 'Monocromático'], ['monogram', 'Monograma']]} />
              <Choice label="Wallpaper" value={wall.kind} onChange={(kind) => setWall({ kind, value: kind === 'color' ? WALL_COLOR : kind === 'gradient' ? GRADIENTS[0]! : '' })} options={[['none', 'Nenhum'], ['color', 'Cor'], ['gradient', 'Gradiente'], ['image', 'Imagem']]} />
              {wall.kind === 'color' && <label className="label">Cor de fundo<input className="field" type="color" value={wall.value || WALL_COLOR} onChange={(e) => setWall({ value: e.target.value })} /></label>}
              {wall.kind !== 'none' && (
                <>
                  <label className="label">Desfoque: {wall.blur}px<input type="range" min={0} max={24} value={wall.blur} onChange={(e) => setWall({ blur: Number(e.target.value) })} /></label>
                  <label className="label">Véu de contraste: {Math.round(wall.scrim * 100)}%<input type="range" min={0.2} max={0.9} step={0.05} value={wall.scrim} onChange={(e) => setWall({ scrim: Number(e.target.value) })} /></label>
                </>
              )}
            </div>
            {wall.kind === 'gradient' && (
              <div className="flex gap-2 pt-3">
                {GRADIENTS.map((g, i) => <button key={g} type="button" className="btn !w-16" style={{ background: g }} aria-label={`Gradiente ${i + 1}`} aria-pressed={wall.value === g} onClick={() => setWall({ value: g })} />)}
              </div>
            )}
            {wall.kind === 'image' && (
              <label className="label pt-3">Imagem
                <input className="field" type="file" accept="image/png,image/jpeg,image/webp" onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const blob = await toWebp(file, 2560);
                    const assetId = uid();
                    setWall({ assetId }, { id: assetId, kind: 'wallpaper', blob });
                  } catch {
                    toast('Não foi possível ler essa imagem.');
                  }
                }} />
              </label>
            )}
          </details>
        </section>
      </div>
    </Modal>
  );
}
