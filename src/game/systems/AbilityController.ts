import { getAbilityConfig, getAbilityLevelStats } from '../../data/abilities';
import { AbilityId } from '../../types/game';

export interface AbilityRuntimeSlot {
  id: AbilityId;
  activeRemainingMs: number;
  cooldownRemainingMs: number;
}

export class AbilityController {
  public readonly slots: AbilityRuntimeSlot[];
  private readonly cooldownScale: number;
  private readonly durationScale: number;
  private readonly levels: Partial<Record<AbilityId, number>>;

  constructor(
    equippedIds: AbilityId[],
    cooldownScale = 1,
    durationScale = 1,
    levels: Partial<Record<AbilityId, number>> = {}
  ) {
    this.cooldownScale = Math.max(0.45, Math.min(1, cooldownScale));
    this.durationScale = Math.max(1, Math.min(2.5, durationScale));
    this.levels = levels;
    this.slots = equippedIds.slice(0, 6).map((id) => ({
      id,
      activeRemainingMs: 0,
      cooldownRemainingMs: 0
    }));
  }

  public update(dtMs: number): void {
    for (const slot of this.slots) {
      if (slot.activeRemainingMs > 0) {
        slot.activeRemainingMs = Math.max(0, slot.activeRemainingMs - dtMs);
      }
      if (slot.cooldownRemainingMs > 0) {
        slot.cooldownRemainingMs = Math.max(0, slot.cooldownRemainingMs - dtMs);
      }
    }
  }

  /** Power level of one slot. 1 for a fresh unlock. */
  public getLevel(id: AbilityId): number {
    return getAbilityLevelStats(id, this.levels[id] ?? 1).level;
  }

  /** Aggregated level multipliers for one power. */
  public getStats(id: AbilityId) {
    return getAbilityLevelStats(id, this.levels[id] ?? 1);
  }

  public tryActivate(slotIndex: number): AbilityId | null {
    const slot = this.slots[slotIndex];
    if (!slot) return null;
    if (slot.cooldownRemainingMs > 0 || slot.activeRemainingMs > 0) return null;

    const cfg = getAbilityConfig(slot.id);
    const stats = this.getStats(slot.id);
    slot.activeRemainingMs = Math.round(cfg.durationMs * this.durationScale * stats.durationMult);
    // The NUKE ultimate always keeps its full 90s cooldown, no matter the upgrades.
    slot.cooldownRemainingMs =
      slot.id === 'nuke'
        ? cfg.cooldownMs
        : Math.max(
            4000,
            Math.round(cfg.cooldownMs * this.cooldownScale * stats.cooldownMult)
          );
    return slot.id;
  }

  public isActive(id: AbilityId): boolean {
    return this.slots.some((s) => s.id === id && s.activeRemainingMs > 0);
  }
}
