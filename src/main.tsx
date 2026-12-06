import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { StoresProvider } from './store/StoresProvider';
import { createUiStore } from './store/ui';
import { createBrowserStore } from './store/workspace';
import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/app.css';
import { App } from './ui/App';

const stores = { workspace: createBrowserStore(), ui: createUiStore() };

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoresProvider stores={stores}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StoresProvider>
  </StrictMode>,
);
