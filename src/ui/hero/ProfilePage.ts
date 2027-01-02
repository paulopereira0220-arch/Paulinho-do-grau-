import { combatConfig, type SwordConfig } from '../../data';
import type { Services } from '../../services';
import { el } from '../dom';
import { ICONS } from '../Hud';
import { countUp } from './coin';
import type { HeroPortrait } from './HeroPortrait';
import { DOUBLE_JUMP_ICON, POWER_ICONS } from './icons';
import type { Picture } from './LootPicture';
import { sectionTabs, type ShopItem, type ShopSection } from './shopItems';
import { specialPicture } from './specialPicture';
import { SwordPicture } from './SwordPicture';
import { comboDamage, paceText, reachText, strengthOf } from './swordStats';

/** Espaços da mochila. Cabem todas as espadas. */
const CELLS = 16;

interface Cell {
  element: HTMLButtonElement;
  picture: Picture | null;
  item: ShopItem | null;
}
interface Gear {
  element: HTMLButtonElement;
  picture: HTMLElement;
  text: () => { title: string; text: string };
}

const hudIcon = (name: keyof typeof ICONS) => `<svg viewBox="0 0 32 32">${ICONS[name]}</svg>`;

/** Mochila à esquerda; à direita o Paulinho entre o que ele carrega, com os números embaixo. */
export class ProfilePage {
  readonly element: HTMLElement;
  private readonly bag = el('div', 'bag-grid');
  private readonly owned = el('span', 'bag-count');
  private readonly held = new SwordPicture('shadow');
  private readonly slotSword = new SwordPicture('shadow', 3);
  private readonly strength = el('b', 'hero-strength-value', '0');
  private readonly title = el('h3', 'note-title');
  private readonly text = el('p', 'note-text');
  private readonly equip = el('button', 'gold-button', 'Equipar');
  private readonly stats = el('dl', 'hero-stats');
  private readonly stage: HTMLElement;
  private readonly gear: Gear[];
  private readonly tabs = sectionTabs(
    [
      { id: 'swords', label: 'Espadas' },
      { id: 'bows', label: 'Arcos' },
      { id: 'magic', label: 'Artefatos' },
    ],
    (section) => {
      this.section = section;
      this.reset();
      this.refresh();
    },
  );
  private section: ShopSection = 'swords';
  private cells: Cell[] = [];
  private selected: ShopItem | null = null;
  /** Peça do corpo que está explicada no quadro de baixo. */
  private explained: Gear | null = null;
  private shownSword = '';

  constructor(
    private readonly services: Services,
    private readonly items: Record<ShopSection, ShopItem[]>,
    private readonly portrait: HeroPortrait,
    onShop: (section: ShopSection) => void,
  ) {
    const { armory, vitals, state } = services;
    this.equip.type = 'button';
    this.equip.addEventListener('click', () => this.selected?.toggle());
    const sword = () => armory.equipped;
    const flask = () => `${vitals.flasks} de ${combatConfig.healing.flasks}`;
    this.gear = [
      this.addGear('Espada', () => ({ title: sword().name, text: sword().text })),
      this.addGear('Poder', () => ({ title: sword().power.name, text: sword().power.text })),
      this.addGear('Especial', () => ({ title: sword().special.name, text: sword().special.text })),
      this.addGear('Pulo duplo', () => ({
        title: 'Pulo duplo',
        text: state.hasAbility('doubleJump') ? 'Toque em Pular duas vezes.' : 'Ainda não descoberto.',
      })),
      this.addGear('Agarrão', () => ({ title: 'Agarrão', text: 'Corta as pernas e acaba com um inimigo comum.' })),
      this.addGear('Frascos', () => ({
        title: 'Frascos de cura',
        text: `Você tem ${flask()}, que o altar enche, e ${armory.potions} poções.`,
      })),
    ];
    this.gear[0]!.picture.append(this.slotSword.element);
    this.gear[3]!.picture.innerHTML = DOUBLE_JUMP_ICON;
    this.gear[4]!.picture.innerHTML = hudIcon('grab');
    this.gear[5]!.picture.innerHTML = hudIcon('heal');
    const shop = el('button', 'text-button', '+ Loja');
    shop.type = 'button';
    shop.addEventListener('click', () => onShop(this.section));
    const side = (from: number) => el('div', 'gear-side', ...this.gear.slice(from, from + 3).map((one) => one.element));
    this.stage = el(
      'div',
      'hero-stage',
      el('div', 'hero-strength', el('span', '', 'Força'), this.strength),
      el('div', 'held-sword', this.held.element),
      side(0),
      side(3),
    );
    this.element = el(
      'div',
      'hero-page profile',
      el(
        'section',
        'panel bag',
        el('header', 'panel-header', this.tabs.element, this.owned, shop),
        this.bag,
        el('div', 'note', el('div', 'note-words', this.title, this.text), this.equip),
      ),
      el('section', 'panel hero-sheet', this.stage, this.stats),
    );
  }

  /** Entrou na página: tudo chega de novo, um por vez. */
  open(): void {
    this.stage.prepend(this.portrait.element);
    this.portrait.prepare();
    this.portrait.hold(this.services.armory.equipped, false);
    this.reset();
    countUp(this.strength, 0, true);
    this.element.classList.remove('is-arriving');
    void this.element.offsetWidth;
    this.element.classList.add('is-arriving');
  }

  refresh(): void {
    const sword = this.services.armory.equipped;
    const { selected } = this;
    for (const { element, item } of this.cells) {
      element.classList.toggle('is-held', item !== null && item.isHeld());
      element.classList.toggle('is-selected', !this.explained && item !== null && item === selected);
    }
    this.owned.textContent = `${this.cells.filter(({ item }) => item).length}/${this.stored.length}`;
    for (const gear of this.gear) gear.element.classList.toggle('is-selected', gear === this.explained);
    const note =
      this.explained?.text() ??
      (selected
        ? { title: selected.name, text: selected.brief }
        : { title: 'Nada aqui ainda', text: 'Visite a loja e volte aqui para equipar.' });
    this.title.textContent = note.title;
    this.text.textContent = note.text;
    this.equip.hidden = this.explained !== null || !selected;
    if (selected) {
      const { held, use, drop } = selected.words;
      this.equip.disabled = selected.isHeld() && drop === null;
      this.equip.textContent = selected.isHeld() ? (drop ?? held) : use;
    }
    countUp(this.strength, strengthOf(sword));
    this.showStats(sword);
    this.hold(sword);
  }

  paint(time: number, dt: number): void {
    this.portrait.paint(time, dt);
    this.held.paint(time);
    this.slotSword.paint(time);
    for (const { picture } of this.cells) picture?.paint(time);
  }

  private hold(sword: SwordConfig): void {
    if (this.shownSword === sword.id) return;
    const changed = this.shownSword !== '';
    this.shownSword = sword.id;
    this.held.show(sword);
    this.slotSword.show(sword);
    this.gear[1]!.picture.innerHTML = POWER_ICONS[sword.power.kind];
    this.gear[2]!.picture.replaceChildren(specialPicture(sword));
    this.element.style.setProperty('--tone', sword.colors.main);
    this.element.style.setProperty('--tone-light', sword.colors.light);
    this.portrait.hold(sword, changed);
    if (!changed) return;
    this.stage.classList.remove('is-swapping');
    void this.stage.offsetWidth;
    this.stage.classList.add('is-swapping');
  }

  /** O que existe nesta seção e pode ser guardado. Poção não ocupa lugar: ela aparece nos frascos. */
  private get stored(): ShopItem[] {
    return this.items[this.section].filter((item) => !item.stock);
  }

  /** Volta para o que está em uso nesta seção. */
  private reset(): void {
    const owned = this.stored.filter((item) => item.isOwned());
    this.selected = owned.find((item) => item.isHeld()) ?? owned[0] ?? null;
    this.explained = null;
    this.tabs.mark(this.section);
    this.buildBag(owned);
  }

  private buildBag(owned: readonly ShopItem[]): void {
    this.cells = Array.from({ length: CELLS }, (_, i) => {
      const item = owned[i] ?? null;
      const element = el('button', `bag-cell${item ? '' : ' is-empty'}`);
      element.type = 'button';
      element.style.setProperty('--index', `${i}`);
      if (!item) {
        element.disabled = true;
        return { element, item, picture: null };
      }
      const picture = item.picture(i * 1.7);
      element.append(picture.element);
      element.setAttribute('aria-label', item.name);
      element.style.setProperty('--tone', item.tone);
      element.addEventListener('click', () => {
        // O segundo toque na mesma coisa já equipa.
        if (!this.explained && this.selected === item) item.toggle();
        this.selected = item;
        this.explained = null;
        this.refresh();
      });
      return { element, item, picture };
    });
    this.bag.replaceChildren(...this.cells.map(({ element }) => element));
  }

  private addGear(label: string, text: Gear['text']): Gear {
    const picture = el('span', 'gear-picture');
    const element = el('button', 'gear', picture, el('span', 'gear-label', label));
    element.type = 'button';
    const gear: Gear = { element, picture, text };
    element.addEventListener('click', () => {
      this.explained = this.explained === gear ? null : gear;
      this.refresh();
    });
    return gear;
  }

  private showStats(sword: SwordConfig): void {
    const { vitals, state } = this.services;
    const { kills, deaths } = state.progress;
    const rows: [string, string][] = [
      ['Vida', `${vitals.health.max}`],
      ['Fervor', `${vitals.fervor.max}`],
      ['Dano dos golpes', comboDamage(sword).join(' · ')],
      ['Velocidade', paceText(sword)],
      ['Alcance', reachText(sword)],
      ['Peso na postura', `${Math.round(sword.posture * 100)}%`],
      ['Inimigos mortos', kills.toLocaleString('pt-BR')],
      ['Vezes que caiu', deaths.toLocaleString('pt-BR')],
    ];
    this.stats.replaceChildren(...rows.map(([name, value]) => el('div', '', el('dt', '', name), el('dd', '', value))));
  }
}
