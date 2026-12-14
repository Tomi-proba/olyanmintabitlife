import Phaser from 'phaser'

// Only the bullet is still a code-generated placeholder - the player,
// zombies and tileset now use the real Kenney "Topdown Shooter" pack
// (see config/assets.ts and BootScene). A small flat dot needs no real
// art to look right, so it was never worth replacing.

export const TEXTURE_KEYS = {
  bullet: 'bullet',
} as const

const BULLET_SIZE = 8

function generateBulletTexture(scene: Phaser.Scene): void {
  const g = scene.add.graphics()
  g.fillStyle(0xfff6b0, 1)
  g.fillCircle(BULLET_SIZE / 2, BULLET_SIZE / 2, BULLET_SIZE / 2)
  g.generateTexture(TEXTURE_KEYS.bullet, BULLET_SIZE, BULLET_SIZE)
  g.destroy()
}

export function generatePlaceholderTextures(scene: Phaser.Scene): void {
  generateBulletTexture(scene)
}
