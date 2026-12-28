import { lazy, Suspense } from 'react';
import { Boundary } from '../../components/ui/Boundary';

const Scene = lazy(() => import('./Vista'));

/** Enfeite: se não carregar, o hub segue igual. */
export const Vista = () => <Boundary onError={() => {}}><Suspense><Scene /></Suspense></Boundary>;
