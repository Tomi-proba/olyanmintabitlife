import Phaser from 'phaser'
import { TEXTURE_KEYS } from '../utils/placeholderSprites'

export class Bullet extends Phaser.Physics.Arcade.Sprite {
  damage = 0
  private traveledPx = 0
  private rangePx = 0
  private fireOriginX = 0
  private fireOriginY = 0

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0, TEXTURE_KEYS.bullet)
  }

  fire(x: number, y: number, angle: number, speedPxPerSec: number, damage: number, rangePx: number): void {
    this.setActive(true)
    this.setVisible(true)
    this.setPosition(x, y)
    this.rotation = angle
    this.damage = damage
    this.rangePx = rangePx
    this.traveledPx = 0
    this.fireOriginX = x
    this.fireOriginY = y

    const body = this.body as Phaser.Physics.Arcade.Body
    body.reset(x, y)
    body.setVelocity(Math.cos(angle) * speedPxPerSec, Math.sin(angle) * speedPxPerSec)
  }

  deactivate(): void {
    this.setActive(false)
    this.setVisible(false)
    const body = this.body as Phaser.Physics.Arcade.Body
    body.stop()
  }

  preUpdate(time: number, delta: number): void {
    super.preUpdate(time, delta)
    this.traveledPx = Phaser.Math.Distance.Between(this.fireOriginX, this.fireOriginY, this.x, this.y)
    if (this.traveledPx >= this.rangePx) {
      this.deactivate()
    }
  }
}
