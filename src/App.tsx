/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import Game3D from './components/Game3D';
import ErrorBoundary from './components/ErrorBoundary';
import { bootStep, installDebug } from './debug';

installDebug();
bootStep('app:module');

export default function App() {
  bootStep('app:render');
  return (
    <ErrorBoundary>
      <div className="w-full h-dvh min-h-dvh bg-stone-950 overflow-hidden">
        <Game3D />
      </div>
    </ErrorBoundary>
  );
}
