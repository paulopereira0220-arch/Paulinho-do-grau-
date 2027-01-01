import { STEP_SECONDS } from '../src/core/FixedStepper';
import type { PhysicsBody } from '../src/player/PlayerMotor';
import type { SaveStorage } from '../src/services/SaveManager';

/** Corpo falso sobre um chão plano em y = 0. Move igual ao Phaser: posição += velocidade * tempo. */
export class FakeBody implements PhysicsBody {
  x = 0;
  y = 0;
  onFloor = true;
  onCeiling = false;
  private vx = 0;
  private vy = 0;

  setVelocity(x: number, y: number): void {
    this.vx = x;
    this.vy = y;
  }

  step(): void {
    this.x += this.vx * STEP_SECONDS;
    this.y += this.vy * STEP_SECONDS;
    this.onFloor = this.y >= 0;
    if (this.onFloor) this.y = 0;
  }
}

export function memoryStorage(initial: Record<string, string> = {}): SaveStorage & { data: Record<string, string> } {
  const data = { ...initial };
  return {
    data,
    getItem: (key) => data[key] ?? null,
    setItem: (key, value) => {
      data[key] = value;
    },
    removeItem: (key) => {
      delete data[key];
    },
  };
}
