// Tətbiq konfiqurasiyası. Web-də main.jsx bunu Vite env-dən doldurur,
// React Native-də isə app.config / expo-constants-dan doldurulacaq. core/ heç vaxt import.meta işlətmir.
const config = {
  apiMode: 'mock', // 'mock' | 'http'
  apiUrl: 'http://localhost:8080/api/v1',
  wsUrl: 'ws://localhost:8080/ws',
  mapProvider: 'leaflet', // 'leaflet' (real xəritə) | 'demo' (sxematik xəritə, internetsiz)
  // Yalnız mock rejimi üçün test köməkçiləri:
  mockFail: [], // bu metodlar xəta qaytarır, məsələn ['getCalls'] — xəta ekranlarını yoxlamaq üçün
  simulateMs: 45000, // tətbiq dispetçeri açıq olanda hər neçə ms-dən bir demo SOS gəlsin (0 → söndürülüb)
  phoneSimMs: 30000, // zəng dispetçeri açıq olanda hər neçə ms-dən bir demo zəng çalsın (0 → söndürülüb)
  crewSimMs: 15000, // demo ekipaj: yerə çatandan sonra hospitalizasiya icazəsi istəmə və daşınma addımları (0 → söndürülüb)
  demoFlowMs: 4000, // yalnız vətəndaş demosu: dispetçer/ekipaj addımlarını simulyasiya edir (0 → söndürülüb)
  crewDemoMs: 6000, // yalnız ekipaj planşeti demosu: boş ekipaja yeni çağırış göndərir və icazə istəyinə dispetçer cavab verir (0 → söndürülüb)
};

export function configure(patch = {}) {
  Object.entries(patch).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') config[key] = value;
  });
}

export const getConfig = () => config;
