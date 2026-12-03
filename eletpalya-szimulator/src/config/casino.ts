// Kaszinó: egyetlen, egyszerű rulett-szerű játék (piros/fekete), valós
// házelőnnyel - a nyerési esély szándékosan kisebb, mint 50%, mint egy
// valódi rulettnél a zöld (zéró) mező miatt. ASSUMPTION: a konkrét
// paraméterek egy óvatos, de valósághű házelőnyt közelítenek.
export const CASINO_WIN_CHANCE = 0.4737 // 18/38, amerikai rulett piros/fekete
export const CASINO_PAYOUT_MULTIPLIER = 2 // tét duplázódik nyeréskor
export const CASINO_MIN_BET_HUF = 5_000
export const CASINO_MAX_BET_HUF = 2_000_000

// Játékfüggőség-kockázat: minél többször játszol egymás után (ugyanazon
// havi "ülésben" nem számít, csak az összesített alkalmak száma), annál
// nagyobb eséllyel alakul ki a 'jatekfuggo' event-flag, amit a jövőbeli
// (4. fázisban bővülő) eseménykönyvtár felhasználhat.
export const CASINO_ADDICTION_FLAG = 'jatekfuggo'
export const CASINO_ADDICTION_CHANCE_PER_PLAY_AFTER_THRESHOLD = 0.03
export const CASINO_ADDICTION_RISK_THRESHOLD_PLAYS = 5
