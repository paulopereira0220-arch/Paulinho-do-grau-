// Abre o jogo já compilado em um navegador com tamanho de celular e joga com toques simulados.
// Uso: npm run build && npm run test:phone
// Precisa do Playwright, que já vem no ambiente do Claude Code na nuvem (não é dependência do jogo).
import { createServer } from 'node:http';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');
const SHOTS = 'test-results';
const BASE = '/Paulinho-do-grau-/'; // mesma pasta do GitHub Pages
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

mkdirSync(SHOTS, { recursive: true });
const server = createServer((request, response) => {
  const path = new URL(request.url, 'http://x').pathname;
  try {
    if (!path.startsWith(BASE)) throw new Error('fora da pasta');
    const file = path.slice(BASE.length) || 'index.html';
    const body = readFileSync(join('dist', file));
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, resolve));
const url = `http://localhost:${server.address().port}${BASE}`;

const browser = await chromium.launch();
const problems = [];
let failures = 0;

function check(name, ok, detail = '') {
  console.log(`${ok ? 'ok   ' : 'FALHA'} ${name}${detail ? ` (${detail})` : ''}`);
  if (!ok) failures++;
}

async function openPhone(width, height, extra = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    ...extra,
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on(
    'console',
    (message) =>
      message.type() === 'error' &&
      !message.text().includes('ERR_INTERNET_DISCONNECTED') &&
      problems.push(message.text()),
  );
  page.on(
    'response',
    (response) => response.status() >= 400 && problems.push(`${response.status()} ${response.url()}`),
  );
  const cdp = await context.newCDPSession(page);
  const points = new Map();
  const send = (type) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...points.values()] });
  return {
    context,
    page,
    down: (id, x, y) => (points.set(id, { x, y, id }), send('touchStart')),
    move: (id, x, y) => (points.set(id, { x, y, id }), send('touchMove')),
    // O navegador espera receber só o dedo que saiu da tela.
    up: (id) => {
      const lifted = points.get(id);
      points.delete(id);
      return cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [lifted] });
    },
    wait: (ms) => page.waitForTimeout(ms),
    shot: (name) => page.screenshot({ path: `${SHOTS}/${name}.png` }),
    center: async (action) => {
      const box = await page.locator(`.touch-button[data-action=${action}]`).boundingBox();
      return [box.x + box.width / 2, box.y + box.height / 2];
    },
    /** Lê o estado do jogo pelo painel de debug. */
    stats: async () => {
      await page.waitForTimeout(200);
      const text = await page.locator('.debug-stats').textContent();
      const [fps, room, state, position] = text.split(' · ');
      const [x, y] = position.split(',').map(Number);
      return { fps: parseInt(fps), room, state, x, y };
    },
  };
}

// ---------- Título, controles e pausa ----------
async function controls() {
  const phone = await openPhone(844, 390);
  await phone.page.goto(`${url}?debug=1`);
  await phone.page.getByRole('button', { name: 'Jogar', exact: true }).waitFor();
  await phone.wait(400);
  await phone.shot('1-titulo');
  check('título mostra a versão', /Versão \d+\.\d+\.\d+/.test(await phone.page.locator('.version').textContent()));
  await phone.page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  await phone.wait(700);

  // ---------- Andar e pular ----------
  const start = await phone.stats();
  check(
    'começa parado no chão',
    start.room === 'T1' && start.state === 'idle' && start.y === 288,
    JSON.stringify(start),
  );
  await phone.shot('2-jogo');

  await phone.down(1, 120, 300);
  await phone.move(1, 165, 300);
  await phone.wait(300);
  const running = await phone.stats();
  check(
    'direcional faz correr para a direita',
    running.state === 'run' && running.x > start.x + 30,
    JSON.stringify(running),
  );

  await phone.move(1, 70, 300);
  const turning = await phone.stats();
  const back = await phone.stats();
  check('arrastar para o outro lado vira na hora', back.x < turning.x, `${turning.x} -> ${back.x}`);
  await phone.move(1, 165, 300);
  await phone.wait(300);

  const jumpAt = await phone.center('jump');
  await phone.down(2, ...jumpAt);
  await phone.wait(60);
  const airborne = await phone.stats();
  check('pula enquanto corre, com dois dedos', ['jump', 'fall'].includes(airborne.state), JSON.stringify(airborne));
  await phone.shot('3-pulo');
  await phone.up(2);
  await phone.up(1);
  await phone.wait(500);
  const beforeDash = await phone.stats();
  await phone.down(2, ...(await phone.center('dash')));
  await phone.wait(60);
  await phone.shot('9-dash');
  await phone.up(2);
  const afterDash = await phone.stats();
  check('o botão Dash avança', afterDash.x - beforeDash.x > 60, `${beforeDash.x} -> ${afterDash.x}`);
  check('soltar o dedo para o personagem', (await phone.stats()).state === 'idle');

  // ---------- Deslizar o dedo entre botões ----------
  await phone.page.getByRole('button', { name: 'Debug' }).tap();
  await phone.page.getByRole('button', { name: /todos os botões/ }).tap();
  await phone.page.getByRole('button', { name: 'Debug' }).tap();
  await phone.shot('4-todos-os-botoes');
  await phone.down(3, ...(await phone.center('attack')));
  const pressed = () =>
    phone.page.locator('.touch-button.is-down').evaluateAll((list) => list.map((b) => b.dataset.action));
  check('botão acende ao tocar', (await pressed()).join() === 'attack');
  await phone.move(3, ...(await phone.center('jump')));
  check('deslizar de um botão para outro funciona', (await pressed()).join() === 'jump');
  check('e o pulo acontece', ['jump', 'fall'].includes((await phone.stats()).state));
  await phone.up(3);

  // ---------- Pausa ----------
  await phone.down(1, 120, 300);
  await phone.move(1, 165, 300);
  await phone.wait(200);
  await phone.up(1);
  await phone.page.getByRole('button', { name: 'Pausar' }).tap();
  await phone.wait(150);
  await phone.shot('5-pausa');
  check('os botões de toque somem na pausa', await phone.page.locator('.touch-stick').isHidden());
  const paused = await phone.page.locator('.debug-stats').textContent();
  await phone.wait(400);
  check('pausa congela o jogo', paused === (await phone.page.locator('.debug-stats').textContent()));
  await phone.page.locator('.pause').getByRole('button', { name: 'Continuar' }).tap();
  check('continuar volta ao jogo', await phone.page.locator('.pause').isHidden());
}

// ---------- Atravessar a sala, save, girar e sem internet ----------
async function journey() {
  const phone = await openPhone(844, 390);
  await phone.page.goto(`${url}?debug=1`);
  await phone.page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  await phone.wait(600);
  const jumpAt = await phone.center('jump');
  await phone.down(1, 120, 300);
  await phone.move(1, 165, 300);
  let crossed = false;
  for (let i = 0; i < 110 && !crossed; i++) {
    await phone.down(2, ...jumpAt);
    await phone.wait(120);
    await phone.up(2);
    await phone.wait(130);
    crossed = (await phone.page.locator('.debug-stats').textContent()).includes('T2');
  }
  await phone.up(1);
  await phone.wait(600);
  const second = await phone.stats();
  check('dá para chegar à porta e entrar na segunda sala só com toque', second.room === 'T2', JSON.stringify(second));
  await phone.shot('6-sala-de-uma-tela');

  // ---------- Save ----------
  await phone.page.goto(url);
  await phone.page.getByRole('button', { name: 'Continuar', exact: true }).tap();
  await phone.wait(600);
  check(
    'fechar e abrir: continua na segunda sala',
    (await phone.page.locator('.toast').textContent()) === 'Sala de uma tela',
  );

  // ---------- Girar ----------
  await phone.page.setViewportSize({ width: 390, height: 844 });
  await phone.wait(300);
  check('em pé aparece o aviso para girar', await phone.page.locator('.rotate').isVisible());
  await phone.shot('7-em-pe');
  await phone.page.setViewportSize({ width: 667, height: 331 });
  await phone.wait(300);
  check('deitado o aviso some', await phone.page.locator('.rotate').isHidden());
  await phone.shot('8-celular-pequeno');

  // ---------- Sem internet ----------
  await phone.page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await phone.wait(500);
  await phone.context.setOffline(true);
  await phone.page.reload();
  check(
    'abre sem internet',
    await phone.page.getByRole('button', { name: 'Continuar', exact: true }).isVisible({ timeout: 5000 }),
  );
  await phone.context.setOffline(false);
}

// ---------- Link direto, teclado e limites ----------
async function keyboard() {
  const desk = await openPhone(1280, 720, { hasTouch: false, isMobile: false });
  await desk.page.goto(`${url}?room=T2&debug=1`);
  await desk.wait(900);
  check('?room=T2 abre direto na sala', (await desk.stats()).room === 'T2');
  check('sem tela de toque os botões ficam escondidos', await desk.page.locator('.touch-stick').isHidden());
  await desk.page.keyboard.down('ArrowRight');
  await desk.wait(3000);
  const wall = await desk.stats();
  check('a parede segura o personagem', wall.x === 39 * 16 - 7, JSON.stringify(wall));
  await desk.page.keyboard.up('ArrowRight');
  await desk.page.keyboard.press('Escape');
  check('Esc pausa', await desk.page.locator('.pause').isVisible());
  await desk.page.keyboard.press('Space');
  check('Espaço confirma no menu', await desk.page.locator('.pause').isHidden());
  await desk.page.keyboard.down('Space');
  let top = 999;
  for (let i = 0; i < 40; i++) {
    const text = await desk.page.locator('.debug-stats').textContent();
    top = Math.min(top, Number(text.split(',').at(-1)));
    await desk.wait(20);
  }
  await desk.page.keyboard.up('Space');
  check(
    'pulo dentro do Phaser sobe perto de 66 px e menos de 96',
    288 - top > 40 && 288 - top <= 67,
    `${288 - top} px`,
  );
  await desk.page.goto(`${url}?room=NAOEXISTE`);
  await desk.wait(600);
  check(
    'sala inexistente avisa e volta ao título',
    (await desk.page.locator('.toast').textContent()).includes('não existe'),
  );
}

await Promise.all([controls(), journey(), keyboard()]);
check('nenhum erro no navegador', problems.length === 0, problems.join(' | '));
await browser.close();
server.close();
console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo');
process.exit(failures ? 1 : 0);
