import Phaser from 'phaser'
import { Bullet } from '../entities/Bullet'
import { Player, type FireResult, type WasdKeys } from '../entities/Player'
import { Zombie } from '../entities/Zombie'
import { ZOMBIE_TYPES } from '../data/zombies'
import { buildGridFromLayer, type WalkGrid } from '../systems/Pathfinding'
import { WaveManager } from '../systems/WaveManager'
import type { ZombieTypeId } from '../types/zombie'
import { TEXTURE_KEYS } from '../utils/placeholderSprites'

const TILE_SIZE = 16
const BULLET_POOL_SIZE = 60
const EDGE_SPAWN_MARGIN_PX = TILE_SIZE * 1.5

function layerCollides(properties: unknown): boolean {
  if (!Array.isArray(properties)) return false
  return properties.some((prop) => prop?.name === 'collides' && prop?.value === true)
}

export class GameScene extends Phaser.Scene {
  private player!: Player
  private wasdKeys!: WasdKeys
  private bullets!: Phaser.Physics.Arcade.Group
  private zombies!: Phaser.Physics.Arcade.Group
  private wallLayers: Phaser.Tilemaps.TilemapLayer[] = []
  private grid!: WalkGrid
  private waveManager!: WaveManager
  private map!: Phaser.Tilemaps.Tilemap

  private score = 0
  private isGameOver = false
  private hudText!: Phaser.GameObjects.Text

  constructor() {
    super('Game')
  }

  create(): void {
    this.score = 0
    this.isGameOver = false

    const map = this.make.tilemap({ key: 'room1' })
    this.map = map
    const tileset = map.addTilesetImage('tiles', TEXTURE_KEYS.tileset)
    if (!tileset) throw new Error('Nem sikerült a tileset-textúrát hozzárendelni a tilemaphez.')

    // Every layer in the Tiled JSON is created generically; a layer only
    // gets Arcade collision - and feeds the pathfinding grid - if ITS OWN
    // "collides" custom property says so (see public/tilemaps/room1.json),
    // so a future, richer map just needs that property set per layer.
    this.wallLayers = []
    let collisionGridLayer: Phaser.Tilemaps.TilemapLayer | null = null
    for (const layerData of map.layers) {
      const layer = map.createLayer(layerData.name, tileset, 0, 0)
      if (!layer) continue
      if (layerCollides(layerData.properties)) {
        layer.setCollisionByExclusion([-1])
        this.wallLayers.push(layer)
        collisionGridLayer = layer
      }
    }
    if (!collisionGridLayer) {
      throw new Error('A tilemapnek szüksége van legalább egy "collides" property-vel jelölt rétegre.')
    }
    this.grid = buildGridFromLayer(collisionGridLayer, TILE_SIZE)

    const spawnX = map.widthInPixels / 2
    const spawnY = map.heightInPixels / 2
    this.player = new Player(this, spawnX, spawnY)

    this.bullets = this.physics.add.group({ classType: Bullet, maxSize: BULLET_POOL_SIZE, runChildUpdate: true })
    this.zombies = this.physics.add.group({ runChildUpdate: false })

    for (const layer of this.wallLayers) {
      this.physics.add.collider(this.player, layer)
      this.physics.add.collider(this.zombies, layer)
      this.physics.add.collider(this.bullets, layer, (bulletObj) => {
        ;(bulletObj as unknown as Bullet).deactivate()
      })
    }

    this.physics.add.overlap(this.bullets, this.zombies, (bulletObj, zombieObj) => {
      this.handleBulletHitZombie(bulletObj as unknown as Bullet, zombieObj as unknown as Zombie)
    })
    this.physics.add.overlap(this.player, this.zombies, (_playerObj, zombieObj) => {
      this.handleZombieHitPlayer(zombieObj as unknown as Zombie)
    })

    this.physics.world.setBounds(0, 0, map.widthInPixels, map.heightInPixels)
    this.cameras.main.setBounds(0, 0, map.widthInPixels, map.heightInPixels)
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15)

    const keyboard = this.input.keyboard
    if (!keyboard) throw new Error('A billentyűzet-bemenet nem elérhető ebben a környezetben.')
    this.wasdKeys = keyboard.addKeys('W,A,S,D') as unknown as WasdKeys
    keyboard.on('keydown-R', () => this.player.tryReload(this.time.now))
    keyboard.on('keydown-G', () => this.openGunsmith())

    // Weapon switching: number keys for direct slot selection, wheel to
    // cycle - both just call Player's own slot API, no weapon-specific
    // code here. Phaser's dynamic keydown-* events use the KeyCodes enum
    // NAMES for the digit row ('ONE', 'TWO', ...), not the digit
    // characters themselves.
    const DIGIT_KEY_NAMES = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE']
    for (let i = 0; i < this.player.weapons.length && i < DIGIT_KEY_NAMES.length; i++) {
      keyboard.on(`keydown-${DIGIT_KEY_NAMES[i]}`, () => this.player.switchToSlot(i))
    }
    this.input.on('wheel', (_pointer: unknown, _go: unknown, _dx: number, deltaY: number) => {
      this.player.cycleWeapon(deltaY > 0 ? 1 : -1)
    })

    this.input.on('pointerdown', () => {
      this.spawnBullets(this.player.firePressed(this.time.now))
    })

    this.waveManager = new WaveManager(this.time.now)

    this.hudText = this.add.text(8, 8, '', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#ffffff',
    })
    this.hudText.setScrollFactor(0)
    this.hudText.setDepth(1000)
  }

  update(time: number): void {
    if (this.isGameOver) return

    this.player.updateMovement(this.wasdKeys)
    this.spawnBullets(this.player.updateBurstAndReload(time))

    const worldPoint = this.input.activePointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2
    this.player.aimAt(worldPoint.x, worldPoint.y)

    if (this.player.weapon.fireMode === 'auto' && this.input.activePointer.isDown) {
      this.spawnBullets(this.player.fireHeld(time))
    }

    for (const zombieObj of this.zombies.getChildren()) {
      ;(zombieObj as unknown as Zombie).chase(this.player.x, this.player.y, time)
    }

    const typesToSpawn = this.waveManager.update(time, this.zombies.countActive(true))
    for (const typeId of typesToSpawn) {
      this.spawnZombie(typeId)
    }

    this.updateHud()

    if (this.player.hp <= 0) {
      this.triggerGameOver()
    }
  }

  private openGunsmith(): void {
    if (this.isGameOver) return
    this.scene.pause('Game')
    this.scene.launch('Gunsmith', { player: this.player })
  }

  private spawnBullets(shots: FireResult[]): void {
    for (const shot of shots) {
      const bullet = this.bullets.get() as Bullet | null
      if (!bullet) continue
      bullet.fire(shot.x, shot.y, shot.angle, shot.projectileSpeedPxPerSec, shot.damage, shot.rangePx)
    }
  }

  private spawnZombie(typeId: ZombieTypeId): void {
    const spawnPoint = this.getRandomEdgeSpawnPoint()
    const zombie = new Zombie(this, spawnPoint.x, spawnPoint.y, ZOMBIE_TYPES[typeId], this.grid)
    this.zombies.add(zombie)
  }

  private getRandomEdgeSpawnPoint(): { x: number; y: number } {
    const mapW = this.map.widthInPixels
    const mapH = this.map.heightInPixels
    const margin = EDGE_SPAWN_MARGIN_PX
    switch (Phaser.Math.Between(0, 3)) {
      case 0:
        return { x: Phaser.Math.Between(margin, mapW - margin), y: margin }
      case 1:
        return { x: Phaser.Math.Between(margin, mapW - margin), y: mapH - margin }
      case 2:
        return { x: margin, y: Phaser.Math.Between(margin, mapH - margin) }
      default:
        return { x: mapW - margin, y: Phaser.Math.Between(margin, mapH - margin) }
    }
  }

  private handleBulletHitZombie(bullet: Bullet, zombie: Zombie): void {
    if (!bullet.active || !zombie.active) return
    bullet.deactivate()
    const died = zombie.takeDamage(bullet.damage)
    if (died) {
      this.score += zombie.typeConfig.scoreValue
      zombie.destroy()
    }
  }

  private handleZombieHitPlayer(zombie: Zombie): void {
    const died = this.player.takeDamage(zombie.typeConfig.contactDamage, this.time.now)
    if (died) this.triggerGameOver()
  }

  private updateHud(): void {
    const reloadNote = this.player.isReloading ? ' (töltés...)' : ''
    const weaponSlotNumber = this.player.currentWeaponSlot + 1
    this.hudText.setText(
      [
        `HP: ${Math.ceil(this.player.hp)}/${this.player.maxHp}`,
        `[${weaponSlotNumber}] ${this.player.weapon.name}`,
        `Tár: ${this.player.ammoInMagazine}/${this.player.weapon.magazineSize}${reloadNote}`,
        `Hullám: ${this.waveManager.waveNumber}`,
        `Pontszám: ${this.score}`,
        'G: Gunsmith',
      ].join('   '),
    )
  }

  // Minimal, inline game-over state for now - a real GameOverScene with a
  // restart button is phase 5's job.
  private triggerGameOver(): void {
    if (this.isGameOver) return
    this.isGameOver = true
    this.physics.pause()

    const gameOverText = this.add.text(
      this.cameras.main.width / 2,
      this.cameras.main.height / 2,
      `GAME OVER\nPontszám: ${this.score}\nFrissítsd az oldalt az újrakezdéshez`,
      { fontFamily: 'monospace', fontSize: '16px', color: '#ffffff', align: 'center' },
    )
    gameOverText.setOrigin(0.5)
    gameOverText.setScrollFactor(0)
    gameOverText.setDepth(1000)
  }
}
