# Életpálya-szimulátor

Böngészőben futó, magyar nyelvű pénzügyi életszimuláció: 21 évesen indulsz a
saját valós helyzetedből (BGE-s hallgató, gyakornok, XIII. kerületi
albérlet), és havi lépésekben éled az életet 80 éves korodig — tanulás,
munka, vállalkozás, befektetés, lakásvásárlás. Nincs "győzelem", a cél egy
minél jobb életpálya felépítése. A cél, hogy minden szám a valós magyar
viszonyokhoz igazodjon (2026-os kiindulással).

Ez egy önálló app a repóban, saját `package.json`-nal és dev szerverrel.

## Indítás

```bash
cd eletpalya-szimulator
npm install
npm run dev
```

Egyéb parancsok:

```bash
npm test       # Vitest — a motor tiszta logikája
npm run build  # tsc -b && vite build
```

## Architektúra

```
src/
  engine/        Tiszta TypeScript szimulációs mag, UI-tól függetlenül,
                  Vitesttel tesztelve:
    rng.ts          Seedelhető PRNG (mulberry32) — ugyanaz a seed = ugyanaz
                     a játék, a mentésbe csak az aktuális állapot kerül.
    state.ts         GameState típus, initialState(), netWorth()
    nextMonth.ts     A fő redukció: nextMonth(state, decisions, rng) => newState
    __tests__/      Motor-tesztek (adó, törlesztő stb. a következő
                     fázisokban bővül)
  config/
    economy.ts      MINDEN gazdasági/adó paraméter itt, forrással vagy
                     "ASSUMPTION" jelöléssel ott, ahol a pontos 2026-os
                     értéket becsülni kellett — ezek egy helyen frissíthetők.
  state/
    persistence.ts  localStorage mentési helyek + JSON export/import
  ui/             React komponensek (StartScreen, Dashboard, grafikonok)
```

`nextMonth` szándékosan tiszta függvény: a motor semmit nem tud a UI-ról,
ezért minden pénzügyi szabály külön tesztelhető anélkül, hogy böngészőt
kellene futtatni.

## Fázisok állapota

- **Phase 1 (kész)** — motor, kezdőállapot (nettó fizetés/heti óra/
  megtakarítás bekérése), munkabér, megélhetési költség (260 000 Ft/hó,
  évente inflációval indexálva), megtakarítás, állampapír (6% éves
  kamat), havi/éves léptetés, nettó vagyon grafikon, 3 mentési hely +
  JSON export/import.
- **Phase 2–7** — tervezve, lásd a feladatleírást: szerelő szakma + saját
  vállalkozás és adózás; Kft./alkalmazottak/részlegek; lakáspiac és
  lakáshitel; tőzsde/céges hitel/holding; diplomás karrier és SaaS
  mellékvállalkozás; véletlen események, magánélet, életösszefoglaló és
  sanity-check tesztek.

## Ismert egyszerűsítések (Phase 1-ben)

- Nincs még adólevonás a fizetésből — a start képernyő direktben a *nettó*
  fizetést kéri, a bruttó→nettó számítás a diplomás/szerelő karrierággal
  együtt kerül be (Phase 2/6).
- Negatív havi egyenleg esetén a készpénz egyenesen negatívba mehet
  (figyelmeztető jelzés), bankhitel/hitelkeret még nincs.
- Nyugdíj és 65 éves kor utáni jövedelem-átalakulás még nincs modellezve;
  a szimuláció 80 éves korig fut, de a pályaváltás logikája a karrier-
  moduloknál (Phase 2/6) és a nyugdíjszámítás a záró fázisban készül el.
