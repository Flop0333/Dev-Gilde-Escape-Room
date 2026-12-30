# Handleiding voor de spelleider

**Bevat alle antwoorden. Deel dit bestand niet met spelers.**

Ploegen herstellen zes panelen in vaste volgorde. Reken op 15 tot 18 minuten speeltijd per ploeg en daarna tijd voor de afsluitende tip. Die speelduur is een streefwaarde: meet hem in een oefenronde.

## Voorbereiding

Een week vooraf:

1. Publiceer de zes items uit [sharepoint-items.md](sharepoint-items.md) in de kennisbank.
2. Vul de twee adressen in `workshop-config.js` in (zie [README](../README.md#kennisbank-instellen)).
3. Open de app met `#spelleider` achter het adres. Beide regels moeten op *Ingesteld* staan. Open beide links met een **deelnemersaccount**, niet met een beheerdersaccount.
4. Zoek met dat account op de zoekwoorden van elk paneel en controleer dat het juiste item bovenaan of dichtbij staat.
5. Vraag Bart Bakker of hij tijdens de workshop vindbaar is, met zijn laptop bij zich.

Op de dag zelf:

1. Print [printvellen.pdf](printvellen.pdf).
2. Verdeel de dienstbriefjes **vóór de start**. Ploeg A krijgt het briefje voor ploeg B, ploeg B dat voor ploeg C, en de laatste ploeg dat voor ploeg A. Iedere ploeg kan dus meteen geholpen worden, ook als de andere ploeg zelf nog niet zo ver is. Bij één ploeg bewaart de spelleider het briefje.
3. Leg de aansluitkaart achter de plantenbak. Er is één kaart voor alle ploegen: spelers lezen hem en laten hem liggen.
4. Plak het label op de laptop van Bart.
5. Zet per ploeg één laptop klaar op het startscherm.

## Wat je vertelt

> Jullie zijn de nachtploeg van een kerncentrale in 1977. Hackers zitten in zes systemen. Herstel ze één voor één. De meeste kennis staat in de kennisbank, maar niet alles. Praat met elkaar en met andere ploegen. Een foute poging kost niets.

## Antwoordkaart

| Paneel | Antwoord | Waar vinden ze het | Richttijd |
|---|---|---|---|
| 01 SQL | OPEN + ACK, `COUNT(DISTINCT alarm_id)`; uitkomst 2 | Kennisbank en het dienstbriefje bij een andere ploeg | 3 min |
| 02 API | `LEGACY_V1` en `alarm_state` | Berichten op het paneel en de profieltabel in de kennisbank | 2 min |
| 03 Firewall | `POMP-2` → `CONSOLE-03`, poort `8443` | Kennisbank en de aansluitkaart achter de plantenbak | 3 min |
| 04 SonarCloud | Coverage on New Code + Boven de limiet | Rapport op het paneel en de kennisbank | 2 min |
| 05 Frontend | `#22` en `46` | Tijdlijn op het paneel en de kennisbank | 2 min |
| 06 Toggle, stap 1 | `emergency-display` en `Operators` | Kennisbank, op paneelnummer NOOD-06 | 2 min |
| 06 Toggle, stap 2 | `TURBINE-73` | Label op de laptop van Bart Bakker | 2 min |

Hoofdletters en spaties rond ingetypte antwoorden maken niet uit.

## Als een ploeg vastloopt

- **01, de teller staat op 2 maar wordt afgekeurd:** alleen OPEN met `COUNT(*)` geeft toevallig ook 2. Vraag: "Tel je nu alarmen of sensoren? En wie weet wanneer een alarm van het bord mag?"
- **02:** "Welke veldnamen begreep de console vroeger?"
- **03:** "Wat krijgt hier water zonder leiding? En wie stuurt de status, de pomp of de console?"
- **04:** "Welk geval is nog nooit uitgevoerd?"
- **05:** "Welk verzoek is het laatst verstuurd? Dat is iets anders dan het laatst ontvangen."
- **06:** "Op welk paneelnummer zoek je? Er staan er twee in de tabel."

## Afsluiting

Na paneel 06 stopt de klok en verschijnt *Controlekamer stabiel*. Iedere ploeg voegt één echte tip, tool of workflow toe aan de kennisbank: wanneer gebruik je het, wat levert het op, en een voorbeeld of link. Dit telt niet mee voor de eindtijd. Laat een paar ploegen hun tip hardop delen.

## Sessies en reset

- Iedere ploeg krijgt bij Start een eigen code van vier tekens, onderaan het scherm. Er worden geen namen gevraagd of bewaard.
- Voortgang en starttijd staan in de browser van die laptop. Verversen is veilig. Is het tabblad gesloten, open de app dan opnieuw en kies *Hervat sessie*.
- Voortgang gaat niet mee naar een andere laptop of browser. Een privévenster verliest alles bij sluiten.
- *Opnieuw beginnen* wist na bevestiging de huidige sessie. Doe dit op elke laptop na de oefenronde en tussen twee groepen.

## Oefenronde

Speel het spel één keer zelf met iemand die de antwoorden niet kent, op een laptop en netwerk zoals tijdens de workshop:

- [ ] Beide kennisbanklinks openen in een nieuw tabblad met een deelnemersaccount.
- [ ] Alle zes items zijn vindbaar met de zoekwoorden op de panelen.
- [ ] Paneel 01 wijst OPEN met `COUNT(*)` af, hoewel de uitkomst 2 is.
- [ ] De naam van Bart verschijnt pas na de juiste toggle en doelgroep.
- [ ] De drie papieren aanwijzingen liggen klaar en zijn leesbaar.
- [ ] De speelduur past in de planning.
- [ ] Alle laptops staan daarna weer op het startscherm.

## Goed om te weten

Het spel controleert antwoorden in de browser. Wie de broncode opent, kan ze vinden. De workshop gaat uit van normaal gebruik.
