import type { Night } from './model';

/** A faixa pode virar a meia-noite (18:00 a 07:00). Horas iguais: noite o dia todo. */
export function isNight(night: Pick<Night, 'when' | 'from' | 'to'>, now: string, dark: boolean): boolean {
  if (night.when === 'system') return dark;
  return night.from < night.to ? now >= night.from && now < night.to : now >= night.from || now < night.to;
}
