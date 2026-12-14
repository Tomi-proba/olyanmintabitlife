import Phaser from 'phaser'
import { Player, type WasdKeys } from '../entities/Player'
import { TEXTURE_KEYS } from '../utils/placeholderSprites'

function layerCollides(properties: unknown): boolean {
  if (!Array.isArray(properties)) return false
  return properties.some((prop) => prop?.name === 'collides' && prop?.value === true)
}

export class GameScene extends Phaser.Scene {
  private player!: Player
  private wasdKeys!: WasdKeys

  constructor() {
    super('Game')
  }

  create(): void {
    const map = this.make.tilemap({ key: 'room1' })
    const tileset = map.addTilesetImage('tiles', TEXTURE_KEYS.tileset)
    if (!tileset) throw new Error('Nem sikerült a tileset-textúrát hozzárendelni a tilemaphez.')

    // Every layer in the Tiled JSON is created generically; a layer only
    // gets Arcade collision if ITS OWN "collides" custom property says so
    // (see public/tilemaps/room1.json's "Walls" layer) - so a future,
    // richer map just needs that property set per layer, no GameScene
    // changes.
    const collidingLayers: Phaser.Tilemaps.TilemapLayer[] = []
    for (const layerData of map.layers) {
      const layer = map.createLayer(layerData.name, tileset, 0, 0)
      if (!layer) continue
      if (layerCollides(layerData.properties)) {
        layer.setCollisionByExclusion([-1])
        collidingLayers.push(layer)
      }
    }

    const spawnX = map.widthInPixels / 2
    const spawnY = map.heightInPixels / 2
    this.player = new Player(this, spawnX, spawnY)

    for (const layer of collidingLayers) {
      this.physics.add.collider(this.player, layer)
    }

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels)

    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels)
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15)

    const keyboard = this.input.keyboard
    if (!keyboard) throw new Error('A billentyűzet-bemenet nem elérhető ebben a környezetben.')
    this.wasdKeys = keyboard.addKeys('W,A,S,D') as unknown as WasdKeys
  }

  update(): void {
    this.player.updateMovement(this.wasdKeys)

    const worldPoint = this.input.activePointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2
    this.player.aimAt(worldPoint.x, worldPoint.y)
  }
}
