import Phaser from 'phaser'
import { CHARACTERS_ATLAS_KEY, SPRITE_UP_FACING_OFFSET_RAD } from '../config/assets'
import { findPath, tileToWorldCenter, worldToTile, type WalkGrid } from '../systems/Pathfinding'
import type { ZombieTypeConfig } from '../types/zombie'

const REPATH_INTERVAL_MS = 600
const WAYPOINT_ARRIVAL_PX = 10

export class Zombie extends Phaser.Physics.Arcade.Sprite {
  hp: number
  readonly typeConfig: ZombieTypeConfig

  private readonly grid: WalkGrid
  private path: { x: number; y: number }[] = []
  private nextRepathAt = 0

  constructor(scene: Phaser.Scene, x: number, y: number, typeConfig: ZombieTypeConfig, grid: WalkGrid) {
    super(scene, x, y, CHARACTERS_ATLAS_KEY, typeConfig.frameName)
    this.typeConfig = typeConfig
    this.hp = typeConfig.maxHp
    this.grid = grid

    scene.add.existing(this)
    scene.physics.add.existing(this)
    this.setScale(typeConfig.displayScale)
    this.setTint(typeConfig.colorTintHex)

    const body = this.body as Phaser.Physics.Arcade.Body
    body.setSize(this.width * 0.7, this.height * 0.7)
    body.setCollideWorldBounds(true)
  }

  // Returns true once HP drops to 0 or below, so the caller can award
  // score and remove the zombie exactly once.
  takeDamage(amount: number): boolean {
    this.hp -= amount
    return this.hp <= 0
  }

  chase(targetX: number, targetY: number, time: number): void {
    const body = this.body as Phaser.Physics.Arcade.Body

    if (time >= this.nextRepathAt || this.path.length === 0) {
      this.nextRepathAt = time + REPATH_INTERVAL_MS
      const startTile = worldToTile(this.grid, this.x, this.y)
      const goalTile = worldToTile(this.grid, targetX, targetY)
      this.path = findPath(this.grid, startTile, goalTile).map((tile) => tileToWorldCenter(this.grid, tile))
    }

    const waypoint = this.path[0]
    if (!waypoint) {
      body.setVelocity(0, 0)
      return
    }

    if (Phaser.Math.Distance.Between(this.x, this.y, waypoint.x, waypoint.y) <= WAYPOINT_ARRIVAL_PX) {
      this.path.shift()
    }

    const steerTarget = this.path[0] ?? waypoint
    const angle = Phaser.Math.Angle.Between(this.x, this.y, steerTarget.x, steerTarget.y)
    this.rotation = angle + SPRITE_UP_FACING_OFFSET_RAD
    body.setVelocity(
      Math.cos(angle) * this.typeConfig.speedPxPerSec,
      Math.sin(angle) * this.typeConfig.speedPxPerSec,
    )
  }
}
