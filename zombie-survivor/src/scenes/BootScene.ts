import Phaser from 'phaser'
import { generatePlaceholderTextures } from '../utils/placeholderSprites'

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot')
  }

  preload(): void {
    this.load.tilemapTiledJSON('room1', 'tilemaps/room1.json')
  }

  create(): void {
    // Placeholder art is generated here, under the exact texture keys a
    // real sprite sheet / tileset image would be preloaded with - see
    // utils/placeholderSprites.ts.
    generatePlaceholderTextures(this)
    this.scene.start('MainMenu')
  }
}
