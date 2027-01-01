import { describe, expect, it } from 'vitest';
import { STEP_SECONDS } from '../src/core/FixedStepper';
import { touchConfig } from '../src/data';
import { ACTIONS } from '../src/input/actions';
import { InputManager } from '../src/input/InputManager';
import { buttonAt, placeButtons } from '../src/input/touchLayout';
import { EventBus } from '../src/services/EventBus';

describe('InputManager', () => {
  const create = () => new InputManager(new EventBus(), 'touch');

  it('não perde um toque que começa e termina entre dois passos', () => {
    const input = create();
    input.press('jump', 'a');
    input.release('jump', 'a');
    input.tick(STEP_SECONDS);
    expect(input.justPressed('jump')).toBe(true);
    input.tick(STEP_SECONDS);
    expect([input.justPressed('jump'), input.justReleased('jump'), input.isHeld('jump')]).toEqual([false, true, false]);
  });

  it('com dois dedos na mesma ação, só solta quando os dois saem', () => {
    const input = create();
    input.press('attack', 'a');
    input.press('attack', 'b');
    input.release('attack', 'a');
    input.tick(STEP_SECONDS);
    expect(input.isHeld('attack')).toBe(true);
    input.release('attack', 'b');
    input.tick(STEP_SECONDS);
    expect(input.isHeld('attack')).toBe(false);
  });

  it('aceita correr, pular e atacar juntos', () => {
    const input = create();
    for (const action of ['right', 'jump', 'attack'] as const) input.press(action, action);
    input.tick(STEP_SECONDS);
    expect([input.moveX, input.isHeld('jump'), input.isHeld('attack')]).toEqual([1, true, true]);
  });

  it('esquerda e direita juntas se anulam, e pausar solta tudo', () => {
    const input = create();
    input.press('left', 'a');
    input.press('right', 'b');
    input.tick(STEP_SECONDS);
    expect(input.moveX).toBe(0);
    input.releaseAll();
    input.tick(STEP_SECONDS);
    expect(input.isHeld('left')).toBe(false);
  });
});

describe('botões de toque', () => {
  // Do celular pequeno com barra do navegador até o grande em tela cheia.
  const screens = [
    [568, 280],
    [667, 331],
    [740, 360],
    [844, 390],
    [932, 430],
  ] as const;
  const safe = { left: 47, right: 47, bottom: 21 };

  it.each(screens)('em %ix%i nenhum botão sai da tela, encosta em outro ou invade o direcional', (width, height) => {
    const buttons = placeButtons(touchConfig, width, height, safe, new Set(ACTIONS));
    const stickEdge = (width * touchConfig.stick.zoneWidthPercent) / 100;
    for (const button of buttons) {
      const radius = button.size / 2;
      expect(button.y - radius, button.label).toBeGreaterThanOrEqual(0);
      expect(button.y + radius, button.label).toBeLessThanOrEqual(height);
      expect(button.x + radius, button.label).toBeLessThanOrEqual(width);
      expect(button.x - radius, button.label).toBeGreaterThanOrEqual(stickEdge);
      for (const other of buttons) {
        if (other === button) continue;
        const gap = Math.hypot(button.x - other.x, button.y - other.y) - radius - other.size / 2;
        expect(gap, `${button.label} x ${other.label}`).toBeGreaterThan(0);
      }
    }
  });

  it('respeita os tamanhos mínimos em pixels reais', () => {
    const size = (action: string) => touchConfig.buttons.find((button) => button.action === action)!.size;
    for (const action of ['attack', 'jump', 'dash', 'parry', 'dimensional'])
      expect(size(action)).toBeGreaterThanOrEqual(56);
    for (const action of ['heal', 'interact']) expect(size(action)).toBeGreaterThanOrEqual(44);
  });

  it('aceita o toque um pouco fora do desenho e escolhe o botão mais próximo', () => {
    const buttons = [
      { action: 'jump' as const, label: 'A', x: 100, y: 100, size: 60 },
      { action: 'dash' as const, label: 'B', x: 170, y: 100, size: 60 },
    ];
    expect(buttonAt(buttons, 62, 100, 1.35)).toBe('jump');
    expect(buttonAt(buttons, 133, 100, 1.35)).toBe('jump');
    expect(buttonAt(buttons, 138, 100, 1.35)).toBe('dash');
    expect(buttonAt(buttons, 100, 200, 1.35)).toBeNull();
  });
});
