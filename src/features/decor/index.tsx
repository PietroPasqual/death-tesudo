import { lazy, Suspense } from 'react';
import type { Niche as NicheData, Piece } from '../../lib/model';

// Só baixa para quem usa enfeites.
const Stickers = lazy(() => import('./Decor').then((m) => ({ default: m.Stickers })));
const Shelf = lazy(() => import('./Decor').then((m) => ({ default: m.Niche })));

export const DrawerStickers = ({ place, pieces }: { place: string; pieces?: Piece[] }) =>
  pieces?.length ? <Suspense fallback={<span className="stickers" />}><Stickers place={place} pieces={pieces} /></Suspense> : null;

export const Niche = ({ niche, at }: { niche?: NicheData; at: NicheData['at'] }) =>
  niche?.at === at ? <Suspense fallback={<div className="niche" />}><Shelf pieces={niche.pieces} /></Suspense> : null;
