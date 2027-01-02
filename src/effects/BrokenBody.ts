import type Phaser from 'phaser';
import type { EventBus } from '../services/EventBus';
import type { BodyPart } from './bodyPart';
import { snap } from '../core/pixelSnap';

const GRAVITY = 820;
const QUARTER = Math.PI / 2;
/** Até quanto um pedaço sobe para sair do chão em que afundou. Dentro de uma parede não há fim: sem limite, o jogo travava. */
const MAX_CLIMB = 32;

interface Piece {
  part: BodyPart;
  image: Phaser.GameObjects.Image;
  loose: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  nextDrop: number;
  /** Inclinação e tamanho próprios de uma peça trocada. */
  lean: number;
  size: number;
}

export interface BodyPlace {
  /** Ponto dos pés. */
  x: number;
  y: number;
  facing: 1 | -1;
  rotation?: number;
}

/** Corpo feito de pedaços: inteiro, ele se move junto; cada pedaço arrancado voa, quica e sangra sozinho. */
export class BrokenBody<Name extends string> {
  private readonly pieces: Map<Name, Piece>;
  private place: Required<BodyPlace> = { x: 0, y: 0, facing: 1, rotation: 0 };

  constructor(
    scene: Phaser.Scene,
    texture: string,
    parts: readonly BodyPart[],
    /** Os pés dentro da imagem. */
    private readonly feet: { x: number; y: number },
    private readonly scale: number,
    depth: number,
    private readonly bus: EventBus,
    private readonly solidAt: (x: number, y: number) => boolean,
  ) {
    this.pieces = new Map(
      parts.map((part) => {
        const image = scene.add
          .image(0, 0, texture, part.name)
          .setOrigin(part.pivot.x / part.canvas.width, part.pivot.y / part.canvas.height)
          .setDepth(depth);
        return [
          part.name as Name,
          {
            part,
            image,
            loose: false,
            x: 0,
            y: 0,
            vx: 0,
            vy: 0,
            spin: 0,
            nextDrop: 0,
            lean: 0,
            size: 1,
          } satisfies Piece,
        ];
      }),
    );
  }

  /** Troca o desenho de uma peça (a espada comprada no lugar da antiga). `origin` é o ponto preso ao corpo. */
  replace(
    name: Name,
    look: { texture: string; frame: string; origin: { x: number; y: number } },
    place: { at: { x: number; y: number }; angle: number; scale: number; half: { x: number; y: number } },
  ): void {
    const piece = this.pieces.get(name)!;
    piece.image.setTexture(look.texture, look.frame).setOrigin(look.origin.x, look.origin.y);
    piece.part = { ...piece.part, pivot: place.at, half: place.half };
    Object.assign(piece, { lean: place.angle, size: place.scale });
  }

  /** Posição do corpo. Só leva junto o que ainda não foi arrancado. */
  moveTo({ x, y, facing, rotation = 0 }: BodyPlace): void {
    this.place = { x, y, facing, rotation };
    const [cos, sin] = [Math.cos(rotation), Math.sin(rotation)];
    for (const piece of this.pieces.values()) {
      if (piece.loose) continue;
      const dx = (piece.part.pivot.x - this.feet.x) * this.scale * facing;
      const dy = (piece.part.pivot.y - this.feet.y) * this.scale;
      piece.x = x + dx * cos - dy * sin;
      piece.y = y + dx * sin + dy * cos;
      piece.image.setRotation(rotation + piece.lean * facing);
      this.draw(piece);
    }
  }

  /** Arranca um pedaço. Com tamanho 0 ele só se solta, sem sangue (a espada, por exemplo). */
  rip(name: Name, vx: number, vy: number, size = 1): void {
    const piece = this.pieces.get(name)!;
    if (piece.loose) return;
    this.freeFromWall(piece);
    Object.assign(piece, { loose: true, vx, vy, spin: (vx / 26) * (0.7 + Math.random() * 0.6) });
    if (size > 0) this.bus.emit('gore:rip', { x: piece.x, y: piece.y, direction: vx < 0 ? -1 : 1, size });
  }

  /** Jato de sangue do lugar onde o pedaço está (ou estava). */
  bleed(name: Name, count: number, power: number): void {
    const { part } = this.pieces.get(name)!;
    const { x, y, facing, rotation } = this.place;
    const dx = (part.pivot.x - this.feet.x) * this.scale * facing * 0.6;
    const dy = (part.pivot.y - this.feet.y) * this.scale;
    this.bus.emit('gore:spray', {
      x: x + dx * Math.cos(rotation) - dy * Math.sin(rotation),
      y: y + dx * Math.sin(rotation) + dy * Math.cos(rotation),
      direction: Math.random() < 0.5 ? -1 : 1,
      count,
      power,
    });
  }

  tint(color: number | null): void {
    for (const { image } of this.pieces.values()) {
      if (color === null) image.clearTint();
      else image.setTintFill(color);
    }
  }

  setAlpha(alpha: number): void {
    for (const { image } of this.pieces.values()) image.setAlpha(alpha);
  }

  update(dt: number): void {
    for (const piece of this.pieces.values()) if (piece.loose) this.fly(piece, dt);
  }

  destroy(): void {
    for (const { image } of this.pieces.values()) image.destroy();
  }

  /** Corpo encostado na parede: o pedaço que ficou dentro dela volta na direção do corpo antes de voar. */
  private freeFromWall(piece: Piece): void {
    const gap = this.place.x - piece.x;
    for (let moved = 0; moved < Math.abs(gap) && this.solidAt(piece.x, piece.y); moved++) piece.x += Math.sign(gap);
  }

  private fly(piece: Piece, dt: number): void {
    const { image, part } = piece;
    // Pedaço comprido sempre termina deitado: a volta mais próxima em que o lado fino fica para baixo.
    const tall = part.half.y > part.half.x ? 1 : 0;
    const flat = Math.round((image.rotation / QUARTER - tall) / 2) * 2 + tall;
    const lying = Math.min(part.half.x, part.half.y) * this.scale;
    const before = piece.x;
    piece.vy += GRAVITY * dt;
    piece.x += piece.vx * dt;
    piece.y += piece.vy * dt;
    if (this.solidAt(piece.x + Math.sign(piece.vx) * 6, piece.y)) {
      piece.x = before;
      piece.vx *= -0.35;
      piece.spin *= -0.6;
    }
    const grounded = piece.vy > 0 && this.solidAt(piece.x, piece.y + lying);
    if (grounded) {
      if (piece.vy > 120) {
        this.bus.emit('gore:spray', {
          x: piece.x,
          y: piece.y,
          direction: piece.vx < 0 ? -1 : 1,
          count: 6,
          power: 0.6,
        });
      }
      for (let up = 0; up < MAX_CLIMB && this.solidAt(piece.x, piece.y + lying - 1); up++) piece.y -= 1;
      piece.vy = piece.vy > 120 ? piece.vy * -0.32 : 0;
      piece.vx *= 0.6;
      // Ele assenta deitado em vez de parar na quina.
      piece.spin = (flat * QUARTER - image.rotation) * 9;
    }
    image.rotation += piece.spin * dt;
    piece.nextDrop -= dt;
    if (piece.nextDrop <= 0 && Math.abs(piece.vy) + Math.abs(piece.vx) > 60) {
      piece.nextDrop = 0.05;
      this.bus.emit('gore:spray', { x: piece.x, y: piece.y, direction: 1, count: 1, power: 0.2 });
    }
    this.draw(piece);
  }

  private draw({ image, x, y, size }: Piece): void {
    const scale = this.scale * size;
    image.setPosition(snap(x), snap(y)).setScale(this.place.facing * scale, scale);
  }
}
