import type Phaser from 'phaser';
import { trainingDummyConfig } from '../data';
import type { EnemyKind } from '../world/roomData';
import type { Enemy, EnemyParts, EnemyView } from './Enemy';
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

/** Um inimigo novo entra aqui e na lista ENEMY_KINDS de world/roomData.ts. */
const FACTORIES: Record<EnemyKind, Factory> = {
  trainingDummy: dummyFactory(false),
  trainingDummyArmed: dummyFactory(true),
};

export function createEnemy(kind: EnemyKind, scene: Phaser.Scene, parts: EnemyParts): SpawnedEnemy {
  return FACTORIES[kind](scene, parts);
}
