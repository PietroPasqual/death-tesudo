import type { CSSProperties, ReactNode } from 'react';
import { toast } from '../../state/store';

export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <label className="label">{label}
      <select className="field" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}

/** Poucas opções curtas, todas à vista. */
export function Segment<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className="part"><span aria-hidden="true">{label}</span>
      <div className="segment" role="group" aria-label={label}>
        {options.map(([v, text]) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{text}</button>)}
      </div>
    </div>
  );
}

/** Fileira de cores prontas, com uma livre no fim. `shape` dá às cores a forma do que elas pintam. */
export function Colors({ label, shape, value, options, fallback, onChange }: { label: string; shape?: 'frente' | 'botao' | 'papel' | 'guia'; value: string; options: readonly (readonly [string, string])[]; fallback: string; onChange: (color: string) => void }) {
  const own = !!value && !options.some(([color]) => color === value);
  return (
    <div className="dots" data-shape={shape} data-count={options.length + 1} role="group" aria-label={label}>
      {options.map(([color, name]) => (
        <button key={name} type="button" className="dot" style={{ '--dot': color || fallback } as CSSProperties} aria-label={name} title={name} aria-pressed={value === color} onClick={() => onChange(color)} />
      ))}
      <label className="dot dot-own" data-on={own} title="Escolher outra cor" style={own ? ({ '--dot': value } as CSSProperties) : undefined}>
        <input type="color" aria-label={`${label}: outra cor`} value={value || (fallback.startsWith('#') ? fallback : '#2b3637')} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}

/** Uma cor livre ao lado de opções prontas. */
export const OwnColor = ({ label, value, fallback, onChange }: { label: string; value: string; fallback: string; onChange: (color: string) => void }) => (
  <label className="own-color">
    <span className="dot dot-own" data-on={!!value} style={value ? ({ '--dot': value } as CSSProperties) : undefined}><input type="color" value={value || fallback} onChange={(e) => onChange(e.target.value)} /></span>
    {label}
  </label>
);

/** Fileira de peças desenhadas: cada opção se mostra com o próprio atributo (`data-metal`, `data-handle`...). */
export function Pieces<T extends string>({ label, attr, value, options, className = 'five', onPick, children }: { label: string; attr: string; value: T; options: readonly (readonly [T, string])[]; className?: string; onPick: (v: T) => void; children: (id: T) => ReactNode }) {
  return (
    <div className={`options ${className}`} role="group" aria-label={label}>
      {options.map(([id, name]) => (
        <button key={id} type="button" className="option" aria-pressed={value === id} onClick={() => onPick(id)} {...{ [`data-${attr}`]: id || undefined }}>
          <span className="option-art" aria-hidden="true">{children(id)}</span>{name}
        </button>
      ))}
    </div>
  );
}

export function Photo({ children, onPick }: { children: ReactNode; onPick: (file: File) => Promise<void> }) {
  return (
    <label className="btn file">{children}
      <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => {
        const file = e.target.files?.[0];
        e.target.value = '';
        if (file) onPick(file).catch(() => toast('Não foi possível ler essa imagem.'));
      }} />
    </label>
  );
}
