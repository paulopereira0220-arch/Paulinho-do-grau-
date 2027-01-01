import { PixelCanvas } from '../art/PixelCanvas';
import { bodyPart, type BodyPart } from '../effects/bodyPart';
import { heroFrame } from './sprites/heroArt';

/** Da parte de trás para a da frente. */
export const HERO_PARTS = ['farArm', 'farLeg', 'nearLeg', 'torso', 'sword', 'nearArm', 'head'] as const;
export type HeroPart = (typeof HERO_PARTS)[number];

/** Vermelho do corte, no formato ABGR dos pixels. */
const WOUND = [0xff14109c, 0xff2a24c8, 0xff0c0a5e] as const;
/** Borda rasgada: os cortes nunca são retos. */
const jag = (at: number): number => [0, 2, 1, 3, 1, 2][at % 6]!;

/** A que pedaço pertence cada pixel do quadro parado. A capa sai junto com o braço de trás. */
function partAt(x: number, y: number): HeroPart {
  if (x >= 80 && y >= 56) return 'sword';
  if (x >= 52 && x < 69 && y < 52 + jag(x)) return 'head';
  if (x >= 67 + jag(y)) return 'nearArm';
  if (x < 46 + jag(y) && y < 71) return 'farArm';
  if (x < 42 && y < 82) return 'farArm';
  if (y < 69 + jag(x)) return 'torso';
  return x < 57 ? 'farLeg' : 'nearLeg';
}

/** Corta o desenho em pedaços. Só a beirada de cada corte ganha sangue. */
export function cutHero(source: PixelCanvas): { name: HeroPart; canvas: PixelCanvas }[] {
  const { width, height } = source;
  const pieces = HERO_PARTS.map((name) => ({ name, canvas: new PixelCanvas(width, height) }));
  source.data.forEach((value, i) => {
    if (!value) return;
    const [x, y] = [i % width, Math.floor(i / width)];
    const part = partAt(x, y);
    const isCut =
      part !== 'sword' &&
      [i - 1, i + 1, i - width, i + width].some((n) => {
        const other = partAt(n % width, Math.floor(n / width));
        return source.data[n] && other !== part && other !== 'sword';
      });
    pieces.find(({ name }) => name === part)!.canvas.data[i] = isCut ? WOUND[(x * 3 + y) % 3]! : value;
  });
  return pieces;
}

let parts: BodyPart[] | null = null;
/** O Paulinho separado em pedaços, para a cena em que o demônio o despedaça. */
export const heroParts = (): BodyPart[] =>
  (parts ??= cutHero(heroFrame(0)).map(({ name, canvas }) => bodyPart(name, canvas)));

/** O braço esticado da estocada, sem a espada, copiado pixel por pixel: é a mão livre do agarrão. */
const ARM = { frame: 34, x: 76, y: 56, width: 19, height: 7 } as const;
export function heroArm(): PixelCanvas {
  const source = heroFrame(ARM.frame);
  const arm = new PixelCanvas(ARM.width, ARM.height);
  for (let y = 0; y < ARM.height; y++) {
    const from = (ARM.y + y) * source.width + ARM.x;
    arm.data.set(source.data.subarray(from, from + ARM.width), y * ARM.width);
  }
  return arm;
}
