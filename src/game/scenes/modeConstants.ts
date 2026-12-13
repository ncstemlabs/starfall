/** Time Attack run length: exactly 3 minutes. */
export const TIME_ATTACK_MS = 3 * 60 * 1000;

/** Timer window that blinks red and beeps. */
export const TIME_ATTACK_WARNING_MS = 15 * 1000;

/** Boss Rush: +150 max HP / shield, +50 HP restored after each cleared wave. */
export const BOSS_RUSH_BONUS_STATS = 150;
export const BOSS_RUSH_WAVE_HEAL = 50;

/**
 * Hardcore ramps faster than Classic, but not so steeply that normal aliens
 * outscale their own bosses. Bosses get an extra 3x hull on top of this.
 */
export const HARDCORE_SCALE_START = 1;
export const HARDCORE_SCALE_PER_WAVE = 2;
export const HARDCORE_BOSS_HP_MULT = 3;
export const HARDCORE_BOSS_EVERY = 5;
export const HARDCORE_EVENT_CHANCE = 0.5;

/** Adventure sectors: 10 normal waves, then the boss on wave 11. */
export const ADVENTURE_WAVES = 10;
