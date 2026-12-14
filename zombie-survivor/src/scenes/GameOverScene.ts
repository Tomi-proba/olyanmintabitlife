import Phaser from 'phaser'

export type GameOverData = {
  score: number
  money: number
  wave: number
}

export class GameOverScene extends Phaser.Scene {
  private gameOverData!: GameOverData

  constructor() {
    super('GameOver')
  }

  init(data: GameOverData): void {
    this.gameOverData = data
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#1a0e0e')

    const title = this.add.text(240, 60, 'GAME OVER', { fontFamily: 'monospace', fontSize: '20px', color: '#f87171' })
    title.setOrigin(0.5)

    const lines = [
      `Elért hullám: ${this.gameOverData.wave}`,
      `Pontszám: ${this.gameOverData.score}`,
      `Pénz: ${this.gameOverData.money}`,
    ]
    lines.forEach((line, i) => {
      const text = this.add.text(240, 100 + i * 16, line, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#ffffff',
      })
      text.setOrigin(0.5)
    })

    const restartButton = this.add.text(240, 170, '▶  ÚJRAKEZDÉS', {
      fontFamily: 'monospace',
      fontSize: '13px',
      color: '#4ade80',
      backgroundColor: '#1f2937',
      padding: { x: 10, y: 6 },
    })
    restartButton.setOrigin(0.5)
    restartButton.setInteractive({ useHandCursor: true })
    restartButton.on('pointerover', () => restartButton.setColor('#bbf7d0'))
    restartButton.on('pointerout', () => restartButton.setColor('#4ade80'))
    restartButton.on('pointerdown', () => this.scene.start('Game'))

    const menuButton = this.add.text(240, 200, 'Főmenü', {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#9ca3af',
    })
    menuButton.setOrigin(0.5)
    menuButton.setInteractive({ useHandCursor: true })
    menuButton.on('pointerdown', () => this.scene.start('MainMenu'))

    const keyboard = this.input.keyboard
    keyboard?.on('keydown-ENTER', () => this.scene.start('Game'))
    keyboard?.on('keydown-SPACE', () => this.scene.start('Game'))
  }
}
