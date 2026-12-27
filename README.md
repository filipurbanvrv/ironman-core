# Ironman core a paže

Doplňkový trénink core a paží (ramenní pletenec) pro přípravu na Ironman, se zaměřením na přenos do plavání (kraul).

**Aplikace:** po zapnutí GitHub Pages běží na `https://<uživatel>.github.io/<repozitář>/` (otevři v Chrome na Androidu).

## Co umí
- Volba délky tréninku 15–60 min; struktura zahřátí 20 % / aktivace 10 % / hlavní blok 55 % / zklidnění 15 %.
- Periodizovaný plán do závodu: Base → Build → Peak → Taper → Regenerace, odlehčovací týden každý 4. týden, testy každé 4 týdny.
- Přehrávač: animace nebo vlastní video cviku, odpočet cviku i celého tréninku, posuvník celého tréninku (jako u hudby), české hlasové pokyny včetně popisu a techniky nového cviku, pípání 3-2-1, pauza / dál / znovu / +15 s.
- Plnohodnotný trénink pro jakékoli vybavení (i jen podložka).
- Složení hlavního bloku: ~60 % plavání (tah, tlak, plavecký core), ~30 % stabilita trupu pro kolo a běh, nejvýš 1 cvik s nohama (jen Base a Build, jako stabilizace pánve). Zklidnění vždy s protažením flexorů kyčle.
- Přepínač „Dnes po náročném kole nebo běhu“: bez zátěže nohou a doskoků, o stupeň lehčí, víc protažení kyčlí a beder.
- Hlas: české nahrávky všech pokynů v `docs/voice/` (fungují i ve vestavěných prohlížečích, např. v aplikaci Claude); kde má zařízení český hlas, použije se automaticky ten. Nahrávky jsou namluvené neuronovým hlasem Piper `cs_CZ-jirka-medium` (dataset CC0) a generují se skriptem `scripts/tts/build.py <model.onnx> [id cviku …]` (`pip install piper-tts`, model z vydání `tts-models` projektu k2-fsa/sherpa-onnx).
- Hudba generovaná v prohlížeči (bez souborů a licencí), tempo podle fáze, ztlumení při pokynech, vypínač v přehrávači.
- Ukázky z YouTube: ke každému cviku lze vložit odkaz, uloží se v zařízení; seznam lze sdílet s kolegy (Nastavení → Videa cviků).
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
- Záloha a obnova všech dat (Nastavení → Záloha dat).
- Hodnocení po tréninku (RPE, bolest) – další trénink se podle něj zlehčí nebo ztíží.
- Knihovna 69 cviků s animací, technikou, chybami a variantami.
- Filtr podle vybavení a omezení (např. citlivé rameno).

## Struktura
| Cesta | Obsah |
|---|---|
| `docs/` | Hotová webová aplikace (servíruje GitHub Pages) |
| `src/data/exercises.json` | Knihovna cviků |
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
cp src/data/exercises.json docs/
```

## Upozornění
Před zahájením tréninku se poraď s lékařem. Při bolesti cvik ukonči. Technika má přednost před zátěží.

## Plánováno
Přenos na Chromecast (Cast Web Sender + vlastní receiver).
