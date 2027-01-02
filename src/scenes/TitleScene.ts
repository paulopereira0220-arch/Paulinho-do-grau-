import Phaser from 'phaser';
import { castOf } from '../world/cast';
import { prepareTextures } from '../world/placeholderTextures';
import type { RoomData } from '../world/roomData';
import { rooms } from '../world/roomRegistry';

/** Enquanto a tela de início aparece (ui/title), prepara os desenhos do mundo em que o jogador parou. */
export class TitleScene extends Phaser.Scene {
  static readonly KEY = 'title';

  /** `nextRoom` é null enquanto o jogo ainda decide o que abrir. */
  constructor(private readonly nextRoom: () => RoomData | null) {
    super(TitleScene.KEY);
  }

  create(): void {
    const room = this.nextRoom();
    if (room) prepareTextures(this.textures, castOf(room, rooms.values()));
  }
}
