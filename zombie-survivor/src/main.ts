import Phaser from 'phaser'
import { BootScene } from './scenes/BootScene'
import { GameOverScene } from './scenes/GameOverScene'
import { GameScene } from './scenes/GameScene'
import { GunsmithScene } from './scenes/GunsmithScene'
import { HUDScene } from './scenes/HUDScene'
import { MainMenuScene } from './scenes/MainMenuScene'
import { PauseScene } from './scenes/PauseScene'

// Low internal resolution, scaled up by an integer factor so pixel art
// stays crisp (no fractional-pixel blur) - see index.html's
// image-rendering: pixelated for the same reason on the canvas itself.
const VIEWPORT_WIDTH = 480
const VIEWPORT_HEIGHT = 270

function computeIntegerZoom(): number {
  const zoomX = Math.floor(window.innerWidth / VIEWPORT_WIDTH)
  const zoomY = Math.floor(window.innerHeight / VIEWPORT_HEIGHT)
  return Math.max(1, Math.min(zoomX, zoomY))
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-container',
  width: VIEWPORT_WIDTH,
  height: VIEWPORT_HEIGHT,
  pixelArt: true,
  roundPixels: true,
  zoom: computeIntegerZoom(),
  physics: {
    default: 'arcade',
    arcade: { debug: false },
  },
  scene: [BootScene, MainMenuScene, GameScene, HUDScene, GunsmithScene, PauseScene, GameOverScene],
})

window.addEventListener('resize', () => {
  game.scale.setZoom(computeIntegerZoom())
})
