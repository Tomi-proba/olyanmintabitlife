import Phaser from 'phaser'

export class PauseScene extends Phaser.Scene {
  constructor() {
    super('Pause')
  }

  create(): void {
    const overlay = this.add.rectangle(0, 0, 480, 270, 0x000000, 0.7)
    overlay.setOrigin(0, 0)

    const title = this.add.text(240, 90, 'SZÜNET', { fontFamily: 'monospace', fontSize: '18px', color: '#ffffff' })
    title.setOrigin(0.5)

    this.makeButton(240, 130, 'Folytatás', () => this.resumeGame())
    this.makeButton(240, 160, 'Főmenü', () => this.quitToMenu())

    const keyboard = this.input.keyboard
    keyboard?.on('keydown-ESC', () => this.resumeGame())
    keyboard?.on('keydown-P', () => this.resumeGame())
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Text {
    const text = this.add.text(x, y, label, {
      fontFamily: 'monospace',
      fontSize: '12px',
      color: '#4ade80',
      backgroundColor: '#1f2937',
      padding: { x: 10, y: 5 },
    })
    text.setOrigin(0.5)
    text.setInteractive({ useHandCursor: true })
    text.on('pointerover', () => text.setColor('#bbf7d0'))
    text.on('pointerout', () => text.setColor('#4ade80'))
    text.on('pointerdown', onClick)
    return text
  }

  private resumeGame(): void {
    this.scene.stop('Pause')
    this.scene.resume('Game')
  }

  private quitToMenu(): void {
    this.scene.stop('Pause')
    this.scene.stop('HUD')
    this.scene.stop('Game')
    this.scene.start('MainMenu')
  }
}
