import Phaser from 'phaser'
import { STARTER_LOADOUT } from '../data/weapons'
import type { WeaponStats } from '../types/weapon'
import { TEXTURE_KEYS } from '../utils/placeholderSprites'

const PLAYER_SPEED_PX_PER_SEC = 120
const PLAYER_MAX_HP = 100
const CONTACT_INVULNERABILITY_MS = 500
const MUZZLE_OFFSET_PX = 18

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
  readonly weapons: WeaponStats[]

  private currentWeaponIndex = 0
  private readonly slots: SlotState[]
  private burstState: BurstState | null = null
  private invulnerableUntil = 0

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, TEXTURE_KEYS.player)
    scene.add.existing(this)
    scene.physics.add.existing(this)

    const body = this.body as Phaser.Physics.Arcade.Body
    body.setSize(this.width * 0.6, this.height * 0.6)
    body.setCollideWorldBounds(true)

    this.weapons = STARTER_LOADOUT
    this.slots = this.weapons.map((weapon) => ({
      ammoInMagazine: weapon.magazineSize,
      isReloading: false,
      reloadCompleteAt: 0,
      nextFireAvailableAt: 0,
    }))
  }

  get weapon(): WeaponStats {
    return this.weapons[this.currentWeaponIndex]
  }

  get ammoInMagazine(): number {
    return this.slots[this.currentWeaponIndex].ammoInMagazine
  }

  get isReloading(): boolean {
    return this.slots[this.currentWeaponIndex].isReloading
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

  // 0 rad in the placeholder texture points right, matching
  // Phaser.Math.Angle.Between's convention - a real sprite sheet should
  // keep its "facing right" frame at rotation 0 too.
  aimAt(worldX: number, worldY: number): void {
    this.rotation = Phaser.Math.Angle.Between(this.x, this.y, worldX, worldY)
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
    for (const [i, slot] of this.slots.entries()) {
      if (slot.isReloading && time >= slot.reloadCompleteAt) {
        slot.isReloading = false
        slot.ammoInMagazine = this.weapons[i].magazineSize
      }
    }

    const results: FireResult[] = []
    const burst = this.burstState
    if (burst && time >= burst.nextShotAt) {
      const slot = this.slots[burst.slotIndex]
      const weapon = this.weapons[burst.slotIndex]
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
    const angle = this.rotation + Phaser.Math.FloatBetween(-spreadRad, spreadRad)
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
