import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import { BrokenBody } from '../src/effects/BrokenBody';
import type { BodyPart } from '../src/effects/bodyPart';
import { EventBus } from '../src/services/EventBus';

const FLOOR = 200;
const WALL = 300;
/** Como na sala de verdade: dos lados é parede, sem fim para cima. */
const solidAt = (x: number, y: number) => x < 0 || x >= WALL || y >= FLOOR;

/** Imagem de mentira: só guarda a posição que o corpo manda desenhar. */
const fakeImage = () => {
  const image = { x: 0, y: 0, rotation: 0 };
  const chain = {
    setOrigin: () => image,
    setDepth: () => image,
    setScale: () => image,
    setRotation: (rotation: number) => Object.assign(image, { rotation }),
    setPosition: (x: number, y: number) => Object.assign(image, { x, y }),
  };
  return Object.assign(image, chain);
};

function bodyAt(x: number) {
  const image = fakeImage();
  const scene = { add: { image: () => image } } as unknown as Phaser.Scene;
  const arm = {
    name: 'arm',
    canvas: { width: 100, height: 100 },
    pivot: { x: 90, y: 50 },
    half: { x: 12, y: 6 },
  } as BodyPart;
  const body = new BrokenBody<'arm'>(scene, 'corpo', [arm], { x: 50, y: 100 }, 1, 1, new EventBus(), solidAt);
  body.moveTo({ x, y: FLOOR, facing: 1 });
  const fly = (seconds: number) => {
    for (let time = 0; time < seconds; time += STEP_SECONDS) body.update(STEP_SECONDS);
  };
  return { body, image, fly };
}

describe('corpo despedaçado', () => {
  it('encostado na parede, o pedaço sai dela e cai no chão, sem travar o jogo', () => {
    const { body, image, fly } = bodyAt(WALL - 20);
    expect(solidAt(image.x, image.y)).toBe(true);
    body.rip('arm', 120, -200);
    fly(4);
    expect(image.x).toBeLessThan(WALL);
    expect(Math.abs(FLOOR - image.y)).toBeLessThan(12);
  });
});
