import { combatConfig, heroesConfig, ringsConfig, type HeroConfig } from '../../data';
import type { Services } from '../../services';
import { el } from '../dom';
import { ICONS } from '../Hud';
import { HeroFigure } from './HeroFigure';
import type { HeroPortrait } from './HeroPortrait';
import { DOUBLE_JUMP_ICON } from './icons';
import paulinho from './images/heroes/paulinho.webp';
import shadows from './images/heroes/shadows.webp';
import type { Picture } from './LootPicture';
import type { ShopItem, ShopSection } from './shopItems';
import { strengthOf } from './swordStats';
import { swordById } from '../../weapons/swords';

const FACES: Record<HeroConfig['id'], string> = { paulinho };
/** Quantas sombras diferentes existem na folha. */
const SHADOWS = 8;
/** Roxo dos cristais da armadura, no círculo atrás dele. */
const AURA = [0.56, 0.3, 1] as const;
const icon = (name: keyof typeof ICONS) => `<svg viewBox="0 0 32 32">${ICONS[name]}</svg>`;
const MOVES: readonly (readonly [string, string])[] = [
  ['Dash', icon('dash')],
  ['Pulo 2x', DOUBLE_JUMP_ICON],
  ['Aparar', icon('parry')],
  ['Agarrão', icon('grab')],
  ['Corte', icon('dimensional')],
];

/** Escolha de herói: os rostos à esquerda, o escolhido no meio e a ficha dele à direita. */
export class HeroesPage {
  readonly element: HTMLElement;
  private readonly tiles: HTMLButtonElement[];
  private readonly stage: HTMLElement;
  private readonly figure = new HeroFigure();
  private readonly shadow = shadowOf(0, 'heroes-shadow');
  private readonly name = el('h2', 'heroes-name');
  private readonly text = el('p', 'heroes-text');
  private readonly sheet = el('div', 'heroes-sheet');
  private readonly choose = el('button', 'gold-button heroes-choose', 'Escolher herói');
  private pictures: Picture[] = [];
  private index = 0;
  /** Jogo novo: a ficha mostra o começo, e não o save que vai ser apagado. */
  private fresh = false;

  constructor(
    private readonly services: Services,
    private readonly items: Record<ShopSection, ShopItem[]>,
    private readonly portrait: HeroPortrait,
    private readonly onChoose: () => void,
  ) {
    const { list, soon } = heroesConfig;
    this.tiles = [
      ...list.map((hero, i) => {
        const face = el('img', 'heroes-face');
        face.src = FACES[hero.id];
        face.alt = '';
        return this.addTile(i, hero.short, face);
      }),
      ...Array.from({ length: soon }, (_, i) => {
        const tile = this.addTile(list.length + i, 'Em breve', shadowOf(i, 'heroes-face'));
        tile.classList.add('is-soon');
        return tile;
      }),
    ];
    this.choose.type = 'button';
    this.choose.addEventListener('click', () => this.onChoose());
    this.stage = el('div', 'heroes-stage', this.figure.element, this.shadow, this.choose);
    const crest = el('span', 'heroes-crest', el('span', ''));
    crest.firstElementChild!.innerHTML = icon('attack');
    this.element = el(
      'div',
      'hero-page heroes',
      el('div', 'heroes-grid scrolls', ...this.tiles),
      this.stage,
      el('section', 'heroes-card', crest, this.name, this.text, this.sheet),
    );
  }

  open(fresh: boolean): void {
    this.fresh = fresh;
    this.stage.prepend(this.portrait.element);
    this.portrait.prepare();
    this.element.classList.remove('is-arriving');
    void this.element.offsetWidth;
    this.element.classList.add('is-arriving');
    this.pick(0);
  }

  refresh(): void {
    this.select(this.index);
  }

  confirm(): void {
    if (!this.choose.disabled) this.onChoose();
  }

  paint(time: number, dt: number): void {
    if (this.index < heroesConfig.list.length) this.portrait.paint(time, dt);
    for (const picture of this.pictures) picture.paint(time);
  }

  /** Toque em um rosto: o escolhido surge no meio. */
  private pick(index: number): void {
    this.select(index);
    if (!heroesConfig.list[index]) return;
    this.portrait.burst();
    void this.figure.arrive();
  }

  private select(index: number): void {
    this.index = index;
    const hero = heroesConfig.list[index];
    for (const [i, tile] of this.tiles.entries()) tile.classList.toggle('is-selected', i === index);
    this.element.classList.toggle('is-unknown', !hero);
    this.choose.disabled = !hero;
    this.choose.textContent = hero ? 'Escolher herói' : 'Em breve';
    this.name.textContent = hero?.name ?? 'Em breve';
    this.text.textContent = hero?.text ?? 'Este herói ainda está nas sombras. Ele chega em uma próxima atualização.';
    this.sheet.hidden = !hero;
    if (hero) this.fillSheet();
    else this.shadow.style.setProperty('--at', `${(index - heroesConfig.list.length) % SHADOWS}`);
  }

  private fillSheet(): void {
    const { armory, vitals, state } = this.services;
    const sword = this.fresh ? swordById('shadow') : armory.equipped;
    this.portrait.clear(AURA);
    this.element.style.setProperty('--tone', sword.colors.main);
    const held = this.fresh
      ? this.items.swords.slice(0, 1)
      : Object.values(this.items)
          .flat()
          .filter((item) => item.isHeld());
    this.pictures = held.map((item, i) => item.picture(i * 1.7));
    const { length: rings } = this.fresh ? [] : ringsConfig.filter(({ flag }) => state.progress.flags.includes(flag));
    const { maxHealth, maxFervor } = combatConfig.player;
    const rows: [string, string][] = [
      ['Arma', sword.name],
      ['Força', `${strengthOf(sword)}`],
      ['Vida', `${this.fresh ? maxHealth : vitals.health.max}`],
      ['Fervor', `${this.fresh ? maxFervor : vitals.fervor.max}`],
    ];
    const fill = el('i', '');
    fill.style.setProperty('--part', `${rings / ringsConfig.length}`);
    this.sheet.replaceChildren(
      el('p', 'heroes-rings', 'Chefes vencidos ', el('b', '', `${rings}`), ` / ${ringsConfig.length}`),
      el('div', 'heroes-progress', fill),
      el('dl', 'heroes-rows', ...rows.map(([name, value]) => el('div', '', el('dt', '', name), el('dd', '', value)))),
      el('h3', 'heroes-label', 'Habilidades'),
      el('div', 'heroes-moves', ...MOVES.map(([name, markup]) => move(name, markup))),
      el('h3', 'heroes-label', 'Equipado'),
      el('div', 'heroes-gear', ...held.map((item, i) => gear(item, this.pictures[i]!))),
    );
  }

  private addTile(index: number, name: string, face: HTMLElement): HTMLButtonElement {
    const tile = el('button', 'heroes-tile', face, el('span', 'heroes-tile-name', name));
    tile.type = 'button';
    tile.style.setProperty('--index', `${index}`);
    tile.addEventListener('click', () => this.pick(index));
    return tile;
  }
}

function shadowOf(index: number, name: string): HTMLElement {
  const picture = el('i', name);
  picture.style.backgroundImage = `url(${shadows})`;
  picture.style.setProperty('--at', `${index % SHADOWS}`);
  return picture;
}

function move(name: string, markup: string): HTMLElement {
  const circle = el('span', 'heroes-circle');
  circle.innerHTML = markup;
  return el('div', 'heroes-move', circle, el('span', '', name));
}

function gear(item: ShopItem, { element }: Picture): HTMLElement {
  const cell = el('span', 'heroes-gear-cell', element);
  cell.style.setProperty('--tone', item.tone);
  cell.title = item.name;
  return cell;
}
