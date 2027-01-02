import { ringsConfig, worldsConfig, type RingConfig } from '../../data';
import type { Services } from '../../services';
import { writeInBlood } from '../bloodText';
import { el } from '../dom';
import { RING_IMAGES } from './rings';

interface Shrine {
  element: HTMLButtonElement;
  ring: RingConfig | null;
  world: string;
}

/** Área de conquistas: um altar por mundo, com o anel que o chefe dele deixou. */
export class RingsPage {
  readonly element: HTMLElement;
  private readonly count = el('span', 'rings-count');
  private readonly title = el('h3', 'ring-title');
  private readonly source = el('b', 'ring-source');
  private readonly text = el('p', 'ring-text');
  private readonly note = el('div', 'panel ring-note', this.title, el('div', '', this.source, this.text));
  private readonly shrines: Shrine[];
  private selected: Shrine;

  constructor(private readonly services: Services) {
    this.shrines = worldsConfig.map(({ id, name }, index) => this.addShrine(id, name, index));
    this.selected = this.shrines[0]!;
    this.element = el(
      'div',
      'hero-page rings',
      el('header', 'panel-header rings-header', el('h2', '', 'Anéis de conquista'), this.count),
      el('div', 'rings-row', ...this.shrines.map(({ element }) => element)),
      this.note,
    );
  }

  open(): void {
    // Começa no anel mais novo.
    const won = this.shrines.filter(({ ring }) => ring && this.services.state.hasRing(ring));
    this.selected = won.at(-1) ?? this.shrines[0]!;
    this.element.classList.remove('is-arriving');
    void this.element.offsetWidth;
    this.element.classList.add('is-arriving');
  }

  refresh(): void {
    const { state } = this.services;
    const won = ringsConfig.filter((ring) => state.hasRing(ring)).length;
    this.count.textContent = `${won} de ${ringsConfig.length}`;
    for (const shrine of this.shrines) {
      const { element, ring } = shrine;
      element.classList.toggle('is-won', ring !== null && state.hasRing(ring));
      element.classList.toggle('is-selected', shrine === this.selected);
    }
    const { ring, world } = this.selected;
    const owned = ring !== null && state.hasRing(ring);
    this.note.style.setProperty('--tone', ring?.tone ?? '#6a5a4a');
    writeInBlood(this.title, owned ? ring.name : '? ? ?');
    this.source.textContent = owned ? `${ring.boss} · ${world}` : world;
    this.text.textContent = owned ? ring.text : (ring?.hunt ?? 'O chefe deste mundo ainda não acordou.');
  }

  private addShrine(id: string, world: string, index: number): Shrine {
    const ring = ringsConfig.find((one) => one.world === id) ?? null;
    const jewel = el('span', 'ring-jewel');
    if (ring) {
      const image = el('img', '');
      image.src = RING_IMAGES[ring.id];
      image.alt = '';
      jewel.append(image);
    } else jewel.append(el('b', '', '?'));
    const element = el(
      'button',
      `ring-shrine${ring ? '' : ' is-blank'}`,
      el('i', 'ring-rays'),
      jewel,
      el('i', 'ring-base'),
      el('span', 'ring-world', world),
    );
    element.type = 'button';
    element.style.setProperty('--tone', ring?.tone ?? '#4a3c30');
    element.style.setProperty('--index', `${index}`);
    const shrine: Shrine = { element, ring, world };
    element.addEventListener('click', () => {
      this.selected = shrine;
      this.refresh();
    });
    return shrine;
  }
}
