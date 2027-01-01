import { STEP_SECONDS } from '../src/core/FixedStepper';
import type { AbilityId } from '../src/abilities/abilities';
import { CombatSystem } from '../src/core/combat/CombatSystem';
import { combatConfig, playerConfig } from '../src/data';
import type { EnemyParts } from '../src/enemies/Enemy';
import { Projectiles } from '../src/enemies/projectiles/Projectiles';
import { Pack } from '../src/enemies/shared/Pack';
import { InputManager } from '../src/input/InputManager';
import { Player } from '../src/player/Player';
import type { PhysicsBody } from '../src/player/PlayerMotor';
import { EventBus } from '../src/services/EventBus';
import type { SaveStorage } from '../src/services/SaveManager';
import { Vitals } from '../src/services/Vitals';
import { isSolid, TILE_SIZE, type RoomData } from '../src/world/roomData';

/** Corpo falso sobre um chão plano (mude `floor` para Infinity para tirar o chão). Move igual ao Phaser: posição += velocidade * tempo. */
export class FakeBody implements PhysicsBody {
  x = 0;
  y = 0;
  floor = 0;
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
    this.onFloor = this.y >= this.floor;
    if (this.onFloor) this.y = this.floor;
  }
}

/** Um jogador completo sem Phaser, pronto para receber comandos. */
export function createPlayer(
  body: PhysicsBody,
  abilities: readonly AbilityId[] = [],
  extra: Partial<ConstructorParameters<typeof Player>[0]> = {},
) {
  const bus = new EventBus();
  const input = new InputManager(bus, 'touch');
  const vitals = new Vitals(combatConfig, bus);
  const system = new CombatSystem(bus, combatConfig.criticalMultiplier);
  const player = new Player({
    config: playerConfig,
    combatConfig,
    body,
    input,
    bus,
    vitals,
    system,
    abilities: { hasAbility: (id) => abilities.includes(id) },
    ...extra,
  });
  return { bus, input, vitals, system, player };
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

/** Corpo com a colisão de uma sala de verdade. `x` é o centro e `y` são os pés, em pixels. */
export class RoomBody implements PhysicsBody {
  onFloor = false;
  onCeiling = false;
  private vx = 0;
  private vy = 0;

  constructor(
    private readonly room: RoomData,
    public x: number,
    public y: number,
    private readonly size = playerConfig.body,
  ) {}

  setVelocity(x: number, y: number): void {
    this.vx = x;
    this.vy = y;
  }

  step(): void {
    const { width, height } = this.size;
    const dx = this.vx * STEP_SECONDS;
    if (!this.hits(this.x + dx, this.y)) this.x += dx;
    else if (dx > 0) this.x = Math.round((this.x + width / 2) / TILE_SIZE) * TILE_SIZE - width / 2;
    else this.x = Math.round((this.x - width / 2) / TILE_SIZE) * TILE_SIZE + width / 2;

    const dy = this.vy * STEP_SECONDS;
    const blocked = this.hits(this.x, this.y + dy);
    this.onFloor = blocked && dy > 0;
    this.onCeiling = blocked && dy < 0;
    if (!blocked) this.y += dy;
    else if (dy > 0) this.y = Math.floor((this.y + dy) / TILE_SIZE) * TILE_SIZE;
    else this.y = Math.ceil((this.y + dy - height) / TILE_SIZE) * TILE_SIZE + height;
  }

  private hits(x: number, y: number): boolean {
    const { width, height } = this.size;
    const edge = 0.001;
    for (let ty = Math.floor((y - height + edge) / TILE_SIZE); ty <= Math.floor((y - edge) / TILE_SIZE); ty++) {
      const from = Math.floor((x - width / 2 + edge) / TILE_SIZE);
      for (let tx = from; tx <= Math.floor((x + width / 2 - edge) / TILE_SIZE); tx++) {
        if (isSolid(this.room, tx, ty)) return true;
      }
    }
    return false;
  }
}

/** O que um inimigo recebe ao nascer, sobre um chão plano e sem sorte: `random` é sempre 0.5. */
export function enemyParts(
  { system, bus, player }: Pick<ReturnType<typeof createPlayer>, 'system' | 'bus' | 'player'>,
  x: number,
  y: number,
  changes: Partial<EnemyParts> = {},
): EnemyParts {
  const solidAt = changes.solidAt ?? ((_x: number, py: number) => py >= 0);
  return {
    system,
    bus,
    player,
    x,
    y,
    solidAt,
    projectiles: new Projectiles(system, bus, solidAt),
    pack: new Pack(),
    sees: () => true,
    random: () => 0.5,
    createBody: (bx, by) => Object.assign(new FakeBody(), { x: bx, y: by }),
    ...changes,
  };
}
