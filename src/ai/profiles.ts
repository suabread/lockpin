import type { Mode } from '../core/types'
import characters from '../../data/characters.json'

/** Presets are defaults for the lobby. A custom persona never overrides a selected tier. */
export const profiles = characters
export function profile(mode: Mode) {
  return {
    ...characters[mode.opponentId],
    tier: mode.aiTier,
    gimmick: mode.gimmickEnabled ? characters[mode.opponentId].gimmick : null,
    baseCallEV: ({ low: 0.19, standard: 0, high: -0.02 })[mode.aiTier],
    deception: mode.aiTier === 'high' ? 0.09 : 0,
  }
}
