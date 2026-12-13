/** Cosmetic bullet colours. They never change damage or hitboxes. */
export interface BulletTintDef {
  id: string;
  name: string;
  description: string;
  /** null keeps the equipped ammo texture colour. */
  color: string | null;
  cost: number;
  unlockWave?: number;
}

export const BULLET_TINTS: BulletTintDef[] = [
  {
    id: 'standard',
    name: 'Ion Default',
    description: 'The colour that belongs to your equipped ammo type.',
    color: null,
    cost: 0
  },
  { id: 'solar', name: 'Solar Gold', description: 'Hot gold bolts with a bright core.', color: '#facc15', cost: 350 },
  { id: 'nova', name: 'Nova Pink', description: 'Magenta rounds that read well on dark waves.', color: '#f472b6', cost: 450 },
  { id: 'venom', name: 'Venom Green', description: 'Toxic green bolts for hive territory.', color: '#4ade80', cost: 550 },
  { id: 'frost', name: 'Frost White', description: 'Cool white tracers. Clean and easy to track.', color: '#e2e8f0', cost: 650, unlockWave: 6 },
  { id: 'royal', name: 'Royal Violet', description: 'Deep violet plasma for late-campaign runs.', color: '#a78bfa', cost: 800, unlockWave: 12 }
];

export function getBulletTint(id: string): BulletTintDef {
  return BULLET_TINTS.find((t) => t.id === id) ?? BULLET_TINTS[0];
}
