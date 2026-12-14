import Phaser from 'phaser'
import { attachmentsForSlot } from '../data/attachments'
import { skinsFor } from '../data/skins'
import type { Player } from '../entities/Player'
import { LocalStorageSaveStore } from '../systems/SaveSystem'
import { computeFinalStats } from '../systems/WeaponStatsCalculator'
import { ATTACHMENT_SLOT_LABELS, type AttachmentSlotType } from '../types/attachment'
import { SKIN_RARITY_COLORS } from '../types/skin'
import type { WeaponStats } from '../types/weapon'

type StatRow = {
  label: string
  baseValue: number
  finalValue: number
  format: (n: number) => string
  higherIsBetter: boolean
}

const DIGIT_KEY_NAMES = ['ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE']

export class GunsmithScene extends Phaser.Scene {
  private player!: Player
  // Which weapon is being EDITED here - independent of which one is
  // actively equipped in GameScene, so browsing other guns' loadouts
  // doesn't change what you're holding when you close this screen.
  private selectedWeaponIndex = 0
  private dynamicContainer!: Phaser.GameObjects.Container
  private tabTexts: Phaser.GameObjects.Text[] = []

  constructor() {
    super('Gunsmith')
  }

  init(data: { player: Player }): void {
    this.player = data.player
    this.selectedWeaponIndex = 0
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#15151a')

    this.add.text(8, 4, 'FEGYVER TESTRESZABÁS', { fontFamily: 'monospace', fontSize: '11px', color: '#ffffff' })

    this.tabTexts = this.player.weapons.map((weapon, index) => {
      const text = this.add.text(8 + index * 95, 18, `[${index + 1}] ${weapon.name}`, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#aaaaaa',
      })
      text.setInteractive({ useHandCursor: true })
      text.on('pointerdown', () => this.selectWeapon(index))
      return text
    })

    const keyboard = this.input.keyboard
    if (keyboard) {
      for (let i = 0; i < this.player.weapons.length && i < DIGIT_KEY_NAMES.length; i++) {
        keyboard.on(`keydown-${DIGIT_KEY_NAMES[i]}`, () => this.selectWeapon(i))
      }
      keyboard.on('keydown-ESC', () => this.closeGunsmith())
      keyboard.on('keydown-G', () => this.closeGunsmith())
    }

    this.add.text(8, 258, 'Kattints egy slotra a váltáshoz  -  ESC / G: vissza a játékba', {
      fontFamily: 'monospace',
      fontSize: '8px',
      color: '#888888',
    })

    this.dynamicContainer = this.add.container(0, 0)
    this.redraw()
  }

  private selectWeapon(index: number): void {
    if (index < 0 || index >= this.player.weapons.length) return
    this.selectedWeaponIndex = index
    this.redraw()
  }

  private closeGunsmith(): void {
    this.scene.stop('Gunsmith')
    this.scene.resume('Game')
  }

  private cycleAttachment(slot: AttachmentSlotType): void {
    const options = attachmentsForSlot(slot)
    const current = this.player.getEquippedAttachments(this.selectedWeaponIndex)[slot]
    const currentIndex = current ? options.findIndex((o) => o.id === current) : -1
    const nextIndex = currentIndex + 1
    const nextAttachmentId = nextIndex >= options.length ? undefined : options[nextIndex].id
    this.player.setAttachment(this.selectedWeaponIndex, slot, nextAttachmentId)
    this.redraw()
  }

  private cycleWeaponSkin(): void {
    const weapon = this.player.weapons[this.selectedWeaponIndex]
    const options = skinsFor('weapon', weapon.id)
    const current = this.player.getWeaponSkinId(this.selectedWeaponIndex)
    const currentIndex = current ? options.findIndex((s) => s.id === current) : -1
    const nextIndex = currentIndex + 1
    this.player.setWeaponSkin(this.selectedWeaponIndex, nextIndex >= options.length ? null : options[nextIndex].id)
    this.saveCosmetics()
    this.redraw()
  }

  private cyclePlayerSkin(): void {
    const options = skinsFor('player')
    const current = this.player.getPlayerSkinId()
    const currentIndex = current ? options.findIndex((s) => s.id === current) : -1
    const nextIndex = currentIndex + 1
    this.player.setPlayerSkin(nextIndex >= options.length ? null : options[nextIndex].id)
    this.saveCosmetics()
    this.redraw()
  }

  private saveCosmetics(): void {
    new LocalStorageSaveStore().saveCosmeticLoadout(this.player.getCosmeticLoadout())
  }

  private buildStatRows(base: WeaponStats, final: WeaponStats): StatRow[] {
    return [
      { label: 'Sebzés', baseValue: base.damage, finalValue: final.damage, format: (n) => n.toFixed(1), higherIsBetter: true },
      {
        label: 'Tűzgyorsaság',
        baseValue: base.fireRateRpm,
        finalValue: final.fireRateRpm,
        format: (n) => Math.round(n).toString(),
        higherIsBetter: true,
      },
      {
        label: 'Tár',
        baseValue: base.magazineSize,
        finalValue: final.magazineSize,
        format: (n) => Math.round(n).toString(),
        higherIsBetter: true,
      },
      {
        label: 'Újratöltés (ms)',
        baseValue: base.reloadTimeMs,
        finalValue: final.reloadTimeMs,
        format: (n) => Math.round(n).toString(),
        higherIsBetter: false,
      },
      { label: 'Szórás (°)', baseValue: base.spreadDeg, finalValue: final.spreadDeg, format: (n) => n.toFixed(1), higherIsBetter: false },
      {
        label: 'Hatótáv',
        baseValue: base.rangePx,
        finalValue: final.rangePx,
        format: (n) => Math.round(n).toString(),
        higherIsBetter: true,
      },
      { label: 'Hátrarúgás', baseValue: base.recoil, finalValue: final.recoil, format: (n) => n.toFixed(2), higherIsBetter: false },
    ]
  }

  private redraw(): void {
    this.dynamicContainer.removeAll(true)

    this.tabTexts.forEach((text, index) => {
      text.setColor(index === this.selectedWeaponIndex ? '#ffe066' : '#aaaaaa')
    })

    const baseWeapon = this.player.weapons[this.selectedWeaponIndex]
    const equipped = this.player.getEquippedAttachments(this.selectedWeaponIndex)
    const finalWeapon = computeFinalStats(baseWeapon, equipped)

    // Big weapon placeholder, tinted by the equipped weapon skin (if any)
    // - the real sprite-layer render (base sprite -> skin -> attachment
    // sprites) is only meaningful once there's actual art to layer, so
    // this placeholder tint is the stand-in until then.
    const weaponSkinId = this.player.getWeaponSkinId(this.selectedWeaponIndex)
    const weaponSkin = weaponSkinId ? skinsFor('weapon', baseWeapon.id).find((s) => s.id === weaponSkinId) : undefined
    const box = this.add.rectangle(70, 68, 110, 44, weaponSkin?.placeholderTintHex ?? 0x3b82f6)
    box.setStrokeStyle(2, 0xffffff)
    this.dynamicContainer.add(box)
    const nameText = this.add.text(70, 98, baseWeapon.name, {
      fontFamily: 'monospace',
      fontSize: '10px',
      color: '#ffffff',
    })
    nameText.setOrigin(0.5, 0)
    this.dynamicContainer.add(nameText)

    let slotY = 36
    for (const slot of baseWeapon.availableSlots) {
      const equippedId = equipped[slot]
      const options = attachmentsForSlot(slot)
      const equippedName = equippedId ? (options.find((o) => o.id === equippedId)?.name ?? 'Nincs') : 'Nincs'
      const row = this.add.text(145, slotY, `${ATTACHMENT_SLOT_LABELS[slot]}: ${equippedName}`, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#ffffff',
      })
      row.setInteractive({ useHandCursor: true })
      row.on('pointerdown', () => this.cycleAttachment(slot))
      this.dynamicContainer.add(row)
      slotY += 13
    }

    slotY += 4
    const weaponSkinRow = this.add.text(145, slotY, `Fegyver skin: ${weaponSkin?.name ?? 'Nincs'}`, {
      fontFamily: 'monospace',
      fontSize: '9px',
      color: weaponSkin ? SKIN_RARITY_COLORS[weaponSkin.rarity] : '#ffffff',
    })
    weaponSkinRow.setInteractive({ useHandCursor: true })
    weaponSkinRow.on('pointerdown', () => this.cycleWeaponSkin())
    this.dynamicContainer.add(weaponSkinRow)

    const playerSkinId = this.player.getPlayerSkinId()
    const playerSkin = playerSkinId ? skinsFor('player').find((s) => s.id === playerSkinId) : undefined
    const playerSkinRow = this.add.text(145, slotY + 13, `Játékos skin: ${playerSkin?.name ?? 'Nincs'}`, {
      fontFamily: 'monospace',
      fontSize: '9px',
      color: playerSkin ? SKIN_RARITY_COLORS[playerSkin.rarity] : '#ffffff',
    })
    playerSkinRow.setInteractive({ useHandCursor: true })
    playerSkinRow.on('pointerdown', () => this.cyclePlayerSkin())
    this.dynamicContainer.add(playerSkinRow)

    let statY = 128
    for (const row of this.buildStatRows(baseWeapon, finalWeapon)) {
      const delta = row.finalValue - row.baseValue
      let color = '#ffffff'
      if (Math.abs(delta) > 1e-6) {
        const improved = row.higherIsBetter ? delta > 0 : delta < 0
        color = improved ? '#4ade80' : '#f87171'
      }
      const text = this.add.text(8, statY, `${row.label}: ${row.format(row.finalValue)}`, {
        fontFamily: 'monospace',
        fontSize: '9px',
        color,
      })
      this.dynamicContainer.add(text)
      statY += 14
    }
  }
}
