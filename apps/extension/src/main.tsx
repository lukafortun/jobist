import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Popup } from './popup/Popup';
import './popup.css';

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');

createRoot(root).render(
  <StrictMode>
    <Popup />
  </StrictMode>,
);
