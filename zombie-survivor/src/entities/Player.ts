import Phaser from 'phaser'
import { TEXTURE_KEYS } from '../utils/placeholderSprites'

const PLAYER_SPEED_PX_PER_SEC = 120

export type WasdKeys = {
  W: Phaser.Input.Keyboard.Key
  A: Phaser.Input.Keyboard.Key
  S: Phaser.Input.Keyboard.Key
  D: Phaser.Input.Keyboard.Key
}

export class Player extends Phaser.Physics.Arcade.Sprite {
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
}
