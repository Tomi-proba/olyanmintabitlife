import Phaser from 'phaser'
import { CHARACTERS_ATLAS_KEY, TILE_FLOOR_IMAGE_KEY, TILE_WALL_IMAGE_KEY, TILESET_KEY } from '../config/assets'
import { generatePlaceholderTextures } from '../utils/placeholderSprites'

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot')
  }

  preload(): void {
    this.load.tilemapTiledJSON('room1', 'tilemaps/room1.json')
    this.load.atlasXML(CHARACTERS_ATLAS_KEY, 'assets/characters/spritesheet_characters.png', 'assets/characters/spritesheet_characters.xml')
    this.load.image(TILE_FLOOR_IMAGE_KEY, 'assets/tiles/tile_floor.png')
    this.load.image(TILE_WALL_IMAGE_KEY, 'assets/tiles/tile_wall.png')
  }

  create(): void {
    // The bullet is still a code-generated placeholder (see
    // utils/placeholderSprites.ts) - everything else preloaded above is
    // real art.
    generatePlaceholderTextures(this)

    this.buildTilesetTexture()

    this.scene.start('MainMenu')
  }

  // Combines the two preloaded tile images into the single side-by-side
  // canvas texture the tilemap JSON expects (index 0 = floor, index 1 =
  // wall - see public/tilemaps/room1.json's tileset entry). Swapping
  // either source tile for a different one later is a BootScene.preload()
  // change only.
  private buildTilesetTexture(): void {
    const floorSource = this.textures.get(TILE_FLOOR_IMAGE_KEY).getSourceImage() as HTMLImageElement
    const wallSource = this.textures.get(TILE_WALL_IMAGE_KEY).getSourceImage() as HTMLImageElement
    const tileSize = floorSource.width

    const canvasTexture = this.textures.createCanvas(TILESET_KEY, tileSize * 2, tileSize)
    if (!canvasTexture) return
    canvasTexture.context.drawImage(floorSource, 0, 0)
    canvasTexture.context.drawImage(wallSource, tileSize, 0)
    canvasTexture.refresh()
  }
}
