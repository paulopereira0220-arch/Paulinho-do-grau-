import { describe, expect, it } from 'vitest';
import { InputManager } from '../src/input/InputManager';
import { EventBus } from '../src/services/EventBus';
import { GameState } from '../src/services/GameState';
import { PauseController } from '../src/services/PauseController';
import { SaveManager } from '../src/services/SaveManager';
import { memoryStorage } from './helpers';

const KEY = 'paulinho-do-grau.save';

function progressSample() {
  const state = new GameState('T1');
  state.enterRoom('T2', 'west');
  state.unlockAbility('doubleJump');
  state.setFlag('atalho-S6');
  return state.progress;
}

describe('SaveManager', () => {
  it('salvar e carregar mantém o progresso', () => {
    const storage = memoryStorage();
    new SaveManager(() => storage).save(progressSample());
    expect(new SaveManager(() => storage).load()).toEqual(progressSample());
    expect(JSON.parse(storage.data[KEY]!)).toHaveProperty('version', 7);
  });

  it('save antigo, das salas de teste, recomeça na primeira sala da fase', () => {
    const progress = { roomId: 'T3', doorId: null, visitedRooms: ['T3'], abilities: [], flags: [] };
    const old = JSON.stringify({ version: 1, progress });
    expect(new SaveManager(() => memoryStorage({ [KEY]: old })).load()).toMatchObject({ roomId: 'S1', ashes: 0 });
  });

  it('save de antes do pulo duplo inicial ganha a habilidade e mantém o resto', () => {
    const progress = { ...progressSample(), abilities: [], ashes: 42 };
    const old = JSON.stringify({ version: 2, progress });
    const loaded = new SaveManager(() => memoryStorage({ [KEY]: old })).load();
    expect(loaded).toEqual({ ...progress, abilities: ['doubleJump'], camps: [progress.altarRoomId] });
  });

  it('copiar e colar leva o progresso para outro aparelho', () => {
    const text = new SaveManager(() => memoryStorage()).exportText(progressSample());
    const other = new SaveManager(() => memoryStorage());
    expect(other.importText(`  ${text}\n`)).toEqual(progressSample());
  });

  it('um texto inválido é recusado e não apaga o save atual', () => {
    const save = new SaveManager(
      (
        (storage) => () =>
          storage
      )(memoryStorage()),
    );
    save.save(progressSample());
    for (const text of ['', 'oi', 'PAULINHO:???', `PAULINHO:${btoa('{"version":1}')}`]) {
      expect(save.importText(text)).toBeNull();
    }
    expect(save.load()).toEqual(progressSample());
  });

  it('save corrompido, de versão futura ou armazenamento bloqueado não quebram o jogo', () => {
    expect(new SaveManager(() => memoryStorage({ [KEY]: '{quebrado' })).load()).toBeNull();
    const future = JSON.stringify({ version: 99, progress: progressSample() });
    expect(new SaveManager(() => memoryStorage({ [KEY]: future })).load()).toBeNull();
    const blocked = new SaveManager(() => {
      throw new Error('bloqueado');
    });
    expect(blocked.load()).toBeNull();
    expect(blocked.save(progressSample())).toBe(false);
  });
});

describe('GameState', () => {
  it('não repete salas, habilidades nem marcas', () => {
    const state = new GameState('T1');
    for (let i = 0; i < 2; i++) {
      state.enterRoom('T1', null);
      state.unlockAbility('doubleJump');
      state.setFlag('chefe');
    }
    expect(state.progress).toMatchObject({ visitedRooms: ['T1'], abilities: ['doubleJump'], flags: ['chefe'] });
  });
});

describe('PauseController', () => {
  it('só volta quando todos os motivos acabam', () => {
    const bus = new EventBus();
    const pause = new PauseController(bus, new InputManager(bus, 'touch'));
    pause.set('menu', true);
    pause.set('portrait', true);
    pause.set('portrait', false);
    expect(pause.paused).toBe(true);
    pause.set('menu', false);
    expect(pause.paused).toBe(false);
  });
});

describe('EventBus', () => {
  it('entrega para todos e respeita o cancelamento', () => {
    const bus = new EventBus();
    const got: string[] = [];
    const cancel = bus.on('room:unknown', ({ roomId }) => got.push(`a:${roomId}`));
    bus.on('room:unknown', ({ roomId }) => got.push(`b:${roomId}`));
    bus.emit('room:unknown', { roomId: '1' });
    cancel();
    bus.emit('room:unknown', { roomId: '2' });
    expect(got).toEqual(['a:1', 'b:1', 'b:2']);
  });
});
