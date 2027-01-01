import { App } from './App';
import { loadEnemyArt } from './enemies/sprites/enemyArt';
import { loadHeroArt } from './player/sprites/heroArt';
import { ErrorLog } from './services/ErrorLog';
import './ui/styles.css';

// Primeiro de tudo, para também registrar erros da abertura.
const errors = new ErrorLog(window);

// O iPhone ignora parte do CSS que bloqueia zoom e toque longo; aqui fechamos essas brechas.
for (const type of ['gesturestart', 'dblclick', 'contextmenu']) {
  document.addEventListener(type, (event) => event.preventDefault());
}
document.addEventListener(
  'touchmove',
  (event) => {
    if (!(event.target instanceof Element && event.target.closest('.debug-body'))) event.preventDefault();
  },
  { passive: false },
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error: unknown) => errors.record(error));
}

await Promise.all([loadEnemyArt(), loadHeroArt()]);
new App(
  document.querySelector<HTMLElement>('#game')!,
  document.querySelector<HTMLElement>('#ui')!,
  new URLSearchParams(window.location.search),
  errors,
);
