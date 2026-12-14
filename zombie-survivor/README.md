# Zombie Survivor

Top-down pixel art zombi túlélő shooter böngészőben. Phaser 3 + TypeScript + Vite.

## Indítás

```
npm install
npm run dev
```

## Megjelenítés

Belső felbontás 480×270, egész számú szorzóval felskálázva (`src/main.ts`
`computeIntegerZoom`), `pixelArt: true` + `roundPixels: true` + CSS
`image-rendering: pixelated` - így a pixelek sosem mosódnak el, bármilyen
ablakmérethez igazodva.

## Placeholder grafika -> valódi sprite-ok

Minden grafika egyelőre kódból generált (`src/utils/placeholderSprites.ts`),
de a textúrakulcsok (`player`, `tiles`) ugyanazok, amiket egy valódi sprite
sheet/tileset-kép is használna. Egy valódi sprite becsatolása tehát:

1. A képfájl bekerül egy `public/` alá eső mappába.
2. `BootScene.preload()`-ban egy `this.load.image(...)` / `this.load.spritesheet(...)`
   hívás tölti be ugyanazzal a kulccsal.
3. `generatePlaceholderTextures(this)` hívása törölhető - minden más kód
   (entitások, tilemap) változatlanul működik tovább.

## Tilemap

`public/tilemaps/room1.json` egy kézzel írt, valódi Tiled JSON formátum
(40×28 csempe, 16px/csempe). A "Walls" réteg egy `collides: true` egyéni
property-vel van megjelölve - `GameScene` ez alapján, réteg-névtől
függetlenül dönti el, melyik réteg kapjon Arcade physics ütközést. Egy új,
gazdagabb pálya csak ezt a JSON-t cseréli, kódmódosítás nem kell hozzá.

## Fázisok állapota

- **1. fázis (kész)** - projekt setup, pixel art render, WASD mozgás,
  egér-célzás (a játékos a kurzor felé fordul), kamera-követés, tilemap
  falakkal és ütközéssel.
- 2-7. fázis: tervezve, lásd a repo commit történetét.
