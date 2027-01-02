import type { ArtifactId, AudioConfig, DialogueLine, SwordId } from '../data';
import type { ShotLook } from '../enemies/projectiles/Projectile';
import type { PlayerAttackName } from '../player/PlayerCombat';
import type { EventBus } from './EventBus';

const OPEN_HZ = 20000;
const MUFFLED_HZ = 600;
const ATTACK_SOUNDS: Record<PlayerAttackName, string> = {
  attack1: 'sword',
  attack2: 'sword',
  attack3: 'swordHeavy',
  airAttack: 'sword',
  dimensional: 'rift',
  execute: 'execute',
};

/** Sons dos golpes especiais: ao soltar, quando cada pedaço nasce e quando ele morde. */
const CAST_SOUNDS: Partial<Record<SwordId, string>> = {
  candle: 'fireball',
  wood: 'lever',
  crystal: 'postureBreak',
  corn: 'laugh',
  water: 'geyser',
  horn: 'roar',
  flesh: 'rip',
  witch: 'charge',
};
const BORN_SOUNDS: Partial<Record<SwordId, string>> = {
  candle: 'fireball',
  crystal: 'parry',
  wood: 'geyser',
  spider: 'sword',
  ember: 'fireball',
};
const BEAT_SOUNDS: Partial<Record<SwordId, string>> = {
  shell: 'slam',
  ember: 'slam',
  flesh: 'rip',
  witch: 'rift',
  elemental: 'rift',
  floral: 'block',
  spider: 'swordHeavy',
};

const STIR_SOUNDS: Partial<Record<ArtifactId, string>> = { candle: 'bellLow', crown: 'rip' };
const SHOT_SOUNDS: Partial<Record<ShotLook, string>> = { fly: 'buzz', gore: 'spit' };
const VOICES: Record<DialogueLine['who'], string> = {
  hero: 'voiceHero',
  ringer: 'voiceRinger',
  beelzebub: 'voiceBeelzebub',
};

/**
 * Toca sons pelo nome. Se houver um arquivo em public/assets/sounds, usa o arquivo;
 * se não houver (ou ele falhar), usa o som provisório gerado por código.
 */
export class AudioManager {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private noise: AudioBuffer | null = null;
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly sounds: Map<string, AudioConfig['sounds'][number]>;

  constructor(
    private readonly config: AudioConfig,
    bus: EventBus,
  ) {
    this.sounds = new Map(config.sounds.map((sound) => [sound.id, sound]));
    bus.on('player:jumped', ({ double }) => this.play(double ? 'doubleJump' : 'jump'));
    bus.on('player:dashed', () => this.play('dash'));
    bus.on('player:landed', () => this.play('land'));
    bus.on('player:attack', ({ name }) => {
      if (name === 'dimensional') this.muffle(false);
      this.play(ATTACK_SOUNDS[name]);
    });
    bus.on('combat:hit', ({ target, critical }) => {
      this.play(target === 'player' ? 'hurt' : 'hit');
      if (critical) this.play('critical');
    });
    bus.on('combat:parried', () => this.play('parry'));
    bus.on('combat:posture-broken', () => this.play('postureBreak'));
    bus.on('combat:blocked', () => this.play('block'));
    bus.on('enemy:shot', ({ look }) => this.play(SHOT_SOUNDS[look] ?? 'fireball'));
    bus.on('enemy:buzz', () => this.play('buzz'));
    bus.on('boss:speak', () => this.play('bellLow'));
    bus.on('enemy:laugh', () => this.play('laugh'));
    bus.on('enemy:slam', () => this.play('slam'));
    bus.on('projectile:burst', () => this.play('burst'));
    bus.on('enemy:died', () => this.play('enemyDeath'));
    bus.on('scenery:crow', () => this.play('crow'));
    bus.on('player:denied', () => this.play('denied'));
    bus.on('dimensional:charge', () => {
      this.play('charge');
      this.muffle(true);
    });
    bus.on('dimensional:end', () => this.muffle(false));
    bus.on('special:cast', ({ id }) => {
      this.muffle(false);
      this.play(CAST_SOUNDS[id] ?? 'rift');
    });
    bus.on('special:born', ({ id }) => this.play(BORN_SOUNDS[id] ?? 'burst'));
    bus.on('special:beat', ({ id }) => this.play(BEAT_SOUNDS[id] ?? 'hit'));
    bus.on('special:spent', () => this.play('burst'));
    bus.on('sword:blast', () => this.play('slam'));
    bus.on('sword:bought', () => {
      for (const sound of ['coin', 'altar']) this.play(sound);
    });
    bus.on('sword:equipped', () => this.play('parry'));
    for (const event of ['bow:bought', 'artifact:bought'] as const)
      bus.on(event, () => {
        for (const sound of ['coin', 'altar']) this.play(sound);
      });
    bus.on('potion:bought', () => this.play('heal'));
    bus.on('bow:equipped', () => this.play('bowDraw'));
    bus.on('artifact:worn', ({ on }) => this.play(on ? 'heartbeat' : 'ui'));
    bus.on('artifact:stirred', ({ id }) => this.play(STIR_SOUNDS[id] ?? 'heal'));
    bus.on('arrow:shot', () => this.play('arrow'));
    bus.on('arrow:stuck', () => this.play('arrowStuck'));
    bus.on('arrow:blast', () => this.play('slam'));
    bus.on('ring:dropped', () => this.play('bellHigh'));
    bus.on('ring:won', () => {
      for (const sound of ['bell', 'bellLow', 'altar']) this.play(sound);
    });
    bus.on('shop:refused', () => this.play('denied'));
    bus.on('coins:changed', ({ gained }) => {
      if (gained > 0) this.play('coin');
    });
    bus.on('world:refused', () => this.play('block'));
    bus.on('world:entered', () => this.play('roar'));
    bus.on('chains:strained', () => this.play('block'));
    bus.on('chains:broken', () => {
      for (const sound of ['postureBreak', 'execute', 'slam']) this.play(sound);
    });
    bus.on('portal:opened', () => {
      for (const sound of ['rift', 'roar']) this.play(sound);
    });
    bus.on('portal:entered', () => this.play('rift'));
    bus.on('horde:wave', () => this.play('roar'));
    bus.on('horde:birth', () => this.play('geyser'));
    bus.on('horde:won', () => this.play('altar'));
    bus.on('room:change', () => this.play('door'));
    bus.on('player:spiked', () => this.play('hurt'));
    bus.on('player:healed', () => this.play('heal'));
    bus.on('blessing:offered', () => {
      for (const sound of ['bell', 'bellHigh']) this.play(sound);
    });
    bus.on('blessing:chosen', () => {
      for (const sound of ['bell', 'bellLow', 'altar']) this.play(sound);
    });
    bus.on('blessing:echo', ({ id }) => {
      if (id === 'toll') this.play('bellHigh');
    });
    bus.on('blessing:burst', () => this.play('rift'));
    bus.on('blessing:stirred', () => this.play('heal'));
    bus.on('relic:taken', () => {
      for (const sound of ['heartbeat', 'bellLow', 'altar', 'heal']) this.play(sound);
    });
    bus.on('npc:talk', () => this.play('bellHigh'));
    bus.on('npc:voice', ({ who }) => this.play(VOICES[who]));
    bus.on('altar:used', () => this.play('altar'));
    for (const event of ['lever:pulled', 'doors:closed', 'doors:opened'] as const)
      bus.on(event, () => this.play('lever'));
    bus.on('grab:cut', () => this.play('swordHeavy'));
    bus.on('grab:slam', ({ last }) => {
      this.play('slam');
      if (last) this.play('execute');
    });
    bus.on('gore:rip', () => this.play('rip'));
    bus.on('enemy:roar', () => this.play('roar'));
    bus.on('enemy:geyser', () => this.play('geyser'));
    bus.on('ashes:changed', ({ gained }) => {
      if (gained > 0) this.play('ashes');
    });
  }

  /** Os celulares só liberam o som depois de um toque na tela. */
  unlockOnFirstTouch(target: Window): void {
    const unlock = () => {
      if (!this.context) this.start();
      if (this.context?.state !== 'running') void this.context?.resume().catch(() => undefined);
    };
    for (const event of ['pointerup', 'touchend', 'keydown'] as const) {
      target.addEventListener(event, unlock, { capture: true });
    }
  }

  suspend(): void {
    void this.context?.suspend().catch(() => undefined);
  }

  resume(): void {
    void this.context?.resume().catch(() => undefined);
  }

  play(id: string): void {
    const sound = this.sounds.get(id);
    if (!sound || !this.context || !this.master || this.context.state !== 'running') return;
    const now = this.context.currentTime;
    const gain = this.context.createGain();
    gain.connect(this.master);

    const buffer = this.buffers.get(id);
    if (buffer) {
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.start(now);
      return;
    }
    gain.gain.setValueAtTime(sound.gain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + sound.duration);
    const end = now + sound.duration;
    if (sound.wave === 'noise') {
      // Chiado passando por um filtro que desce: serve para rasgos e pancadas.
      const source = this.context.createBufferSource();
      source.buffer = this.noiseBuffer(this.context);
      const band = this.context.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.setValueAtTime(sound.from, now);
      band.frequency.exponentialRampToValueAtTime(sound.to, end);
      source.connect(band).connect(gain);
      source.start(now);
      source.stop(end);
      return;
    }
    const oscillator = this.context.createOscillator();
    oscillator.type = sound.wave;
    oscillator.frequency.setValueAtTime(sound.from, now);
    oscillator.frequency.exponentialRampToValueAtTime(sound.to, end);
    oscillator.connect(gain);
    oscillator.start(now);
    oscillator.stop(end);
  }

  /** O som fica abafado enquanto o Corte Dimensional é preparado e abre de volta quando ele sai. */
  private muffle(on: boolean): void {
    if (!this.context || !this.filter) return;
    this.filter.frequency.setTargetAtTime(on ? MUFFLED_HZ : OPEN_HZ, this.context.currentTime, 0.03);
  }

  private noiseBuffer(context: AudioContext): AudioBuffer {
    if (!this.noise) {
      this.noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    return this.noise;
  }

  private start(): void {
    try {
      this.context = new AudioContext();
    } catch {
      return; // Aparelho sem suporte a som: o jogo segue mudo.
    }
    this.master = this.context.createGain();
    this.master.gain.value = this.config.masterVolume;
    this.filter = this.context.createBiquadFilter();
    this.filter.frequency.value = OPEN_HZ;
    this.master.connect(this.filter).connect(this.context.destination);
    for (const sound of this.sounds.values()) if (sound.file) void this.loadFile(sound.id, sound.file);
  }

  private async loadFile(id: string, file: string): Promise<void> {
    try {
      const response = await fetch(`./assets/sounds/${file}`);
      if (!response.ok || !this.context) return;
      this.buffers.set(id, await this.context.decodeAudioData(await response.arrayBuffer()));
    } catch {
      // Arquivo ausente ou corrompido: continua valendo o som provisório.
    }
  }
}
