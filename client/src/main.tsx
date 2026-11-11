import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { unlockAudio } from './lib/sounds';
import './index.css';
import './lib/socket'; // ouvre la connexion dès le chargement

// Les navigateurs mobiles exigent un geste avant de jouer du son.
window.addEventListener('pointerdown', unlockAudio, { once: true });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
