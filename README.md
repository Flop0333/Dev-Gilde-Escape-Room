# Controlekamer 1977

Nederlandstalige web-escape-room voor de lancering van de Developers Gilde-kennisbank. Ploegen herstellen zes panelen in een brandende controlekamer en zoeken daarvoor kennis in SharePoint, bij elkaar en in de ruimte.

## Starten

Nodig: Node.js 22 of nieuwer.

```bash
npm install
npm run dev        # lokaal ontwikkelen
npm run build      # typecontrole en productiebuild in dist/
npm run preview    # productiebuild bekijken
npm test           # unittests van validatie en spelmechaniek
npm run e2e        # browsertests op de productiebuild (eerst npm run build)
npm run check      # build en alle tests achter elkaar
```

De browsertests gebruiken Playwright. Ontbreekt de browser, voer dan eenmalig `npx playwright install chromium` uit.

`dist/` is volledig statisch en werkt op elke webhost, ook in een submap. `npm run build:los` maakt daarnaast één los HTML-bestand voor een prototype-link.

## Kennisbank instellen

Vul de twee adressen in `public/workshop-config.js` in, of na het bouwen in `dist/workshop-config.js`. Opnieuw bouwen is dan niet nodig.

| Instelling | Gebruikt voor |
|---|---|
| `kennisbankUrl` | Knop *Open de kennisbank* |
| `bijdrageUrl` | Knop *Voeg jullie tip toe* op het eindscherm |

Alleen adressen met `https://` worden geaccepteerd. Zonder adres blijft het spel speelbaar en legt de knop uit dat de link ontbreekt. Open de app met `#spelleider` achter het adres om te zien wat nog mist en om de links te testen. Doe dat met een deelnemersaccount.

## Workshopmateriaal

- [docs/spelleider.md](docs/spelleider.md): voorbereiding, antwoordkaart, reset en oefenronde. Bevat spoilers.
- [docs/printvellen.pdf](docs/printvellen.pdf): dienstbriefje, plantenbakbriefje en laptoplabel. De bron is `docs/printvellen.html`; vernieuw de pdf met `npm run printvellen`.
- [docs/sharepoint-items.md](docs/sharepoint-items.md): de zes kennisbankitems.

## Opbouw

| Map | Inhoud |
|---|---|
| `src/spel/` | Panelen, validatie, sessies en opslag, zonder React |
| `src/puzzels/` | Dialoog en de zes puzzels |
| `src/Kamer.tsx`, `src/Effecten.tsx` | Controlekamer met statusbordjes, vuur en rook |
| `tools/scene/` | Blenderscripts die de twee kamerbeelden renderen |
| `tests/` | Unittests en browsertests |

Voortgang staat per sessiecode in `localStorage`; elk tabblad onthoudt zijn eigen sessie. Er is geen server en er worden geen persoonsgegevens gevraagd.

**Beperking:** de antwoorden worden in de browser gecontroleerd. Dat past bij een workshop met normaal gebruik van de interface, maar beschermt niet tegen het lezen van de broncode.

### Kamerbeelden opnieuw renderen

```bash
pip install bpy pillow
python tools/scene/textures.py /tmp/tex
python tools/scene/room.py /tmp/tex /tmp/crisis.png crisis 2200 72
python tools/scene/room.py /tmp/tex /tmp/kalm.png calm 2200 72
```

Sla de resultaten als WebP op in `src/assets/`. Verplaats je panelen in de scène, pas dan ook de maten in `src/Kamer.tsx` aan.

## Taken

Het project gebruikt [Beads](https://github.com/gastownhall/beads). `bd list` toont de taken, `bd ready` wat nu opgepakt kan worden. Zie [AGENTS.md](AGENTS.md).
