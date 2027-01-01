import type { PixelCanvas } from '../art/PixelCanvas';

/** Transforma uma tabela de poses em quadros com nome: "walk-3". */
export function poseFrames<Pose>(poses: Record<string, readonly Pose[]>, draw: (pose: Pose) => PixelCanvas) {
  return Object.entries(poses).flatMap(([name, list]) =>
    list.map((pose, index) => ({ name: `${name}-${index}`, draw: () => draw(pose) })),
  );
}

/** Nome do quadro de uma animação que se repete. */
export function loopFrame(poses: Record<string, readonly unknown[]>, name: string, time: number, fps: number): string {
  return `${name}-${Math.floor(time * fps) % poses[name]!.length}`;
}

/** Nome do quadro de um golpe de três poses: preparação, acerto e recuperação. */
export function phaseFrame(name: string, phase: 'windup' | 'active' | 'recovery' | null): string {
  return `${name}-${phase === 'windup' ? 0 : phase === 'active' ? 1 : 2}`;
}
