/**
 * Percent-health damage.
 *
 * A flat power either overkills a scout or looks like nothing against a boss.
 * These powers instead take a share of the target's own health:
 *  - a normal hull loses the share of its max health, but one hit can never
 *    finish it and never wastes the whole hit on a hull that is almost dead;
 *  - a boss loses a smaller share of its total health per hit, so a power
 *    always matters without erasing a phase.
 */

/** Normal hulls: share of max health, capped so one power never one-shots. */
export function percentHullDamage(maxHp: number, currentHp: number, percent: number): number {
  const health = Math.max(0, Math.floor(maxHp));
  if (health <= 0) return 0;
  const raw = health * Math.max(0, percent);
  if (raw <= 0) return 0;
  // Keep at least 1 HP so a power cannot one-shot a healthy normal hull. A
  // nearly dead hull still takes its remaining health minus one.
  const cap = Math.max(1, Math.min(currentHp - 1, health * 0.5));
  return Math.max(1, Math.round(Math.min(raw, cap)));
}

/** Bosses: a share of max health, with a per-hit cap and a useful floor. */
export function percentBossDamage(maxHp: number, percent: number, bossPercentFactor = 0.3): number {
  const health = Math.max(1, Math.floor(maxHp));
  const share = Math.max(0, percent) * bossPercentFactor;
  const raw = health * share;
  if (raw <= 0) return 0;
  // No single power tick may remove more than 6% of a boss.
  const cap = health * 0.06;
  // A big boss must still feel a tether tick: at least 0.3% per tick.
  const floor = health * 0.003;
  return Math.max(1, Math.round(Math.min(cap, Math.max(raw, floor))));
}

/** Turrets use the normal-hull rule; they are fixed and small. */
export function percentTurretDamage(maxHp: number, currentHp: number, percent: number): number {
  return percentHullDamage(maxHp, currentHp, percent);
}
