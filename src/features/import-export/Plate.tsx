import { useEffect, useState } from 'react';
import { plateState } from '../../lib/plate';
import { setDialog, useHub } from '../../state/store';
import { useVault } from '../../storage/file-vault';

export function Plate() {
  const settings = useHub((s) => s.snapshot!.settings);
  const vault = useVault();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  const state = plateState(settings, vault, Math.max(now, settings.lastBackupAt ?? 0, settings.lastChangeAt ?? 0));
  return (
    <button type="button" className="plate" data-tone={state.tone} title="Abrir backup e armazenamento" onClick={() => setDialog({ type: 'settings', tab: 'data' })}>
      <span className="plate-dot" aria-hidden="true" />
      <span className="plate-text">
        <span className="plate-saved">Salvo neste dispositivo</span>{' '}
        <span className="plate-detail">{state.detail}{state.action && <> <span className="underline">Resolver</span></>}</span>
      </span>
    </button>
  );
}
