import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource/be-vietnam-pro/800.css';
import './styles/index.css';
import './i18n';
import { App } from './app/app';
import { createRepositories } from './app/repositories';
import { recoverStaleChunk } from './lib/stale-chunk';

window.addEventListener('vite:preloadError', recoverStaleChunk);

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');
const repositories = await createRepositories();
createRoot(root).render(
  <StrictMode>
    <App repositories={repositories} />
  </StrictMode>,
);
