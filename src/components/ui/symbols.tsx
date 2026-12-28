import type { ReactNode } from 'react';
import type { SymbolId } from '../../lib/model';

/** Símbolos das gavetas, no mesmo traço dos ícones da Kabin: contorno reto e uma peça cheia. */
const DRAWINGS: Record<SymbolId, [string, string, ReactNode]> = {
  casa: ['Casa', 'M5 11v9h14v-9', <path d="M12 2 1.5 11.5h21zM10 14h4v7h-4z" />],
  trabalho: ['Trabalho', 'M3 8h18v12H3zM8.5 8V4h7v4', <path d="M3 12h18v3H3z" />],
  estudo: ['Estudo', 'M12 6v15M3 4h6l3 2 3-2h6v15h-6l-3 2-3-2H3z', <path d="M3 4h6l3 2v15l-3-2H3z" />],
  codigo: ['Código', 'M7.5 6 2 12l5.5 6M16.5 6l5.5 6-5.5 6', <path d="M13 3h2.5L11 21H8.5z" />],
  musica: ['Música', 'M9 18V5l11-2v13', <path d="M9 3.8 20 2v4L9 7.8zM9 18a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0zM21 16a3.5 3 0 1 1-7 0 3.5 3 0 0 1 7 0z" />],
  jogo: ['Jogos', 'M6 7h12l4 11-3 2-4-4H9l-4 4-3-2z', <path d="M8 9.5h2v5H8zM6.5 11h5v2h-5zM15 10h3v3h-3z" />],
  compras: ['Compras', 'M4 8h16l1 13H3zM8 11V6a4 4 0 0 1 8 0v5', <path d="M3.6 14h16.8l.6 7H3z" />],
  viagem: ['Viagem', 'M12 21S5 14 5 9a7 7 0 0 1 14 0c0 5-7 12-7 12z', <path d="M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0z" />],
  dinheiro: ['Dinheiro', 'M2.5 6h19v12h-19z', <path d="M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM5 8.5h2v2H5zM17 13.5h2v2h-2z" />],
  cafe: ['Café', 'M4 9h13v7a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4zM17 11h4v5h-4', <path d="M4 9h13v5H4zM8 2h2v4H8zM12 2h2v4h-2z" />],
  camera: ['Fotos', 'M2.5 7h19v13h-19z', <path d="M8 3h8l1.5 4h-11zM16 13.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0z" />],
  planta: ['Planta', 'M12 15V9M7 15h10l-1.5 6h-7z', <path d="M12 11C6 11 4 8 4 3c5 0 8 2 8 8zM12 9c0-4 2.5-6 8-6 0 4-3 6-8 6z" />],
  coracao: ['Coração', 'M12 20 3.5 11.5a5 5 0 0 1 8.5-6 5 5 0 0 1 8.5 6z', <path d="M12 20 3.5 11.5a5 5 0 0 1 8.5-6z" />],
};

export const symbolName = (id: SymbolId) => DRAWINGS[id][0];

export function Symbol({ id, size }: { id: SymbolId; size: number }) {
  const [, outline, solid] = DRAWINGS[id];
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true" className="symbol">
      <path d={outline} />
      <g fill="currentColor" stroke="none">{solid}</g>
    </svg>
  );
}
