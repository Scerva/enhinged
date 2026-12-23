import '@fontsource-variable/archivo';
import '@fontsource-variable/inter';
import '@fontsource/ibm-plex-mono/400.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { countVisit } from './app/visits';
import './app/app.css';

countVisit();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
