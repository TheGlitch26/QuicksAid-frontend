import './styles/base.css'; // birinci yüklənir: feature CSS-ləri ortaq stilləri əvəz edə bilsin
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { configure } from '../core/config';
import { applyTheme } from './styles/applyTheme';
import { registerServiceWorker } from './pwa';

// Yeganə giriş nöqtəsinin (main.jsx) başlanğıcı: konfiqurasiya, tema, React və service worker.
export function bootstrap(App, { pwa = true } = {}) {
  // Backend ünvanı, rejim və xəritə .env faylından gəlir (bax: .env.example).
  configure({
    apiMode: import.meta.env.VITE_API_MODE,
    apiUrl: import.meta.env.VITE_API_URL,
    wsUrl: import.meta.env.VITE_WS_URL,
    mapProvider: import.meta.env.VITE_MAP_PROVIDER,
  });

  // Yalnız mock rejimində test köməkçiləri URL ilə: ?mockFail=getCalls,getProfile  ?simulate=5000 (0 → söndür)
  const params = new URLSearchParams(window.location.search);
  if (params.has('mockFail')) configure({ mockFail: params.get('mockFail').split(',') });
  if (params.has('simulate')) configure({ simulateMs: Number(params.get('simulate')) || 0 });
  if (params.has('phoneSim')) configure({ phoneSimMs: Number(params.get('phoneSim')) || 0 });
  if (params.has('crewSim')) configure({ crewSimMs: Number(params.get('crewSim')) || 0 });
  if (params.has('demoFlow')) configure({ demoFlowMs: Number(params.get('demoFlow')) || 0 });
  if (params.has('crewDemo')) configure({ crewDemoMs: Number(params.get('crewDemo')) || 0 });

  // İlk boyanmadan əvvəl saxlanmış tema, dil və şrift ölçüsünü qoyuruq ki, görünüş "tullanmasın".
  const readSaved = (key, fallback) => {
    try {
      return JSON.parse(window.localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback;
    }
  };
  applyTheme(readSaved('tty.theme', 'system'), readSaved('tty.lang', 'az'), readSaved('tty.textSize', 'normal'));

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

  if (pwa && import.meta.env.PROD) registerServiceWorker();
}
