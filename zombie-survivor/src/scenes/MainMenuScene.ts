import Phaser from 'phaser'

export class MainMenuScene extends Phaser.Scene {
  constructor() {
    super('MainMenu')
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#101014')

    const title = this.add.text(240, 60, 'ZOMBIE SURVIVOR', {
      fontFamily: 'monospace',
      fontSize: '22px',
      color: '#f87171',
    })
    title.setOrigin(0.5)

    const startButton = this.add.text(240, 120, '▶  JÁTÉK INDÍTÁSA', {
      fontFamily: 'monospace',
      fontSize: '14px',
      color: '#4ade80',
      backgroundColor: '#1f2937',
      padding: { x: 10, y: 6 },
    })
    startButton.setOrigin(0.5)
    startButton.setInteractive({ useHandCursor: true })
    startButton.on('pointerover', () => startButton.setColor('#bbf7d0'))
    startButton.on('pointerout', () => startButton.setColor('#4ade80'))
    startButton.on('pointerdown', () => this.startGame())

    const controls = [
      'WASD: mozgás     Egér: célzás     Bal klikk: tűz',
      'R: töltés     1-4 / görgő: fegyverváltás',
      'G: Gunsmith (testreszabás)     ESC: szünet',
    ]
    controls.forEach((line, i) => {
      const text = this.add.text(240, 170 + i * 14, line, {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#9ca3af',
      })
      text.setOrigin(0.5)
    })

    const keyboard = this.input.keyboard
    keyboard?.on('keydown-ENTER', () => this.startGame())
    keyboard?.on('keydown-SPACE', () => this.startGame())
  }

  private startGame(): void {
    this.scene.start('Game')
  }
}
