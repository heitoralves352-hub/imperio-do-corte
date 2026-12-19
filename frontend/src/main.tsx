import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';

// Tela fixa, sem zoom. O "user-scalable=no" do index.html funciona no Android,
// mas o Safari do iPhone ignora; lá o gesto de pinça é bloqueado aqui.
// (gesturestart/gesturechange são eventos que só o Safari tem)
for (const gesto of ['gesturestart', 'gesturechange', 'gestureend']) {
  document.addEventListener(gesto, (e) => e.preventDefault());
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
