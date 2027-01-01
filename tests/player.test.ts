import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import { playerConfig } from '../src/data';
import { InputManager } from '../src/input/InputManager';
import { Player } from '../src/player/Player';
import { EventBus } from '../src/services/EventBus';
import { FakeBody } from './helpers';

function setup() {
  const bus = new EventBus();
  const input = new InputManager(bus, 'touch');
  const body = new FakeBody();
  const player = new Player(playerConfig, body, input, bus);
  const step = () => {
    input.tick();
    player.fixedUpdate(STEP_SECONDS);
    body.step();
  };
  return { bus, input, body, player, step };
}

describe('jogador', () => {
  it('o pulo simples sobe a altura definida no JSON e fica abaixo de 6 tiles', () => {
    const { input, body, step } = setup();
    step();
    input.press('jump', 'dedo');
    let top = 0;
    for (let i = 0; i < 120; i++) {
      step();
      top = Math.min(top, body.y);
    }
    expect(-top).toBeGreaterThan(playerConfig.jumpHeight);
    expect(-top).toBeCloseTo(playerConfig.jumpHeight + playerConfig.jumpClearance, 0);
    expect(-top).toBeLessThan(6 * 16);
  });

  it('chega ao topo no tempo definido e cai mais rápido do que sobe', () => {
    const { input, body, step } = setup();
    input.press('jump', 'dedo');
    const heights: number[] = [];
    do {
      step();
      heights.push(body.y);
    } while (!body.onFloor);
    const topStep = heights.indexOf(Math.min(...heights)) + 1;
    expect(topStep * STEP_SECONDS).toBeCloseTo(playerConfig.timeToApex, 1);
    expect(heights.length - topStep).toBeLessThan(topStep);
  });

  it('passa pelos estados certos e avisa o pulo e a queda uma vez cada', () => {
    const { bus, input, player, step } = setup();
    const events: string[] = [];
    bus.on('player:jumped', () => events.push('pulou'));
    bus.on('player:landed', () => events.push('caiu'));
    const states = [player.state];
    input.press('right', 'direcional');
    step();
    states.push(player.state);
    input.press('jump', 'dedo');
    for (let i = 0; i < 90; i++) {
      step();
      if (states.at(-1) !== player.state) states.push(player.state);
    }
    expect(states).toEqual(['idle', 'run', 'jump', 'fall', 'run']);
    expect(events).toEqual(['pulou', 'caiu']);
  });

  it('segurar o botão não repete o pulo', () => {
    const { bus, input, step } = setup();
    let jumps = 0;
    bus.on('player:jumped', () => jumps++);
    input.press('jump', 'dedo');
    for (let i = 0; i < 240; i++) step();
    expect(jumps).toBe(1);
  });

  it('corre na velocidade definida e vira para o lado do movimento', () => {
    const { input, body, player, step } = setup();
    input.press('left', 'direcional');
    for (let i = 0; i < 60; i++) step();
    expect(body.x).toBeCloseTo(-playerConfig.runSpeed, 3);
    expect(player.facing).toBe(-1);
  });
});
