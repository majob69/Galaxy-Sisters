// ==========================================
// BIOMES: the snow biome around Vortox' arena (north-east of the valley).
// snowAt(x, z) gives 0 (meadow) .. 1 (deep snow) with a soft, noisy border.
// ==========================================
import { simplex2, smoothstep } from './landscape.js';

export const SNOW_BIOME = { x: 34, z: 32, r: 0 };

export function snowAt(x, z) {
  return 0; // Winterbiom vollständig entfernt
}
