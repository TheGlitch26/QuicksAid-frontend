import { bootstrap } from './web/bootstrap';
import RootApp from './web/RootApp';

// Yeganə giriş nöqtəsi (index.html). Ünvana görə vətəndaş tətbiqi (/), dispetçer paneli (/dispetcer)
// və ya admin paneli (/admin) açılır — bax: web/RootApp.jsx.
bootstrap(RootApp);
