import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { Landing } from './Landing';
import { isVaultPath } from './lib/routes';

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

createRoot(root).render(<StrictMode>{isVaultPath(window.location.pathname) ? <App /> : <Landing />}</StrictMode>);
