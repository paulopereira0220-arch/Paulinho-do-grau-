import type { AudioConfig } from '../data';
import type { EventBus } from './EventBus';

/**
 * Toca sons pelo nome. Se houver um arquivo em public/assets/sounds, usa o arquivo;
 * se não houver (ou ele falhar), usa o som provisório gerado por código.
 */
export class AudioManager {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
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
    bus.on('room:change', () => this.play('door'));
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
    const oscillator = this.context.createOscillator();
    oscillator.type = sound.wave;
    oscillator.frequency.setValueAtTime(sound.from, now);
    oscillator.frequency.exponentialRampToValueAtTime(sound.to, now + sound.duration);
    gain.gain.setValueAtTime(sound.gain, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + sound.duration);
    oscillator.connect(gain);
    oscillator.start(now);
    oscillator.stop(now + sound.duration);
  }

  private start(): void {
    try {
      this.context = new AudioContext();
    } catch {
      return; // Aparelho sem suporte a som: o jogo segue mudo.
    }
    this.master = this.context.createGain();
    this.master.gain.value = this.config.masterVolume;
    this.master.connect(this.context.destination);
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
