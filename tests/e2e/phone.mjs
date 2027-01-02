// Abre o jogo já compilado em um navegador com tamanho de celular e joga com toques simulados.
// Uso: npm run build && npm run test:phone
// Para rodar só uma parte: npm run test:phone -- fight (ou controls, journey, keyboard, arenas, world, danger, boss, portal, horde, grab, devour, tower, shop, specials, vale, butchery, tombs, widow, widowPortal, vomit, vomitRooms, inferno, infernoRooms, lava, locks, arena, werewolf, bat, minotaur, melted, beelzebub, hellPortal, feasted)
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
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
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

/** Passa pela escolha de herói e de mundo, que vêm depois de "Jogar" e de "Continuar". */
async function startFrom(phone, button, world = 'Banho Sangrento') {
  // Toque direto na tela: com várias páginas abertas, o tap() do Playwright às vezes jura que o botão está invisível.
  const touch = async (name) => {
    const target = phone.page.getByRole('button', { name, exact: true });
    await target.waitFor({ state: 'attached' });
    const { x, y, width, height } = await target.boundingBox();
    await phone.page.touchscreen.tap(x + width / 2, y + height / 2);
  };
  await phone.wait(300);
  await touch(button);
  await phone.page.locator('.heroes').waitFor();
  await phone.wait(300);
  await touch('Escolher herói');
  await phone.page.locator('.worlds').waitFor();
  // Espera os emblemas terminarem de cair: no caminho, um passa por cima do outro.
  await phone.wait(1200);
  await touch(world);
  await phone.page.locator('.worlds').waitFor({ state: 'hidden' });
}

// ---------- Título, controles e pausa ----------
async function controls() {
  const phone = await openPhone(844, 390);
  await phone.page.goto(`${url}?debug=1`);
  await phone.page.getByRole('button', { name: 'Jogar', exact: true }).waitFor();
  await phone.wait(400);
  await phone.shot('1-titulo');
  check('título mostra a versão', /Versão \d+\.\d+\.\d+/.test(await phone.page.locator('.version').textContent()));

  // ---------- Escolha de herói ----------
  await phone.page.getByRole('button', { name: 'Jogar', exact: true }).tap();
  const choose = phone.page.locator('.heroes-choose');
  check('depois de Jogar vem a escolha de herói', await choose.isVisible());
  check('em jogo novo só existe a aba dos heróis', (await phone.page.locator('.hero-tab:visible').count()) === 1);
  const arrived = phone.page.locator('.figure.is-arriving .figure-body');
  const appears = () =>
    arrived.waitFor({ timeout: 8000 }).then(
      () => true,
      () => false,
    );
  check('o Paulinho animado surge no meio', await appears());
  const width = await arrived.evaluate((image) => image.naturalWidth);
  check('com o desenho do dono inteiro', width === 902, `${width}`);
  await phone.page.locator('.heroes-tile.is-soon').first().tap();
  check('herói em sombra esconde o Paulinho', !(await arrived.isVisible()));
  check('herói que não chegou não pode ser escolhido', await choose.isDisabled());
  await phone.page.locator('.heroes-tile').first().tap();
  check('tocar nele de novo traz a animação de volta', await appears());
  await phone.wait(900);
  await phone.shot('1-herois');
  await choose.tap();

  // ---------- Escolha de mundo ----------
  const worlds = phone.page.locator('.world');
  check('aparecem os quatro mundos', (await worlds.count()) === 4);
  check('e três estão acorrentados', (await phone.page.locator('.world.is-locked .world-chains').count()) === 3);
  await phone.wait(900);
  await phone.page.getByRole('button', { name: 'Inferno Absoluto (bloqueado)' }).tap();
  const refusal = await phone.page.locator('.worlds-message').textContent();
  check('mundo fechado diz como abrir', refusal.includes('Vômito do Belzebu'), refusal);
  await phone.shot('1-mundos');
  await phone.page.getByRole('button', { name: 'Voltar' }).tap();
  check('Voltar leva aos heróis', await choose.isVisible());
  await phone.page.getByRole('button', { name: 'Fechar' }).tap();
  await startFrom(phone, 'Jogar');
  await phone.wait(700);

  // ---------- Andar e pular ----------
  check('Jogar começa na primeira sala', (await phone.stats()).room === 'S1');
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
  await startFrom(phone, 'Jogar');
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
    crossed = (await phone.page.locator('.debug-stats').textContent()).includes('S2');
  }
  await phone.up(1);
  await phone.wait(600);
  const second = await phone.stats();
  check('dá para chegar à porta e entrar na segunda sala só com toque', second.room === 'S2', JSON.stringify(second));
  await phone.shot('6-sala-de-uma-tela');

  // ---------- Save ----------
  await phone.page.goto(url);
  await startFrom(phone, 'Continuar');
  await phone.wait(600);
  check('fechar e abrir: continua na segunda sala', (await phone.page.locator('.toast').textContent()) === 'Ossuário');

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
    await phone.page
      .getByRole('button', { name: 'Continuar', exact: true })
      .waitFor({ timeout: 8000 })
      .then(() => true)
      .catch(() => false),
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
  const bar = (name) => phone.page.locator(`.hud-${name} .hud-fill`).evaluate((fill) => parseFloat(fill.style.height));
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

/** Repete a pergunta até a resposta ser sim, ou o tempo acabar. */
async function waitFor(test, ms = 6000) {
  const limit = Date.now() + ms;
  while (Date.now() < limit) {
    if (await test()) return true;
    await new Promise((resolve) => setTimeout(resolve, 60));
  }
  return false;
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
    const health = () => phone.page.locator('.hud-health .hud-fill').evaluate((fill) => parseFloat(fill.style.height));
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
    return { ...phone, tap, health, walk, cheat, waitFor };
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
    let left = (await phone.stats()).enemies;
    // A investida pode ter levado o lanceiro para trás: vira e usa o segundo Corte.
    if (left === before) {
      await phone.walk(-1, 60);
      await phone.tap('dimensional');
      await phone.wait(2200);
      left = (await phone.stats()).enemies;
    }
    // Pode levar junto um diabrete que vinha atrás. A regra do escudo é conferida em enemies.test.ts.
    check('o Corte Dimensional atravessa a guarda', left < before, `${before} -> ${left}`);
  };
  const ringer = async () => {
    const phone = await enter('T6');
    await meetBoss(phone, 'o demônio');
    const limit = Date.now() + 20_000;
    while ((await phone.health()) === 100 && Date.now() < limit) await phone.wait(60);
    await phone.shot('16-sineiro');
    check('o demônio machuca', (await phone.health()) < 100, `vida ${await phone.health()}%`);
  };
  await Promise.all([imps(), shield(), ringer()]);
}

// ---------- Altar, morte, cura, atalho e minichefe ----------
const SAVE_KEY = 'paulinho-do-grau.save';
async function openSave({ version = 2, world = 'Banho Sangrento', ...changes }) {
  const phone = await openPhone(844, 390);
  const progress = {
    roomId: 'S3',
    doorId: null,
    visitedRooms: ['S1', 'S2', 'S3'],
    abilities: [],
    flags: [],
    altarRoomId: 'S3',
    ashes: 0,
    dropped: null,
    deaths: 0,
    health: null,
    flasks: null,
    ...changes,
  };
  await phone.page.goto(`${url}?debug=1`);
  await phone.page.evaluate(
    ([key, text]) => localStorage.setItem(key, text),
    [SAVE_KEY, JSON.stringify({ version, progress })],
  );
  await phone.page.reload();
  await startFrom(phone, 'Continuar', world);
  await phone.page.locator('.touch-button').first().waitFor();
  await phone.wait(700);
  const tap = async (action) => {
    await phone.down(5, ...(await phone.center(action)));
    await phone.wait(70);
    await phone.up(5);
  };
  const health = () => phone.page.locator('.hud-health .hud-fill').evaluate((fill) => parseFloat(fill.style.height));
  /** Anda com o direcional até passar de um ponto ou perder vida. */
  const walk = async (until) => {
    const before = await health();
    const right = (await phone.stats()).x < until;
    await phone.down(1, 120, 300);
    await phone.move(1, right ? 165 : 75, 300);
    const limit = Date.now() + 15000;
    let x = until + (right ? -1 : 1);
    while (Date.now() < limit && (right ? x < until : x > until) && (await health()) >= before) {
      x = Number((await phone.page.locator('.debug-stats').textContent()).split(' · ').at(-1).split(',')[0]);
      await phone.wait(25);
    }
    await phone.up(1);
  };
  const canUse = () => phone.page.locator('.touch-interact').isVisible();
  /** Chega perto de algo que se usa. Se a máquina estiver lenta e ele passar do ponto, volta. */
  const reach = async (x) => {
    for (let i = 0; i < 8; i++) {
      await phone.wait(150);
      const gap = x - (await phone.stats()).x;
      if (Math.abs(gap) < 30 && (await canUse())) return true;
      if (Math.abs(gap) > 110) await walk(x - Math.sign(gap) * 50);
      else {
        const key = gap > 0 ? 'ArrowRight' : 'ArrowLeft';
        await phone.page.keyboard.press(key, { delay: Math.abs(gap) * 5 });
        // Encostar na tela traz os botões de volta.
        await phone.down(1, 120, 300);
        await phone.up(1);
      }
    }
    return false;
  };
  return {
    ...phone,
    tap,
    walk,
    reach,
    waitFor,
    saved: () => phone.page.evaluate((key) => JSON.parse(localStorage.getItem(key)).progress, SAVE_KEY),
    health,
    flasks: () => phone.page.locator('.slot-count').textContent().then(Number),
    canUse,
  };
}

async function world() {
  const altar = async () => {
    const phone = await openSave({ health: 40, flasks: 0 });
    check('continuar mantém a vida e os frascos', (await phone.health()) === 40 && (await phone.flasks()) === 0);
    check('longe do altar não há botão Usar', !(await phone.canUse()));
    check('perto do altar aparece o botão Usar', await phone.reach(232));
    await phone.shot('20-altar');
    await phone.tap('interact');
    check('o altar enche vida e frascos', await phone.waitFor(async () => (await phone.health()) === 100));
    check('e salva o jogo', (await phone.flasks()) === 2 && (await phone.saved()).flasks === 2);
    await phone.page.getByRole('button', { name: 'Abrir o mapa' }).tap();
    await phone.wait(200);
    check('o mapa mostra as três salas visitadas', (await phone.page.locator('.map-room').count()) === 3);
    await phone.shot('21-mapa');
    await phone.page.getByRole('button', { name: 'Fechar' }).tap();
    check('fechar o mapa volta ao jogo', await phone.page.locator('.map').isHidden());
  };
  const shortcut = async () => {
    const phone = await openSave({ roomId: 'S6', flags: ['demonio-derrotado'] });
    check('o minichefe vencido não volta', (await phone.stats()).enemies === 0);
    await phone.reach(568);
    await phone.shot('23-alavanca');
    await phone.tap('interact');
    check(
      'a alavanca abre o atalho',
      await phone.waitFor(async () => (await phone.saved()).flags.includes('atalho-S6')),
    );
    await phone.reach(648);
    await phone.shot('24-atalho');
    await phone.tap('interact');
    check('o atalho leva ao Refúgio', await phone.waitFor(async () => (await phone.stats()).room === 'S3'));
  };
  await altar();
  await shortcut();
}

async function danger() {
  const death = async () => {
    const phone = await openSave({ roomId: 'S1', doorId: 'east', health: 10, ashes: 20 });
    await phone.walk(600);
    check('morrer mostra o aviso', await phone.waitFor(() => phone.page.locator('.fallen.is-visible').isVisible()));
    await phone.shot('22-morte');
    check('e volta ao último altar', await phone.waitFor(async () => (await phone.stats()).room === 'S3'));
    const { dropped, ashes, deaths } = await phone.saved();
    check('as cinzas ficam na sala da queda', dropped?.roomId === 'S1' && dropped.amount === 20 && ashes === 0);
    check('a vida volta cheia', (await phone.health()) === 100 && deaths === 1);
  };
  const spikes = async () => {
    const phone = await openSave({ roomId: 'S1', doorId: 'east', health: 40, flasks: 1 });
    await phone.tap('heal');
    check('Curar devolve 35 de vida', await phone.waitFor(async () => (await phone.health()) === 75));
    check('e gasta um frasco', (await phone.flasks()) === 0);
    await phone.walk(600);
    check(
      'espinhos tiram 15',
      await phone.waitFor(async () => (await phone.health()) === 60),
      `${await phone.health()}`,
    );
    await phone.wait(300);
    const back = await phone.stats();
    check('e devolvem ao chão seguro', back.y === 288 && back.x > 624, JSON.stringify(back));
  };
  await death();
  await spikes();
}

async function boss() {
  // Save de antes da versão 3: deve ganhar o pulo duplo ao abrir.
  const phone = await openSave({ roomId: 'S6' });
  for (const label of ['Debug', /Invencível/, 'Debug']) await phone.page.getByRole('button', { name: label }).tap();
  await meetBoss(phone, 'o demônio', true);
  const won = async () => (await phone.saved()).flags.includes('demonio-derrotado');
  const limit = Date.now() + 75000;
  for (let i = 0; Date.now() < limit && !(await won()); i++) {
    await phone.page.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowRight', { delay: 40 });
    for (let hit = 0; hit < 3; hit++) {
      await phone.page.keyboard.press('KeyJ');
      await phone.wait(130);
    }
  }
  check('dá para vencer o demônio', await won());
  await phone.shot('25-demonio-despedacado');
  check('a barra do chefe some', await phone.waitFor(() => phone.page.locator('.boss').isHidden()));
  check('o corpo some no fim da cena', await phone.waitFor(async () => (await phone.stats()).enemies === 0, 12000));
  await phone.wait(1300);
  await phone.shot('25-portal');
  const portalText = phone.page.getByText('Um portal se abriu');
  check('e um portal se abre no lugar', await phone.waitFor(() => portalText.isVisible(), 4000));
  const { abilities, ashes } = await phone.saved();
  check('o save antigo ganhou o pulo duplo', abilities.join() === 'doubleJump');
  check(
    'e ele deixa 60 cinzas',
    ashes === 60 || (await phone.page.locator('.hud-ashes').textContent()) === '60',
    `${ashes}`,
  );
}

/** O demônio já morreu: o portal espera na sala, quebra as correntes uma vez e deixa voltar ao jogo. */
async function portal() {
  const phone = await openSave({ roomId: 'S6', flags: ['demonio-derrotado'], ashes: 7 });
  check('dá para usar o portal', await phone.reach(456));
  await phone.shot('28-portal');
  await phone.tap('interact');
  const scene = phone.page.locator('.freed');
  await phone.page.locator('.freed.is-broken').waitFor({ timeout: 20000 });
  await phone.wait(150);
  await phone.shot('29-correntes');
  check('a cena mostra o próximo mundo', (await scene.textContent()).includes('Vale do Enxofre desbloqueado'));
  check('o progresso foi salvo', (await phone.saved()).flags.includes('mundo-vencido:blood'));
  await scene.waitFor({ state: 'detached', timeout: 20000 });
  await phone.wait(900);
  await phone.shot('30-mundo-livre');
  check('só dois mundos continuam presos', (await phone.page.locator('.world.is-locked').count()) === 2);
  await phone.page.getByRole('button', { name: 'Vale do Enxofre', exact: true }).tap();
  check('o mundo novo começa na primeira sala', await phone.waitFor(async () => (await phone.stats()).room === 'V1'));
  await phone.page.goto(`${url}?debug=1`);
  await startFrom(phone, 'Continuar');
  check(
    'o mundo antigo continua no último altar',
    await phone.waitFor(async () => (await phone.stats()).room === 'S3'),
  );
  check('sem perder as cinzas', (await phone.saved()).ashes === 7);
}

/** Vale do Enxofre: altar, volta de um mundo para o outro e caminho até a segunda sala. */
async function vale() {
  const phone = await openSave({ flags: ['demonio-derrotado', 'mundo-vencido:blood'], ashes: 7 });
  const enter = async (world) => {
    await phone.page.goto(`${url}?debug=1`);
    await startFrom(phone, 'Continuar', world);
    await phone.page.locator('.touch-button').first().waitFor();
    await phone.wait(900);
  };
  await enter('Vale do Enxofre');
  await phone.shot('40-vale');
  check('o Vale tem um altar logo na entrada', await phone.reach(200));
  await phone.tap('interact');
  check('descansar salva o altar de lá', await phone.waitFor(async () => (await phone.saved()).altarRoomId === 'V1'));
  await enter('Banho Sangrento');
  check('o outro mundo volta ao altar dele', (await phone.stats()).room === 'S3');
  await enter('Vale do Enxofre');
  check('e o Vale também lembra do seu', (await phone.stats()).room === 'V1');
  await phone.page.getByRole('button', { name: 'Mapa' }).tap();
  await phone.wait(300);
  await phone.shot('41-mapa-do-vale');
}

/** Luta de verdade contra os monstros do Vale, com vida infinita: bater até dourar e agarrar. */
async function slay(room, names) {
  const phone = await openPhone(844, 390);
  const { page } = phone;
  await page.goto(`${url}?debug=1&room=${room}`);
  await page.locator('.touch-button').first().waitFor();
  await page.getByRole('button', { name: 'Debug', exact: true }).tap();
  await page.getByRole('button', { name: '☐ Invencível' }).tap();
  await page.getByRole('button', { name: 'Debug', exact: true }).tap();
  const total = (await phone.stats()).enemies;
  check(`${room}: os monstros estão lá`, total === names, `${total}`);
  const limit = Date.now() + 70000;
  let left = total;
  let grabs = 0;
  let toward = 'ArrowRight';
  let last = -1;
  let waiting = false;
  const grab = page.locator('.touch-button[data-action=grab]');
  while (left > 0 && Date.now() < limit) {
    await page.keyboard.down(toward);
    // Atacando ele quase não anda: primeiro um pedaço do caminho, depois os golpes.
    await phone.wait(waiting ? 30 : 350);
    for (let i = 0; i < (waiting ? 3 : 4); i++)
      await page.keyboard.press('KeyJ', { delay: 60 }).then(() => phone.wait(110));
    await page.keyboard.up(toward);
    await page.keyboard.press('KeyO', { delay: 60 });
    await phone.wait(250);
    if (await grab.evaluate((element) => element.classList.contains('is-empty'))) {
      if (grabs++ === 0)
        for (const ms of [0, 700, 900, 700]) await phone.wait(ms).then(() => phone.shot(`42-${room}-agarrao-${ms}`));
      await phone.wait(1200);
    }
    const now = await phone.stats();
    left = now.enemies;
    if (now.room !== room) {
      check(`${room}: o robô de teste continua na sala`, false, `foi para ${now.room} saindo de ${last}`);
      break;
    }
    // Encostou na parede, passou por todos ou está chegando perto de uma porta: vira (um golpe ou empurrão já o faria sair da sala).
    // O verme some debaixo da terra e vem até ele: melhor esperar no lugar, batendo para os dois lados.
    waiting = room === 'T8' && left === 1 && now.x > 480;
    if (waiting) toward = toward === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    else if (Math.abs(now.x - last) < 6 || now.x > 590 || now.x < 170)
      toward = now.x > 360 ? 'ArrowLeft' : 'ArrowRight';
    last = now.x;
  }
  check(`${room}: dá para matar todos`, left === 0, `sobraram ${left}, ${grabs} agarrões`);
}
const butchery = () => slay('T7', 2);
const tombs = () => slay('T8', 2);
const werewolf = () => slay('T10', 1);
const bat = () => slay('T11', 1);
const minotaur = () => slay('T12', 1);

/** Resto do portal: na segunda vez, sem a cena. */
async function portalAgain() {
  const phone = await openSave({ roomId: 'S6', flags: ['demonio-derrotado', 'mundo-vencido:blood'], ashes: 7 });
  const scene = phone.page.locator('.freed');
  check('o portal continua lá', await phone.reach(456));
  await phone.tap('interact');
  await phone.page.locator('.worlds').waitFor({ timeout: 8000 });
  check('na segunda vez vai direto para os mundos', (await scene.count()) === 0);
}

const IN_THE_NEST = {
  version: 6,
  world: 'Vale do Enxofre',
  roomId: 'V9',
  altarRoomId: 'V8',
  camps: ['S8', 'V8'],
  abilities: ['doubleJump'],
  coins: 0,
  kills: 0,
  swords: ['shadow', 'elemental'],
  sword: 'elemental',
  blessings: [],
  shrines: [],
  heard: [],
  talks: 0,
  toldDeaths: 0,
  killer: null,
};
const WON = ['demonio-derrotado', 'mundo-vencido:blood'];

/** A Viúva do Enxofre, com vida infinita e a espada mais forte: luta até o portal. */
async function widow() {
  const phone = await openSave({ ...IN_THE_NEST, flags: WON });
  for (const label of ['Debug', /Invencível/, 'Debug']) await phone.page.getByRole('button', { name: label }).tap();
  await meetBoss(phone, 'a Viúva', true);
  check('a chefe do Vale tem a barra grande', await phone.page.getByText('Viúva do Enxofre').isVisible());
  const won = async () => (await phone.saved()).flags.includes('viuva-derrotada');
  const limit = Date.now() + 130000;
  let wall = 'ArrowRight';
  let last = -1;
  while (Date.now() < limit && !(await won())) {
    await phone.page.keyboard.down(wall);
    await phone.wait(260);
    for (let hit = 0; hit < 4; hit++) {
      await phone.page.keyboard.press('KeyJ');
      await phone.wait(120);
    }
    await phone.page.keyboard.up(wall);
    // Chegou perto da porta ou bateu na parede sem achar a chefe: volta.
    const { x } = await phone.stats();
    if (x < 170) wall = 'ArrowRight';
    else if (Math.abs(x - last) < 3) wall = wall === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight';
    last = x;
  }
  check('dá para vencer a Viúva', await won(), `terminou em ${JSON.stringify(await phone.stats())}`);
  await phone.wait(1500);
  await phone.shot('43-viuva-despedacada');
  const portalText = phone.page.getByText('Um portal se abriu');
  check('e o portal se abre', await phone.waitFor(() => portalText.isVisible(), 14000));
  check('ela vale 2.000 moedas', (await phone.saved()).coins >= 2000);
  check(
    'e deixa o anel dela',
    await phone.waitFor(() => phone.page.locator('.ring-won.is-visible', { hasText: 'Lágrima' }).isVisible(), 9000),
  );
  await phone.wait(600);
  await phone.shot('44-anel');
}

/** O portal da Viúva solta o terceiro mundo, e dá para entrar nele. */
async function widowPortal() {
  const phone = await openSave({ ...IN_THE_NEST, flags: [...WON, 'viuva-derrotada'] });
  check('dá para chegar ao portal dela', await phone.reach(552));
  await phone.tap('interact');
  await phone.page.locator('.freed.is-broken').waitFor({ timeout: 20000 });
  await phone.wait(150);
  await phone.shot('44-correntes-do-vomito');
  const text = await phone.page.locator('.freed').textContent();
  check('as correntes do Vômito do Belzebu se quebram', text.includes('Vômito do Belzebu desbloqueado'), text);
  await phone.page.locator('.freed').waitFor({ state: 'detached', timeout: 20000 });
  await phone.wait(900);
  check('só o Inferno continua preso', (await phone.page.locator('.world.is-locked').count()) === 1);
  await phone.page.getByRole('button', { name: /^Vômito do Belzebu/ }).tap();
  await phone.page.locator('.touch-button').first().waitFor({ timeout: 20000 });
  await phone.wait(900);
  check('e dá para entrar nele', (await phone.stats()).room === 'B1');
}

const FREED = [...WON, 'viuva-derrotada', 'mundo-vencido:sulfur'];
const IN_THE_VOMIT = { ...IN_THE_NEST, world: 'Vômito do Belzebu', flags: FREED };

/** O terceiro mundo: descansar no altar, seguir para a direita e ver o mapa dele. */
async function vomit() {
  const flags = [...FREED, 'limpa:B1'];
  const phone = await openSave({ ...IN_THE_VOMIT, flags, roomId: 'B1', altarRoomId: 'B1', camps: ['S8', 'V8'] });
  await phone.shot('46-adro');
  check('o Vômito do Belzebu tem um altar na entrada', await phone.reach(216));
  await phone.tap('interact');
  check('descansar salva o altar de lá', await phone.waitFor(async () => (await phone.saved()).camps.includes('B1')));
  await phone.page.keyboard.down('ArrowRight');
  check('o adro leva ao jardim', await phone.waitFor(async () => (await phone.stats()).room === 'B2', 20000));
  await phone.page.keyboard.up('ArrowRight');
  await phone.wait(900);
  await phone.page.getByRole('button', { name: 'Mapa' }).tap();
  await phone.wait(300);
  await phone.shot('47-mapa-do-vomito');
}

const IN_HELL = {
  ...IN_THE_VOMIT,
  world: 'Inferno Absoluto',
  flags: [...FREED, 'belzebu-derrotado', 'mundo-vencido:vomit'],
};

/** O último mundo: entrar pela escolha de mundo, descansar no altar, atravessar o portão e ver o mapa. */
async function inferno() {
  // Tudo já visitado, para o mapa mostrar o mundo inteiro.
  const visitedRooms = Array.from({ length: 12 }, (_, i) => `I${i + 1}`);
  const save = { ...IN_HELL, visitedRooms, roomId: 'I1', altarRoomId: 'I1', camps: ['S8', 'V8', 'B7'] };
  const phone = await openSave(save);
  check('o Inferno Absoluto abre na primeira sala', (await phone.stats()).room === 'I1');
  await phone.shot('60-portao');
  check('há um altar na entrada', await phone.reach(216));
  await phone.tap('interact');
  check('descansar salva o altar de lá', await phone.waitFor(async () => (await phone.saved()).camps.includes('I1')));
  // Anda e pula para a direita, como quem joga, até a sala seguinte.
  const { page } = phone;
  await page.keyboard.down('ArrowRight');
  const limit = Date.now() + 60000;
  while (Date.now() < limit && (await phone.stats()).room === 'I1') {
    await page.keyboard.press('Space', { delay: 260 });
    await page.keyboard.press('Space', { delay: 260 });
    await phone.wait(250);
  }
  await page.keyboard.up('ArrowRight');
  check('o portão leva à muralha', (await phone.stats()).room === 'I2');
  await phone.wait(900);
  await page.getByRole('button', { name: 'Mapa' }).tap();
  await phone.wait(300);
  await phone.shot('61-mapa-do-inferno');
}

/** Cada ambiente do último mundo abre pelas suas portas. */
async function infernoRooms() {
  const visit = async ([roomId, doorId]) => {
    const phone = await openSave({ ...IN_HELL, roomId, doorId, altarRoomId: 'I1' });
    await phone.wait(1500);
    const { room } = await phone.stats();
    check(`${roomId} abre pela porta ${doorId}`, room === roomId, room);
    await phone.shot(`62-${roomId}-${doorId}`);
  };
  const doors = [
    ['I4', 'east'],
    ['I5', 'west'],
    ['I8', 'east'],
    ['I10', 'west'],
    ['I12', 'west'],
  ];
  // De duas em duas, para não demorar.
  for (let i = 0; i < doors.length; i += 2) await Promise.all(doors.slice(i, i + 2).map(visit));
}

/** A lava da caverna fere como os espinhos e devolve ao último chão seguro. */
async function lava() {
  const phone = await openSave({ ...IN_HELL, roomId: 'I6', doorId: 'west', altarRoomId: 'I4' });
  const health = () => phone.page.locator('.hud-health .hud-fill').evaluate((fill) => parseFloat(fill.style.height));
  const before = await health();
  await phone.page.keyboard.down('ArrowRight');
  const hurt = await phone.waitFor(async () => (await health()) < before, 12000);
  await phone.page.keyboard.up('ArrowRight');
  check('cair na lava fere', hurt, `vida ${await health()}%`);
  await phone.wait(900);
  check('e devolve ao chão seguro', (await phone.stats()).x < 290, JSON.stringify(await phone.stats()));
  await phone.shot('63-lago-de-fogo');
}

/** Grades: a saída só abre com a sala vencida, e a do chefe prende dos dois lados. */
async function locks() {
  const pushes = async (save, key, warning) => {
    const phone = await openSave(save);
    const { page } = phone;
    await page.keyboard.down(key);
    const notice = page.getByText(warning);
    check(`${save.roomId}: a grade explica por que está fechada`, await phone.waitFor(() => notice.isVisible(), 8000));
    await phone.wait(1200);
    await page.keyboard.up(key);
    check(`${save.roomId}: e não deixa passar`, (await phone.stats()).room === save.roomId);
    await phone.shot(`49-grade-${save.roomId}`);
  };
  await pushes({ ...IN_THE_VOMIT, roomId: 'B1', doorId: 'east' }, 'ArrowRight', /^Fechado! Falta/);
  await pushes({ roomId: 'S6' }, 'ArrowLeft', /^As grades caíram/);
}

/** A arena do minotauro, com vida infinita: as três hordas e depois o caminho para o salão. */
async function arena() {
  const phone = await openSave({ ...IN_THE_VOMIT, roomId: 'B7', altarRoomId: 'B7' });
  const { page } = phone;
  for (const label of ['Debug', /Invencível/, 'Debug']) await page.getByRole('button', { name: label }).tap();
  const won = async () => (await phone.saved()).flags.includes('limpa:B7');
  const limit = Date.now() + 130000;
  let toward = 'ArrowRight';
  let last = -1;
  while (Date.now() < limit && !(await won())) {
    await page.keyboard.down(toward);
    await phone.wait(300);
    for (let i = 0; i < 4; i++) await page.keyboard.press('KeyJ', { delay: 50 }).then(() => phone.wait(90));
    await page.keyboard.up(toward);
    await page.keyboard.press('KeyO', { delay: 50 });
    const { x } = await phone.stats();
    if (x > 980 || x < 240 || Math.abs(x - last) < 6) toward = x > 610 ? 'ArrowLeft' : 'ArrowRight';
    last = x;
  }
  check('dá para vencer as três hordas de minotauros', await won(), `${(await phone.stats()).enemies} de pé`);
  await phone.shot('50-arena-vencida');
  await page.keyboard.down('ArrowRight');
  check(
    'e a grade abre o caminho do salão',
    await phone.waitFor(async () => (await phone.stats()).room === 'B8', 20000),
  );
  await page.keyboard.up('ArrowRight');
}

/** Cada ambiente do terceiro mundo abre pelas suas portas. */
async function vomitRooms() {
  for (const [roomId, doorId] of [
    ['B3', 'east'],
    ['B5', 'east'],
    ['B6', 'west'],
    ['B8', 'west'],
  ]) {
    const phone = await openSave({ ...IN_THE_VOMIT, roomId, doorId, altarRoomId: 'B7', camps: ['S8', 'V8', 'B7'] });
    await phone.wait(1500);
    const { room } = await phone.stats();
    check(`${roomId} abre pela porta ${doorId}`, room === roomId, room);
    await phone.shot(`48-${roomId}-${doorId}`);
  }
}

/** Morrer para a Viúva: a cena do ácido, até sobrarem os ossos. */
async function melted() {
  const phone = await openSave({ ...IN_THE_NEST, flags: WON, health: 5 });
  await meetBoss(phone, 'a Viúva');
  const cinema = phone.page.locator('.cinema');
  check('morrer para a Viúva abre a cena do ácido', await phone.waitFor(() => cinema.isVisible(), 20000));
  await phone.wait(5200);
  await phone.shot('45-so-os-ossos');
  const fallen = phone.page.locator('.fallen.is-visible');
  check('a cena termina no aviso', await phone.waitFor(() => fallen.isVisible(), 9000));
  check('e volta ao altar do Vale', await phone.waitFor(async () => (await phone.stats()).room === 'V8'));
}

const AT_THE_FOUNTAIN = { ...IN_THE_VOMIT, flags: [...FREED, 'limpa:B7'], roomId: 'B8', altarRoomId: 'B7' };
const TALKING = '.talk.is-boss:not([hidden])';

/** Lê a conversa do chefe até o fim, tocando no painel. Devolve quem falou. */
async function hearBoss(phone) {
  const talk = phone.page.locator(TALKING);
  await phone.wait(900);
  const voices = new Set();
  for (let i = 0; i < 24 && (await talk.count()) > 0; i++) {
    voices.add(await talk.getAttribute('data-who').catch(() => null));
    await phone.page.touchscreen.tap(300, 340);
    await phone.wait(160);
  }
  return voices;
}

/** Anda até o chefe e vê a cutscene começar. `watch` assiste até o fim; sem ele, pula com dois toques. */
async function meetBoss(phone, name, watch = false) {
  const bar = phone.page.locator('.boss.is-visible');
  check(`${name} espera parado, sem barra`, !(await bar.isVisible()));
  await phone.page.keyboard.down('ArrowRight');
  const film = phone.page.locator('.film');
  const began = await phone.waitFor(() => film.isVisible(), 15000);
  await phone.page.keyboard.up('ArrowRight');
  check(`chegar perto de ${name} passa a cutscene`, began);
  if (watch) await watchFilm(phone);
  else {
    await phone.wait(900);
    await phone.page.touchscreen.tap(300, 200);
    await phone.wait(300);
    check('um toque só não pula', await film.isVisible());
    await phone.page.touchscreen.tap(300, 200);
    check('dois toques pulam', await phone.waitFor(async () => !(await film.isVisible()), 3000));
  }
  check(`e a luta com ${name} começa`, await phone.waitFor(() => bar.isVisible(), 5000));
}

/** A cutscene do dono passa inteira, e a luta espera por ela. */
async function watchFilm(phone) {
  const film = phone.page.locator('.film');
  check('a cutscene está na tela', await phone.waitFor(() => film.isVisible(), 6000));
  const time = () => phone.page.locator('.film-video').evaluate((video) => video.currentTime);
  check('e o vídeo anda', await phone.waitFor(async () => (await time()) > 4, 15000), `${await time()} s`);
  const volume = await phone.page.locator('.film-video').evaluate((video) => (video.muted ? 0 : video.volume));
  check('com som', volume > 0.5, `${volume}`);
  await phone.shot(`52-cutscene-${(await phone.stats()).room}`);
  check('e termina sozinha', await phone.waitFor(async () => !(await film.isVisible()), 20000), `${await time()} s`);
}

/** O portal do Belzebu: passa a cutscene do dono, e só depois as correntes do Inferno Absoluto se quebram. */
async function hellPortal() {
  const phone = await openSave({ ...AT_THE_FOUNTAIN, flags: [...FREED, 'limpa:B7', 'belzebu-derrotado'] });
  const { page } = phone;
  check('dá para chegar ao portal dele', await phone.reach(616));
  await phone.tap('interact');
  const film = page.locator('.film');
  check('a cutscene passa', await phone.waitFor(() => film.isVisible(), 8000));
  const time = () => page.locator('.film-video').evaluate((video) => video.currentTime);
  check('e o vídeo anda', await phone.waitFor(async () => (await time()) > 3, 15000), `${await time()} s`);
  await phone.shot('55-cutscene-do-inferno');
  check('as correntes esperam o filme', (await page.locator('.freed').count()) === 0);
  check('o filme termina sozinho', await phone.waitFor(async () => !(await film.isVisible()), 25000));
  await page.locator('.freed.is-broken').waitFor({ timeout: 20000 });
  await phone.wait(150);
  await phone.shot('56-correntes-do-inferno');
  const text = await page.locator('.freed').textContent();
  check('as correntes do Inferno Absoluto se quebram', text.includes('Inferno Absoluto desbloqueado'), text);
  check('e fica salvo', (await phone.saved()).flags.includes('mundo-vencido:vomit'));
  await page.locator('.freed').waitFor({ state: 'detached', timeout: 20000 });
  await phone.wait(900);
  check('nenhum mundo continua preso', (await page.locator('.world.is-locked').count()) === 0);
  await phone.shot('57-mundos-livres');
}

/** O Belzebu inteiro, com vida infinita: a conversa, a primeira forma, a transformação, a mosca e o portal. */
async function beelzebub() {
  const phone = await openSave(AT_THE_FOUNTAIN);
  const { page } = phone;
  for (const label of ['Debug', /Invencível/, 'Debug']) await page.getByRole('button', { name: label }).tap();
  const talk = page.locator(TALKING);
  await page.keyboard.down('ArrowRight');
  check('ele fala antes da luta', await phone.waitFor(async () => (await talk.count()) > 0, 12000));
  await page.keyboard.up('ArrowRight');
  await phone.wait(1700);
  await phone.shot('51-belzebu-fala');
  const voices = await hearBoss(phone);
  check('e o Paulinho responde', voices.has('beelzebub') && voices.has('hero'), [...voices].join());
  check('a barra dele aparece', await phone.waitFor(() => page.locator('.boss.is-visible').isVisible()));
  const won = async () => (await phone.saved()).flags.includes('belzebu-derrotado');
  const limit = Date.now() + 140000;
  let toward = 'ArrowRight';
  let last = -1;
  let changed = false;
  while (Date.now() < limit && !(await won())) {
    if ((await talk.count()) > 0) {
      changed = true;
      await phone.wait(1000);
      await phone.shot('52-belzebu-muda');
      await hearBoss(phone);
      await watchFilm(phone);
      await phone.wait(3300);
      await phone.shot('53-belzebu-mosca');
    }
    await page.keyboard.down(toward);
    await phone.wait(240);
    for (let i = 0; i < 4; i++) await page.keyboard.press('KeyJ', { delay: 40 }).then(() => phone.wait(70));
    await page.keyboard.up(toward);
    const { x } = await phone.stats();
    if (Math.abs(x - last) < 4 || x < 150) toward = toward === 'ArrowRight' ? 'ArrowLeft' : 'ArrowRight';
    last = x;
  }
  check('ele fala de novo antes de mudar de forma', changed);
  check('dá para vencer as duas formas', await won(), `terminou em ${JSON.stringify(await phone.stats())}`);
  await phone.shot('54-belzebu-morto');
  const portalText = page.getByText('Um portal se abriu');
  check('e o portal para o último mundo se abre', await phone.waitFor(() => portalText.isVisible(), 14000));
  check('ele vale 2.000 moedas', (await phone.saved()).coins >= 2000);
}

/** Morrer para o Belzebu: as moscas comem o Paulinho. Na volta, a fala é curta. */
async function feasted() {
  const phone = await openSave({
    ...AT_THE_FOUNTAIN,
    flags: [...AT_THE_FOUNTAIN.flags, 'ouviu:beelzebub:meet'],
    health: 5,
  });
  const { page } = phone;
  await page.keyboard.down('ArrowRight');
  check('ele provoca quem volta', await phone.waitFor(async () => (await page.locator(TALKING).count()) > 0, 12000));
  await page.keyboard.up('ArrowRight');
  const voices = await hearBoss(phone);
  check('com uma frase só', voices.size === 1 && voices.has('beelzebub'));
  const cinema = page.locator('.cinema');
  check('morrer para ele abre a cena das moscas', await phone.waitFor(() => cinema.isVisible(), 25000));
  await phone.wait(4200);
  await phone.shot('55-devorado-pelas-moscas');
  const fallen = page.locator('.fallen.is-visible');
  check('a cena termina no aviso', await phone.waitFor(() => fallen.isVisible(), 9000));
  check('e volta ao altar da arena', await phone.waitFor(async () => (await phone.stats()).room === 'B7'));
}

async function horde() {
  const phone = await openSave({ roomId: 'S2', doorId: 'east', abilities: ['doubleJump'] });
  await phone.page.locator('.debug-button').first().tap();
  await phone.page.getByRole('button', { name: /Invencível/ }).tap();
  await phone.page.locator('.debug-button').first().tap();
  const before = (await phone.stats()).enemies;
  await phone.walk(1600);
  const wave = phone.page.getByText('Horda 1 de 3');
  check('a horda é anunciada', await phone.waitFor(() => wave.isVisible()));
  check('e três monstros saem do chão', await phone.waitFor(async () => (await phone.stats()).enemies >= before + 3));
  await phone.shot('31-horda');
}

// ---------- Agarrão: corta as pernas e bate a cara no chão ----------
async function grab() {
  const phone = await openPhone(844, 390);
  const { page } = phone;
  await page.goto(`${url}?debug=1&room=T5`);
  const button = page.locator('.touch-button[data-action=grab]');
  await button.waitFor();
  await phone.wait(500);
  const [x, y] = await phone.center('grab');
  const before = (await phone.stats()).enemies;
  await phone.page.keyboard.down('ArrowRight');
  const caught = () => button.evaluate((element) => element.classList.contains('is-empty'));
  let hit = false;
  for (let i = 0; i < 60 && !hit; i++) {
    await phone.down(2, x, y);
    await phone.wait(60);
    await phone.up(2);
    await phone.wait(60);
    hit = await caught();
  }
  await phone.page.keyboard.up('ArrowRight');
  check('o botão Agarrar pega um inimigo', hit);
  await phone.wait(900);
  await phone.shot('32-agarrao');
  check('a barra mostra a espera do Agarrão', await page.locator('.slot-grab.is-waiting').isVisible());
  await page.waitForFunction(
    (count) => parseInt(document.querySelector('.debug-stats').textContent.split(' · ')[3]) < count,
    before,
    { timeout: 12000 },
  );
  check('o agarrão mata', (await phone.stats()).enemies < before);
  await button.evaluate(
    (element) =>
      new Promise((done) => {
        const look = () =>
          element.isConnected && element.classList.contains('is-empty') ? setTimeout(look, 100) : done();
        look();
      }),
  );
  check('depois da espera o botão volta', !(await caught()));
  await phone.context.close();
}

async function devour() {
  const phone = await openSave({ roomId: 'S6', health: 5 });
  await meetBoss(phone, 'o demônio');
  const cinema = phone.page.locator('.cinema');
  check('morrer para o demônio abre a cena', await phone.waitFor(() => cinema.isVisible(), 20000));
  check('sem botões na frente', !(await phone.page.locator('.touch').isVisible()));
  await phone.wait(2400);
  await phone.shot('26-despedacado');
  const fallen = phone.page.locator('.fallen.is-visible');
  check('a cena termina no aviso', await phone.waitFor(() => fallen.isVisible(), 9000));
  check('e volta ao altar', await phone.waitFor(async () => (await phone.stats()).room === 'S3'));
  check('com os botões de volta', (await cinema.isHidden()) && (await phone.page.locator('.touch').isVisible()));
}

async function tower() {
  const sealed = await openSave({ roomId: 'S3', doorId: 'tower' });
  await sealed.tap('jump');
  await sealed.wait(120);
  await sealed.tap('jump');
  check('dois toques em Pular dão o pulo duplo', (await sealed.stats()).state === 'doubleJump');
  await sealed.page.keyboard.down('ArrowRight');
  await sealed.wait(900);
  await sealed.page.keyboard.up('ArrowRight');
  const stopped = await sealed.stats();
  check('o selo segura a porta da torre', stopped.room === 'S3' && stopped.x > 1224, JSON.stringify(stopped));
  await sealed.shot('27-selo');
  const open = await openSave({ roomId: 'S3', doorId: 'tower', flags: ['demonio-derrotado'] });
  await open.page.keyboard.down('ArrowRight');
  await open.wait(900);
  await open.page.keyboard.up('ArrowRight');

  check('sem o demônio, a torre abre', await open.waitFor(async () => (await open.stats()).room === 'S7'));
}

/** Mata, ganha moedas, compra na loja, equipa no perfil e tudo fica guardado. */
async function shop() {
  const phone = await openSave({ roomId: 'S2', version: 4, coins: 395, kills: 0, swords: ['shadow'], sword: 'shadow' });
  const { page } = phone;
  const coins = () => page.locator('.hud-coins b').textContent();
  await page.keyboard.down('ArrowRight');
  const limit = Date.now() + 25000;
  while (Date.now() < limit && (await coins()) === '395') {
    await page.keyboard.press('KeyJ');
    await phone.wait(140);
  }
  await page.keyboard.up('ArrowRight');
  check('matar um inimigo dá 10 moedas', await phone.waitFor(async () => (await coins()) === '405'), await coins());

  await page.getByRole('button', { name: 'Perfil e espadas' }).tap();
  check('o botão das espadas abre o perfil', await page.locator('.profile').isVisible());
  check('a mochila começa com uma espada', (await page.locator('.bag-cell:not(.is-empty)').count()) === 1);
  await phone.wait(900);
  await phone.shot('33-perfil');
  await page.locator('.hero-tab', { hasText: 'Loja' }).tap();
  await page.locator('.shop-card', { hasText: 'Fim dos Tempos' }).tap();
  await page.locator('.shop-act').tap();
  check('sem moedas não compra', (await page.locator('.shop-act').textContent()).startsWith('Faltam'));
  await page.locator('.shop-card', { hasText: 'Lâmina de Cristal' }).tap();
  await phone.shot('34-loja');
  await page.locator('.shop-act').tap();
  await phone.wait(500);
  await phone.shot('35-comprou');
  const bought = await phone.saved();
  check('a compra desconta e fica guardada', bought.coins === 5 && bought.swords.join() === 'shadow,crystal');
  await page.locator('.hero-tab', { hasText: 'Perfil' }).tap();
  await page.locator('.bag-cell').nth(1).tap();
  await page.getByRole('button', { name: 'Equipar' }).tap();
  check('equipar muda a espada', (await phone.saved()).sword === 'crystal');
  await phone.wait(900);
  await phone.shot('36-equipou');
  await page.getByRole('button', { name: 'Fechar' }).tap();
  check('fechar volta ao jogo', await page.locator('.touch').isVisible());

  // No título, sem jogo aberto, a loja usa o mesmo save.
  await page.reload();
  await page.getByRole('button', { name: 'Continuar', exact: true }).tap();
  await page.locator('.hero-tab', { hasText: 'Perfil' }).tap();
  check('o perfil também abre no título', (await page.locator('.bag-cell:not(.is-empty)').count()) === 2);
  check('com as moedas do save', (await page.locator('.hero-purse b').textContent()) === '5');
  await page.locator('.bag-cell').nth(0).tap();
  await page.getByRole('button', { name: 'Equipar' }).tap();
  const { sword, roomId } = await phone.saved();
  check('e a troca fica guardada', sword === 'shadow' && roomId === 'S2');
}

/** Poção, arco, artefato e anéis: compra, usa na luta e confere o save. */
async function loot() {
  const hero = { version: 6, kills: 0, coins: 1000, swords: ['shadow'], sword: 'shadow', blessings: [], shrines: [] };
  const talk = { heard: [], talks: 0, toldDeaths: 0, killer: null, camps: ['S3'] };
  const flags = ['demonio-derrotado'];
  const phone = await openSave({ ...hero, ...talk, flags, roomId: 'S2', health: 60, flasks: 0 });
  const { page } = phone;
  const arrow = page.locator('.touch-shoot');
  check('sem arco não há botão Flecha', !(await arrow.isVisible()));
  await page.getByRole('button', { name: 'Perfil e espadas' }).tap();
  await page.locator('.hero-tab', { hasText: 'Loja' }).tap();
  const section = (name) => page.locator('.shop .section-tab', { hasText: name }).tap();
  const act = page.locator('.shop-act');
  await section('Magia');
  await act.tap();
  await act.tap();
  const potions = await phone.saved();
  check('a poção custa 10 moedas', potions.potions === 2 && potions.coins === 980);
  await page.locator('.shop-card', { hasText: 'Pena do Corvo' }).tap();
  await act.tap();
  await act.tap();
  check('o artefato comprado pode ser usado', (await phone.saved()).worn.join() === 'feather');
  await section('Arcos');
  await act.tap();
  await act.tap();
  const armed = await phone.saved();
  check('e o arco fica equipado', armed.bow === 'ebony' && armed.coins === 280, JSON.stringify(armed.coins));
  await phone.wait(700);
  await phone.shot('37-arcos');
  await page.locator('.hero-tab', { hasText: 'Conquistas' }).tap();
  await phone.wait(900);
  check('o anel do demônio já é dele', (await page.locator('.ring-shrine.is-won').count()) === 1);
  check('com o nome', (await page.locator('.ring-title').textContent()) === 'Olho do Chifrudo');
  await phone.shot('38-aneis');
  await page.getByRole('button', { name: 'Fechar' }).tap();

  check('o botão Flecha aparece', await arrow.isVisible());
  await phone.tap('heal');
  check('a poção cura sem frasco', await phone.waitFor(async () => (await phone.health()) > 80, 4000));
  const coins = () => page.locator('.hud-coins b').textContent();
  const before = await coins();
  const limit = Date.now() + 25000;
  await page.keyboard.down('ArrowRight');
  await phone.wait(900);
  await page.keyboard.up('ArrowRight');
  while (Date.now() < limit && (await coins()) === before) {
    // Um empurrão pode jogá-lo de volta pela porta, e na outra sala só há o boneco de treino.
    if ((await phone.stats()).room !== 'S2') {
      await page.keyboard.down('ArrowRight');
      await phone.waitFor(async () => (await phone.stats()).room === 'S2', 5000);
      await phone.wait(700);
      await page.keyboard.up('ArrowRight');
    }
    await phone.tap('shoot');
    await phone.wait(450);
  }
  await phone.shot('39-flecha');
  check('a flecha mata um inimigo', (await coins()) !== before);
}

/** Cada espada da loja solta o golpe dela. */
async function specials() {
  const ids = ['candle', 'wood', 'crystal', 'corn', 'shell', 'spider', 'water', 'floral', 'witch', 'ember'];
  ids.push('flesh', 'horn', 'elemental');
  const phone = await openSave({
    roomId: 'S2',
    version: 4,
    coins: 0,
    kills: 0,
    swords: ['shadow', ...ids],
    sword: ids[0],
  });
  const { page } = phone;
  await page.locator('.debug-button').first().tap();
  await page.getByRole('button', { name: /Invencível/ }).tap();
  const shown = [];
  for (let i = 0; i < ids.length; i++) {
    await page.getByRole('button', { name: 'Perfil e espadas' }).tap();
    if (i > 0) {
      await page
        .locator('.bag-cell')
        .nth(i + 1)
        .tap();
      await page.getByRole('button', { name: 'Equipar' }).tap();
    }
    await page.getByRole('button', { name: 'Fechar' }).tap();
    await page.getByRole('button', { name: 'Encher fervor' }).tap();
    await page.keyboard.press('KeyI');
    await phone.waitFor(async () => {
      const name = await page.locator('.special-name').textContent();
      return name && name !== shown.at(-1);
    });
    shown.push(await page.locator('.special-name').textContent());
    await phone.wait(900);
  }
  check('os 13 golpes especiais saem, cada um com o seu nome', new Set(shown).size === 13, shown.join(', '));
}

// ---------- Etapa 6: sineira, bênçãos e relíquia ----------
async function ringer() {
  const phone = await openSave({});
  check('perto da sineira aparece o botão Usar', await phone.reach(408));
  await phone.tap('interact');
  const talk = phone.page.locator('.talk');
  check('ela começa a falar', await phone.waitFor(() => talk.isVisible()));
  const who = () => talk.getAttribute('data-who');
  await phone.wait(1800);
  await phone.shot('60-sineira');
  check('e o texto aparece inteiro', (await phone.page.locator('.talk-text').textContent()).includes('enxofre'));
  const speakers = new Set([await who()]);
  for (let i = 0; i < 16 && (await talk.isVisible()); i++) {
    await phone.page.touchscreen.tap(420, 200);
    await phone.wait(150);
    if (await talk.isVisible()) speakers.add(await who());
  }
  check('os dois conversam e a conversa termina', speakers.size === 2 && !(await talk.isVisible()));
  const { heard, talks } = await phone.saved();
  check('ela não se apresenta de novo', heard.includes('first') && talks === 1);
}

async function blessing() {
  const phone = await openSave({ roomId: 'S7', doorId: 'east' });
  check('perto do sino aparece o botão Usar', await phone.reach(536));
  await phone.tap('interact');
  const cards = phone.page.locator('.blessing-card');
  check('o sino oferece três bênçãos', await phone.waitFor(async () => (await cards.count()) === 3));
  await phone.wait(1000);
  await phone.shot('61-bencaos');
  const name = await cards.nth(1).locator('.blessing-name').textContent();
  const box = await cards.nth(1).boundingBox();
  await phone.page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  const icons = phone.page.locator('.hud-blessing');
  check('a escolhida aparece no alto da tela', await phone.waitFor(async () => (await icons.count()) === 1));
  await phone.waitFor(() => phone.page.locator('.blessing-screen').isHidden());
  await phone.shot('62-bencao-ativa');
  const { blessings, shrines } = await phone.saved();
  check('e fica salva', blessings.length === 1 && shrines.join() === 'S7');
  const icon = await icons.first().boundingBox();
  await phone.page.touchscreen.tap(icon.x + icon.width / 2, icon.y + icon.height / 2);
  check(
    'tocar no medalhão explica a bênção',
    await phone.waitFor(async () => (await phone.page.locator('.toast').textContent()).startsWith(name)),
  );
  await phone.wait(300);
  check('o sino se cala depois da escolha', !(await phone.canUse()));
}

/** Save da versão 5, com uma bênção ativa: morrer leva a bênção e anota quem matou. */
async function bereft() {
  const extra = { heard: ['first'], talks: 1, toldDeaths: 0, killer: null, blessings: ['toll'], shrines: ['S4'] };
  const hero = { version: 5, kills: 0, coins: 0, swords: ['shadow'], sword: 'shadow', abilities: ['doubleJump'] };
  const phone = await openSave({ ...hero, ...extra, roomId: 'S1', doorId: 'east', health: 10 });
  const icons = phone.page.locator('.hud-blessing');
  check('a bênção do save aparece', (await icons.count()) === 1);
  await phone.walk(600);
  check('morrer volta ao altar', await phone.waitFor(async () => (await phone.stats()).room === 'S3', 9000));
  const { blessings, shrines, killer } = await phone.saved();
  check('e leva as bênçãos', blessings.length === 0 && shrines.length === 0 && (await icons.count()) === 0);
  check('os espinhos levam a culpa', killer === 'spikes', killer);
  await phone.wait(400);
  await phone.reach(408);
  await phone.tap('interact');
  await phone.wait(900);
  check('e a sineira comenta', /spinhos/.test(await phone.page.locator('.talk-text').textContent()));
}

async function relic() {
  const phone = await openSave({ roomId: 'S10', doorId: 'west', health: 50 });
  await phone.walk(215);
  await phone.page.keyboard.down('ArrowRight');
  for (let i = 0; i < 2; i++) {
    await phone.page.keyboard.press('Space', { delay: 160 });
    await phone.wait(60);
  }
  await phone.waitFor(async () => (await phone.stats()).x > 290);
  await phone.page.keyboard.up('ArrowRight');
  check('o coração espera em cima do altar', await phone.reach(328));
  await phone.shot('63-reliquia');
  await phone.tap('interact');
  check('pegar enche a vida', await phone.waitFor(async () => (await phone.health()) === 100));
  check('e avisa a nova vida máxima', /120/.test(await phone.page.locator('.toast').textContent()));
  check('a marca fica salva', (await phone.saved()).flags.includes('relicario'));
  await phone.wait(1200);
  await phone.shot('64-reliquia-vazia');
  check('só dá para pegar uma vez', !(await phone.canUse()));
}

const scenarios = {
  ringer,
  blessing,
  bereft,
  relic,
  controls,
  journey,
  keyboard,
  fight,
  fall,
  arenas,
  world,
  danger,
  boss,
  portal,
  portalAgain,
  vale,
  butchery,
  tombs,
  widow,
  widowPortal,
  vomit,
  vomitRooms,
  inferno,
  infernoRooms,
  lava,
  locks,
  arena,
  werewolf,
  bat,
  minotaur,
  melted,
  beelzebub,
  hellPortal,
  feasted,
  horde,
  grab,
  devour,
  tower,
  shop,
  loot,
  specials,
};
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
