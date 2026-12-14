import Phaser from 'phaser'
import { ZOMBIE_TYPES } from '../data/zombies'

// Every placeholder here is drawn under the same texture key a real sprite
// sheet would use later (see each generator's doc comment). Swapping in real
// art is then just a BootScene.preload() change - nothing downstream (the
// entities, the tilemap setup) needs to know the difference.

export const TEXTURE_KEYS = {
  player: 'player',
  tileset: 'tiles',
  bullet: 'bullet',
} as const

const PLAYER_SIZE = 32
const TILE_SIZE = 16
const BULLET_SIZE = 6

// 32x32, facing "right" (0 rad) by default - a body square plus a small
// nose wedge so rotation is readable at a glance. A real character sprite
// sheet should keep the same convention (0 rad = facing right) so
// Player.ts's rotation code needs no changes.
//
// Drawn near-white rather than in the "default" blue: Player.ts applies
// a skin color via setTint(), which MULTIPLIES against the texture's own
// pixels - tinting a white base produces the exact skin color cleanly,
// while tinting an already-blue base would have muddied every skin
// (including the untinted default, which Player.ts applies as a tint
// too) into some blue-mixed result.
function generatePlayerTexture(scene: Phaser.Scene): void {
  const g = scene.add.graphics()
  g.fillStyle(0xffffff, 1)
  g.fillRect(0, 0, PLAYER_SIZE, PLAYER_SIZE)
  g.fillStyle(0xd1d5db, 1)
  g.fillRect(0, 0, PLAYER_SIZE, 4)
  g.fillRect(0, PLAYER_SIZE - 4, PLAYER_SIZE, 4)
  // Nose wedge pointing right, marks facing direction - kept darker than
  // the body so it stays readable as an accent under any tint.
  g.fillStyle(0x4b5563, 1)
  g.fillTriangle(PLAYER_SIZE - 10, PLAYER_SIZE / 2 - 6, PLAYER_SIZE - 10, PLAYER_SIZE / 2 + 6, PLAYER_SIZE - 2, PLAYER_SIZE / 2)
  g.generateTexture(TEXTURE_KEYS.player, PLAYER_SIZE, PLAYER_SIZE)
  g.destroy()
}

// A single 32x16 canvas holding two 16x16 tiles side by side: index 0 =
// floor, index 1 = wall (matches the firstgid/columns layout declared in
// public/tilemaps/room1.json). A real tileset PNG just needs the same
// per-tile layout to drop in without touching GameScene.
function generateTilesetTexture(scene: Phaser.Scene): void {
  const canvasTexture = scene.textures.createCanvas(TEXTURE_KEYS.tileset, TILE_SIZE * 2, TILE_SIZE)
  if (!canvasTexture) return
  const ctx = canvasTexture.context

  // Floor tile (left half).
  ctx.fillStyle = '#2d2a24'
  ctx.fillRect(0, 0, TILE_SIZE, TILE_SIZE)
  ctx.fillStyle = '#39352c'
  ctx.fillRect(1, 1, TILE_SIZE - 2, TILE_SIZE - 2)

  // Wall tile (right half).
  ctx.fillStyle = '#4b4b52'
  ctx.fillRect(TILE_SIZE, 0, TILE_SIZE, TILE_SIZE)
  ctx.fillStyle = '#6b6b75'
  ctx.fillRect(TILE_SIZE + 1, 1, TILE_SIZE - 2, 5)

  canvasTexture.refresh()
}

// A small circle per zombie type, sized/colored from data/zombies.ts so a
// new zombie type never needs a new generator function - just a new
// ZOMBIE_TYPES entry (and, eventually, a real sprite under the same key).
function generateZombieTextures(scene: Phaser.Scene): void {
  for (const zombieType of Object.values(ZOMBIE_TYPES)) {
    const g = scene.add.graphics()
    g.fillStyle(zombieType.colorHex, 1)
    g.fillCircle(zombieType.sizePx / 2, zombieType.sizePx / 2, zombieType.sizePx / 2)
    g.fillStyle(0x000000, 0.35)
    g.fillCircle(zombieType.sizePx / 2, zombieType.sizePx / 2, zombieType.sizePx / 5)
    g.generateTexture(zombieType.textureKey, zombieType.sizePx, zombieType.sizePx)
    g.destroy()
  }
}

function generateBulletTexture(scene: Phaser.Scene): void {
  const g = scene.add.graphics()
  g.fillStyle(0xfff6b0, 1)
  g.fillCircle(BULLET_SIZE / 2, BULLET_SIZE / 2, BULLET_SIZE / 2)
  g.generateTexture(TEXTURE_KEYS.bullet, BULLET_SIZE, BULLET_SIZE)
  g.destroy()
}

export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  generatePlayerTexture(scene)
  generateTilesetTexture(scene)
  generateZombieTextures(scene)
  generateBulletTexture(scene)
}
