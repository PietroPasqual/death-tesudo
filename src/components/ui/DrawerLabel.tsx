import type { ReactNode } from 'react';

/** Porta-etiqueta de latão com a etiqueta de papel: a marca visual de tudo que é gaveta. */
export const DrawerLabel = ({ children }: { children: ReactNode }) => (
  <span className="label-holder"><span className="label-paper">{children}</span></span>
);
