import Phaser from 'phaser'
import { CHARACTERS_ATLAS_KEY, PLAYER_FRAME, SPRITE_UP_FACING_OFFSET_RAD } from '../config/assets'
import { skinsFor } from '../data/skins'
import { STARTER_LOADOUT } from '../data/weapons'
import type { CosmeticLoadout } from '../systems/SaveSystem'
import { computeFinalStats, type EquippedAttachments } from '../systems/WeaponStatsCalculator'
import type { AttachmentSlotType } from '../types/attachment'
import type { WeaponStats } from '../types/weapon'

const PLAYER_SPEED_PX_PER_SEC = 240
const PLAYER_MAX_HP = 100
const CONTACT_INVULNERABILITY_MS = 500
const MUZZLE_OFFSET_PX = 28

export type WasdKeys = {
  W: Phaser.Input.Keyboard.Key
  A: Phaser.Input.Keyboard.Key
  S: Phaser.Input.Keyboard.Key
  D: Phaser.Input.Keyboard.Key
}

export type FireResult = {
  x: number
  y: number
  angle: number
  damage: number
  projectileSpeedPxPerSec: number
  rangePx: number
}

type SlotState = {
  ammoInMagazine: number
  isReloading: boolean
  reloadCompleteAt: number
  nextFireAvailableAt: number
}

type BurstState = {
  slotIndex: number
  shotsRemaining: number
  nextShotAt: number
}

export class Player extends Phaser.Physics.Arcade.Sprite {
  hp = PLAYER_MAX_HP
  readonly maxHp = PLAYER_MAX_HP
  // Base stats, as configured in data/weapons.ts - never mutated.
  // GunsmithScene reads these directly for availableSlots / stock stats;
  // all gameplay numbers go through effectiveWeaponAt() instead.
  readonly weapons: WeaponStats[]

  private currentWeaponIndex = 0
  private readonly slots: SlotState[]
  private readonly equippedAttachments: EquippedAttachments[]
  private burstState: BurstState | null = null
  private invulnerableUntil = 0

  private playerSkinId: string | null = null
  private readonly weaponSkinIdByIndex: (string | null)[]
  // The logical direction the player is aiming/firing - kept separate
  // from `this.rotation`, which additionally carries
  // SPRITE_UP_FACING_OFFSET_RAD so the (up-facing) character art visually
  // points at the cursor. Bullets must fire along THIS angle, not the
  // visually-offset `this.rotation`.
  private aimAngle = 0

  constructor(scene: Phaser.Scene, x: number, y: number, cosmetics?: CosmeticLoadout) {
    super(scene, x, y, CHARACTERS_ATLAS_KEY, PLAYER_FRAME)
    scene.add.existing(this)
    scene.physics.add.existing(this)

    const body = this.body as Phaser.Physics.Arcade.Body
    body.setSize(this.width * 0.6, this.height * 0.6)
    body.setCollideWorldBounds(true)

    this.weapons = STARTER_LOADOUT
    this.equippedAttachments = this.weapons.map(() => ({}))
    this.slots = this.weapons.map((weapon) => ({
      ammoInMagazine: weapon.magazineSize,
      isReloading: false,
      reloadCompleteAt: 0,
      nextFireAvailableAt: 0,
    }))

    this.playerSkinId = cosmetics?.playerSkinId ?? null
    this.weaponSkinIdByIndex = this.weapons.map((weapon) => cosmetics?.weaponSkinIdByWeaponId[weapon.id] ?? null)
    this.applyPlayerSkinTint()
  }

  // Base stats + currently equipped attachments, resolved - this is what
  // every gameplay number (firing, HUD, reload) should read.
  effectiveWeaponAt(index: number): WeaponStats {
    return computeFinalStats(this.weapons[index], this.equippedAttachments[index])
  }

  get weapon(): WeaponStats {
    return this.effectiveWeaponAt(this.currentWeaponIndex)
  }

  // Not the same thing as `weapons.indexOf(weapon)` - computeFinalStats()
  // returns a freshly-built object each call, so reference lookup would
  // never match.
  get currentWeaponSlot(): number {
    return this.currentWeaponIndex
  }

  get ammoInMagazine(): number {
    return this.slots[this.currentWeaponIndex].ammoInMagazine
  }

  get isReloading(): boolean {
    return this.slots[this.currentWeaponIndex].isReloading
  }

  getEquippedAttachments(weaponIndex: number): EquippedAttachments {
    return this.equippedAttachments[weaponIndex]
  }

  getPlayerSkinId(): string | null {
    return this.playerSkinId
  }

  setPlayerSkin(skinId: string | null): void {
    this.playerSkinId = skinId
    this.applyPlayerSkinTint()
  }

  getWeaponSkinId(weaponIndex: number): string | null {
    return this.weaponSkinIdByIndex[weaponIndex] ?? null
  }

  setWeaponSkin(weaponIndex: number, skinId: string | null): void {
    this.weaponSkinIdByIndex[weaponIndex] = skinId
  }

  // What GunsmithScene writes back to the SaveStore after any cosmetic
  // change - Player is the single source of truth for the currently
  // equipped cosmetics while the game is running.
  getCosmeticLoadout(): CosmeticLoadout {
    const weaponSkinIdByWeaponId: Record<string, string | null> = {}
    this.weapons.forEach((weapon, i) => {
      weaponSkinIdByWeaponId[weapon.id] = this.weaponSkinIdByIndex[i]
    })
    return { playerSkinId: this.playerSkinId, weaponSkinIdByWeaponId }
  }

  private applyPlayerSkinTint(): void {
    const skin = this.playerSkinId ? skinsFor('player').find((s) => s.id === this.playerSkinId) : undefined
    if (skin) this.setTint(skin.placeholderTintHex)
    else this.clearTint()
  }

  // Called from GunsmithScene. Changing a weapon's loadout counts as
  // re-racking it - ammo resets to the new effective magazine size and
  // any in-progress reload/burst for it is cancelled, which sidesteps the
  // edge case of ammo exceeding a just-shrunk magazine.
  setAttachment(weaponIndex: number, slot: AttachmentSlotType, attachmentId: string | undefined): void {
    const equipped = this.equippedAttachments[weaponIndex]
    if (attachmentId) equipped[slot] = attachmentId
    else delete equipped[slot]

    const slotState = this.slots[weaponIndex]
    slotState.ammoInMagazine = this.effectiveWeaponAt(weaponIndex).magazineSize
    slotState.isReloading = false
    slotState.nextFireAvailableAt = 0
    if (this.burstState?.slotIndex === weaponIndex) this.burstState = null
  }

  updateMovement(keys: WasdKeys): void {
    const body = this.body as Phaser.Physics.Arcade.Body
    let vx = 0
    let vy = 0
    if (keys.A.isDown) vx -= 1
    if (keys.D.isDown) vx += 1
    if (keys.W.isDown) vy -= 1
    if (keys.S.isDown) vy += 1

    const velocity = new Phaser.Math.Vector2(vx, vy)
    if (velocity.lengthSq() > 0) velocity.normalize().scale(PLAYER_SPEED_PX_PER_SEC)
    body.setVelocity(velocity.x, velocity.y)
  }

  aimAt(worldX: number, worldY: number): void {
    this.aimAngle = Phaser.Math.Angle.Between(this.x, this.y, worldX, worldY)
    this.rotation = this.aimAngle + SPRITE_UP_FACING_OFFSET_RAD
  }

  switchToSlot(index: number): void {
    if (index < 0 || index >= this.weapons.length || index === this.currentWeaponIndex) return
    this.currentWeaponIndex = index
    this.burstState = null
  }

  cycleWeapon(direction: 1 | -1): void {
    const next = (this.currentWeaponIndex + direction + this.weapons.length) % this.weapons.length
    this.switchToSlot(next)
  }

  tryReload(time: number): void {
    const slot = this.slots[this.currentWeaponIndex]
    if (slot.isReloading || slot.ammoInMagazine >= this.weapon.magazineSize) return
    slot.isReloading = true
    slot.reloadCompleteAt = time + this.weapon.reloadTimeMs
  }

  // Called once per trigger pull (pointerdown). Single/shotgun resolve
  // fully here; burst fires its first shot here and schedules the rest,
  // picked up by updateBurstAndReload() on subsequent frames; auto also
  // uses this so clicking fires immediately rather than waiting for the
  // next update() tick.
  firePressed(time: number): FireResult[] {
    const slotIndex = this.currentWeaponIndex
    const slot = this.slots[slotIndex]
    const weapon = this.weapon

    if (slot.isReloading) return []
    if (slot.ammoInMagazine <= 0) {
      this.tryReload(time)
      return []
    }
    if (time < slot.nextFireAvailableAt) return []

    const cooldownMs = 60000 / weapon.fireRateRpm
    slot.nextFireAvailableAt = time + cooldownMs

    if (weapon.fireMode === 'shotgun') {
      slot.ammoInMagazine -= 1
      const pellets = weapon.pelletsPerShot ?? 1
      return Array.from({ length: pellets }, () => this.buildShot(weapon))
    }

    slot.ammoInMagazine -= 1
    const shot = this.buildShot(weapon)

    if (weapon.fireMode === 'burst' && weapon.burstCount && weapon.burstCount > 1) {
      this.burstState = {
        slotIndex,
        shotsRemaining: weapon.burstCount - 1,
        nextShotAt: time + (weapon.burstIntervalMs ?? 80),
      }
    }

    return [shot]
  }

  // Call every frame while the pointer is held down, for 'auto' weapons
  // only - GameScene gates the call by fireMode.
  fireHeld(time: number): FireResult[] {
    return this.firePressed(time)
  }

  // Call every frame regardless of input: advances an in-progress burst
  // and completes any finished reloads (reloads tick for every weapon
  // slot, not just the active one, so switching away from a reloading gun
  // doesn't pause it).
  updateBurstAndReload(time: number): FireResult[] {
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i]
      if (slot.isReloading && time >= slot.reloadCompleteAt) {
        slot.isReloading = false
        slot.ammoInMagazine = this.effectiveWeaponAt(i).magazineSize
      }
    }

    const results: FireResult[] = []
    const burst = this.burstState
    if (burst && time >= burst.nextShotAt) {
      const slot = this.slots[burst.slotIndex]
      const weapon = this.effectiveWeaponAt(burst.slotIndex)
      if (slot.ammoInMagazine > 0 && !slot.isReloading) {
        slot.ammoInMagazine -= 1
        results.push(this.buildShot(weapon))
      }
      burst.shotsRemaining -= 1
      if (burst.shotsRemaining <= 0 || slot.ammoInMagazine <= 0) {
        this.burstState = null
      } else {
        burst.nextShotAt = time + (weapon.burstIntervalMs ?? 80)
      }
    }

    return results
  }

  takeDamage(amount: number, time: number): boolean {
    if (time < this.invulnerableUntil) return false
    this.hp = Math.max(0, this.hp - amount)
    this.invulnerableUntil = time + CONTACT_INVULNERABILITY_MS
    return this.hp <= 0
  }

  private buildShot(weapon: WeaponStats): FireResult {
    const spreadRad = Phaser.Math.DegToRad(weapon.spreadDeg)
    const angle = this.aimAngle + Phaser.Math.FloatBetween(-spreadRad, spreadRad)
    const x = this.x + Math.cos(angle) * MUZZLE_OFFSET_PX
    const y = this.y + Math.sin(angle) * MUZZLE_OFFSET_PX
    return {
      x,
      y,
      angle,
      damage: weapon.damage,
      projectileSpeedPxPerSec: weapon.projectileSpeedPxPerSec,
      rangePx: weapon.rangePx,
    }
  }
}
