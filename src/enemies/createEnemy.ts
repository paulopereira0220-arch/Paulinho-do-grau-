import type Phaser from 'phaser';
import {
  beelzebubConfigs,
  bellRingerConfig,
  fiendConfigs,
  type FiendKind,
  hereticConfig,
  impConfig,
  shieldBearerConfig,
  trainingDummyConfig,
  widowConfig,
} from '../data';
import type { EnemyKind } from '../world/roomData';
import { ROAR_AT, TEARS } from '../effects/Devouring';
import { BeelzebubFly } from './beelzebub/BeelzebubFly';
import { BeelzebubMan } from './beelzebub/BeelzebubMan';
import { BeelzebubView } from './beelzebub/BeelzebubView';
import { BellRinger } from './bell-ringer/BellRinger';
import { DemonView } from './bell-ringer/DemonView';
import type { Enemy, EnemyParts, EnemyView } from './Enemy';
import { Fiend } from './fiend/Fiend';
import { FiendView } from './fiend/FiendView';
import { Imp } from './imp/Imp';
import { ShieldBearer } from './shield-bearer/ShieldBearer';
import { SpriteEnemyView } from './SpriteEnemyView';
import { loopFrame, phaseFrame } from './spriteFrames';
import { DEMON_POSES, IMP_POSES, PIKE_POSES } from './sprites/poses';
import { TrainingDummy } from './training-dummy/TrainingDummy';
import { TrainingDummyView } from './training-dummy/TrainingDummyView';
import { Widow } from './widow/Widow';
import { WidowView } from './widow/WidowView';

export interface SpawnedEnemy {
  enemy: Enemy;
  view: EnemyView;
}

/** `variant` é a ordem do inimigo na sala: alterna entre os desenhos do mesmo tipo. */
type Factory = (scene: Phaser.Scene, parts: EnemyParts, variant: number) => SpawnedEnemy;

const dummyFactory =
  (armed: boolean): Factory =>
  (scene, parts) => {
    const enemy = new TrainingDummy(trainingDummyConfig, parts, armed);
    return { enemy, view: new TrainingDummyView(scene, enemy, armed) };
  };

const isMoving = (enemy: { motor: { velocityX: number } }): boolean => Math.abs(enemy.motor.velocityX) > 8;

const impFactory =
  (flying: boolean): Factory =>
  (scene, parts, variant) => {
    const config = flying ? hereticConfig : impConfig;
    const imp = new Imp(config, parts, flying);
    const loop = (name: keyof typeof IMP_POSES, time: number, fps: number) => loopFrame(IMP_POSES, name, time, fps);
    const pick = (time: number): string => {
      const { state, attackPhase } = imp;
      if (state === 'punch' || state === 'spit' || state === 'dive' || state === 'volley' || state === 'pyre')
        return phaseFrame(state, attackPhase);
      if (state === 'smash') return attackPhase === 'windup' ? 'smash-0' : imp.isAirborne ? 'smash-1' : 'smash-2';
      if (state === 'spin') {
        if (attackPhase === 'windup') return loop('spinReady', time, 16);
        return attackPhase === 'active' ? loop('spin', time, 16) : 'punch-2';
      }
      if (state === 'hover' || (state === 'prowl' && imp.isAirborne)) return loop('fly', time, 16);
      if (state === 'prowl') return isMoving(imp) ? loop('walk', time, 13) : loop('idle', time, 8);
      if (state === 'laugh' || state === 'scared') return loop(state, time, 12);
      return state === 'dying' || state === 'grabbed' ? 'hurt-0' : loop(state, time, 8);
    };
    const brute = variant % 2 ? 'clubBrute' : 'flailBrute';
    const look = flying ? ({ art: 'heretic', barsHeight: 84 } as const) : ({ art: brute, barsHeight: 59 } as const);
    const sprite = { ...look, barsWidth: 24, dyingTime: config.dyingTime, pick };
    return { enemy: imp, view: new SpriteEnemyView(scene, imp, sprite, parts) };
  };

const shieldFactory: Factory = (scene, parts, variant) => {
  const bearer = new ShieldBearer(shieldBearerConfig, parts);
  const loop = (name: keyof typeof PIKE_POSES, time: number, fps: number) => loopFrame(PIKE_POSES, name, time, fps);
  const pick = (time: number): string => {
    const { state, attackPhase } = bearer;
    if (state === 'thrust') return phaseFrame('thrust', attackPhase);
    if (state === 'bash') {
      if (attackPhase === 'windup') return loop('bashReady', time, 14);
      return attackPhase === 'active' ? loop('bash', time, 16) : 'bashEnd-0';
    }
    if (state === 'guard') return isMoving(bearer) ? loop('walk', time, 8) : loop('idle', time, 5);
    return state === 'dying' || state === 'grabbed' ? 'broken-0' : loop(state, time, 7);
  };
  const { dyingTime } = shieldBearerConfig;
  const art = variant % 2 ? 'blackPikeman' : 'brownPikeman';
  const sprite = { art, barsHeight: 62, dyingTime, pick } as const;
  return { enemy: bearer, view: new SpriteEnemyView(scene, bearer, sprite, parts) };
};

const ringerFactory: Factory = (scene, parts) => {
  const ringer = new BellRinger(bellRingerConfig, parts);
  const loop = (name: keyof typeof DEMON_POSES, time: number, fps: number) => loopFrame(DEMON_POSES, name, time, fps);
  const pick = (time: number): string => {
    const { state, attackPhase } = ringer;
    if (state === 'hammer' || state === 'quake' || state === 'rake' || state === 'geyser')
      return phaseFrame(state, attackPhase);
    if (state === 'leap') return ringer.isAirborne ? 'leap-1' : attackPhase === 'windup' ? 'leap-0' : 'leap-2';
    if (state === 'roar' || (state === 'waking' && ringer.step > 0)) return loop('roar', time, 16);
    if (state === 'devour') {
      const { holdTime } = ringer;
      if (holdTime === null) return loop('charge', time, 15);
      if (holdTime >= ROAR_AT) return loop('roar', time, 16);
      return TEARS.some(({ at }) => holdTime >= at && holdTime < at + 0.2) ? 'tear-0' : loop('hold', time, 14);
    }
    if (state === 'charge') return attackPhase === 'active' ? loop('charge', time, 15) : loop('chargeReady', time, 14);
    if (state === 'stalk' || ringer.isAsleep)
      return isMoving(ringer) ? loop('walk', time, ringer.isEnraged ? 12 : 8) : loop('idle', time, 6);
    return state === 'stunned' ? loop('stunned', time, 6) : loop('broken', time, 4);
  };
  const { dyingTime } = bellRingerConfig;
  const sprite = { art: 'hornedDemon', barsHeight: 136, barsWidth: 84, dyingTime, pick } as const;
  return { enemy: ringer, view: new DemonView(scene, ringer, sprite) };
};

const fiendFactory =
  (kind: FiendKind): Factory =>
  (scene, parts) => {
    const enemy = new Fiend(fiendConfigs[kind], parts);
    return { enemy, view: new FiendView(scene, enemy, kind, parts) };
  };

/** Um inimigo novo entra aqui e na lista ENEMY_KINDS de world/roomData.ts. */
const FACTORIES: Record<EnemyKind, Factory> = {
  trainingDummy: dummyFactory(false),
  trainingDummyArmed: dummyFactory(true),
  imp: impFactory(false),
  impFlying: impFactory(true),
  shieldBearer: shieldFactory,
  bellRinger: ringerFactory,
  butcher: fiendFactory('butcher'),
  hound: fiendFactory('hound'),
  bones: fiendFactory('bones'),
  worm: fiendFactory('worm'),
  werewolf: fiendFactory('werewolf'),
  bat: fiendFactory('bat'),
  minotaur: fiendFactory('minotaur'),
  widow: (scene, parts) => {
    const enemy = new Widow(widowConfig, parts);
    return { enemy, view: new WidowView(scene, enemy) };
  },
  beelzebub: (scene, parts) => {
    const enemy = new BeelzebubMan(beelzebubConfigs.man, parts);
    return { enemy, view: new BeelzebubView(scene, enemy, 'man') };
  },
  beelzebubFly: (scene, parts) => {
    const enemy = new BeelzebubFly(beelzebubConfigs.fly, parts);
    return { enemy, view: new BeelzebubView(scene, enemy, 'fly') };
  },
};

export function createEnemy(kind: EnemyKind, scene: Phaser.Scene, parts: EnemyParts, variant = 0): SpawnedEnemy {
  return FACTORIES[kind](scene, parts, variant);
}
