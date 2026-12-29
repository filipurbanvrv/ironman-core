# Ironman core a paže

Tréninková aplikace se dvěma programy, mezi kterými se přepíná nahoře na úvodní stránce:

- **Core a paže** – doplňkový trénink core a paží (ramenní pletenec) pro přípravu na Ironman, se zaměřením na přenos do plavání (kraul).
- **Síla pro ženy** – posilovna se všemi stroji, nebo doma s činkami 1–3 kg, gumami a posilovacím kolečkem. Přímý odkaz: přidej za adresu `#sila`.

**Aplikace:** po zapnutí GitHub Pages běží na `https://<uživatel>.github.io/<repozitář>/` (otevři v Chrome na Androidu).


## Uspořádání a data

- Jedna nabídka pro oba programy: Trénink, Plán, Cviky, Pokrok, Nastavení. Program se přepíná nahoře a záložka zůstane otevřená.
- Hlas, zvuk a data jsou společné, plán a vybavení má každý program vlastní. Změny v nastavení se ukládají hned.
- Ukládání řeší `docs/sync.js`: na webu prohlížeč (`localStorage`, klíče `imc_*`), v artefaktu Claude navíc soukromá databáze uživatele. Nastavení: platí novější verze. Tréninky: sjednocení, maže je jen obnova zálohy. Klíče při aktualizacích neměnit.

## Program Síla pro ženy
- 86 cviků s 3D videem, nastavením stroje a technikou. Před každým tréninkem se volí Posilovna / Doma, plán je společný.
- Trasa: cviky jsou seřazené po zónách (kardio → stojany → stroje → kladky → činky → podložka). Krok „Přesun“ řekne, kam jít a jak stroj nastavit, a jeho čas se počítá do délky.
- Obsazený stroj: náhrada se stejným účinkem (přednostně ve stejné zóně), odložení na později, nebo trvalé vyřazení stroje, který v posilovně není. Volba „Je tu plno“ zkrátí přecházení.
- Doporučené závaží: první odhad podle úrovně a tělesné hmotnosti (bez údaje 65 kg), u osy a kotoučů i rozpis na strany. Po každé sérii lehká / akorát / těžká; nejdřív přibývají opakování, pak váha. Odhady jsou orientační, stroje se liší.
- iPhone: zvuk hraje i v tichém režimu (jde vypnout, pak nezastaví hudbu z jiných aplikací); hlas vždy z nahrávek.
- Nabídka během tréninku: sjeď pod ovládání nebo klepni na ☰ (obsazený stroj, výběr jiného zbývajícího cviku, hlas a zvuky).
- Hlas (společný pro oba programy): hluboký klidný mužský (výchozí), jemný ženský, nebo hlas telefonu. Syntetické hlasy z modelu Supertonic 3 (OpenRAIL-M), `scripts/tts/build_voices.py`.
- Bloky po 6 týdnech, šestý lehčí; plán se posouvá odcvičenými tréninky, ne kalendářem. 2–5 dnů v týdnu, 15–75 min.
- Cíl, zaměření, omezení (koleno, bedra, rameno, pánevní dno), bolest = 7 dní bez rizikových cviků.
- Rozdělaný trénink přežije zavření aplikace (4 hodiny). Data programu jsou v `imc_gym_*` a jsou součástí společné zálohy.

## Program Core a paže
- Volba délky tréninku 15–60 min; struktura zahřátí 20 % / aktivace 10 % / hlavní blok 55 % / zklidnění 15 %.
- Periodizovaný plán do závodu: Base → Build → Peak → Taper → Regenerace, odlehčovací týden každý 4. týden, testy každé 4 týdny.
- Přehrávač: animace nebo vlastní video cviku, odpočet cviku i celého tréninku, posuvník celého tréninku (jako u hudby), české hlasové pokyny včetně popisu a techniky nového cviku, pípání 3-2-1, pauza / dál / znovu / +15 s.
- Plnohodnotný trénink pro jakékoli vybavení (i jen podložka).
- Složení hlavního bloku: ~60 % plavání (tah, tlak, plavecký core), ~30 % stabilita trupu pro kolo a běh, nejvýš 1 cvik s nohama (jen Base a Build, jako stabilizace pánve). Zklidnění vždy s protažením flexorů kyčle.
- Přepínač „Dnes po náročném kole nebo běhu“: bez zátěže nohou a doskoků, o stupeň lehčí, víc protažení kyčlí a beder.
- Hlas: nahrávky všech pokynů v balíčcích `docs/voice/p_*.mp3`, stejné hlasy jako v programu Síla pro ženy (`scripts/tts/build_voices.py`, potom `scripts/tts/pack.py`). Hlas telefonu jde zvolit v nastavení.
- Hudba generovaná v prohlížeči (bez souborů a licencí), tempo podle fáze, ztlumení při pokynech, vypínač v přehrávači.
- Ukázky z YouTube: ke každému cviku lze vložit odkaz, uloží se v zařízení; seznam lze sdílet s kolegy (Nastavení → Videa z YouTube).
- 3D video ke každému z 69 cviků (`docs/videos/`) se zvýrazněnými svaly, přepínač na kreslené schéma. Postava: MakeHuman (CC0), render: Blender, postup v `scripts/render3d/`.
- Výchozí ukázky z YouTube v `docs/youtube.json`; zadání pro jejich doplnění je v `ZADANI-YOUTUBE.md`.
- Pokrok: minuty po týdnech, výsledky testů, historie, export CSV. Trénink jde přesunout nebo vynechat, zmeškaný test se přenese.
- Offline režim a instalace na plochu (PWA) na GitHub Pages.
- Jednoručky 0,5–4 kg po půl kile: appka navrhne váhu ke každému cviku s činkami, v přehrávači ji jde změnit (− / +) a ohodnotit (lehké / akorát / těžké). Nejdřív přibývají opakování, pak váha; při „těžké“ nebo bolesti se ubere, v odlehčení a ladění se nepřidává.
- Úvodní obrazovka při prvním spuštění: závod (nebo plán na 24 týdnů bez termínu), úroveň, počet tréninků, vybavení a omezení.
- Výměna cviku během tréninku (⇄) za podobný, i v dalších kolech.
- Bolest podle místa (rameno, bedra, loket): na 7 dní vynechá jen rizikové cviky a odloží testy.
- Vlastní tréninkové dny (2–4 v týdnu); změna platí ode dneška, minulost zůstane.
- Historie rozlišuje hotové a vynechané cviky; trénink pod 50 % se do plánu nezapočítá.
- Připomenutí zálohy po každých 10 trénincích.
- Rotace cviků podle posledních 4 tréninků.
- Záloha a obnova všech dat (Nastavení → Data a zálohy).
- Hodnocení po tréninku (RPE, bolest) – další trénink se podle něj zlehčí nebo ztíží.
- Knihovna 69 cviků s animací, technikou, chybami a variantami.
- Filtr podle vybavení a omezení (např. citlivé rameno).

## Struktura
| Cesta | Obsah |
|---|---|
| `docs/` | Hotová webová aplikace (servíruje GitHub Pages) |
| `src/data/exercises.json` | Knihovna cviků |
| `src/data/gym.json` | Cviky programu Síla pro ženy |
| `src/engine/gym.ts` | Trasa, závaží, progrese a náhrady programu Síla pro ženy |
| `docs/gym.js` | Obrazovky programu Síla pro ženy |
| `scripts/gym-test.ts` | Kontrola generátoru (`npx tsx scripts/gym-test.ts`) |
| `src/engine/generator.ts` | Generátor tréninku |
| `src/engine/loads.ts` | Váhy činek a jejich progrese |
| `src/engine/planner.ts` | Periodizace plánu |
| `scripts/sample-plan.ts` | Vygeneruje ukázkový plán do `out/` |
| `out/` | Ukázkový plán (JSON, Markdown) |

## Zapnutí GitHub Pages
Settings → Pages → Source: *Deploy from a branch* → Branch `main`, složka `/docs` → Save.

## Vývoj
```bash
npm install
npx tsx scripts/sample-plan.ts                       # ukázkový plán do out/
npx tsx scripts/equip-test.ts                        # kontrola tréninků pro všechna vybavení
npx tsx scripts/load-test.ts                         # kontrola progrese činek a rotace
npx tsx scripts/swap-test.ts                         # kontrola výměny cviků
npx esbuild src/engine/index.ts --bundle --format=iife --global-name=Engine --outfile=docs/engine.js
cp src/data/exercises.json src/data/gym.json docs/
```

## Upozornění
Před zahájením tréninku se poraď s lékařem. Při bolesti cvik ukonči. Technika má přednost před zátěží.

## Plánováno
Přenos na Chromecast (Cast Web Sender + vlastní receiver).
