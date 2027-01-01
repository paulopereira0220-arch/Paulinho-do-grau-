/** Gravidade e impulso calculados a partir da altura do pulo e do tempo até o topo. */
export function jumpPhysics(height: number, timeToApex: number): { gravity: number; jumpSpeed: number } {
  return { gravity: (2 * height) / timeToApex ** 2, jumpSpeed: (2 * height) / timeToApex };
}
