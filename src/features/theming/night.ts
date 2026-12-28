import { useEffect, useState } from 'react';
import type { Night, Settings, Theme } from '../../lib/model';
import { isNight } from '../../lib/night';
import { useHub } from '../../state/store';

const system = matchMedia('(prefers-color-scheme: dark)');

export const dayTheme = (settings: Settings, night: boolean): Theme => (night && settings.night ? settings.night.theme : settings.globalTheme);

export const isNightNow = (night?: Night) => !!night && isNight(night, new Date().toTimeString().slice(0, 5), system.matches);

/** Diz se vale o visual da noite, acompanhando o relógio e o sistema com o hub aberto. */
export function useNight(night?: Night): boolean {
  const forced = useHub((s) => s.night);
  const [, tick] = useState(0);
  const enabled = !!night;
  useEffect(() => {
    if (!enabled) return;
    const update = () => tick((n) => n + 1);
    const timer = setInterval(update, 30_000);
    system.addEventListener('change', update);
    return () => { clearInterval(timer); system.removeEventListener('change', update); };
  }, [enabled]);
  return enabled && (forced ?? isNightNow(night));
}
