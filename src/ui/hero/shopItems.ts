import {
  artifactsConfig,
  bowsConfig,
  swordsConfig,
  type ArtifactConfig,
  type BowConfig,
  type SwordConfig,
} from '../../data';
import { paintArrow, paintBow, paintRelic } from '../../weapons/lootArt';
import type { Armory } from '../../weapons/Armory';
import { el } from '../dom';
import { POWER_ICONS } from './icons';
import { LootPicture, type Picture } from './LootPicture';
import { specialPicture } from './specialPicture';
import { SwordPicture } from './SwordPicture';
import { strengthOf } from './swordStats';

export type ShopSection = 'swords' | 'bows' | 'magic';
export const SECTIONS: readonly { id: ShopSection; label: string }[] = [
  { id: 'swords', label: 'Espadas' },
  { id: 'bows', label: 'Arcos' },
  { id: 'magic', label: 'Poção e artefatos' },
];

interface Trait {
  icon: () => HTMLElement;
  name: string;
  text: string;
}

/** Uma coisa da loja ou da mochila, seja espada, arco, artefato ou poção. */
export interface ShopItem {
  readonly id: string;
  readonly name: string;
  readonly lore: string;
  /** O que ela faz, em uma frase. */
  readonly brief: string;
  readonly price: number;
  readonly tone: string;
  readonly light: string;
  readonly traits: readonly Trait[];
  /** Nome e parte cheia de cada barra. */
  readonly bars: readonly (readonly [string, number])[];
  readonly bought: string;
  /** Palavra no cartão quando está em uso e, no botão, para usar e para tirar. null = não dá para tirar. */
  readonly words: { held: string; use: string; drop: string | null };
  picture(offset?: number): Picture;
  isOwned(): boolean;
  isHeld(): boolean;
  buy(): void;
  toggle(): void;
  /** Só a poção: quantas ele tem e quantas cabem. */
  stock?(): { count: number; limit: number };
}

const most = <T>(list: readonly T[], of: (one: T) => number) => Math.max(...list.map(of));
const icon = (markup: string) => () => {
  const element = el('span', 'trait-icon');
  element.innerHTML = markup;
  return element;
};
const pictureIcon = (picture: () => HTMLElement) => () => el('span', 'trait-icon', picture());

function swordItem(sword: SwordConfig, armory: Armory): ShopItem {
  const { id, name, text, price, colors, power, special, pace, reach } = sword;
  return {
    id,
    name,
    lore: text,
    brief: power.text,
    price,
    tone: colors.main,
    light: colors.light,
    traits: [
      { ...power, icon: icon(POWER_ICONS[power.kind]) },
      { ...special, icon: pictureIcon(() => specialPicture(sword)) },
    ],
    bars: [
      ['Força', strengthOf(sword) / most(swordsConfig, strengthOf)],
      ['Velocidade', 1 / pace / most(swordsConfig, (one) => 1 / one.pace)],
      ['Alcance', (30 + reach) / (30 + most(swordsConfig, (one) => one.reach))],
    ],
    bought: 'Nova espada no arsenal!',
    words: { held: 'Na mão', use: 'Equipar', drop: null },
    picture: (offset = 0) => new SwordPicture(id, offset),
    isOwned: () => armory.owns(sword),
    isHeld: () => armory.equipped.id === id,
    buy: () => void armory.buy(sword),
    toggle: () => armory.equip(sword),
  };
}

const bowDamage = ({ damage, arrows }: BowConfig) => damage * arrows;

function bowItem(bow: BowConfig, armory: Armory): ShopItem {
  const { id, name, text, price, colors, power, cooldown, speed } = bow;
  const arrow = () => new LootPicture((canvas, frame) => paintArrow(canvas, id, frame)).element;
  return {
    id,
    name,
    lore: text,
    brief: power.text,
    price,
    tone: colors.main,
    light: colors.light,
    traits: [
      { ...power, icon: pictureIcon(arrow) },
      {
        name: 'Botão Flecha',
        text: 'Aparece com o arco equipado. Mira sozinho e as flechas não acabam.',
        icon: icon('<svg viewBox="0 0 32 32" fill="currentColor"><path d="M4 26 20 10l-4-4h12v12l-4-4L8 30z"/></svg>'),
      },
    ],
    bars: [
      ['Força', bowDamage(bow) / most(bowsConfig, bowDamage)],
      ['Recarga', 1 / cooldown / most(bowsConfig, (one) => 1 / one.cooldown)],
      ['Voo', speed / most(bowsConfig, (one) => one.speed)],
    ],
    bought: 'Novo arco no arsenal!',
    words: { held: 'Equipado', use: 'Equipar', drop: 'Guardar' },
    picture: (offset) => new LootPicture((canvas, frame) => paintBow(canvas, id, frame), offset),
    isOwned: () => armory.ownsBow(bow),
    isHeld: () => armory.bow?.id === id,
    buy: () => void armory.buyBow(bow),
    toggle: () => armory.toggleBow(bow),
  };
}

function artifactItem(artifact: ArtifactConfig, armory: Armory): ShopItem {
  const { id, name, text, effect, price, tone } = artifact;
  const draw = (canvas: HTMLCanvasElement, frame: number) => paintRelic(canvas, id, frame);
  return {
    id,
    name,
    lore: text,
    brief: effect,
    price,
    tone,
    light: '#fff0d8',
    traits: [
      { name: 'Efeito', text: effect, icon: pictureIcon(() => new LootPicture(draw).element) },
      {
        name: `Até ${artifactsConfig.limit} ao mesmo tempo`,
        text: 'Ao usar mais um, sai o que está há mais tempo.',
        icon: icon(POWER_ICONS.hex),
      },
    ],
    bars: [],
    bought: 'Novo artefato!',
    words: { held: 'Em uso', use: 'Usar', drop: 'Tirar' },
    picture: (offset) => new LootPicture(draw, offset),
    isOwned: () => armory.ownsArtifact(artifact),
    isHeld: () => armory.wears(id),
    buy: () => void armory.buyArtifact(artifact),
    toggle: () => armory.toggleArtifact(artifact),
  };
}

function potionItem(armory: Armory): ShopItem {
  const { name, text, effect, price, carry, tone } = artifactsConfig.potion;
  const draw = (canvas: HTMLCanvasElement, frame: number) => paintRelic(canvas, 'potion', frame);
  return {
    id: 'potion',
    name,
    lore: text,
    brief: effect,
    price,
    tone,
    light: '#ffd8d0',
    traits: [{ name: 'Efeito', text: effect, icon: pictureIcon(() => new LootPicture(draw).element) }],
    bars: [],
    bought: 'Mais uma poção!',
    words: { held: '', use: '', drop: null },
    picture: (offset) => new LootPicture(draw, offset),
    isOwned: () => false,
    isHeld: () => false,
    buy: () => void armory.buyPotion(),
    toggle: () => undefined,
    stock: () => ({ count: armory.potions, limit: carry }),
  };
}

/** Tudo o que existe, na ordem em que aparece. */
export function createItems(armory: Armory): Record<ShopSection, ShopItem[]> {
  return {
    swords: swordsConfig.map((sword) => swordItem(sword, armory)),
    bows: bowsConfig.map((bow) => bowItem(bow, armory)),
    magic: [potionItem(armory), ...artifactsConfig.items.map((artifact) => artifactItem(artifact, armory))],
  };
}

/** Fileira de botões que troca de seção. */
export function sectionTabs(
  labels: readonly { id: ShopSection; label: string }[],
  onPick: (section: ShopSection) => void,
): { element: HTMLElement; mark(section: ShopSection): void } {
  const buttons = labels.map(({ id, label }) => {
    const button = el('button', 'section-tab', label);
    button.type = 'button';
    button.addEventListener('click', () => onPick(id));
    return { id, button };
  });
  return {
    element: el('nav', 'section-tabs', ...buttons.map(({ button }) => button)),
    mark: (section) => {
      for (const { id, button } of buttons) button.classList.toggle('is-active', id === section);
    },
  };
}
