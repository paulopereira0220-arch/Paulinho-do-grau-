import { describe, expect, it } from 'vitest';
import type { AbilityId } from '../src/abilities/abilities';
import { combatConfig } from '../src/data';
import { EventBus } from '../src/services/EventBus';
import { GameState } from '../src/services/GameState';
import { Vitals } from '../src/services/Vitals';
import { Exploration } from '../src/world/Exploration';
import { buildMap } from '../src/world/mapModel';
import { tileToWorld, type DoorData, type RoomData } from '../src/world/roomData';
import { rooms, START_ROOM_ID } from '../src/world/roomRegistry';
import { canReach, explore } from './reach';

const phase = [...rooms.values()].filter((room) => room.map);
const doorTile = ({ arrive }: DoorData) => `${arrive.x},${arrive.y}`;
const room = (id: string): RoomData => rooms.get(id)!;
/** Salas que foram feitas para o pulo duplo. */
const LATE = ['S7', 'S8', 'S9', 'S10'];

describe('fase 1', () => {
  it('tem as dez salas e começa na primeira', () => {
    expect(phase.map(({ id }) => id).sort()).toEqual(
      ['S1', 'S10', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8', 'S9'].sort(),
    );
    expect(START_ROOM_ID).toBe('S1');
  });

  it('segue sempre da esquerda para a direita', () => {
    for (const from of phase) {
      for (const door of from.doors) {
        if (door.gate) continue;
        const width = from.tiles[0]!.length;
        const side = door.area.x === 0 ? 'left' : 'right';
        if (side === 'right') expect(door.area.x).toBe(width - 1);
        const back = room(door.to.room).doors.find(({ id }) => id === door.to.door)!;
        // Quem sai pela direita aparece na esquerda da sala seguinte.
        expect(back.area.x === 0, `${from.id}.${door.id}`).toBe(side === 'right');
      }
      if (from.id !== START_ROOM_ID) {
        expect(
          from.doors.some(({ area }) => area.x === 0),
          `${from.id} tem entrada à esquerda`,
        ).toBe(true);
      }
    }
  });

  it('cada sala ocupa um lugar só seu no mapa, encostada nas vizinhas', () => {
    const cells = new Map<string, string>();
    for (const { id, map, tiles } of phase) {
      for (let x = 0; x < Math.floor(tiles[0]!.length / 40); x++) {
        for (let y = 0; y < tiles.length / 22; y++) {
          const key = `${map!.x + x},${map!.y + y}`;
          expect(cells.get(key), `${id} em ${key}`).toBeUndefined();
          cells.set(key, id);
        }
      }
    }
    for (const from of phase) {
      for (const door of from.doors) {
        if (door.gate || door.area.x === 0) continue;
        const [x, y] = [
          from.map!.x + Math.round(from.tiles[0]!.length / 40),
          from.map!.y + Math.floor(door.area.y / 22),
        ];
        // O Relicário fica em cima do Ossuário; todas as outras ficam à direita.
        const key = door.id === 'secret' ? `${x - 1},${y - 1}` : `${x},${y}`;
        expect(cells.get(key), `${from.id}.${door.id}`).toBe(door.to.room);
      }
    }
  });

  describe.each(phase.map((item) => [item.id, item] as const))('%s', (id, item) => {
    const spots = [
      ...item.doors.map((door) => ({ name: door.id, tile: doorTile(door), needs: door.needs })),
      ...item.props
        .filter(({ kind }) => kind === 'altar' || kind === 'lever')
        .map(({ kind, x, y }) => ({ name: kind as string, tile: `${x},${y}`, needs: null })),
    ];
    const starts = [item.spawn, ...item.doors.map(({ arrive }) => arrive)];
    const check = (abilities: readonly AbilityId[]) => {
      const open = spots.filter(({ needs }) => !needs || abilities.includes(needs));
      for (const start of starts) {
        const startTile = `${start.x},${start.y}`;
        // Sem a habilidade ninguém chega por uma passagem que precisa dela.
        if (spots.some(({ tile, needs }) => tile === startTile && needs && !abilities.includes(needs))) continue;
        const edges = explore(item, start, abilities);
        for (const { name, tile } of open) expect(edges.has(tile), `${id}: ${startTile} -> ${name}`).toBe(true);
        for (const { name, tile, needs } of spots) {
          if (needs && !abilities.includes(needs)) expect(edges.has(tile), `${id}: ${name} sem ${needs}`).toBe(false);
        }
        const exits = item.doors.filter(({ needs }) => !needs || abilities.includes(needs)).map(doorTile);
        const free = canReach(edges, exits);
        const stuck = [...edges.keys()].filter((node) => !free.has(node));
        expect(stuck, `${id}: lugares sem saída`).toEqual([]);
      }
    };
    if (!LATE.includes(id))
      it('sem o pulo duplo: o caminho principal é possível e o resto não', () => check([]), 20_000);
    it('com o pulo duplo: tudo é alcançável e ninguém fica preso', () => check(['doubleJump']), 20_000);
  });

  it('a torre do sino não pode ser subida sem o pulo duplo', () => {
    const edges = explore(room('S7'), room('S7').spawn, []);
    expect(edges.has(doorTile(room('S7').doors.find(({ id }) => id === 'east')!))).toBe(false);
  });
});

function visit(id: string, at: { x: number; y: number } = room(id).spawn) {
  const bus = new EventBus();
  const state = new GameState('S1');
  const vitals = new Vitals(combatConfig, bus);
  state.enterRoom(id, null);
  const notices: string[] = [];
  let saves = 0;
  bus.on('notice', ({ text }) => notices.push(text));
  bus.on('save:request', () => saves++);
  const place = tileToWorld(at);
  const exploration = new Exploration(room(id), place, state, vitals, bus);
  const stand = (x: number, y: number, onFloor = true) => ({ ...tileToWorld({ x, y }), onFloor, state: 'idle' });
  return { bus, state, vitals, notices, exploration, stand, saves: () => saves };
}

describe('altar, alavanca e atalho', () => {
  it('o altar enche vida e frascos, vira o ponto de volta e salva', () => {
    const { state, vitals, exploration, stand, saves } = visit('S3');
    vitals.damage(60);
    vitals.drink();
    vitals.damage(20);
    exploration.target(stand(14, 39))!.use();
    expect(vitals.health.current).toBe(100);
    expect(vitals.flasks).toBe(2);
    expect(state.progress.altarRoomId).toBe('S3');
    expect(saves()).toBe(1);
  });

  it('longe ou no ar não há o que usar', () => {
    const { exploration, stand } = visit('S3');
    expect(exploration.target(stand(20, 39))).toBeNull();
    expect(exploration.target(stand(14, 39, false))).toBeNull();
  });

  it('a alavanca só funciona depois do demônio, e abre o atalho dos dois lados', () => {
    const { state, exploration, stand, notices } = visit('S6');
    const lever = () => exploration.target(stand(35, 17))!.use();
    const gate = () => exploration.target(stand(40, 17))!.use();
    lever();
    expect(state.hasFlag('atalho-S6')).toBe(false);
    expect(gate()).toBeNull();
    exploration.defeat({ once: 'demonio-derrotado' });
    lever();
    expect(state.hasFlag('atalho-S6')).toBe(true);
    expect(gate()?.to).toEqual({ room: 'S3', door: 'shortcut' });
    expect(notices).toHaveLength(4);
  });

  it('a porta da torre fica selada até o demônio cair, e o mapa mostra isso', () => {
    const { state, exploration, stand, notices } = visit('S3');
    const tower = room('S3').doors.find(({ id }) => id === 'tower')!;
    const closed = () => buildMap([...rooms.values()], state, { x: 0, y: 0 }).blocked.length;
    expect(exploration.isSealed(tower)).toBe(true);
    for (let i = 0; i < 3; i++) exploration.update(stand(tower.arrive.x, tower.arrive.y));
    expect(notices).toEqual(['Selado com sangue. Só abre quando o demônio cair']);
    const before = closed();
    exploration.defeat({ once: 'demonio-derrotado' });
    expect(exploration.isSealed(tower)).toBe(false);
    expect(closed()).toBe(before - 1);
  });

  it('dicas aparecem na faixa certa e somem ao sair', () => {
    const { bus, exploration, stand } = visit('S1');
    const shown: (string | null)[] = [];
    bus.on('hint:show', ({ text }) => shown.push(text));
    for (const x of [6, 7, 15, 25]) exploration.update(stand(x, 17));
    expect(shown).toHaveLength(3);
    expect(shown[2]).toBeNull();
  });
});

describe('espinhos', () => {
  it('são sentidos, e o último chão seguro fica longe deles', () => {
    const { exploration, stand } = visit('S1');
    exploration.update(stand(33, 17));
    const safe = { ...exploration.safe };
    exploration.update(stand(34, 17));
    const pit = tileToWorld({ x: 36, y: 20 });
    expect(exploration.touchesSpikes(pit.x, pit.y, 5)).toBe(true);
    exploration.update({ ...pit, onFloor: true, state: 'idle' });
    expect(exploration.safe).toEqual(safe);
  });
});

describe('cinzas e morte', () => {
  it('ficam onde caiu e podem ser pegas uma vez', () => {
    const { state, exploration, stand } = visit('S2');
    exploration.collect(20);
    const place = tileToWorld({ x: 50, y: 17 });
    state.die(place);
    expect(state.progress).toMatchObject({ roomId: 'S1', ashes: 0, deaths: 1, dropped: { roomId: 'S2', amount: 20 } });
    state.enterRoom('S2', 'west');
    exploration.update(stand(40, 17));
    expect(state.progress.ashes).toBe(0);
    exploration.update(stand(50, 17));
    expect(state.progress).toMatchObject({ ashes: 20, dropped: null });
  });

  it('morrer de novo antes de buscar perde as antigas; sem cinzas, não deixa nada', () => {
    const state = new GameState('S1');
    state.gainAshes(20);
    state.die({ x: 1, y: 1 });
    state.gainAshes(5);
    state.die({ x: 2, y: 2 });
    expect(state.progress.dropped?.amount).toBe(5);
    state.die({ x: 3, y: 3 });
    expect(state.progress.dropped).toBeNull();
  });

  it('morrer mantém habilidades, atalhos e mapa', () => {
    const state = new GameState('S1');
    state.enterRoom('S3', 'west');
    state.setAltar('S3');
    state.unlockAbility('doubleJump');
    state.setFlag('atalho-S6');
    state.enterRoom('S4', 'west');
    state.die({ x: 0, y: 0 });
    expect(state.progress).toMatchObject({
      roomId: 'S3',
      doorId: null,
      visitedRooms: ['S3', 'S4'],
      abilities: ['doubleJump'],
      flags: ['atalho-S6'],
    });
  });
});

describe('mapa', () => {
  const draw = (state: GameState) => buildMap([...rooms.values()], state, { x: 80, y: 80 });

  it('mostra só o que foi visitado, e salas de teste ficam de fora', () => {
    const state = new GameState('S1');
    state.progress.abilities.length = 0;
    for (const id of ['S1', 'T3', 'S2']) state.enterRoom(id, null);
    const map = draw(state);
    expect(map.rooms.map(({ id }) => id).sort()).toEqual(['S1', 'S2']);
    expect(map.player).not.toBeNull();
    // A passagem alta do Ossuário já foi vista, mas ainda não dá para atravessar.
    expect(map.blocked).toHaveLength(1);
    state.unlockAbility('doubleJump');
    expect(draw(state).blocked).toHaveLength(0);
  });

  it('o atalho aberto aparece uma vez, ligando as duas salas', () => {
    const state = new GameState('S1');
    for (const id of ['S3', 'S6']) state.enterRoom(id, null);
    expect(draw(state).shortcuts).toHaveLength(0);
    expect(draw(state).blocked).toHaveLength(3);
    state.setFlag('atalho-S6');
    expect(draw(state).shortcuts).toHaveLength(1);
    expect(draw(state).blocked).toHaveLength(1);
  });
});
