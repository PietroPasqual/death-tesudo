import type { ReactNode } from 'react';
import type { SymbolId } from '../../lib/model';
import { Symbol } from './symbols';

/** Porta-etiqueta de latão com a etiqueta de papel: a marca visual de tudo que é gaveta. */
export const DrawerLabel = ({ symbol, children }: { symbol?: SymbolId; children: ReactNode }) => (
  <span className="label-holder"><span className="label-paper">{symbol && <Symbol id={symbol} size={16} />}{children}</span></span>
);
