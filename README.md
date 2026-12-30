# Controlekamer 1977

Nederlandstalige web-escape-room voor de lancering van de Developers Gilde-kennisbank. Ploegen klokken in, lezen een telex, zien hoe Rode Ruis de kamer overneemt en staan dan in een ronde 3D-controlekamer die na elk paneel van sfeer verandert, herstellen de zes panelen om hen heen en zoeken daarvoor kennis in SharePoint, bij elkaar en in de ruimte.

## Starten

Nodig: Node.js 22 of nieuwer.

```bash
npm install
npm run dev        # lokaal ontwikkelen
npm run build      # typecontrole en productiebuild in dist/
npm run preview    # productiebuild bekijken
npm test           # unittests van validatie en spelmechaniek
npm run e2e        # browsertests op de productiebuild (eerst npm run build:los)
npm run check      # build en alle tests achter elkaar
```

De browsertests gebruiken Playwright. Ontbreekt de browser, voer dan eenmalig `npx playwright install chromium` uit.

`dist/` is volledig statisch en werkt op elke webhost, ook in een submap. `npm run build:los` maakt daarnaast één los HTML-bestand voor een prototype-link.

## Online

Elke wijziging op `main` wordt automatisch gebouwd, getest en op GitHub Pages gezet: <https://flop0333.github.io/Dev-Gilde-Escape-Room/>. Dat is de versie zonder dev mode. Eenmalig nodig: kies in de repository bij *Settings > Pages* als bron *GitHub Actions*. De handleiding met antwoorden staat niet op de site.

## Ontwikkelmodus

Bij `npm run dev` en in de prototype-link zit onder de prikklok een onderhoudssleutel: *Dev mode*. Ook dan zie je de introductie, standaard als ploeg 01, maar met *Intro overslaan* sta je meteen in de kamer. Alleen in die modus heeft elke puzzel de knop *Vul juiste oplossing in*. Die vult de velden; testen doe je zelf. *Wachttijd overslaan* geeft de hintknop direct vrij en heft de 20 seconden na een foute poging op. `npm run build` levert een versie zonder dev mode. Gebruik die voor de workshop. De sfeer per hersteld paneel staat in `src/kamer3d/sfeer.ts`, de ploegen in `src/spel/ploegen.ts` en de introductie in `src/telex.ts`.

## Bijdragelink instellen

Vul `bijdrageUrl` in `public/workshop-config.js` in, of na het bouwen in `dist/workshop-config.js`. Opnieuw bouwen is dan niet nodig. Dit is het adres achter *Voeg jullie tip toe* op het eindscherm. Tijdens het spel wordt de kennisbank bewust niet genoemd of gelinkt.

Alleen adressen met `https://` worden geaccepteerd. Zonder adres blijft het spel speelbaar en legt de knop uit dat de link ontbreekt. Open de app met `#spelleider` achter het adres om dit te controleren, en test de link met een deelnemersaccount.

## Workshopmateriaal

- [docs/spelleider.md](docs/spelleider.md): voorbereiding, antwoordkaart, reset en oefenronde. Bevat spoilers.
- [docs/printvellen.pdf](docs/printvellen.pdf): dienstbriefje, plantenbakbriefje en laptoplabel. De bron is `docs/printvellen.html`; vernieuw de pdf met `npm run printvellen`.
- [docs/sharepoint-items.md](docs/sharepoint-items.md): de zes kennisbankitems.

## Opbouw

| Map | Inhoud |
|---|---|
| `src/spel/` | Panelen, validatie, sessies en opslag, zonder React |
| `src/puzzels/` | Het bedieningsvlak van een console en de zes puzzels |
| `src/kamer3d/` | De kamer in three.js: laden, belichting, vuur, rondkijken en inzoomen |
| `tools/scene/` | Blenderscript dat de kamer bouwt en het licht berekent |
| `tests/` | Unittests en browsertests |

Voortgang staat per sessiecode in `localStorage`; elk tabblad onthoudt zijn eigen sessie. Er is geen server en er worden geen persoonsgegevens gevraagd.

**Beperking:** de antwoorden worden in de browser gecontroleerd. Dat past bij een workshop met normaal gebruik van de interface, maar beschermt niet tegen het lezen van de broncode.

### De kamer aanpassen

De kamer wordt met Blender gebouwd. Licht van tl-buizen, zwaailichten en vuur is vooraf berekend in aparte kanalen, zodat het spel ze per zone kan dimmen zonder zware lichtberekening op de laptop.

```bash
pip install bpy numpy pillow scipy
python tools/scene/textures.py /tmp/tex                # wijzerplaten en schema's
python tools/scene/hal.py /tmp/hal 1024 32             # kamer en licht, ongeveer twee minuten
```

Kopieer `kamer.pak` en `kamer.json` naar `src/assets/hal/` en sla `licht.png` en de texturen daar op als WebP. De bedieningsvlakken zijn gewone HTML van 1400 bij 660 pixels die met `CSS3DRenderer` vast op de consoles zitten. Tekst en indeling pas je dus aan in `src/puzzels/` en `src/stijl.css`, zonder Blender. Elk element met `data-k` (`tuimel`, `druk`, `hefboom`, `lamp`, `kader`, `ring`) krijgt op dezelfde plek een 3D-onderdeel uit `src/kamer3d/bediening.ts`; het HTML-element blijft de echte knop. De reactorhal staat in `src/kamer3d/reactor.ts`. Op een trage videokaart verlaagt het spel zelf de resolutie. De hintteksten en de wachttijd staan in `src/spel/hints.ts`.

## Taken

Het project gebruikt [Beads](https://github.com/gastownhall/beads). `bd list` toont de taken, `bd ready` wat nu opgepakt kan worden. Zie [AGENTS.md](AGENTS.md).
