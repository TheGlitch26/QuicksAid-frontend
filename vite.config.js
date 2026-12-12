import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Bir layihə, bir deploy: index.html → src/main.jsx → web/RootApp.jsx.
// Ünvana görə: / — vətəndaş, /dispetcer — dispetçer və müdir, /admin — admin (bax: web/portal.js).
// İşçi paneli ayrıca fayl kimi yüklənir (lazy), vətəndaş saytında yüklənmir.
// Vite dev və preview serverləri /dispetcer və /admin üçün özləri index.html qaytarır; real serverdə də belə olmalıdır (README → Deploy).
export default defineConfig({
  plugins: [react()],
  server: { port: 3000, host: '0.0.0.0' },
  preview: { port: 3000, host: '0.0.0.0' },
});
