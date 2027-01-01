/** Quem faz parte de um grupo e se assusta quando um companheiro cai. */
export interface PackMember {
  readonly x: number;
  readonly y: number;
  scare(): void;
}

const MAX_ATTACKERS = 2;

/** Organiza o grupo: no máximo 2 atacam ao mesmo tempo e só 1 atira por vez. Os outros rondam. */
export class Pack {
  private readonly members = new Set<PackMember>();
  private readonly attackers = new Set<PackMember>();
  private shooter: PackMember | null = null;

  join(member: PackMember): void {
    this.members.add(member);
  }

  /** Pede a vez de atacar. Quem já tem a vez continua com ela. */
  engage(member: PackMember): boolean {
    if (!this.attackers.has(member) && this.attackers.size >= MAX_ATTACKERS) return false;
    this.attackers.add(member);
    return true;
  }

  aim(member: PackMember): boolean {
    if (this.shooter && this.shooter !== member) return false;
    this.shooter = member;
    return true;
  }

  /** Devolve a vez. */
  release(member: PackMember): void {
    this.attackers.delete(member);
    if (this.shooter === member) this.shooter = null;
  }

  leave(member: PackMember): void {
    this.release(member);
    this.members.delete(member);
    for (const other of this.members) other.scare();
  }

  /** Para que lado se afastar do companheiro mais colado: -1, 0 ou 1. */
  crowding(member: PackMember, distance: number): -1 | 0 | 1 {
    for (const other of this.members) {
      const dx = member.x - other.x;
      if (other === member || Math.abs(dx) >= distance || Math.abs(member.y - other.y) > 30) continue;
      return dx < 0 ? -1 : 1;
    }
    return 0;
  }
}
