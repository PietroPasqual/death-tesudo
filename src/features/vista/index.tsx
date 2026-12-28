import { lazy, Suspense } from 'react';
import { Boundary } from '../../components/ui/Boundary';
import type { View } from '../../lib/model';

const Scene = lazy(() => import('./Vista'));

/** Enfeite: se não carregar, o hub segue igual. */
export const Vista = ({ view }: { view: View }) => <Boundary onError={() => {}}><Suspense><Scene view={view} /></Suspense></Boundary>;
