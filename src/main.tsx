import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { resolveDefaultCosmeticThemeId } from './data/cosmetics';
import { applyCosmeticThemeById } from './lib/cosmeticTheme';
import 'react-vant/es/styles/base.css';
import './index.css';

// Pre-paint default so there's no flash before the profile store hydrates and
// <CosmeticThemeSync/> applies the player's actual theme.
applyCosmeticThemeById(resolveDefaultCosmeticThemeId());

export function mountApp() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
