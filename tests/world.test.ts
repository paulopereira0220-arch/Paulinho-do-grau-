import { describe, expect, it } from 'vitest';
import type { AbilityId } from '../src/abilities/abilities';
import { Blessings } from '../src/blessings/Blessings';
import { combatConfig, worldsConfig } from '../src/data';
import { EventBus } from '../src/services/EventBus';
import { GameState } from '../src/services/GameState';
import { Vitals } from '../src/services/Vitals';
import { Exploration } from '../src/world/Exploration';
import { Hordes } from '../src/world/Hordes';
import { clearedFlag, isFoe, isLocked } from '../src/world/Locks';
import { buildMap } from '../src/world/mapModel';
import { tileToWorld, type DoorData, type RoomData } from '../src/world/roomData';
import { rooms, START_ROOM_ID } from '../src/world/roomRegistry';
import { canReach, explore } from './reach';

const phase = [...rooms.values()].filter((room) => room.map);
const inWorld = (world: string) => phase.filter((room) => room.world === world);
/** Portas de entrada de cada mundo: só elas não têm saída pela esquerda. */
const STARTS: (string | null)[] = worldsConfig.map(({ start }) => start);
const doorTile = ({ arrive }: DoorData) => `${arrive.x},${arrive.y}`;
const room = (id: string): RoomData => rooms.get(id)!;
/** Salas que foram feitas para o pulo duplo. */
const LATE = [
  'S7',
  'S8',
  'S10',
  ...[...inWorld('sulfur'), ...inWorld('vomit'), ...inWorld('inferno')].map(({ id }) => id),
];

describe('mundos', () => {
  it('cada mundo tem as suas salas e começa na primeira', () => {
    const ids = (world: string) => inWorld(world).map(({ id }) => id);
    expect(ids('blood').sort()).toEqual(['S1', 'S10', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7', 'S8']);
    expect(ids('sulfur').sort()).toEqual(['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9']);
    expect(ids('vomit').sort()).toEqual(['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8']);
    expect(ids('inferno')).toHaveLength(12);
    expect(START_ROOM_ID).toBe('S1');
    for (const { id, start } of worldsConfig) if (start) expect(room(start).world).toBe(id);
  });

  it('nenhuma porta leva para outro mundo', () => {
    for (const { id, world, doors } of phase)
      for (const { to } of doors) expect(room(to.room).world, `${id} -> ${to.room}`).toBe(world);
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
      if (!STARTS.includes(from.id)) {
        expect(
          from.doors.some(({ area }) => area.x === 0),
          `${from.id} tem entrada à esquerda`,
        ).toBe(true);
      }
    }
  });

  it.each(['blood', 'sulfur', 'vomit', 'inferno'])(
    '%s: cada sala ocupa um lugar só seu no mapa, encostada nas vizinhas',
    (world) => {
      const phase = inWorld(world);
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
    },
  );

  describe.each(phase.map((item) => [item.id, item] as const))('%s', (id, item) => {
    const spots = [
      ...item.doors.map((door) => ({ name: door.id, tile: doorTile(door), needs: door.needs })),
      ...item.props
        .filter(({ kind }) => ['altar', 'lever', 'oldRinger', 'shrine', 'relic'].includes(kind))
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
    it('dá para chegar a todos os monstros, senão as grades nunca se abririam', () => {
      const edges = explore(item, item.spawn, ['doubleJump']);
      const foes = [...item.enemies, ...item.hordes.flatMap(({ waves }) => waves.flat())];
      for (const { kind, x, y } of foes) expect(edges.has(`${x},${y}`), `${id}: ${kind} em ${x},${y}`).toBe(true);
    }, 20_000);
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
  const exploration = new Exploration(room(id), place, state, vitals, bus, new Blessings(state, bus, () => 0));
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

describe('grades das salas', () => {
  const door = (id: string, name: string) => room(id).doors.find((each) => each.id === name)!;
  const foe = (x: number, y = 17) => tileToWorld({ x, y });

  it('o caminho em frente só abre quando caem todos os monstros e todas as hordas, e fica aberto', () => {
    const { exploration, state, notices, saves, stand, bus, vitals } = visit('S2');
    const { locks } = exploration;
    const [east, west] = [door('S2', 'east'), door('S2', 'west')];
    expect([exploration.isSealed(east), exploration.isSealed(west)]).toEqual([true, false]);
    locks.update(stand(60, 17), [foe(70)], 1);
    locks.update(stand(60, 17), [], 1);
    locks.update(stand(60, 17), [foe(70)], 0);
    expect(exploration.isSealed(east)).toBe(true);
    const saved = saves();
    locks.update(stand(60, 17), [], 0);
    expect(exploration.isSealed(east)).toBe(false);
    expect(state.hasFlag(clearedFlag('S2'))).toBe(true);
    expect([notices.length, saves() - saved]).toEqual([1, 1]);
    const again = new Exploration(room('S2'), { x: 50, y: 288 }, state, vitals, bus, new Blessings(state, bus));
    expect(again.isSealed(east)).toBe(false);
  });

  it('perto da grade, diz quantos faltam e para que lado, uma vez por aproximação', () => {
    const { exploration, notices, stand } = visit('S2');
    const at = (x: number, foes: { x: number; y: number }[], hordes = 0) =>
      exploration.locks.update(stand(x, 17), foes, hordes);
    for (let i = 0; i < 3; i++) at(116, [foe(70), foe(90)]);
    at(100, [foe(70)]);
    at(116, [foe(116, 5)]);
    at(100, [foe(70)]);
    at(116, [], 1);
    expect(notices).toEqual([
      'Fechado! Faltam 2 monstros, à esquerda',
      'Fechado! Falta 1 monstro, acima',
      'Fechado! Uma horda ainda espera lá atrás',
    ]);
  });

  it.each([
    ['S6', 'demonio-derrotado'],
    ['V9', 'viuva-derrotada'],
  ])('%s: ninguém sai da sala do chefe antes de vencê-lo', (id, once) => {
    const { exploration, bus, stand, notices } = visit(id);
    const log: string[] = [];
    bus.on('doors:closed', () => log.push('fechou'));
    bus.on('doors:opened', () => log.push('abriu'));
    const west = door(id, 'west');
    exploration.locks.announce();
    exploration.locks.explain();
    expect(notices).toHaveLength(1);
    expect(exploration.isSealed(west)).toBe(true);
    exploration.locks.update(stand(4, 17), [], 0);
    expect(exploration.isSealed(west)).toBe(true);
    exploration.defeat({ once });
    exploration.locks.update(stand(4, 17), [], 0);
    expect(exploration.isSealed(west)).toBe(false);
    expect(log).toEqual(['fechou', 'abriu']);
  });

  it('toda sala com monstros fecha a saída; boneco, sala vazia e sala de teste, não', () => {
    const fresh = new GameState('S1');
    for (const each of phase) {
      const fight = each.hordes.length > 0 || each.enemies.some(({ kind }) => isFoe(kind));
      for (const exit of each.doors.filter(({ area, gate }) => area.x > 0 && !gate))
        expect(isLocked(each, exit, fresh), `${each.id}.${exit.id}`).toBe(fight);
    }
    for (const exit of room('T12').doors) expect(isLocked(room('T12'), exit, fresh)).toBe(false);
  });

  it('a arena do minotauro tem três ondas, com três deles na última, e não se repete', () => {
    const [horde, ...others] = room('B7').hordes;
    expect(others).toEqual([]);
    expect(horde!.again).toBe(false);
    expect(horde!.waves.map((wave) => wave.length)).toEqual([2, 2, 3]);
    expect(horde!.waves.flat().every(({ kind }) => kind === 'minotaur')).toBe(true);
  });
});

describe('portal do chefe', () => {
  const open = (at: number) => {
    const visited = visit('S6');
    const entered: boolean[] = [];
    visited.bus.on('portal:entered', ({ first }) => entered.push(first));
    visited.exploration.defeat({ once: 'demonio-derrotado' });
    visited.exploration.openPortal(tileToWorld({ x: at, y: 17 }).x);
    return { ...visited, entered };
  };

  it('só existe depois do demônio, e nasce onde ele morreu', () => {
    const before = visit('S6');
    expect(before.exploration.target(before.stand(28, 17))).toBeNull();
    const { exploration, stand, state, entered, saves } = open(12);
    expect(exploration.target(stand(28, 17))).toBeNull();
    const saved = saves();
    for (let i = 0; i < 2; i++) expect(exploration.target(stand(12, 17))!.use()).toBeNull();
    expect(state.hasFlag('mundo-vencido:blood')).toBe(true);
    expect(saves()).toBeGreaterThan(saved);
    expect(entered).toEqual([true, false]);
  });

  it('nunca tapa a alavanca, a passagem nem as paredes', () => {
    for (let at = 1; at < 45; at++) {
      const { exploration } = open(at);
      const { x } = exploration.portal!;
      for (const other of [35, 40]) expect(Math.abs(x - tileToWorld({ x: other, y: 17 }).x)).toBeGreaterThanOrEqual(60);
      expect(x).toBeGreaterThan(50);
      expect(x).toBeLessThan(45 * 16 - 20);
    }
  });

  it('a Viúva abre o caminho para o Vômito do Belzebu', () => {
    const { exploration, stand, state } = visit('V9');
    expect(exploration.target(stand(34, 17))).toBeNull();
    exploration.defeat({ once: 'viuva-derrotada' });
    exploration.openPortal(tileToWorld({ x: 30, y: 17 }).x);
    expect(exploration.target(stand(30, 17))!.use()).toBeNull();
    expect(state.hasFlag('mundo-vencido:sulfur')).toBe(true);
  });

  it('em um save em que o demônio já morreu, o portal espera na sala', () => {
    const { state, vitals, bus, stand } = visit('S6');
    state.setFlag('demonio-derrotado');
    const again = new Exploration(room('S6'), { x: 50, y: 288 }, state, vitals, bus, new Blessings(state, bus));
    expect(again.target(stand(28, 17))).toBe(again.portal);
  });
});

describe('hordas', () => {
  const start = () => {
    const { bus, exploration, vitals } = visit('S2');
    const [horde] = room('S2').hordes;
    const hordes = new Hordes(room('S2').hordes, bus, () => exploration.endHorde());
    const waves: number[] = [];
    bus.on('horde:wave', ({ wave }) => waves.push(wave));
    const inside = tileToWorld({ x: horde!.area.x + 2, y: 17 });
    /** Passa o tempo e devolve quantos nasceram. */
    const wait = (seconds: number, alive: number, at = inside) => {
      let born = 0;
      for (let i = 0; i < seconds * 60; i++) born += hordes.update(1 / 60, at, alive + born).length;
      return born;
    };
    return { horde: horde!, hordes, waves, wait, vitals, outside: tileToWorld({ x: 20, y: 17 }) };
  };

  it('começa ao pisar na área e chama a próxima onda só quando a anterior cai', () => {
    const { horde, hordes, waves, wait, outside, vitals } = start();
    vitals.damage(50);
    vitals.drink();
    expect(wait(2, 0, outside)).toBe(0);
    horde.waves.forEach((wave, index) => {
      expect(wait(4, 0)).toBe(wave.length);
      expect(waves).toHaveLength(index + 1);
      // Com um de pé, nada acontece, mesmo que o jogador saia dali.
      expect(wait(3, 1, outside)).toBe(0);
    });
    wait(0.1, 0);
    expect(hordes.isActive).toBe(false);
    expect(vitals.flasks).toBe(2);
    expect(wait(3, 0)).toBe(0);
  });

  it('avisa no chão 0,8 s antes de cada monstro', () => {
    const { bus } = visit('S2');
    const hordes = new Hordes(room('S2').hordes, bus, () => undefined);
    const log: string[] = [];
    bus.on('horde:omen', () => log.push('aviso'));
    bus.on('horde:birth', () => log.push('nasceu'));
    for (let i = 0; i < 46; i++) hordes.update(1 / 60, tileToWorld({ x: 95, y: 17 }), 0);
    expect(log).toEqual(['aviso', 'aviso', 'aviso']);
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
    expect(draw(state).blocked).toHaveLength(2);
    state.setFlag(clearedFlag('S2'));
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
    // A entrada do demônio conta: com ele vivo, está fechada.
    expect(draw(state).blocked).toHaveLength(4);
    state.setFlag('atalho-S6');
    expect(draw(state).shortcuts).toHaveLength(1);
    expect(draw(state).blocked).toHaveLength(2);
  });
});
