# Zadání pro Claude Code: ukázky cviků z YouTube

Otevři tento repozitář v Claude Code s přístupem na web a vlož:

> Najdi pro každý cvik z tabulky níže jedno skutečné video na YouTube a zapiš ho do `docs/youtube.json` i `web/youtube.json` (oba soubory musí být stejné).
>
> Pravidla:
> 1. Video ukazuje živého cvičence, celé tělo v záběru, správnou techniku podle sloupce Technika. Ideálně 10–90 s, případně delší s časem začátku (`?t=12`).
> 2. Přednost mají ověřené kanály: fyzioterapeuti, trenéři plavání, fitness organizace. Žádné reklamy ani kompilace.
> 3. Každý odkaz ověř přes `https://www.youtube.com/oembed?url=<odkaz>&format=json`. Odpověď 200 znamená, že video existuje a jde vložit do aplikace. Jiné odkazy nepoužívej a nikdy si id videa nevymýšlej.
> 4. Porovnej název videa s cvikem. Když si nejsi jistý, cvik vynech a uveď ho na konci v seznamu.
> 5. Formát: `"videos": { "plank": "https://www.youtube.com/watch?v=XXXXXXXXXXX" }`, klíč je id cviku.
> 6. Na konci spusť `node --check docs/app.js`, zkontroluj platnost JSON, udělej commit a push do `main`.

Aplikace si seznam načte sama. V přehrávači se u cviku objeví tlačítko **▶ YouTube**, v detailu cviku přehrávač. Vlastní odkazy uživatele mají přednost.

| id | Česky | Anglicky | Technika |
|---|---|---|---|
| `arm_circles` | Kroužení pažemi | Arm circles | Začni malými kruhy a postupně je zvětšuj; Polovinu času dopředu, polovinu dozadu; Ramena drž dál od uší |
| `windmills` | Mlýnky | Windmills | Široký stoj, kolena lehce pokrčená; Rotuj z hrudníku, paže v jedné linii; Pohled sleduje horní ruku |
| `tspine_rot_kneel` | Hrudní rotace v kleku | Quadruped thoracic rotation | Ruka za hlavou, loket vede rotaci ke stropu; Pánev zůstává nad koleny; Výdech při otočení |
| `cat_cow` | Kočka–kráva | Cat-cow | Pohyb jde obratel po obratli; Nádech do prohnutí, výdech do kulacení; Lokty propnuté, ruce pod rameny |
| `worlds_greatest` | Výpad s rotací (world's greatest stretch) | World's greatest stretch | Hluboký výpad, zadní koleno propnuté; Loket k nártu, pak rotace paže ke stropu; Pánev nízko a stabilně |
| `jumping_jacks` | Skákací panák | Jumping jacks | Měkké došlapy na přední část chodidla; Paže až nad hlavu; Rovnoměrný rytmus |
| `inchworm` | Housenka | Inchworm | Rukama dojdi do vzporu, tělo v jedné linii; Pánev nepadá, břicho zpevněné; Nohama dojdi k rukám s co nejrovnějšími koleny |
| `swim_arm_swings` | Kraulové švihy v předklonu | Bent-over freestyle arm swings | Předklon s rovnými zády, trup skoro vodorovně; Střídavé kraulové kruhy pažemi; Pohyb vede loket, ruka je volná |
| `band_dislocates` | Přetáčení gumy přes hlavu | Band pass-through | Široký úchop, paže propnuté; Pomalu přes hlavu dozadu a zpět; Žebra dole, neprohýbej se v bedrech |
| `band_pull_apart` | Roztahování gumy | Band pull-apart | Paže ve výšce ramen, lokty skoro propnuté; Lopatky k sobě a dolů; Pomalý návrat 2–3 s |
| `ytwl_prone` | Y-T-W-L vleže | Prone Y-T-W-L | Čelo na podložce, palce nahoru; Každé písmeno výdrž 2–3 s nahoře; Zvedá se jen paže, ne trup |
| `scap_pushup` | Lopatkové kliky | Scapular push-up | Lokty celou dobu propnuté; Lopatky k sobě, pak naplno od sebe; Tělo ve vzporu jako prkno |
| `band_er` | Vnější rotace s gumou | Band external rotation | Loket u boku, pod ním srolovaný ručník; Předloktí jde ven, loket se nehýbe; Pomalý návrat 3 s |
| `band_ir` | Vnitřní rotace s gumou | Band internal rotation | Loket u boku, ručník mezi loktem a tělem; Předloktí k břichu, loket na místě; Pomalý návrat |
| `wall_slides` | Klouzání po zdi | Wall slides | Záda, hlava a předloktí u zdi; Posouvej předloktí nahoru do Y; Žebra dole, bedra nepřehýbej |
| `sidelying_er` | Vnější rotace vleže na boku | Side-lying external rotation | Loket na boku, pod ním ručník; Předloktí nahoru, 2 s výdrž; Trup nerotuje |
| `breathing_9090` | Dýchání 90/90 | 90-90 breathing | Vleže, chodidla na zdi, kolena i kyčle v 90°; Nádech nosem do boků a zad, žebra dole; Dlouhý výdech ústy, břicho jemně zpevněné |
| `band_face_pull` | Face pull s gumou | Band face pull | Guma ve výšce očí, tah k obličeji; Lokty vysoko, na konci vnější rotace; Výdrž 1 s, pomalý návrat |
| `plank` | Plank na předloktích | Forearm plank | Lokty pod rameny, tělo v linii; Hýždě a břicho zpevněné, pánev mírně podsazená; Klidné dýchání |
| `knee_plank` | Plank na kolenou | Knee plank | Lokty pod rameny, kolena za linií boků; Linie hlava–záda–kolena; Pánev podsazená |
| `dead_bug` | Dead bug | Dead bug | Bedra celou dobu přitisknutá k podložce; Protilehlou ruku a nohu pomalu k zemi; Výdech při natažení |
| `band_dead_bug` | Dead bug s gumou | Banded dead bug | Guma ukotvená za hlavou, propnuté paže ji táhnou nad hrudník; Střídavě pokládej nohy, bedra na zemi; Výdech při pohybu nohy |
| `hollow_hold` | Výdrž v hollow body | Hollow body hold | Bedra vtlačená do podložky; Paže za hlavou, nohy jen tak nízko, aby bedra držela; Lopatky nad zemí, brada k hrudi |
| `hollow_rock` | Houpání v hollow | Hollow rock | Tvar hollow držíš beze změny; Houpání z hrudníku na kříž; Malý, plynulý rozsah |
| `long_lever_plank` | Plank s lokty před hlavou | Long-lever plank | Lokty o 10–20 cm před rameny; Hýždě zpevněné, pánev podsazená; Ramena tlač od podložky |
| `body_saw` | Pila na ručníku | Body saw | Předloktí na zemi, špičky na ručníku na hladké podlaze; Posouvej tělo vpřed a vzad z ramen; Trup nesmí propadnout |
| `ab_rollout_ball` | Rollout na švýcarském míči | Stability ball rollout | Klek, předloktí na míči; Kutálej míč vpřed, trup zůstává rovný; Vrať se tahem z ramen, ne z boků |
| `pallof_press` | Pallofův tlak | Pallof press | Guma z boku ve výšce hrudníku; Tlač ruce rovně vpřed, trup se nesmí otočit; Výdrž 2 s v natažení |
| `side_plank` | Boční plank | Side plank | Loket pod ramenem, tělo v linii; Boky nahoře, nepadají dozadu; Horní ruka v bok nebo ke stropu |
| `side_plank_rotation` | Boční plank s rotací | Side plank thread-through | Z bočního planku provlékni horní ruku pod tělem; Boky drží výšku; Rotace z hrudníku, pak zpět ke stropu |
| `bird_dog` | Bird dog | Bird dog | Ruce pod rameny, kolena pod kyčlemi; Protilehlá paže a noha do natažení, 2 s výdrž; Pánev se nepřeklápí (představ si láhev na zádech) |
| `russian_twist` | Ruský twist | Russian twist | Sed, trup v záklonu ~45°, záda rovná; Rotace z hrudníku, ruce sledují pohled; Nohy na zemi, dokud udržíš rovná záda |
| `plank_shoulder_taps` | Plank s dotyky ramen | Plank shoulder taps | Vysoký vzpor, nohy na šířku boků; Střídavě se dotkni opačného ramene; Pánev se nehoupe |
| `band_woodchop` | Sekání dřeva s gumou | Band woodchop | Guma vysoko z boku, tah šikmo dolů k opačnému boku; Rotace z boků a hrudníku, paže skoro propnuté; Pomalý návrat 2 s |
| `bear_plank_taps` | Medvědí vzpor s dotyky | Bear plank shoulder taps | Kolena 3 cm nad zemí, pod kyčlemi; Střídavě se dotkni opačného ramene; Záda rovná jako stůl |
| `superman` | Superman | Superman | Paže i nohy natažené, mírně nad zemí; Pohled do podložky, krk v prodloužení; Výdrž 2–3 s, pak uvolni |
| `prone_flutter` | Plavecký flutter vleže | Prone swimmer flutter | Vleže, paže i nohy lehce nad zemí; Rychlé malé kopy z kyčlí, kolena skoro propnutá; Paže střídavě v malém rozsahu, krk neutrálně |
| `glute_bridge` | Hýžďový most | Glute bridge | Chodidla na šířku boků, paty blízko; Tlač přes paty, boky do linie; Žebra dole, neprohýbej bedra |
| `single_leg_bridge` | Most na jedné noze | Single-leg glute bridge | Druhá noha natažená nebo koleno k hrudi; Pánev zůstává vodorovně; Výdrž 1 s nahoře |
| `back_extension_prone` | Extenze trupu vleže | Prone back extension | Ruce u spánků nebo podél těla; Zvedni hrudník jen o pár cm, pohled do země; Pomalý návrat |
| `prone_swimmer_arms` | Plavec vleže (paže) | Prone swimmers | Vleže, paže v Y, palce nahoru, mírně nad zemí; Oblouk pažemi k bokům a zpět; Lopatky dolů, hrudník mírně nad zemí |
| `band_pull_through` | Přetah gumy mezi nohama | Band pull-through | Guma nízko za tebou, drž ji mezi nohama; Předklon z kyčlí, záda rovná; Vzpřim se stiskem hýždí |
| `band_straight_arm_pulldown` | Stahování propnutých paží s gumou | Band straight-arm pulldown | Guma ukotvená vysoko, mírný předklon; Paže skoro propnuté, tah dolů k bokům; Lopatky dolů, pomalý návrat 3 s |
| `band_freestyle_pull` | Simulace kraulového záběru s gumou | Band freestyle pull (catch–pull–push) | Předklon ~45°, guma ukotvená před tebou ve výšce hlavy; Catch: loket zůstává výš než ruka, předloktí svisle; Pull–push: tah pod tělem až k boku, propnutí lokte |
| `triceps_kickback` | Tricepsové extenze v předklonu | Triceps kickback | Předklon, nadloktí u těla rovnoběžně se zemí; Propni loket dozadu, výdrž 1 s; Nadloktí se nehýbe |
| `reverse_fly` | Zpětné rozpažování v předklonu | Bent-over reverse fly | Předklon s rovnými zády; Rozpaž do stran, lokty lehce pokrčené; Lopatky k sobě, pomalý návrat |
| `pushup` | Klik | Push-up | Ruce o kousek šíř než ramena; Lokty asi 45° od těla; Tělo v linii, hrudník k zemi |
| `knee_pushup` | Klik na kolenou | Knee push-up | Linie hlava–záda–kolena; Lokty asi 45°; Hrudník až k zemi |
| `pushup_plus` | Klik s protrakcí | Push-up plus | Klasický klik; Nahoře ještě zatlač lopatky od sebe; Pomalé tempo |
| `pike_pushup` | Klik s pánví nahoře | Pike push-up | Pánev vysoko, tělo ve tvaru V; Hlava jde před ruce, ne mezi ně; Lokty dozadu, ne do stran |
| `close_grip_pushup` | Úzký klik | Close-grip push-up | Ruce na šířku ramen; Lokty podél těla; Tělo v linii |
| `band_bent_row` | Přítahy gumy v předklonu | Band bent-over row | Stůj na gumě, předklon s rovnými zády; Táhni lokty k bokům; Lopatky k sobě, pomalý návrat |
| `band_lat_pulldown` | Stahování gumy v kleku | Kneeling band lat pulldown | Guma ukotvená vysoko, klek; Nejdřív lopatky dolů, pak lokty k bokům; Trup vzpřímený |
| `australian_row` | Australský shyb | Inverted row | Tělo v linii, paty na zemi; Hrudník k úchopu; Lopatky k sobě |
| `pullup` | Shyb nadhmatem | Pull-up | Začni lopatkami dolů; Brada nad hrazdu; Pomalé spuštění |
| `door_row` | Přítahy ve futrech dveří | Door frame row | Chyť zárubeň oběma rukama, špičky u prahu; Zakloň se s rovným tělem, paže propnuté; Přitáhni hrudník k zárubni, lokty k bokům |
| `prone_lat_pulldown` | Stahování loktů vleže | Prone lat pulldown | Vleže na břiše, paže natažené vpřed, palce nahoru; Zvedni paže a stáhni lokty k žebrům jako při stahování; Lopatky dolů a k sobě, výdrž 2 s |
| `lat_stretch` | Protažení latissimu v kleku | Kneeling lat stretch | Z dětské pozice natáhni paže šikmo do strany; Pánev tlač opačným směrem; Dýchej do boku |
| `doorway_pec` | Protažení prsních svalů ve dveřích | Doorway pec stretch | Předloktí na zárubni, loket v úrovni ramene; Krok vpřed, hrudník projde dveřmi; Ramena dolů, bez bolesti |
| `cross_body` | Přitažení paže přes tělo | Cross-body shoulder stretch | Paže přes hrudník, druhá ruka tlačí nad loktem; Rameno drž dole; Hrudník nerotuje |
| `triceps_stretch` | Protažení tricepsu | Overhead triceps stretch | Ruka za hlavou mezi lopatky; Druhá ruka tlačí loket; Žebra dole |
| `childs_pose` | Dětská pozice | Child's pose | Sed na patách, paže natažené vpřed; Čelo na podložce; Pomalý dech do zad |
| `thread_needle` | Provlékání jehly | Thread the needle | Z kleku provlékni paži pod tělem; Rameno a spánek na podložku; Pánev nad koleny |
| `hip_flexor_stretch` | Protažení flexorů kyčle v kleku | Half-kneeling hip flexor stretch | Klek na jednom koleni, pánev podsazená; Stiskni hýždi zadní nohy; Posuň pánev mírně vpřed |
| `figure4` | Protažení hýždí vleže (čtyřka) | Figure-4 stretch | Vleže, kotník na protějším koleni; Přitáhni stehno k hrudi; Hlava a ramena v klidu |
| `sphinx` | Sfinga | Sphinx stretch | Vleže na předloktích, lokty pod rameny; Hýždě uvolněné; Ramena dál od uší |
