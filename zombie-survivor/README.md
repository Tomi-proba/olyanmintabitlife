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

## Grafika: valódi pixel art + egy maradék placeholder

A játékos, a zombik és a tileset mostantól a Kenney "Topdown Shooter"
csomagból jönnek (CC0, licenc: `public/assets/KENNEY_LICENSE.txt`) - lásd
lejjebb a "Valódi pixel art" szekciót. Egyedül a **lövedék** maradt kódból
generált placeholder (`src/utils/placeholderSprites.ts`) - egy sima pötty
sosem igényelt volna valódi art-ot.

A csere mechanizmusa (még mindig érvényes minta egy jövőbeli sprite-
cseréhez, pl. ha az attachmentek is kapnak saját vizuális réteget):

1. A képfájl bekerül egy `public/` alá eső mappába.
2. `BootScene.preload()`-ban egy `this.load.image(...)` / `this.load.spritesheet(...)`
   / `this.load.atlasXML(...)` hívás tölti be ugyanazzal a kulccsal
   (lásd `src/config/assets.ts` - minden textúra/frame kulcs központilag
   itt van, nem szórt string-literálokban).
3. Az entitások/tilemap kódja változatlan marad - csak a betöltött
   textúra cserélődik.

## Tilemap

`public/tilemaps/room1.json` egy kézzel írt, valódi Tiled JSON formátum
(40×28 csempe, 32px/csempe). A "Walls" réteg egy `collides: true` egyéni
property-vel van megjelölve - `GameScene` ez alapján, réteg-névtől
függetlenül dönti el, melyik réteg kapjon Arcade physics ütközést. Egy új,
gazdagabb pálya csak ezt a JSON-t cseréli, kódmódosítás nem kell hozzá.

## Valódi pixel art (Kenney "Topdown Shooter", CC0)

A placeholder-fázis (1-6. fázis) után a felhasználó jelezte, hogy a
kódból generált síkszínű alakzatok élőben is pont olyan nyersek, mint a
screenshotokon - ez explicit, szándékos állapot volt ("amíg nincsenek
valódi sprite-ok..."), de a döntés az lett, hogy most, a 7. (polish)
fázis előtt lecseréljük valódi, CC0 pixel art-ra:

- Forrás: [kenney.nl/assets/top-down-shooter](https://kenney.nl/assets/top-down-shooter)
  (Creative Commons Zero) - letöltve és becsatolva `public/assets/` alá.
- **Karakterek**: egyetlen közös atlas (`spritesheet_characters.png` +
  `.xml`, Starling/Sparrow XML formátum, `this.load.atlasXML`-lel
  töltve) - a játékos a `survivor1_gun.png` frame-et használja, mindhárom
  zombitípus ugyanazt a `zoimbie1_hold.png` frame-et, tintelve/méretezve
  a `data/zombies.ts` `colorTintHex`/`displayScale` mezői szerint
  (ugyanaz a data-vezérelt minta, mint a placeholder-köröknél volt).
- **Tileset**: két kiválasztott csempe (fű = padló, narancs tömb = fal)
  a csomag `PNG/Tiles/` mappájából, 32px-re kicsinyítve; `BootScene`
  egyetlen, kódból összerakott vászon-textúrába fűzi őket (ugyanaz a
  2-csempés elrendezés, amit korábban a placeholder tileset-generátor is
  épített, csak most valódi képekből).
- **Csempeméret 16→32px**: emiatt minden távolság-alapú konstans (fegyver
  hatótáv/lövedéksebesség, játékos/zombi sebesség, torkolat-eltolás)
  2×-re lett skálázva, hogy a játékérzet ne változzon a nagyobb
  csempékhez képest.
- **Forgás-konvenció**: a karakter-sprite-ok nyugalmi (rotation=0)
  helyzete - kézzel kipróbálva (külön-külön pontosan jobbra/le/fel
  célozva és ellenőrizve, melyik irányba mutat a fegyver) - **jobbra
  néz**, ugyanúgy, mint a korábbi placeholder konvenció, így
  `SPRITE_UP_FACING_OFFSET_RAD` (`src/config/assets.ts`) jelenleg 0 - a
  név onnan maradt, hogy a sprite-lap gyors vizuális átnézete alapján
  tévesen "felfelé nézőnek" tűnt, amíg az empirikus teszt meg nem
  cáfolta.
  - Fontos különbség a tűzeléshez: `Player.rotation` a MEGJELENÍTÉshez
    tartozik (erre kerülne rá egy esetleges jövőbeli offset, ha egy
    másik sprite tényleg másfelé nézne nyugalmi helyzetben); a lövés
    iránya/szórása egy külön, `aimAngle` mezőből számol, hogy a két dolog
    sosem csúszhasson szét.
- A skin-tint (6. fázis) a valódi art természetes színein is működik
  (`setTint`), de mivel ezeknek már van saját, jól kinéző alapszíne,
  "nincs skin" esetén `clearTint()` fut (nem egy kényszerített
  alapértelmezett tint, mint a fehér placeholder-textúrás trükknél).

## Fázisok állapota

- **1. fázis (kész)** - projekt setup, pixel art render, WASD mozgás,
  egér-célzás (a játékos a kurzor felé fordul), kamera-követés, tilemap
  falakkal és ütközéssel.
- **2. fázis (kész)** - lövés (bal klikk, `R` újratöltés, üres tárnál
  automatikus újratöltés-kísérlet), egy fegyver (`data/weapons.ts`
  `PISTOL`), három zombitípus (`data/zombies.ts`: alap/futó/tank),
  hullámkezelés tiszta formulával (`data/waves.ts`
  `getWaveComposition` - sosem fogy ki, csak nehezedik), egyszerű
  rács-alapú A* pathfinding (`systems/Pathfinding.ts`) - a zombik nem
  akadnak el a falaknál. HP/sebzés/kontakt-sérülékenységi ablak,
  halál, minimális (nem végleges) game over állapot, élő HUD
  (HP/tár/hullám/pontszám).
  - Szándékosan NEM ebben a fázisban: több fegyver/fegyverváltás
    (3. fázis), attachmentek (4. fázis), valódi HUD-scene/menük/
    újrakezdés-gomb (5. fázis), juice/hangok (7. fázis) - a jelenlegi
    game over csak egy beégetett szöveg, "frissítsd az oldalt".
- **3. fázis (kész)** - adatvezérelt fegyverrendszer 4 fegyverrel, a
  spec mind a 4 lövési módjával: Pisztoly (single), Géppisztoly (auto),
  Gépkarabély (burst, 3 lövés/húzás), Sörétes (shotgun, 8 söréccel/lövés,
  de csak 1 lőszer fogy/húzás). Fegyverváltás `1`-`4` vagy görgő -
  minden fegyvernek saját, egymástól független tárállapota/töltése van
  (váltás közben a háttérben tovább töltődik, ha épp az folyt).
  - Még NEM ebben a fázisban: attachmentek/Gunsmith (4. fázis),
    unlock/progresszió (külön, később ütemezett), valódi fegyver-
    sprite-ok/vizuális váltás a karakteren (a placeholder grafika egyenlőre
    nem különbözteti meg a fegyvereket vizuálisan - csak a HUD mutatja).
- **4. fázis (kész)** - attachment rendszer + Gunsmith képernyő.
  `types/attachment.ts` + `data/attachments.ts`: 5 slottípus (cső/
  irányzék/alsó/tár/tus), 12 attachment, mindegyik valós tradeoff-fal.
  Fegyverenként eltérő `availableSlots` (`data/weapons.ts`) - "nem
  minden fegyveren van minden slot". `systems/WeaponStatsCalculator.ts`
  `computeFinalStats()`: az egyetlen hely, ami alap stat + felszerelt
  attachment-módosítókat összead/szoroz - ezt hívja a HUD, a tűzelési
  logika és a Gunsmith is, úgyhogy sosem futhatnak szét egymástól.
  `G` billentyű nyitja/zárja a Gunsmith-et (szünetelteti a `Game`
  scene-t); a fegyver nagyban látszik (egyelőre placeholder téglalap),
  slotokra kattintva ciklikusan váltogatható az attachment, mellette a
  statok élőben zöld/piros színnel (jobb/rosszabb a alap stathoz
  képest). Fegyverenként független attachment-állapot és lőszertár;
  attachment-váltás újratölti a tárat az új effektív kapacitásra.
  - Még NEM ebben a fázisban: valódi sprite-rétegezés az attachmentekhez
    (a vizuális "csatlakozási pontok" csak akkor van értelme, ha van
    valódi fegyver-sprite - ezt a skin-architektúra, 6. fázis idejére
    halasztottam), unlock/progresszió (minden attachment elérhető most).
- **5. fázis (kész)** - HUD, menük, game over.
  `scenes/HUDScene.ts`: önálló overlay scene (HP sáv színváltással,
  fegyver+tár, hullám, pontszám, **pénz** - ez utóbbi új, külön
  valuta a zombik `moneyValue` mezőjéből, elkülönítve a `scoreValue`-tól,
  mert előbbit egy későbbi unlock/shop fogja elkölteni, utóbbi tisztán
  az adott menet teljesítménye marad). `scenes/MainMenuScene.ts`: induló
  főmenü (Enter/Space/kattintás indítja a játékot, vezérlés-összefoglaló).
  `scenes/PauseScene.ts`: `ESC` szüneteltet/folytat, "Főmenü" gomb kilép.
  `scenes/GameOverScene.ts`: valódi újrakezdés-képernyő (elért hullám/
  pontszám/pénz + "Újrakezdés"/"Főmenü" gomb) - nincs többé "frissítsd az
  oldalt".
  - Saját teszteléskor talált és javított hiba: a `WaveManager` a start
    időt a konstruktorban kapott `time.now`-ból számolta, ami egy
    scene-újraindítás után nem szinkron a `update()`-nek ténylegesen
    átadott idővel - emiatt újrakezdés után az 1. hullám azonnal
    elindult a szokásos ~2 mp késleltetés helyett. Javítás: a
    `WaveManager` a saját `update()`-jének ELSŐ hívásából származó
    `time` értékből inicializálja lustán az időzítését, nem egy külön,
    korábban elmentett időbélyegből.
- **6. fázis (kész)** - skin architektúra + mentés.
  `types/skin.ts` + `data/skins.ts`: skin registry (id, név, ritkaság,
  cél-típus - player/weapon/attachment -, opcionális `targetId` egy
  konkrét fegyverhez kötött skinhez, pl. "Vérvörös" csak a pisztolyon).
  4 player skin + 2 univerzális fegyver-camo + 1 pisztoly-exkluzív skin -
  "most csak az architektúra" szellemében kevés, de valódi tartalom.
  `systems/SaveSystem.ts`: `SaveStore` interfész +
  `LocalStorageSaveStore` - minden kozmetikai mentés/betöltés ezen
  keresztül megy, így egy jövőbeli `SupabaseSaveStore` a hívók
  módosítása nélkül beköthető.
  A Gunsmith-ben két új sor (fegyver skin a kiválasztott fegyverhez,
  játékos skin globálisan), kattintásra ciklizál, és minden váltás
  azonnal menti a `localStorage`-ba. A fegyver-doboz placeholder és a
  tényleges játékban futó player sprite egyaránt a skin színére
  tintelődik (`Phaser.GameObjects.Sprite.setTint`) - ehhez a player
  placeholder textúrát fehérre kellett váltani (`utils/
  placeholderSprites.ts`), mert a tint szorzó jellegű: egy már kék
  textúrán minden skin csak egy kék felé tolt, alig látható árnyalatot
  adott volna, fehér alapon viszont a tint pontosan a skin színét adja.
  "Nincs skin" mostantól egy explicit alapértelmezett (kék) tint, nem a
  tint hiánya.
  - Még NEM ebben a fázisban: valódi sprite-ok/rétegezés (a skin csak
    egy flat tint, amíg nincs art), attachment-skinek tartalma (a
    típusrendszer támogatja, de a spec is csak "esetleg"-ként említi),
    unlock/vásárlás (minden skin már most elérhető - a pénz egyelőre
    csak megjelenik, nincs mit vele kezdeni).
- 7. fázis: tervezve, lásd a repo commit történetét.
