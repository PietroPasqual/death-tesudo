import { effectiveTheme, GRADIENTS, uid, WALL_COLOR, type Asset, type Theme, type Wallpaper } from '../../lib/model';
import * as ops from '../../lib/ops';
import { apply, toast, useHub } from '../../state/store';
import { toWebp } from '../grid/image';
import { PRESETS } from './apply';
import { useState } from 'react';

function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <label className="label">{label}
      <select className="field" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}

export default function ThemePanel() {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const workspace = snapshot.workspaces.find((w) => w.id === workspaceId)!;
  const [scope, setScope] = useState<'global' | 'workspace'>(workspace.themeOverride ? 'workspace' : 'global');
  const theme = scope === 'global' ? snapshot.settings.globalTheme : effectiveTheme(snapshot.settings.globalTheme, workspace.themeOverride);
  const set = (changes: Partial<Theme>, asset?: Asset) =>
    apply((before) => {
      const s = asset ? { ...before, assets: [...before.assets, asset] } : before;
      return scope === 'global'
        ? { ...s, settings: { ...s.settings, globalTheme: { ...s.settings.globalTheme, ...changes } } }
        : { ...s, workspaces: ops.patch(s.workspaces, workspaceId, { themeOverride: { ...workspace.themeOverride, ...changes } }) };
    });
  const wall = theme.wallpaper;
  const setWall = (changes: Partial<Wallpaper>, asset?: Asset) => set({ wallpaper: { ...wall, ...changes } }, asset);

  return (
    <div className="stack">
      <section>
      <Choice label="Aplicar em" value={scope} onChange={setScope} options={[['global', 'Todos os workspaces'], ['workspace', `Só “${workspace.name}”`]]} />
      {workspace.themeOverride && (
        <button className="btn justify-self-start" onClick={() => { apply((s) => ({ ...s, workspaces: ops.patch(s.workspaces, workspaceId, { themeOverride: undefined }) })); setScope('global'); }}>
          Voltar “{workspace.name}” ao tema global
        </button>
      )}
      <div className="presets" role="group" aria-label="Presets">
        {PRESETS.map((p) => (
          <button key={p.id} type="button" className="preset" aria-pressed={theme.preset === p.id} onClick={() => set({ preset: p.id })}>
            <span className="swatch" data-preset={p.id} data-theme={p.mode} aria-hidden="true"><i /><i /><i /></span>
            {p.label}
          </button>
        ))}
      </div>
      </section>
      <section>
      <div className="grid grid-cols-2 gap-3">
        <label className="label">Cor de destaque<input className="field" type="color" value={theme.accent} onChange={(e) => set({ accent: e.target.value })} /></label>
        <label className="label">Raio da borda: {theme.radius}px<input type="range" min={0} max={28} value={theme.radius} onChange={(e) => set({ radius: Number(e.target.value) })} /></label>
        <Choice label="Densidade" value={theme.density} onChange={(density) => set({ density })} options={[['compact', 'Compacta'], ['comfortable', 'Confortável'], ['spacious', 'Espaçosa']]} />
        <Choice label="Superfície" value={theme.surface} onChange={(surface) => set({ surface })} options={[['solid', 'Sólida'], ['soft', 'Tingida'], ['glass', 'Vidro']]} />
        <Choice label="Ícones" value={theme.iconStyle} onChange={(iconStyle) => set({ iconStyle })} options={[['color', 'Colorido'], ['mono', 'Monocromático'], ['monogram', 'Monograma']]} />
        <Choice label="Wallpaper" value={wall.kind} onChange={(kind) => setWall({ kind, value: kind === 'color' ? WALL_COLOR : kind === 'gradient' ? GRADIENTS[0]! : '' })} options={[['none', 'Nenhum'], ['color', 'Cor'], ['gradient', 'Gradiente'], ['image', 'Imagem']]} />
      </div>
      {wall.kind === 'color' && <label className="label">Cor de fundo<input className="field" type="color" value={wall.value || WALL_COLOR} onChange={(e) => setWall({ value: e.target.value })} /></label>}
      {wall.kind === 'gradient' && (
        <div className="flex gap-2">
          {GRADIENTS.map((g, i) => <button key={g} className="btn !w-16" style={{ background: g }} aria-label={`Gradiente ${i + 1}`} aria-pressed={wall.value === g} onClick={() => setWall({ value: g })} />)}
        </div>
      )}
      {wall.kind === 'image' && (
        <label className="label">Imagem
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
      {wall.kind !== 'none' && (
        <div className="grid grid-cols-2 gap-3">
          <label className="label">Desfoque: {wall.blur}px<input type="range" min={0} max={24} value={wall.blur} onChange={(e) => setWall({ blur: Number(e.target.value) })} /></label>
          <label className="label">Véu de contraste: {Math.round(wall.scrim * 100)}%<input type="range" min={0.2} max={0.9} step={0.05} value={wall.scrim} onChange={(e) => setWall({ scrim: Number(e.target.value) })} /></label>
        </div>
      )}
      </section>
    </div>
  );
}
