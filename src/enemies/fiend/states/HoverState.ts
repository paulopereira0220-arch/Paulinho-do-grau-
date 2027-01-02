import type { Fiend } from '../Fiend';
import type { FiendState } from './types';

const CROWD_DISTANCE = 90;
/** Folga em volta da distância que ele procura manter. */
const SLACK = 35;
/** O mergulho só começa com as asas embaixo, que é como o desenho dele começa. */
const WINGS_DOWN = 0.12;
/** Até onde procura uma saída quando há uma plataforma no caminho. */
const ESCAPE = 320;

/** Lado mais próximo em que o corpo inteiro passa. */
function wayOut(x: number, isOpen: (at: number) => boolean): -1 | 0 | 1 {
  if (isOpen(x)) return 0;
  for (let d = 8; d < ESCAPE; d += 8) {
    if (isOpen(x - d)) return -1;
    if (isOpen(x + d)) return 1;
  }
  return 0;
}

function wayUp({ x, y, config, parts }: Fiend): -1 | 0 | 1 {
  const top = y - config.body.height - 6;
  const half = config.body.width / 2;
  return wayOut(x, (at) => !parts.solidAt(at - half, top) && !parts.solidAt(at + half, top));
}

/** Chão mais alto debaixo do corpo inteiro, e não só do meio. */
function floorAt(fiend: Fiend, x: number): number {
  const half = fiend.config.body.width / 2;
  return Math.min(fiend.floorUnder(x - half, fiend.y), fiend.floorUnder(x + half, fiend.y));
}

function isBlocked({ x, y, config, parts }: Fiend, side: number): boolean {
  const front = x + side * (config.body.width / 2 + 5);
  for (let d = 1; d < config.body.height; d += 12) if (parts.solidAt(front, y - d)) return true;
  return false;
}

/** Descida mais próxima do lado do Paulinho; se não houver, a do outro lado. */
function wayDown(fiend: Fiend, floor: number): -1 | 0 | 1 {
  const isOpen = (x: number) => floorAt(fiend, x) >= floor - 8;
  if (isOpen(fiend.x)) return 0;
  const toward = fiend.facing;
  for (let d = 8; d < ESCAPE; d += 8) if (isOpen(fiend.x + toward * d)) return toward;
  return toward === 1 ? -1 : 1;
}

/** Paira perto do Paulinho batendo as asas, contorna as plataformas e espera a hora de mergulhar. */
export const HoverState: FiendState = {
  name: 'stalk',
  enter(fiend) {
    fiend.motor.flying = true;
    fiend.clock = 0;
    fiend.step = 0;
  },
  update(fiend, dt) {
    const { config, motor, parts } = fiend;
    const { height, climb, beat } = config.flight!;
    fiend.facePlayer();
    fiend.clock = (fiend.clock + dt) % beat;
    const hisFloor = fiend.floorUnder(parts.player.x, parts.player.y - 4);
    const floor = Math.min(hisFloor, floorAt(fiend, fiend.x));
    const gap = floor - height - fiend.y;
    let rise = Math.max(-climb, Math.min(climb, gap * 4));
    const near = fiend.playerDistance < config.keep - SLACK;
    const far = fiend.playerDistance > config.keep + SLACK;
    // Sem espaço para recuar, passa por cima dele e vai para o lado aberto. `step` guarda esse lado até ele se afastar.
    if (!near) fiend.step = 0;
    else if (isBlocked(fiend, fiend.step || -fiend.facing)) fiend.step = -(fiend.step || -fiend.facing);
    let side: number = near
      ? fiend.step || -fiend.facing
      : parts.pack.crowding(fiend, CROWD_DISTANCE) || (far ? fiend.facing : 0);
    if (gap < -12) side = wayUp(fiend) || side;
    else if (floor < hisFloor - 8 && !fiend.hasSight(-config.body.height / 2)) side = wayDown(fiend, hisFloor) || side;
    if (side !== 0 && far && isBlocked(fiend, side)) rise = -climb;
    motor.fly(side * config.walkSpeed, rise, dt);
    return fiend.clock < WINGS_DOWN ? fiend.chooseMove() : null;
  },
};
