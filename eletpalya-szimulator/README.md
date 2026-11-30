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
    company.ts              Kft.: részlegek, alkalmazottak (toborzás,
                              felmondás, bér), "nélkülem is működik"
                              (autonómia) mutató, művezető/folyamat-
                              befektetés
    property.ts              Lakáspiac (kerületenkénti ár/bér index,
                               drift+ciklus+zaj), bérbeadás havi
                               szimulációja, vételi költségek, eladás +
                               tőkenyereség-adó
    mortgage.ts               Annuitásos törlesztő-számítás, JTM/HFM
                               jogosultság, Otthon Start, előtörlesztés,
                               céges hitel (DSCR), Széchenyi MAX+
    investments.ts            Tőzsdeindex (drift+volatilitás+válság),
                               ETF/TBSZ egyenleg és költségalap-követés,
                               kivétel-adózás
    career.ts                 Diplomás karrierlétra: junior/medior/
                               senior/vezető, előléptetés, elbocsátás,
                               állásváltás
    saas.ts                   B2B SaaS: fejlesztés -> ügyfélszerzés/
                               churn/MRR -> eladás vagy csőd
    actions.ts             Diszkrét, egyszeri döntések (képzés indítása,
                            vállalkozóvá válás, Kft. alapítása,
                            alkalmazott/művezető felvétele, ...) - külön a
                            havi nextMonth-tól
  config/
    economy.ts      MINDEN gazdasági/adó paraméter itt, forrással vagy
                     "ASSUMPTION" jelöléssel ott, ahol a pontos 2026-os
                     értéket becsülni kellett — ezek egy helyen frissíthetők.
    trades.ts        Szakmánkénti paraméterek (képzési idő, bérsávok,
                     piaci óradíj, szezonalitás), ugyanazzal a forrás/
                     ASSUMPTION konvencióval.
    company.ts        Kft.-specifikus paraméterek (törzstőke, könyvelési
                     díj, művezető bér/autonómia-bónusz, toborzási idő
                     szakmánként, osztalék szocho-plafon).
    realEstate.ts     Kerületenkénti induló ár/m²/bérleti díj és piaci
                     ciklus paraméterek, bérbeadási/karbantartási
                     költségek, tőkenyereség-adó sávok, hitel futamidő.
    investments.ts    Tőzsdeindex drift/volatilitás/válság-paraméterek,
                     TBSZ 5 éves adómentességi küszöb.
    career.ts         Karrierszintek bérsávjai, előléptetési küszöbök,
                     elbocsátási/állásváltási paraméterek.
    saas.ts           Fejlesztési idő, ügyfélszerzési költség, churn,
                     szerverköltség, eladási szorzó.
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
- **Phase 3 (kész)** — Kft. alapítása (törzstőke 3M Ft, TAO vagy KIVA
  választható) egy főállású egyéni vállalkozóból; alkalmazottak felvétele
  toborzási idővel (szakmánként eltérő, "hiányszakma"), véletlenszerű
  kezdő szakmai szinttel, bér-szeniority prémiummal, havi felmondási
  eséllyel (hírnévvel csökken); "nélkülem is működik" (autonómia) mutató
  művezető felvételével (+25) és folyamat/szoftver-befektetéssel (+20),
  ami csökkenti a tulajdonos szükséges óraszámát; új részleg nyitható
  bármelyik szakmában, de ha a meglévő autonómiája 70 alatt van, minden
  részleg rosszabbul teljesít (spec szerint). Céges pénz külön számlán
  (nem automatikusan a tulajdonosé) — osztalékfelvétel 15% SZJA + 13%
  szocho mellett (éves szocho-plafonnal).
- **Phase 4 (kész)** — lakáspiac 5 helyszínnel (XI., XIII., VIII./IX.,
  egy külső kerület, egy vidéki egyetemváros), kerületenkénti ár/m² és
  bérleti díj, ami havonta driftel+ciklikusan hullámzik+zajos (tehát
  nem mindig nő); lakásvásárlás saját célra vagy bérbeadásra (4%
  vagyonszerzési illeték, ügyvédi díj, bérbeadásnál bútorozási
  költség); lakáshitel JTM (nettó jövedelem 800e Ft alatt/felett
  50%/60%) és HFM (max. 80%) korlátokkal, Otthon Start (3%, csak első,
  saját lakásra, egyszer), előtörlesztés; bérbeadás üresjárattal
  (túlárazás esetén nagyobb eséllyel), 15% SZJA 10%-os költséghányaddal,
  véletlen javítási/bérlőkár-események, állapotromlás; eladáskor az
  5 évnél rövidebb tartásra a valós, évente csökkenő adóköteles
  hányaddal számolt nyereségadó (5 év után adómentes).
- **Phase 5 (kész)** — tőzsdeindex (drift + szinuszos/zajos volatilitás +
  ritka, nagy esésű válság-hónapok); ETF (sima brókerszámla, 15% SZJA
  csak a kivett nyereségrészre) és TBSZ (5 év töretlen tartás után a
  nyereség teljesen adómentes, korábbi feltöréskor a normál adó
  érvényes) — mindkettő ugyanazt a piaci hozamot követi, külön
  költségalap-nyilvántartással. Céges ingatlanhitel: nincs JTM, a
  bérleti díjnak legalább 130%-ban (DSCR) fedeznie kell a törlesztőt,
  min. 25% önerő, plusz a Széchenyi Mikrohitel MAX+ (fix 3%, max. 100M
  Ft, max. 10 év, 2% szerződési díj max. 2M Ft-ig). Holding struktúra:
  egy második Kft., amelybe a működő céged osztaléka adómentesen
  átvihető (`transferToHoldingHuf`), és amelyik saját maga is vehet
  ingatlant — a 15% SZJA + 13% szocho (éves plafonnal) csak akkor
  merül fel, ha magánszemélyként veszel ki pénzt akár a működő cégből,
  akár a holdingból.
- **Phase 6 (kész)** — diplomás karrier: a BGE-n a start képernyőn
  megadott hónapokig hallgató vagy, utána elfogadhatod a junior
  pénzügyi elemzői állást. Négy szint (junior/medior/senior/vezető),
  valós budapesti bérsávokkal; előléptetés a szinten eltöltött idő +
  teljesítménypontszám + véletlen elem alapján; havi (alacsony)
  elbocsátási esély, ami rossz teljesítménynél megszorzódik;
  állásváltás gombnyomásra, jellemzően béremeléssel (kis eséllyel
  átmeneti állás nélküliséggel). SaaS mellékvállalkozás: fejlesztési
  idő (nincs bevétel, csak minőségépítés), utána ügyfélszerzés a
  marketingköltésből (minőségfüggő hatékonysággal), havi churn
  (minőséggel csökken), MRR a 15 000 Ft/ügyfél/hó áron, átalányadó
  a bevételen, szerver+fix költségek; teljes idejűvé tehető (a fő
  állás ekkor nullázódik), eladható (ARR × 3-as szorzó), vagy ügyfelek
  nélkül hónapokig csődbe mehet.
- **Phase 7** — tervezve: véletlen események, magánélet,
  életösszefoglaló és sanity-check tesztek.

## Ismert egyszerűsítések

- A start képernyőn megadott kezdő (gyakornoki) fizetés direktben nettó
  — ott nincs adólevonás-szimuláció, mert ez a kezdőérték. A diplomás
  karrierpálya viszont már bruttó bérsávokból számol nettót (15% SZJA
  + 18,5% TB, 25 év alatt SZJA-mentességgel a plafonig,
  `engine/tax.ts` `grossToNetEmploymentIncome`). A szerelő-pálya bérei
  (segéd/alkalmazott) és az átalányadós egyéni vállalkozói/SaaS
  jövedelem saját, külön adónemen (átalányadó) mennek át.
- Negatív havi egyenleg esetén a készpénz egyenesen negatívba mehet
  (figyelmeztető jelzés), bankhitel/hitelkeret még nincs.
- Nyugdíj és 65 éves kor utáni jövedelem-átalakulás még nincs modellezve;
  a szimuláció 80 éves korig fut, a nyugdíjszámítás a záró fázisban
  készül el.
- A vállalkozói és céges kereslet/árazás/hírnév-modell egyszerűsített
  (nincs explicit ügyfélszerzési csatorna — ajánlás/hirdetés/weboldal —,
  ez a hírnév-mutatóba van sűrítve).
- Az alkalmazottak szakmai szintje felvétel után rögzített (nincs még
  on-the-job fejlődés, szemben a tulajdonos saját XP-rendszerével).
- A KIVA adónem egyszerűsítve, flat rátaként a profitra van alkalmazva
  (a valós KIVA alapja ennél árnyaltabb, pénzforgalom-szemléletű).
- A lakáshitel egységesen 20 éves futamidővel (10+ éves kamatfixálás
  sávja) van modellezve; a rövidebb futamidőkhöz tartozó eltérő JTM-
  limit nincs külön kezelve.
- Az ingatlan-eladásnál nincs külön ügynöki jutalék/értékesítési
  költség, csak a tőkenyereség-adó.
- A piaci ciklus/zaj paraméterei (amplitúdó, periódus, szórás) ASSUMPTION
  becslések, nem kalibráltak valós historikus adatsorra.
- A céges/holding tulajdonú bérbeadás egyszerűsítve kerül a TAO/KIVA
  alapba (a törlesztő kamat/tőke része nincs külön választva a valós
  könyvelési kamat-levonhatósághoz képest).
- A TBSZ a valós 3 lépcsős (3 év/10%, 5 év/0%) rendszer helyett
  egyszerűsítve, bináris 0%/15% szabályként van modellezve 5 év
  határnál.
- A tőzsdeindex egyetlen, diverzifikált globális részvény-ETF-et
  reprezentál (nincs eszközosztály-választás, kötvényalap stb.).
- A diplomás karrierpálya és a trade/vállalkozás/SaaS "főállás"
  mutatói ugyanazt az egyetlen `career` mezőt írják felül; ha egyszerre
  több pályát is "főállásba" állítasz (pl. egyszerre teljes idejű SaaS
  és diplomás karrier), az utoljára feldolgozott nyer - ezt a spec nem
  tiltja explicit, de nem is vár el egyszerre többet.
- A SaaS egyszemélyes vállalkozásként, átalányadó alatt fut (nincs
  hozzá kötelező Kft., szemben a valósággal, ahol ez gyakori lenne).
- A SaaS eladási ára egyetlen ARR-szorzóval becsült, nem alkuval vagy
  due diligence-szel.
