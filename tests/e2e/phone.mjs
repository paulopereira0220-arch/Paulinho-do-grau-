// Abre o jogo já compilado em um navegador com tamanho de celular e joga com toques simulados.
// Uso: npm run build && npm run test:phone
// Para rodar só uma parte: npm run test:phone -- fight (ou controls, journey, keyboard, arenas)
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

async function openPhone(width, height, { full = false, ...extra } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    ...extra,
  });
  const page = await context.newPage();
  // Sem placa de vídeo, a resolução dobrada deixaria o teste lento. `full` abre o jogo como no celular.
  if (!full) {
    const open = page.goto.bind(page);
    page.goto = (address, options) => open(`${address}${address.includes('?') ? '&' : '?'}res=1`, options);
  }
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
      const [fps, room, state, enemies, position] = text.split(' · ');
      const [x, y] = position.split(',').map(Number);
      return { fps: parseInt(fps), room, state, enemies: parseInt(enemies), x, y };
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
  check('Jogar começa na sala de treino', (await phone.stats()).room === 'T3');
  await phone.page.goto(`${url}?room=T1&debug=1`);
  await phone.wait(900);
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
  // Volta ao começo da sala: depois do dash ele para embaixo de uma plataforma e bateria a cabeça.
  await phone.page.goto(`${url}?room=T1&debug=1`);
  await phone.wait(900);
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
  const sliding = await phone.stats();
  check('e o pulo acontece', ['jump', 'fall'].includes(sliding.state), JSON.stringify(sliding));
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
  for (let i = 0; i < 150 && !crossed; i++) {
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
  let wall = await desk.stats();
  for (let before = -1; wall.x !== before; wall = await desk.stats()) {
    before = wall.x;
    await desk.wait(500);
  }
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

// ---------- Luta por toque contra os bonecos ----------
async function openTraining() {
  const phone = await openPhone(844, 390);
  await phone.page.goto(`${url}?room=T3&debug=1`);
  await phone.wait(900);
  const bar = (name) => phone.page.locator(`.hud-${name} .hud-fill`).evaluate((fill) => parseFloat(fill.style.width));
  const tap = async (action) => {
    await phone.down(5, ...(await phone.center(action)));
    await phone.wait(50);
    await phone.up(5);
  };
  const walkTo = async (x) => {
    const side = Math.sign(x - (await phone.stats()).x);
    await phone.down(1, 120, 300);
    await phone.move(1, 120 + side * 45, 300);
    for (let i = 0; i < 120; i++) {
      const text = await phone.page.locator('.debug-stats').textContent();
      // Quem cai não anda mais: não adianta insistir.
      if (text.includes('· dead') || (x - Number(text.split(' · ').at(-1).split(',')[0])) * side <= 0) break;
      await phone.wait(25);
    }
    await phone.up(1);
  };
  return { phone, bar, tap, walkTo };
}

async function fight() {
  const { phone, bar, tap, walkTo } = await openTraining();
  await tap('dimensional');
  await phone.wait(200);
  check('sem fervor o Corte não sai', (await phone.stats()).state === 'idle' && (await bar('fervor')) === 0);

  await walkTo(205);
  const ready = phone.page.locator('.touch-dimensional.is-ready');
  for (let i = 0; i < 18 && !(await ready.count()); i++) {
    // Cada garrada avança um pouco: quem passa do boneco (x 248) volta e vira para ele.
    if ((await phone.stats()).x > 236) {
      await walkTo(190);
      await walkTo(205);
    }
    await tap('attack');
    await phone.wait(260);
  }
  check('as garras enchem o fervor e o botão Corte brilha', (await ready.count()) === 1, `${await bar('fervor')}%`);
  const before = await bar('fervor');
  await phone.wait(400);
  await tap('dimensional');
  await phone.wait(60);
  await phone.shot('10-corte-preparo');
  await phone.wait(1100);
  check('o Corte Dimensional gasta 40', before - (await bar('fervor')) === 40, `${before}% -> ${await bar('fervor')}%`);
}

async function fall() {
  const { phone, bar, walkTo } = await openTraining();
  await walkTo(440);
  await phone.wait(800);
  await phone.shot('11-aviso');
  for (let i = 0; i < 60 && (await bar('health')) === 100; i++) await phone.wait(60);
  check('o boneco armado machuca', (await bar('health')) < 100, `vida ${await bar('health')}%`);
  await phone.shot('12-dano');
  // Fica perto do boneco, voltando a cada empurrão para qualquer lado, até cair.
  let died = false;
  const limit = Date.now() + 45_000;
  while (!died && Date.now() < limit) {
    died = (await bar('health')) === 0;
    const { state, x } = await phone.stats();
    if (!died && state === 'idle' && Math.abs(x - 488) > 44) await walkTo(466);
  }
  check('o boneco derruba o Paulinho', died, `vida ${await bar('health')}%`);
  await phone.shot('13-queda');
  await phone.wait(2000);
  const again = await phone.stats();
  check(
    'ao morrer, recomeça a sala com a vida cheia',
    again.x === 104 && (await bar('health')) === 100,
    JSON.stringify(again),
  );
}

// ---------- Arenas: um inimigo de cada tipo ----------
async function arenas() {
  const enter = async (room) => {
    const phone = await openPhone(844, 390);
    await phone.page.goto(`${url}?room=${room}&debug=1`);
    await phone.page.waitForFunction(() => document.querySelector('.debug-stats')?.textContent.includes('inimigos'));
    const debug = (label) => phone.page.getByText(label, { exact: false }).first().tap();
    const tap = async (action) => {
      await phone.down(5, ...(await phone.center(action)));
      await phone.wait(50);
      await phone.up(5);
    };
    const health = () => phone.page.locator('.hud-health .hud-fill').evaluate((fill) => parseFloat(fill.style.width));
    const walk = async (side, ms) => {
      await phone.down(1, 120, 300);
      await phone.move(1, 120 + side * 45, 300);
      await phone.wait(ms);
      await phone.up(1);
    };
    /** Liga opções do menu de debug e fecha o menu. */
    const cheat = async (...labels) => {
      await phone.page.locator('.debug-button').first().tap();
      for (const label of labels) await debug(label);
      await phone.page.locator('.debug-button').first().tap();
    };
    return { ...phone, tap, health, walk, cheat };
  };

  const imps = async () => {
    const phone = await enter('T4');
    await phone.cheat('Invencível');
    await phone.walk(1, 1100);
    const before = (await phone.stats()).enemies;
    let left = before;
    for (let i = 0; i < 40 && left === before; i++) {
      await phone.walk(i % 2 ? -1 : 1, 60);
      for (let hit = 0; hit < 3; hit++) {
        await phone.tap('attack');
        await phone.wait(170);
      }
      if (i === 0) await phone.shot('14-diabretes');
      left = (await phone.stats()).enemies;
    }
    check('as garras derrubam um diabrete', before === 3 && left < before, `${before} -> ${left}`);
  };
  const shield = async () => {
    const phone = await enter('T5');
    await phone.cheat('Invencível', 'Encher fervor');
    await phone.walk(1, 1000);
    const before = (await phone.stats()).enemies;
    for (let i = 0; i < 3; i++) {
      await phone.tap('attack');
      await phone.wait(170);
    }
    await phone.shot('15-escudo');
    check('o escudo segura as garras', (await phone.stats()).enemies === before);
    await phone.tap('dimensional');
    await phone.wait(2200);
    const left = (await phone.stats()).enemies;
    // Pode levar junto um diabrete que vinha atrás. A regra do escudo é conferida em enemies.test.ts.
    check('o Corte Dimensional atravessa a guarda', left < before, `${before} -> ${left}`);
  };
  const ringer = async () => {
    const phone = await enter('T6');
    await phone.walk(1, 700);
    const limit = Date.now() + 20_000;
    while ((await phone.health()) === 100 && Date.now() < limit) await phone.wait(60);
    await phone.shot('16-sineiro');
    check('o Sineiro tira 20 de vida', (await phone.health()) === 80, `vida ${await phone.health()}%`);
  };
  await Promise.all([imps(), shield(), ringer()]);
}

const scenarios = { controls, journey, keyboard, fight, fall, arenas };
const chosen = process.argv.slice(2);
await Promise.all(
  (chosen.length ? chosen : Object.keys(scenarios)).map(async (name) => {
    const started = Date.now();
    try {
      await scenarios[name]();
      console.log(`      ${name}: ${Math.round((Date.now() - started) / 1000)} s`);
    } catch (error) {
      check(`cenário ${name} terminou`, false, String(error));
    }
  }),
);
check('nenhum erro no navegador', problems.length === 0, problems.join(' | '));
await browser.close();
server.close();
console.log(failures ? `\n${failures} falha(s)` : '\nTudo certo');
process.exit(failures ? 1 : 0);
