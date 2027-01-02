import type { Services } from '../services';
import { buildMap } from '../world/mapModel';
import { el } from './dom';

const SVG = 'http://www.w3.org/2000/svg';
/** Uma tela do jogo no mapa: bem mais larga do que alta, como na tela de verdade. */
const CELL = { x: 40, y: 22 };
const MARGIN = 14;
/** Largura que cabe na tela sem as salas ficarem miúdas. Mundo maior do que isso rola para o lado. */
const WIDEST = 720;

function shape(tag: string, attributes: Record<string, string | number>): SVGElement {
  const element = document.createElementNS(SVG, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}

const legend = (kind: string, text: string) => el('span', 'map-key', el('i', `map-sign is-${kind}`), text);

/** Mapa da fase. É refeito cada vez que abre. */
export class MapScreen {
  private readonly drawing = el('div', 'map-drawing scrolls');
  private readonly place = el('p', 'map-place');
  readonly element: HTMLElement;

  constructor(
    private readonly services: Services,
    onClose: () => void,
  ) {
    const close = el('button', 'menu-button map-close', 'Fechar');
    close.type = 'button';
    close.addEventListener('click', onClose);
    this.element = el(
      'section',
      'screen map',
      el('header', 'map-header', el('h2', 'screen-heading', 'Mapa'), this.place, close),
      this.drawing,
      el(
        'footer',
        'map-legend',
        legend('player', 'Você'),
        legend('altar', 'Altar'),
        legend('blocked', 'Ainda não dá para passar'),
        legend('ashes', 'Suas cinzas'),
      ),
    );
  }

  /** Chame com o mapa já à mostra: ele se abre onde o Paulinho está. */
  refresh(): void {
    const { router, state } = this.services;
    const model = buildMap(router.all, state, router.position);
    const current = model.rooms.find((room) => room.current);
    this.place.textContent = current?.name ?? 'Sala de teste: fora do mapa';
    if (model.rooms.length === 0) return this.drawing.replaceChildren();

    const left = Math.min(...model.rooms.map(({ x }) => x)) * CELL.x - MARGIN;
    const top = Math.min(...model.rooms.map(({ y }) => y)) * CELL.y - MARGIN;
    const right = Math.max(...model.rooms.map(({ x, width }) => x + width)) * CELL.x + MARGIN;
    const bottom = Math.max(...model.rooms.map(({ y, height }) => y + height)) * CELL.y + MARGIN;
    // Com poucas salas o desenho não fica gigante.
    const width = Math.max(right - left, 330);
    const height = Math.max(bottom - top, 120);
    const svg = shape('svg', {
      viewBox: `${left - (width - right + left) / 2} ${top - (height - bottom + top) / 2} ${width} ${height}`,
    });
    svg.style.width = `${Math.max(1, width / WIDEST) * 100}%`;
    for (const room of model.rooms) {
      svg.append(
        shape('rect', {
          class: room.current ? 'map-room is-current' : 'map-room',
          x: room.x * CELL.x + 1,
          y: room.y * CELL.y + 1,
          width: room.width * CELL.x - 2,
          height: room.height * CELL.y - 2,
        }),
      );
    }
    for (const { from, to } of model.shortcuts) {
      svg.append(
        shape('line', {
          class: 'map-shortcut',
          x1: from.x * CELL.x,
          y1: from.y * CELL.y,
          x2: to.x * CELL.x,
          y2: to.y * CELL.y,
        }),
      );
    }
    for (const { x, y } of model.exits) {
      svg.append(shape('rect', { class: 'map-exit', x: x * CELL.x - 3, y: y * CELL.y - 2, width: 6, height: 4 }));
    }
    for (const { x, y } of model.altars) {
      svg.append(shape('path', { class: 'map-altar', d: `M${x * CELL.x} ${y * CELL.y - 9}v9m-3 -6h6` }));
    }
    for (const { x, y } of model.blocked) {
      svg.append(shape('path', { class: 'map-blocked', d: `M${x * CELL.x} ${y * CELL.y - 5}l5 5l-5 5l-5 -5z` }));
    }
    const { dropped } = state.progress;
    const room = dropped && router.all.find(({ id }) => id === dropped.roomId);
    if (dropped && room?.map) {
      const x = room.map.x * CELL.x + dropped.x / 16;
      const y = room.map.y * CELL.y + dropped.y / 16 - 1;
      svg.append(shape('circle', { class: 'map-ashes', cx: x, cy: y, r: 2.6 }));
    }
    if (model.player) {
      const { x, y } = model.player;
      svg.append(shape('circle', { class: 'map-player', cx: x * CELL.x, cy: y * CELL.y, r: 3.2 }));
    }
    this.drawing.replaceChildren(svg);
    const { scrollWidth, clientWidth } = this.drawing;
    if (current && scrollWidth > clientWidth) {
      const middle = ((current.x + current.width / 2) * CELL.x - left) / width;
      this.drawing.scrollLeft = middle * scrollWidth - clientWidth / 2;
    }
  }
}
