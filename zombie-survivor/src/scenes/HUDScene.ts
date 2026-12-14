import Phaser from 'phaser'

export type HudStats = {
  hp: number
  maxHp: number
  weaponName: string
  weaponSlot: number
  ammo: number
  magazineSize: number
  isReloading: boolean
  wave: number
  score: number
  money: number
}

const HP_BAR_X = 6
const HP_BAR_Y = 6
const HP_BAR_WIDTH = 90
const HP_BAR_HEIGHT = 8

// A thin overlay scene launched alongside GameScene (see
// GameScene.create()'s this.scene.launch('HUD', ...)) - GameScene pushes
// the numbers in every frame via updateStats() rather than this scene
// reaching into GameScene/Player itself, so it stays a dumb display with
// no gameplay dependency of its own.
export class HUDScene extends Phaser.Scene {
  private hpBarBg!: Phaser.GameObjects.Rectangle
  private hpBarFill!: Phaser.GameObjects.Rectangle
  private hpText!: Phaser.GameObjects.Text
  private weaponText!: Phaser.GameObjects.Text
  private waveScoreText!: Phaser.GameObjects.Text

  constructor() {
    super('HUD')
  }

  create(): void {
    this.hpBarBg = this.add.rectangle(HP_BAR_X, HP_BAR_Y, HP_BAR_WIDTH, HP_BAR_HEIGHT, 0x3f1d1d)
    this.hpBarBg.setOrigin(0, 0)
    this.hpBarFill = this.add.rectangle(HP_BAR_X, HP_BAR_Y, HP_BAR_WIDTH, HP_BAR_HEIGHT, 0x4ade80)
    this.hpBarFill.setOrigin(0, 0)
    this.hpText = this.add.text(HP_BAR_X + HP_BAR_WIDTH + 6, HP_BAR_Y - 2, '', textStyle())

    this.weaponText = this.add.text(HP_BAR_X, HP_BAR_Y + HP_BAR_HEIGHT + 4, '', textStyle())
    this.waveScoreText = this.add.text(290, HP_BAR_Y - 2, '', textStyle())

    this.add.text(6, 258, 'R: töltés   G: fegyver   ESC: szünet', textStyle('#888888'))
  }

  updateStats(stats: HudStats): void {
    const hpRatio = Phaser.Math.Clamp(stats.hp / stats.maxHp, 0, 1)
    this.hpBarFill.setSize(HP_BAR_WIDTH * hpRatio, HP_BAR_HEIGHT)
    this.hpBarFill.setFillStyle(hpRatio > 0.5 ? 0x4ade80 : hpRatio > 0.25 ? 0xfacc15 : 0xf87171)
    this.hpText.setText(`${Math.ceil(stats.hp)}/${stats.maxHp}`)

    const reloadNote = stats.isReloading ? ' (töltés...)' : ''
    this.weaponText.setText(
      `[${stats.weaponSlot}] ${stats.weaponName}  Tár: ${stats.ammo}/${stats.magazineSize}${reloadNote}`,
    )

    this.waveScoreText.setText(`Hullám: ${stats.wave}   Pont: ${stats.score}   Pénz: ${stats.money}`)
  }
}

function textStyle(color = '#ffffff'): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: 'monospace', fontSize: '9px', color }
}
