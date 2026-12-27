import type { Settings } from './model';

export interface PlateState { tone: 'ok' | 'idle' | 'warn'; detail: string; action: boolean }

const DAY = 86_400_000;
const days = (n: number) => `${n} ${n === 1 ? 'dia' : 'dias'}`;

export function plateState(settings: Settings, vault: { status: string; file: string }, now = Date.now()): PlateState {
  if (vault.status === 'ready') return { tone: 'ok', detail: `Vault: ${vault.file}`, action: false };
  if (vault.file) return { tone: 'warn', detail: `o Vault ${vault.file} precisa de atenção`, action: true };
  const { lastBackupAt, lastChangeAt = 0, behavior } = settings;
  const since = lastBackupAt ?? lastChangeAt;
  const age = Math.floor((now - since) / DAY);
  if (lastChangeAt > (lastBackupAt ?? 0) && age >= behavior.backupReminderDays) {
    return { tone: 'warn', detail: `mudanças sem backup há ${days(age)}`, action: true };
  }
  if (!lastBackupAt) return { tone: 'idle', detail: 'nenhum backup ainda', action: false };
  return { tone: 'ok', detail: age < 1 ? 'backup hoje' : `backup há ${days(age)}`, action: false };
}
