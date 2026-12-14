import Phaser from 'phaser'
import { PISTOL } from '../data/weapons'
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

export class Player extends Phaser.Physics.Arcade.Sprite {
  hp = PLAYER_MAX_HP
  readonly maxHp = PLAYER_MAX_HP
  weapon: WeaponStats = PISTOL
  ammoInMagazine = PISTOL.magazineSize
  isReloading = false

  private nextFireAvailableAt = 0
  private reloadCompleteAt = 0
  private invulnerableUntil = 0

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, TEXTURE_KEYS.player)
    scene.add.existing(this)
    scene.physics.add.existing(this)

    const body = this.body as Phaser.Physics.Arcade.Body
    body.setSize(this.width * 0.6, this.height * 0.6)
    body.setCollideWorldBounds(true)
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

  updateReload(time: number): void {
    if (this.isReloading && time >= this.reloadCompleteAt) {
      this.ammoInMagazine = this.weapon.magazineSize
      this.isReloading = false
    }
  }

  tryReload(time: number): void {
    if (this.isReloading || this.ammoInMagazine >= this.weapon.magazineSize) return
    this.isReloading = true
    this.reloadCompleteAt = time + this.weapon.reloadTimeMs
  }

  tryFire(time: number): FireResult | null {
    if (this.isReloading) return null
    if (this.ammoInMagazine <= 0) {
      this.tryReload(time)
      return null
    }
    if (time < this.nextFireAvailableAt) return null

    const cooldownMs = 60000 / this.weapon.fireRateRpm
    this.nextFireAvailableAt = time + cooldownMs
    this.ammoInMagazine -= 1

    const spreadRad = Phaser.Math.DegToRad(this.weapon.spreadDeg)
    const angle = this.rotation + Phaser.Math.FloatBetween(-spreadRad, spreadRad)
    const x = this.x + Math.cos(angle) * MUZZLE_OFFSET_PX
    const y = this.y + Math.sin(angle) * MUZZLE_OFFSET_PX

    return {
      x,
      y,
      angle,
      damage: this.weapon.damage,
      projectileSpeedPxPerSec: this.weapon.projectileSpeedPxPerSec,
      rangePx: this.weapon.rangePx,
    }
  }

  takeDamage(amount: number, time: number): boolean {
    if (time < this.invulnerableUntil) return false
    this.hp = Math.max(0, this.hp - amount)
    this.invulnerableUntil = time + CONTACT_INVULNERABILITY_MS
    return this.hp <= 0
  }
}
