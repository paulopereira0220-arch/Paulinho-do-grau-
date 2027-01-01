// Ponto único de leitura dos números do jogo. Tudo é validado ao abrir.
import { ACTIONS } from '../input/actions';
import audioJson from './audio.json';
import cameraJson from './camera.json';
import playerJson from './player.json';
import { list, nullable, num, obj, oneOf, str, type Parsed } from './schema';
import touchJson from './touch.json';

const playerSchema = obj({
  runSpeed: num(1),
  jumpHeight: num(1),
  /** Folga em pixels para subir com segurança em uma borda da altura exata do pulo. */
  jumpClearance: num(0, 8),
  timeToApex: num(0.05),
  fallGravityMultiplier: num(0.1),
  maxFallSpeed: num(1),
  softLandingSpeed: num(0),
  body: obj({ width: num(1), height: num(1) }),
});

const touchSchema = obj({
  opacity: num(0, 1),
  hitAreaScale: num(1, 2),
  stick: obj({
    restX: num(0),
    restY: num(0),
    radius: num(20),
    knobSize: num(20),
    deadZone: num(0),
    zoneWidthPercent: num(10, 60),
  }),
  buttons: list(obj({ action: oneOf(ACTIONS), label: str(), right: num(0), bottom: num(0), size: num(44) })),
});

const cameraSchema = obj({
  followTime: num(0.001),
  focusOffsetY: num(),
  /** Chão extra mostrado embaixo da sala, para os botões de toque não cobrirem o personagem. */
  bottomMargin: num(0),
  minViewWidth: num(1),
  maxViewWidth: num(1),
  viewHeight: num(1),
});

const audioSchema = obj({
  masterVolume: num(0, 1),
  sounds: list(
    obj({
      id: str(),
      file: nullable(str()),
      wave: oneOf(['sine', 'square', 'sawtooth', 'triangle']),
      from: num(20),
      to: num(20),
      duration: num(0.01),
      gain: num(0, 1),
    }),
  ),
});

export type PlayerConfig = Parsed<typeof playerSchema>;
export type TouchConfig = Parsed<typeof touchSchema>;
export type AudioConfig = Parsed<typeof audioSchema>;

export const playerConfig = playerSchema(playerJson, 'player');
export const touchConfig = touchSchema(touchJson, 'touch');
export const cameraConfig = cameraSchema(cameraJson, 'camera');
export const audioConfig = audioSchema(audioJson, 'audio');
