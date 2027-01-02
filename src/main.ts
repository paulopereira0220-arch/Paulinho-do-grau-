import { App } from './App';
import { loadDemonArt } from './enemies/bell-ringer/demonArt';
import { loadBeelzebubArt } from './enemies/beelzebub/beelzebubArt';
import { loadEnemyArt } from './enemies/sprites/enemyArt';
import { loadFiendArt } from './enemies/fiend/fiendArt';
import { loadShotArt } from './enemies/projectiles/shotArt';
import { loadHeroArt } from './player/sprites/heroArt';
import { loadLootArt } from './weapons/lootArt';
import { loadSwordArt } from './weapons/swordArt';
import { loadValeArt } from './world/vale/valeArt';
import { loadInfernoArt } from './world/inferno/infernoArt';
import { loadVomitArt } from './world/vomit/vomitArt';
import { loadWidowArt } from './enemies/widow/widowArt';
import { ErrorLog } from './services/ErrorLog';
import './ui/styles.css';
import './ui/hero/hero.css';
import './ui/rings/rings.css';

// Primeiro de tudo, para também registrar erros da abertura.
const errors = new ErrorLog(window);

// O iPhone ignora parte do CSS que bloqueia zoom e toque longo; aqui fechamos essas brechas.
for (const type of ['gesturestart', 'dblclick', 'contextmenu']) {
  document.addEventListener(type, (event) => event.preventDefault());
}
document.addEventListener(
  'touchmove',
  (event) => {
    // Só as listas compridas podem rolar.
    if (!(event.target instanceof Element && event.target.closest('.debug-body, .scrolls'))) event.preventDefault();
  },
  { passive: false },
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error: unknown) => errors.record(error));
}

await Promise.all([
  loadEnemyArt(),
  loadFiendArt(),
  loadShotArt(),
  loadHeroArt(),
  loadSwordArt(),
  loadLootArt(),
  loadValeArt(),
  loadVomitArt(),
  loadInfernoArt(),
  loadDemonArt(),
  loadWidowArt(),
  loadBeelzebubArt(),
]);
new App(
  document.querySelector<HTMLElement>('#game')!,
  document.querySelector<HTMLElement>('#ui')!,
  new URLSearchParams(window.location.search),
  errors,
);
