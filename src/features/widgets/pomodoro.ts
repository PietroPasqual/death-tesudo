import { create } from 'zustand';
import { toast } from '../../state/store';

export const MODES = { focus: ['Foco', 25], short: ['Pausa', 5], long: ['Pausa longa', 15] } as const;
export type Mode = keyof typeof MODES;

export const usePomodoro = create<{ mode: Mode; left: number; running: boolean }>(() => ({ mode: 'focus', left: 25 * 60, running: false }));

const TITLE = 'Kabin';
let interval: ReturnType<typeof setInterval> | undefined;
export const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function stop() {
  clearInterval(interval);
  interval = undefined;
}

export function start(): void {
  stop();
  const end = Date.now() + usePomodoro.getState().left * 1000;
  usePomodoro.setState({ running: true });
  const tick = () => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    const { mode } = usePomodoro.getState();
    usePomodoro.setState({ left });
    document.title = `${clock(left)} · ${MODES[mode][0]} — ${TITLE}`;
    if (!left) {
      stop();
      usePomodoro.setState({ running: false });
      document.title = `✓ ${MODES[mode][0]} concluído — ${TITLE}`;
      toast(`${MODES[mode][0]} concluído.`, undefined, 60_000);
    }
  };
  tick();
  interval = setInterval(tick, 500);
}

export function pause(): void {
  stop();
  usePomodoro.setState({ running: false });
  document.title = TITLE;
}

export function reset(mode: Mode = usePomodoro.getState().mode): void {
  pause();
  usePomodoro.setState({ mode, left: MODES[mode][1] * 60 });
}
