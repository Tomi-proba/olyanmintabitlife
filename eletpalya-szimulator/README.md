# Életpálya-szimulátor

Böngészőben futó, magyar nyelvű élet-/pénzügyi szimuláció: 21 évesen indulsz
a saját valós helyzetedből (BGE-s hallgató, gyakornok, XIII. kerületi
albérlet), és havi lépésekben éled az életet 80 éves korodig — tanulás,
munka, vállalkozás, befektetés, lakásvásárlás, magánélet. Nincs "győzelem",
a cél egy minél jobb életpálya felépítése. Minden pénzügyi szám a valós
magyar viszonyokhoz igazodik (2026-os kiindulással), és egy élő, BitLife-
jellegű eseményrétegen keresztül éled meg a hónapokat: havonta 0-3 döntési
helyzet elé állít a játék, 2-4 választási lehetőséggel, valós pénzügyi
nagyságrendű következményekkel.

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
    macro.ts                  Makro környezet: infláció és jelzáloga-
                               lapkamat évenkénti, mean-reverting
                               driftje (a meglévő hitelek a felvételi
                               kamatukon futnak tovább, csak az új
                               hitelek kapják az aktuális rátát)
    wellbeing.ts               Havi időkeret (munka + tanulás óraszáma)
                               vs. energia/kapcsolatok (barátok-család)
                               mutató: túlterhelésnél mindkettő csökken,
                               alulterhelésnél regenerálódik
    events.ts                  "Kitöltő" véletlen események (betegség,
                               NAV-ellenőrzés, nagy megrendelés, nem
                               fizető ügyfél, különös felújítási
                               hozzájárulás) - szándékosan nem fedi a
                               már meglévő pálya-specifikus kockázatokat
                               (szerelő-hiba, alkalmazott-felmondás,
                               ingatlan-üresjárat, tőzsde-válság,
                               SaaS-churn)
    relationships.ts           Párkapcsolat: megismerkedés, összeköltözés,
                               házasság, gyerekvállalás, szakítás/
                               válás (a player.relationship mutató
                               módosítja az esélyeket)
    pension.ts                  Nyugdíj: 65 éves kortól az átlagos
                               élethosszig tartó havi munkajövedelem egy,
                               a ledolgozott évekkel arányos helyettesí-
                               tési rátája (egyszerűsített, nem a valós
                               magyar formula)
    lifeSummary.ts              Az életpálya áttekintése a history-ból:
                               csúcs nettó vagyon + dátum, passzív
                               jövedelem először aktívnál magasabb
                               dátum, cég önjáróvá válásának dátuma
    eventEngine.ts              Élő, választós eseményrendszer motorja:
                               havonta 0-3 jogosult esemény sorsolása
                               (mindegyik a saját, független havi
                               esélyét sorsolja ki, nem egy közös
                               keretből), a játékos döntésének
                               alkalmazása, cooldown, eseménylánc
                               (késleltetett folytatás egy jövőbeli
                               hónapra beütemezve), hírfolyam-bejegyzés.
                               Az `advanceMonth` a UI belépési pontja:
                               nextMonth + esedékes láncfolytatások +
                               az új hónap eseményeinek sorsolása.
    actions.ts             Diszkrét, egyszeri döntések (képzés indítása,
                            vállalkozóvá válás, Kft. alapítása,
                            alkalmazott/művezető felvétele,
                            összeköltözés, házasság, gyerekvállalás,
                            ...) - külön a havi nextMonth-tól
  content/
    events/             Adatvezérelt eseménykönyvtár - minden esemény
                         egy sima adatobjektum (feltétel, havi esély,
                         szöveg, 2-4 választás, mindegyik saját tiszta
                         hatásfüggvénnyel), kategóriánkénti fájlokban
                         (egeszseg.ts, munka.ts, vallalkozas.ts,
                         ingatlan.ts, penz.ts, kapcsolatok.ts,
                         veletlen.ts), az index.ts fogja össze
                         ALL_EVENTS-be. Új esemény = új objektum egy
                         listában, nem motorkód-módosítás.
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
    macro.ts           Infláció/jelzálogkamat hosszú távú átlaga,
                     mean-reversion sebessége, zaj szórása, min/max sáv.
    wellbeing.ts       Havi időkeret (240 óra), energia/kapcsolatok
                     regenerálódási/kopási rátája túl-/alulterhelésnél.
    events.ts          Az élő eseményrendszer MINDEN paramétere: a
                     havi esemény-limit, az alapértelmezett cooldown,
                     és minden egyes `content/events/*.ts`-beli
                     esemény saját havi esélye/pénzügyi nagyságrendje
                     egy helyen (betegség, NAV, nagy megrendelés, nem
                     fizető ügyfél, felújítási hozzájárulás, kölcsön-
                     kérés, spekulatív befektetés, csalás, bérlő
                     nehéz helyzete, kedvezményes lakás, stb.).
    family.ts          Párkeresés alapesélye, kapcsolatminőség drift,
                     szakítási küszöb, összeköltözés/házasság
                     időküszöbei, esküvő/gyerek költségei.
    pension.ts          Nyugdíj helyettesítési ráta és a hozzá tartozó
                     "teljes pálya" évszám.
  state/
    persistence.ts  localStorage mentési helyek + JSON export/import
  ui/             React komponensek (StartScreen, Dashboard, TradePanel,
                   RelationshipPanel, LifeSummaryPanel, EventCard
                   (az aktuális döntési helyzet kártyája, letiltja a
                   hónapléptetést, amíg el nincs döntve), FeedPanel
                   (a hírfolyam), grafikonok)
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
  szocho mellett (éves szocho-plafonnal). Alkalmazott elbocsátható
  azonnal, végkielégítés nélkül (`fireEmployeeAction`); marketing/
  hírnév-befektetés departmentenként (havi összeg, csökkenő hozadékkal,
  az organikus hírnév-drift mellett); fedezetlen, általános céges
  forgóeszközhitel (nem csak ingatlanhoz köthető céges hitel, max.
  20M Ft, 5 év); a cég saját számlájáról állampapírba és ETF-be is
  fektethető (`etfBalanceHuf`/`bondsHuf` a `CompanyState`-en) — az
  állampapír adómentesen kamatozik (mint a magánszemélyeké), az ETF
  csak kivételkor adózik, társasági adókulccsal a nyereségrészre.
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
- **Phase 7 (kész)** — makró környezet: az infláció és a jelzálog-
  alapkamat évente, mean-reverting módon driftel (a meglévő hitelek a
  felvételi kamatukon maradnak, csak az új hitelek/lakáshitelek és a
  céges hitelek kapják az aktuális rátát). Időkeret/energia/kapcsolatok:
  a havi elfoglaltság (fő állás + tanulás + vállalkozói óraszám + Kft.
  tulajdonosi óraszám + SaaS) 240 órás keretet túllépve az energiát és a
  barátok/család mutatót is csökkenti, alatta mindkettő regenerálódik;
  alacsony energia/magas kor növeli a betegség esélyét. "Kitöltő"
  véletlen események (betegség, NAV-ellenőrzés, nagy megrendelés, nem
  fizető ügyfél, különös felújítási hozzájárulás) — szándékosan nem
  fedik a már meglévő pálya-specifikus kockázatokat. Magánélet:
  véletlen megismerkedés (a kapcsolati mutató módosítja az esélyt),
  "jár valakivel" -> összeköltözés (min. 6 hónap) -> házasság (min. 12
  hónap, egyszeri esküvői költség) állapotgép, gyerekvállalás
  (max. 4 gyerek, egyszeri + havi költség, egyszerűsített CSOK/
  Babaváró-szerű egyszeri állami támogatással), alacsony kapcsolat-
  minőségnél szakítás/válás (csak összeköltözés után van költsége).
  Nyugdíj: 65 éves kortól a "fő állás" jövedelem (alkalmazotti
  diplomás karrier, szerelő segéd/alkalmazott) nyugdíjra vált, az
  átlagos munkajövedelem egy, a ledolgozott évekkel arányos
  helyettesítési rátájával — az önálló vállalkozás/Kft./SaaS
  jövedelmét ez nem érinti, azok a nyugdíjkorhatár után is futnak
  tovább. Életösszefoglaló képernyő a játék végén: csúcs nettó vagyon +
  dátuma, a passzív jövedelem (állampapír-kamat + osztalék + nettó
  bérleti díj) első olyan hónapja, amikor meghaladja az aktív
  jövedelmet, a cég első "önjáróvá válásának" (department-autonómia a
  biztonságos bővítési küszöb felett) dátuma, összes életesemény száma.
  Sanity-check tesztek: három teljes 21→80 éves, szeedelt, determinisz-
  tikus végigjátszás (csak alkalmazott/diplomás karrier; szerelő ->
  egyéni vállalkozó -> Kft.; diplomás karrier + agresszív ETF/
  állampapír-befektetés), amelyek garantálják, hogy a motor végig
  véges, nem abszurd nagyságrendű számokat ad.

## Élő eseményrendszer (BitLife-jellegű újratervezés)

A 7 fázisos pénzügyi motor elkészülte után a játék egy második,
nagyobb átalakításon esett át, hogy ne csak számokban, hanem
döntésekben és történetekben is éljen. Ez a munka is fázisokban
halad; az állapota:

- **1. fázis (kész)** — eseménymotor + ~30 esemény. A hónap kétfázisúvá
  vált: a UI mostantól `advanceMonth`-ot hív `nextMonth` helyett, ami a
  megszokott havi gazdasági számítás UTÁN lefuttatja az esedékes
  eseményláncokat, majd kisorsolja az új hónap eseményeit. Minden
  esemény a SAJÁT, független havi esélyét sorsolja ki (nem egy közös
  "slot" keretből versenyeznek) - ez adja a "0-3 esemény/hónap" érzetet
  úgy, hogy egy ritka esemény (pl. NAV-ellenőrzés, 0,3%/hó) tényleg
  ritka is marad egy gyakori mellett (pl. apró szerencse, 2%/hó). Amíg
  van el nem döntött esemény, a "Következő hónap" gomb le van tiltva -
  ezért az "Ugrás 1 évet" bulk-skip gomb megszűnt (nem lehetne
  értelmesen automatán átugrani 12 hónapnyi döntési helyzetet). A régi,
  néma Phase 7 események (betegség, NAV-ellenőrzés, nagy megrendelés,
  nem fizető ügyfél, felújítási hozzájárulás) beolvadtak az új
  könyvtárba, immár valódi választásokkal (pl. betegségnél: pihensz
  vagy tovább dolgozol; NAV-nál: együttműködsz vagy megpróbálsz
  eltitkolni valamit, erkölcsi dilemmával és valós lebukási
  kockázattal). Eseményláncok (`scheduleFollowUp`) is léteznek: egy
  döntés hónapokkal később is visszaüthet. Élő hírfolyam (FeedPanel) az
  eddig lezajlott, választáson alapuló eseményeket mutatja elbeszélő
  hangon - egyelőre csak ezeket; a pálya-specifikus eseményszövegek
  (trade/company/property/career/saas/relationship) egyelőre a régi
  "Legutóbbi havi riport" blokkban maradnak, a teljes egységesítés az
  5. fázis feladata.
- **2. fázis (elvetve)** — a tervezett NPC-rendszer (névvel, korral,
  személyiség-címkékkel, -100..100 kapcsolati pontszámmal rendelkező
  szereplők, "Kapcsolatok" fül) explicit döntés alapján NEM készül el.
  A meglévő, egyszerű párkapcsolati állapotgép (`engine/relationships.ts`)
  és a `player.relationship` általános mutató marad az egyetlen
  kapcsolati modell; a könnyű "emlékezet-címke" mechanizmus
  (`eventFlags`) helyettesíti azt, amit egy NPC-memória adna.
- **3. fázis (kész)** — sokkal több cselekvési lehetőség
  területenként:
  - **Lakhatás**: váltás szülőknél/kollégium/albérlet (lakótárssal
    vagy egyedül) és saját lakás között (bérlőként); a bérleti díj
    alapja (`baseRentHuf`) évente inflálódik, a tényleges megélhetési
    költség a választott módtól függő arányban (`HOUSING_COST_RATIO`)
    számolódik belőle.
  - **Munka**: állásváltás, fizetésemelés kérése, túlóra egyszeri
    bevételért, felmondás, és mellékállás (futár, korrepetálás,
    rendezvényes munka, online eladás) a fő munka/tanulás mellett.
  - **Készségek**: jogosítvány megszerzése, és 4, 0-5 szintig
    fejleszthető készség (nyelv, értékesítés, vezetői, programozás),
    amik utólag, a már kiszámolt havi összegekre ültetett bónuszként
    hatnak a diplomás bérre, a vállalkozói/SaaS bevételre és a Kft.
    tulajdonosi óraigényre.
  - **Életmód**: autó vétele (készpénz/hitel/lízing) és eladása,
    edzőtermi tagság, telefon/ruha vásárlás, hobbi-kiruccanás és
    utazás — mind egyszeri, azonnali hatású cselekvés.
  - **Egészség**: fittségi szint (`health.fitnessLevel`), amit az
    edzés-cselekvés és az orvosi kivizsgálás növel, havi lassú bomlás
    csökkent, és ami visszahat a betegség/kiégés havi esélyére
    (`content/events/egeszseg.ts` `fitnessFactor`).
  - **Pénz**: fedezetlen személyi hitel, player-kezdeményezett
    spekulatív befektetés, és egy egyszerű, piros/fekete rulett-szerű
    **kaszinó** valós házelőnnyel (`CASINO_WIN_CHANCE` = 18/38) és egy
    játékfüggőség-kockázati `eventFlag`-gel, amit egy jövőbeli
    eseménybővítés felhasználhat.
  - **Vállalkozás**: ajánlatadás nagy munkára (hírnév-küszöb felett) és
    egyszeri márkaépítés/marketing-kiadás a hírnév gyorsabb
    növeléséért.
  Ezek mind új, dedikált UI panelek (`SkillsPanel`, `LifestylePanel`,
  `HealthPanel`, `MoneyPanel`) és a `CareerPanel`/`TradePanel`
  kiegészítései - minden cselekvés önálló, tiszta `(state, ...) =>
  newState` függvény az `engine/actions.ts`-ben, a meglévő mintát
  követve.
- **4. fázis (tervezve)** — az eseménykönyvtár bővítése 150+ eseményre,
  amelyek az új cselekvési menük állapotát (lakhatási mód, készségek,
  autó, egészség, kaszinó-flag stb.) is figyelembe veszik.
- **5. fázis (tervezve)** — a hírfolyam egységesítése (minden
  pálya-specifikus esemény is ide kerül) + általános finomhangolás.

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
- A nyugdíj egyszerűsített közelítés (élethosszig tartó átlagos havi
  munkajövedelem × a ledolgozott évekkel arányos helyettesítési ráta,
  40 éves "teljes pályára" normálva), nem a valós, szolgálati idő +
  járulékalap alapú, degresszív sávos magyar formula.
- A trade/céges szolgáltatási óradíjak (piaci irányár, alkalmazotti
  bérsávok) nem inflációval indexáltak évről évre — csak a megélhetési
  költség (bérleti díj) drifttel egyre; egy több évtizedes, teljesen
  passzívan (áremelés/állásváltás nélkül) futó pálya ezért reálértékben
  veszíthet a vásárlóerejéből.
- A párkapcsolati rendszer szándékosan könnyű: egyetlen "kapcsolat-
  minőség" szám mozgatja a megismerkedést/szakítást, nincs több
  egyidejű jelölt, személyiségtípus vagy randi-mechanika.
- A CSOK/Babaváró-szerű állami családtámogatás egyetlen, egyszeri,
  vissza nem térítendő összegre van leegyszerűsítve gyerekenként (a
  valós rendszer hitel-jellegű és feltételekhez kötött).
- A vállalkozói és céges kereslet/árazás/hírnév-modell egyszerűsített
  (nincs explicit ügyfélszerzési csatorna — ajánlás/hirdetés/weboldal —,
  ez a hírnév-mutatóba van sűrítve).
- Az alkalmazottak szakmai szintje felvétel után rögzített (nincs még
  on-the-job fejlődés, szemben a tulajdonos saját XP-rendszerével).
- Az elbocsátás azonnali és végkielégítés-mentes (a jelenlegi
  alkalmazott-modell nem követi az egyéni szolgálati időt, amihez a
  valós végkielégítés kötve lenne).
- Az általános céges forgóeszközhitelnek nincs DSCR/jövedelem-alapú
  jogosultsági vizsgálata, csak egy fix felső korlátja (20M Ft) - a
  valóságban egy bank itt is nézné a cég cash flow-ját/fedezetét.
- A céges állampapír ugyanúgy adómentesen kamatozik, mint a
  magánszemélyeké, pedig a valóságban egy cég nem feltétlenül kapja meg
  ugyanazt a retail adómentességet (egyszerűsítés, konzisztensen a
  személyes állampapír meglévő egyszerűsítésével).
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
- Az 1. fázisban az esemény-szövegek még nem neveznek meg konkrét,
  emlékező NPC-ket ("egy barátod", "egy ügyfeled") - ez a 2. fázis
  (NPC-rendszer) feladata; addig csak a `player.relationship` általános
  mutatót és néhány könnyű "emlékezet-címkét" (`eventFlags`) mozgatják.
  Az esemény kiválasztás emiatt egyelőre NEM veszi figyelembe, hogy
  melyik konkrét baráttal/ügyféllel történt valami korábban.
- A készségfejlesztés (jogosítvány, nyelv, értékesítés, vezetői,
  programozás) egyszeri, azonnali hatású fizetés-és-szintlépés —
  nincs több hónapos tanulási idő vagy bukási esély modellezve.
- Az autó eladása nem fizet vissza a jelenlegi piaci értékből, és nem
  törli automatikusan a hozzá tartozó hitelt/lízinget — csak a
  `lifestyle.hasCar`/`carFinancing` állapotot állítja vissza, a
  felvett hitel a `loans` tömbben tovább futhat.
- A mellékállások (futár, korrepetálás stb.) fix nettó óradíjjal
  futnak, nincs saját fejlődési/hírnév-mechanikájuk, szemben a
  fő karrierpályákkal.
- A kaszinó és a spekulatív befektetés player-kezdeményezett
  cselekvésként bármikor, korlátlanul ismételhető ugyanazon hónapban
  is — nincs havi limit vagy "lehiggadási" várakozási idő.
- A szülői támogatás a start képernyőn megadott, fix havi összeg - nem
  inflálódik, és automatikusan megszűnik, amint a hallgatói állapot véget
  ér (`monthsUntilGraduation` eléri a 0-t); nincs mód rá, hogy a
  tanulmányok után is kérjünk/kapjunk tőle, vagy hogy menet közben
  manuálisan lemondjunk róla korábban.
- A "barát felajánl közös céget" esemény nem modellez valódi
  tulajdonrész-megosztást (a `CompanyState`-nek nincs ownership-mezője)
  - a hatás helyette egy egyszerű, de valós közelítés: a cég induló
    tőkéjének csak a felét kapod meg készpénzben, a többi "a barátodé".
- A "kedvezményes lakás, ha az eladó X évig bennlakhat" esemény a
  tartózkodási idő LEJÁRTÁT nem követi évek szerint (nincs ilyen mező a
  Property típuson) - a vásárlás ténylegesen egy azonnal, mérsékelt
  bérleti díjjal kiadott lakás, nem egy ideiglenesen nem bérbeadható.
- Az egyes események havi esélye/pénzügyi nagyságrendje (pl. hány %
  eséllyel kérnek kölcsönt, mekkora egy nagy megrendelés bónusza) egyelőre
  ASSUMPTION-becslés, nem kalibrált a többi mechanikához képest - ez a
  finomhangolás tárgya a tesztjátékok alapján.
- A "Következő hónap" időugrás mostantól mindig pontosan 1 hónap -
  nincs többhavi/éves gyorsítás, mert az eseményrendszer minden
  hónapban megállhat egy döntési helyzetnél.
