# Ironman core a paže

Doplňkový trénink core a paží (ramenní pletenec) pro přípravu na Ironman, se zaměřením na přenos do plavání (kraul).

**Aplikace:** po zapnutí GitHub Pages běží na `https://<uživatel>.github.io/<repozitář>/` (otevři v Chrome na Androidu).

## Co umí
- Volba délky tréninku 15–60 min; struktura zahřátí 20 % / aktivace 10 % / hlavní blok 55 % / zklidnění 15 %.
- Periodizovaný plán do závodu: Base → Build → Peak → Taper → Regenerace, odlehčovací týden každý 4. týden, testy každé 4 týdny.
- Přehrávač: animace cviku, odpočet cviku i celého tréninku, české hlasové pokyny, pípání 3-2-1, pauza / dál / znovu / +15 s.
- Hodnocení po tréninku (RPE, bolest) – další trénink se podle něj zlehčí nebo ztíží.
- Knihovna 64 cviků s animací, technikou, chybami a variantami.
- Filtr podle vybavení a omezení (např. citlivé rameno).

## Struktura
| Cesta | Obsah |
|---|---|
| `docs/` | Hotová webová aplikace (servíruje GitHub Pages) |
| `src/data/exercises.json` | Knihovna cviků |
| `src/engine/generator.ts` | Generátor tréninku |
| `src/engine/planner.ts` | Periodizace plánu |
| `scripts/sample-plan.ts` | Vygeneruje ukázkový plán do `out/` |
| `out/` | Ukázkový plán (JSON, Markdown) |

## Zapnutí GitHub Pages
Settings → Pages → Source: *Deploy from a branch* → Branch `main`, složka `/docs` → Save.

## Vývoj
```bash
npm install
npx tsx scripts/sample-plan.ts                       # ukázkový plán do out/
npx esbuild src/engine/index.ts --bundle --format=iife --global-name=Engine --outfile=docs/engine.js
cp src/data/exercises.json docs/
```

## Upozornění
Před zahájením tréninku se poraď s lékařem. Při bolesti cvik ukonči. Technika má přednost před zátěží.

## Plánováno
Hudba podle fáze, přenos na Chromecast (Cast Web Sender + vlastní receiver), PWA offline režim, IndexedDB, export CSV, grafy testů.
