import type Phaser from 'phaser';
import { bellRingerConfig, impConfig, shieldBearerConfig, trainingDummyConfig } from '../data';
import { TEXTURES } from '../world/placeholderTextures';
import type { EnemyKind } from '../world/roomData';
import { BellRinger } from './bell-ringer/BellRinger';
import { RINGER_FRAME, RINGER_POSES } from './bell-ringer/ringerArtist';
import type { Enemy, EnemyParts, EnemyView } from './Enemy';
import { Imp } from './imp/Imp';
import { IMP_FRAME, IMP_POSES } from './imp/impArtist';
import { ShieldBearer } from './shield-bearer/ShieldBearer';
import { SHIELD_FRAME, SHIELD_POSES } from './shield-bearer/shieldArtist';
import { SpriteEnemyView } from './SpriteEnemyView';
import { loopFrame, phaseFrame } from './spriteFrames';
import { TrainingDummy } from './training-dummy/TrainingDummy';
import { TrainingDummyView } from './training-dummy/TrainingDummyView';

export interface SpawnedEnemy {
  enemy: Enemy;
  view: EnemyView;
}

type Factory = (scene: Phaser.Scene, parts: EnemyParts) => SpawnedEnemy;

const dummyFactory =
  (armed: boolean): Factory =>
  (scene, parts) => {
    const enemy = new TrainingDummy(trainingDummyConfig, parts, armed);
    return { enemy, view: new TrainingDummyView(scene, enemy, armed) };
  };

const isMoving = (enemy: { motor: { velocityX: number } }): boolean => Math.abs(enemy.motor.velocityX) > 8;

const impFactory =
  (flying: boolean): Factory =>
  (scene, parts) => {
    const imp = new Imp(impConfig, parts, flying);
    const loop = (name: keyof typeof IMP_POSES, time: number, fps: number) => loopFrame(IMP_POSES, name, time, fps);
    const pick = (time: number): string => {
      const { state, attackPhase } = imp;
      if (state === 'punch' || state === 'spit' || state === 'dive') return phaseFrame(state, attackPhase);
      if (state === 'hover' || (state === 'prowl' && imp.isAirborne)) return loop('fly', time, 16);
      if (state === 'prowl') return isMoving(imp) ? loop('walk', time, 13) : loop('idle', time, 8);
      if (state === 'laugh' || state === 'scared') return loop(state, time, 12);
      return state === 'dying' ? 'hurt-0' : loop(state, time, 8);
    };
    const { dyingTime } = impConfig;
    const sprite = { texture: TEXTURES.imp, frame: IMP_FRAME, barsHeight: 50, barsWidth: 24, dyingTime, pick };
    return { enemy: imp, view: new SpriteEnemyView(scene, imp, sprite) };
  };

const shieldFactory: Factory = (scene, parts) => {
  const bearer = new ShieldBearer(shieldBearerConfig, parts);
  const loop = (name: keyof typeof SHIELD_POSES, time: number, fps: number) => loopFrame(SHIELD_POSES, name, time, fps);
  const pick = (time: number): string => {
    const { state, attackPhase } = bearer;
    if (state === 'thrust') return phaseFrame('thrust', attackPhase);
    if (state === 'guard') return isMoving(bearer) ? loop('walk', time, 8) : loop('idle', time, 5);
    return state === 'dying' ? 'broken-0' : loop(state, time, 7);
  };
  const { dyingTime } = shieldBearerConfig;
  const sprite = { texture: TEXTURES.shieldBearer, frame: SHIELD_FRAME, barsHeight: 78, dyingTime, pick };
  return { enemy: bearer, view: new SpriteEnemyView(scene, bearer, sprite) };
};

const ringerFactory: Factory = (scene, parts) => {
  const ringer = new BellRinger(bellRingerConfig, parts);
  const loop = (name: keyof typeof RINGER_POSES, time: number, fps: number) => loopFrame(RINGER_POSES, name, time, fps);
  const pick = (time: number): string => {
    const { state, attackPhase } = ringer;
    if (state === 'hammer' || state === 'quake') return phaseFrame(state, attackPhase);
    if (state === 'charge') return attackPhase === 'active' ? loop('charge', time, 15) : loop('chargeReady', time, 14);
    if (state === 'stalk') return isMoving(ringer) ? loop('walk', time, 8) : loop('idle', time, 6);
    return state === 'stunned' ? loop('stunned', time, 6) : loop('broken', time, 4);
  };
  const { dyingTime } = bellRingerConfig;
  const sprite = { texture: TEXTURES.bellRinger, frame: RINGER_FRAME, barsHeight: 84, barsWidth: 84, dyingTime, pick };
  return { enemy: ringer, view: new SpriteEnemyView(scene, ringer, sprite) };
};

/** Um inimigo novo entra aqui e na lista ENEMY_KINDS de world/roomData.ts. */
const FACTORIES: Record<EnemyKind, Factory> = {
  trainingDummy: dummyFactory(false),
  trainingDummyArmed: dummyFactory(true),
  imp: impFactory(false),
  impFlying: impFactory(true),
  shieldBearer: shieldFactory,
  bellRinger: ringerFactory,
};

export function createEnemy(kind: EnemyKind, scene: Phaser.Scene, parts: EnemyParts): SpawnedEnemy {
  return FACTORIES[kind](scene, parts);
}
