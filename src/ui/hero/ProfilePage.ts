import { combatConfig, swordsConfig, type SwordConfig } from '../../data';
import type { Services } from '../../services';
import { el } from '../dom';
import { ICONS } from '../Hud';
import { countUp } from './coin';
import { HeroPortrait } from './HeroPortrait';
import { DOUBLE_JUMP_ICON, POWER_ICONS } from './icons';
import { specialPicture } from './specialPicture';
import { SwordPicture } from './SwordPicture';
import { comboDamage, paceText, reachText, strengthOf } from './swordStats';

/** Espaços da mochila. Sobram dois além das espadas que existem. */
const CELLS = 16;

interface Cell {
  element: HTMLButtonElement;
  picture: SwordPicture | null;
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
  private readonly portrait = new HeroPortrait();
  private readonly held = new SwordPicture('shadow');
  private readonly slotSword = new SwordPicture('shadow', 3);
  private readonly strength = el('b', 'hero-strength-value', '0');
  private readonly title = el('h3', 'note-title');
  private readonly text = el('p', 'note-text');
  private readonly equip = el('button', 'gold-button', 'Equipar');
  private readonly stats = el('dl', 'hero-stats');
  private readonly stage: HTMLElement;
  private readonly gear: Gear[];
  private cells: Cell[] = [];
  private selected: SwordConfig;
  /** Peça do corpo que está explicada no quadro de baixo. */
  private explained: Gear | null = null;
  private shownSword = '';

  constructor(
    private readonly services: Services,
    onShop: () => void,
  ) {
    const { armory, vitals, state } = services;
    this.selected = armory.equipped;
    this.equip.type = 'button';
    this.equip.addEventListener('click', () => armory.equip(this.selected));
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
      this.addGear('Frascos', () => ({ title: 'Frascos de cura', text: `Você tem ${flask()}. O altar enche todos.` })),
    ];
    this.gear[0]!.picture.append(this.slotSword.element);
    this.gear[3]!.picture.innerHTML = DOUBLE_JUMP_ICON;
    this.gear[4]!.picture.innerHTML = hudIcon('grab');
    this.gear[5]!.picture.innerHTML = hudIcon('heal');
    const shop = el('button', 'text-button', 'Comprar mais');
    shop.type = 'button';
    shop.addEventListener('click', onShop);
    const side = (from: number) => el('div', 'gear-side', ...this.gear.slice(from, from + 3).map((one) => one.element));
    this.stage = el(
      'div',
      'hero-stage',
      this.portrait.element,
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
        el('header', 'panel-header', el('h2', '', 'Arsenal'), this.owned, shop),
        this.bag,
        el('div', 'note', el('div', 'note-words', this.title, this.text), this.equip),
      ),
      el('section', 'panel hero-sheet', this.stage, this.stats),
    );
  }

  /** Entrou na página: tudo chega de novo, um por vez. */
  open(): void {
    this.portrait.prepare();
    this.selected = this.services.armory.equipped;
    this.explained = null;
    this.buildBag();
    countUp(this.strength, 0, true);
    this.element.classList.remove('is-arriving');
    void this.element.offsetWidth;
    this.element.classList.add('is-arriving');
  }

  refresh(): void {
    const { armory } = this.services;
    const sword = armory.equipped;
    const owned = swordsConfig.filter((one) => armory.owns(one));
    if (owned.length !== this.cells.filter(({ picture }) => picture).length) this.buildBag();
    owned.forEach((one, i) => {
      const { element } = this.cells[i]!;
      element.classList.toggle('is-held', one.id === sword.id);
      element.classList.toggle('is-selected', !this.explained && one.id === this.selected.id);
    });
    this.owned.textContent = `${owned.length} de ${swordsConfig.length}`;
    for (const gear of this.gear) gear.element.classList.toggle('is-selected', gear === this.explained);
    const note = this.explained?.text() ?? { title: this.selected.name, text: this.selected.power.text };
    this.title.textContent = note.title;
    this.text.textContent = note.text;
    this.equip.hidden = this.explained !== null;
    this.equip.disabled = this.selected.id === sword.id;
    this.equip.textContent = this.equip.disabled ? 'Na mão' : 'Equipar';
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
    this.portrait.setColor(sword.colors.main, changed);
    if (!changed) return;
    this.stage.classList.remove('is-swapping');
    void this.stage.offsetWidth;
    this.stage.classList.add('is-swapping');
  }

  private buildBag(): void {
    const { armory } = this.services;
    const owned = swordsConfig.filter((one) => armory.owns(one));
    this.cells = Array.from({ length: CELLS }, (_, i) => {
      const sword = owned[i];
      const element = el('button', `bag-cell${sword ? '' : ' is-empty'}`);
      element.type = 'button';
      element.style.setProperty('--index', `${i}`);
      if (!sword) {
        element.disabled = true;
        return { element, picture: null };
      }
      const picture = new SwordPicture(sword.id, i * 1.7);
      element.append(picture.element);
      element.setAttribute('aria-label', sword.name);
      element.style.setProperty('--tone', sword.colors.main);
      element.addEventListener('click', () => {
        // O segundo toque na mesma espada já equipa.
        if (!this.explained && this.selected.id === sword.id) armory.equip(sword);
        this.selected = sword;
        this.explained = null;
        this.refresh();
      });
      return { element, picture };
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
