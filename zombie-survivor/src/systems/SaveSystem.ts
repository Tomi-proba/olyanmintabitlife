export type CosmeticLoadout = {
  playerSkinId: string | null
  weaponSkinIdByWeaponId: Record<string, string | null>
}

// Everything that reads/writes cosmetics (Player, GunsmithScene) goes
// through this interface, never through localStorage directly - so a
// later SupabaseSaveStore (or anything else) can replace
// LocalStorageSaveStore without any caller changing.
export interface SaveStore {
  loadCosmeticLoadout(): CosmeticLoadout
  saveCosmeticLoadout(loadout: CosmeticLoadout): void
}

const STORAGE_KEY = 'zombie-survivor:cosmetics:v1'

function defaultLoadout(): CosmeticLoadout {
  return { playerSkinId: null, weaponSkinIdByWeaponId: {} }
}

export class LocalStorageSaveStore implements SaveStore {
  loadCosmeticLoadout(): CosmeticLoadout {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return defaultLoadout()
      const parsed = JSON.parse(raw) as Partial<CosmeticLoadout>
      return {
        playerSkinId: parsed.playerSkinId ?? null,
        weaponSkinIdByWeaponId: parsed.weaponSkinIdByWeaponId ?? {},
      }
    } catch {
      // Private browsing, disabled storage, or corrupt JSON - cosmetics
      // just come back as "nothing equipped" rather than breaking the game.
      return defaultLoadout()
    }
  }

  saveCosmeticLoadout(loadout: CosmeticLoadout): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(loadout))
    } catch {
      // Storage can throw (quota, disabled, private mode) - cosmetics
      // simply won't persist this session; not worth surfacing to the
      // player over.
    }
  }
}
