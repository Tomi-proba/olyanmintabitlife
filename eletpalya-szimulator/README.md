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
    trade.ts              Szerelő pálya: képzés -> segéd -> alkalmazott ->
                            egyéni vállalkozó, árazás/kereslet/hírnév,
                            XP-szintezés
    tax.ts                 Adószámítások (átalányadó eddig; TAO/dividend a
                            következő fázisokban)
    actions.ts             Diszkrét, egyszeri döntések (képzés indítása,
                            vállalkozóvá válás, ...) - külön a havi
                            nextMonth-tól
  config/
    economy.ts      MINDEN gazdasági/adó paraméter itt, forrással vagy
                     "ASSUMPTION" jelöléssel ott, ahol a pontos 2026-os
                     értéket becsülni kellett — ezek egy helyen frissíthetők.
    trades.ts        Szakmánkénti paraméterek (képzési idő, bérsávok,
                     piaci óradíj, szezonalitás), ugyanazzal a forrás/
                     ASSUMPTION konvencióval.
  state/
    persistence.ts  localStorage mentési helyek + JSON export/import
  ui/             React komponensek (StartScreen, Dashboard, TradePanel,
                   grafikonok)
```

`nextMonth` szándékosan tiszta függvény: a motor semmit nem tud a UI-ról,
ezért minden pénzügyi szabály külön tesztelhető anélkül, hogy böngészőt
kellene futtatni. A diszkrét, egyszeri döntések (pl. képzés indítása) nem
a `nextMonth`-on mennek keresztül, hanem saját tiszta függvények
(`engine/actions.ts`), amiket a UI közvetlenül hív.

## Fázisok állapota

- **Phase 1 (kész)** — motor, kezdőállapot (nettó fizetés/heti óra/
  megtakarítás bekérése), munkabér, megélhetési költség (260 000 Ft/hó,
  évente inflációval indexálva), megtakarítás, állampapír (6% éves
  kamat), havi/éves léptetés, nettó vagyon grafikon, 3 mentési hely +
  JSON export/import.
- **Phase 2 (kész)** — szerelő szakma (villany/víz-gáz-fűtés/klíma):
  felnőttképzés (teljes idő vagy esti/hétvégi, villany és víz-gáz-fűtés
  ingyenes), segéd -> alkalmazott szerelő előléptetés XP alapján, majd
  átalányadós egyéni vállalkozóvá válás (mellékállásban vagy főállásban,
  min. 6 hónap alkalmazotti tapasztalat után). A vállalkozói modell:
  saját óradíj a piaci irányárhoz képest mozgatja a keresletet, a
  hírnév és a szakmai szint korlátozza a vállalható munkát, a kezdő
  többet hibázik (ingyenes javítás + hírnévvesztés). Átalányadó
  (45% költséghányad, SZJA 15%, TB 18,5%, főállásnál minimálbér-padló a
  járulékalapra) `engine/tax.ts`-ben, külön tesztelve.
- **Phase 3–7** — tervezve, lásd a feladatleírást: Kft./alkalmazottak/
  részlegek; lakáspiac és lakáshitel; tőzsde/céges hitel/holding;
  diplomás karrier és SaaS mellékvállalkozás; véletlen események,
  magánélet, életösszefoglaló és sanity-check tesztek.

## Ismert egyszerűsítések

- Nincs még adólevonás a *fő állás* fizetéséből — a start képernyő
  direktben a nettó fizetést kéri; a diplomás karrierág bruttó→nettó
  számítása Phase 6-ban készül el. A szerelő-pálya bérei (segéd/
  alkalmazott) viszont már konfigban rögzített nettó összegek.
- Negatív havi egyenleg esetén a készpénz egyenesen negatívba mehet
  (figyelmeztető jelzés), bankhitel/hitelkeret még nincs.
- Nyugdíj és 65 éves kor utáni jövedelem-átalakulás még nincs modellezve;
  a szimuláció 80 éves korig fut, a nyugdíjszámítás a záró fázisban
  készül el.
- A vállalkozói kereslet/árazás/hírnév-modell egyszerűsített (nincs
  explicit ügyfélszerzési csatorna — ajánlás/hirdetés/weboldal —, ez a
  hírnév-mutatóba van sűrítve); Kft./alkalmazottak/részlegek Phase 3-ban.
