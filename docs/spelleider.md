# Handleiding voor de spelleider

**Bevat alle antwoorden. Deel dit bestand niet met spelers.**

Ploegen herstellen zes panelen in vaste volgorde. Reken op 15 tot 18 minuten speeltijd per ploeg en daarna tijd voor de afsluitende tip. Die speelduur is een streefwaarde: meet hem in een oefenronde.

## Voorbereiding

Een week vooraf:

1. Publiceer de zes items uit [sharepoint-items.md](sharepoint-items.md) in de kennisbank.
2. Vul het adres om een tip bij te dragen in `workshop-config.js` in (zie [README](../README.md#bijdragelink-instellen)).
3. Open de app met `#spelleider` achter het adres. De regel moet op *Ingesteld* staan. Open de link met een **deelnemersaccount**, niet met een beheerdersaccount.
4. Zoek met dat account in de kennisbank op woorden uit elk paneel (zie de zoekwoorden per item) en controleer dat het juiste item bovenaan of dichtbij staat.
5. Vraag Bart Bakker of hij tijdens de workshop vindbaar is, met zijn laptop bij zich.

Op de dag zelf:

1. Print [printvellen.pdf](printvellen.pdf).
2. Verdeel de dienstbriefjes **vóór de start**. Ploeg A krijgt het briefje voor ploeg B, ploeg B dat voor ploeg C, en de laatste ploeg dat voor ploeg A. Iedere ploeg kan dus meteen geholpen worden, ook als de andere ploeg zelf nog niet zo ver is. Bij één ploeg bewaart de spelleider het briefje.
3. Leg de aansluitkaart achter de plantenbak. Er is één kaart voor alle ploegen: spelers lezen hem en laten hem liggen.
4. Plak het label op de laptop van Bart.
5. Zet per ploeg één laptop klaar op het startscherm, liefst met een muis.

## Wat je vertelt

> Jullie zijn de nachtploeg van een kerncentrale in 1977. Hackers zitten in zes systemen. Herstel ze één voor één. De panelen staan om jullie heen. Niet alles wat je nodig hebt staat op het scherm. Praat met elkaar en met andere ploegen. Een foute poging kost 20 seconden.

Het spel noemt de kennisbank bewust nergens tot het eindscherm. Ploegen mogen zelf bedenken dat de antwoorden daar staan. Zegt een ploeg na een paar minuten nog niets over de kennisbank, vraag dan: "Waar zou jullie gilde zoiets opschrijven?"

## Inklokken

Bij de start pakt elke ploeg een kaart uit het rek en klokt in. Er zijn tien ploegen: De Kernsplijters, Halfwaardetijd, Kritieke Massa, Kernel Paniek, De Koude Herstart, Team Tsjerenkov, De Regelstaven, Nul Becquerel, Stack Overstroom en De Geigertikkers. Laptops weten niet van elkaar welke kaart al weg is, dus spreek de verdeling af. Daarna typt een telex in ongeveer 20 seconden de introductie; die is niet over te slaan. Pas als het hele bericht er staat, schuift een luik open en komt de knop *Neem de dienst over* omhoog, tussen twee vonkende spoelen en met een gloeiend reactorkerntje achter glas. Daarna volgt een binnenkomst van ruim 9 seconden, waarin Rode Ruis alle zes consoles overneemt. De schermen raken daarbij besmet met Russische tekens; dat is sfeer en geen aanwijzing. De ploeg kan dan nog niets doen. De klok begint pas te lopen als de kamer weer licht is en de ploeg voor paneel 01 staat. Een ploeg die al bezig was, kan haar dienst hervatten via dezelfde kaart.

## Sfeer per paneel

| Hersteld | Kamer |
|---|---|
| 0 | Normaal |
| 1 | Stroomuitval: alleen paneel 02 is verlicht, met af en toe een vonkenboog |
| 2 | Overstroming: leidingen barsten en het water stijgt |
| 3 | Rood alarm |
| 4 | Brand |
| 5 | Overname: Russische tekens stromen over de muren |
| 6 | Weer normaal |

Het spel heeft geen geluid. De tekens op de muur zijn willekeurig en geen aanwijzing.

## De kamer

De speler staat midden in een ronde kamer. De panelen 01 tot en met 06 staan met de klok mee om je heen, dus draaien is genoeg. Opdracht, gegevens, knoppen, uitslag en hints van een puzzel staan allemaal op de console zelf. Statussen zet je om met tuimelschakelaars, keuzes maak je met drukknoppen en testen doe je met de grote schakelaar, die op elke console anders is.

Na een goede oplossing wordt Rode Ruis van het paneel gezogen, komt de console tot leven en slaat er een stempel op met de ploegnaam en de tijd. Dat duurt bijna 5 seconden. Op paneel 06 kijkt het beeld daarbij de hele kamer rond en duurt het ruim 8 seconden; de eindtijd staat dan al stil. Het stempel blijft op elk hersteld paneel staan. Daarna zoomt het beeld vanzelf uit en draait het naar het volgende paneel. Tot het beeld stilstaat reageert het spel niet op toetsen of klikken. Op paneel 06 verschijnt daarna het eindscherm. Na een foute poging is de testschakelaar 20 seconden geblokkeerd; de resterende tijd staat op de schakelaar en loopt door na verversen. Onvolledig invullen kost geen wachttijd.

- **Laptop:** sleep om rond te kijken of gebruik de pijltjes links en rechts. Klik op een paneel om in te zoomen, of druk op E. Met W, A, S en D loop je een paar passen. Esc zoomt weer uit.
- **Telefoon of tablet:** sleep om rond te kijken en tik op een paneel. Met de knop linksonder loop je. Een geopend paneel vult daar het scherm en is te scrollen.
- **Welk paneel is aan de beurt:** het paneel met het amberkleurige bord, de bewegende pijlen en het licht erop. Is het uit beeld, dan verschijnt aan de rand een knop die je ernaartoe draait.
- **Bewegingsgevoelig:** zet op de laptop *minder beweging* aan. Dan zijn er geen flitsen, trillingen of draaiende lampen. Kan een laptop geen 3D tonen, dan verschijnt vanzelf een lijst met de panelen.
- Kleuren van de borden: amber is beschikbaar, groen is opgelost, grijs is geblokkeerd.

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

## Hintknop

De panelen geven weinig weg en een afkeuring zegt bewust niet wat er fout is. Vijf minuten nadat een ploeg een paneel voor het eerst opent, komt de knop *Hint* vrij. Per paneel zijn er twee hints. Ze verschijnen één voor één in het meldingenvenster onder op het paneel. Stap 2 van paneel 06 heeft één eigen hint. De hints noemen de kennisbank en de antwoorden niet. Hints kosten geen tijd.

## Als een ploeg vastloopt

- **01, de teller staat op 2 maar wordt afgekeurd:** alleen OPEN met `COUNT(*)` geeft toevallig ook 2. Vraag: "Tel je nu alarmen of sensoren? En wie weet wanneer een alarm van het bord mag?"
- **02:** "Welke veldnamen begreep de console vroeger?"
- **03:** "Wat krijgt hier water zonder leiding? En wie stuurt de status, de pomp of de console?"
- **04:** "Welk geval is nog nooit uitgevoerd?"
- **05:** "Welk verzoek is het laatst verstuurd? Dat is iets anders dan het laatst ontvangen."
- **06:** "Op welk paneelnummer zoek je? Er staan er twee in de tabel."

## Afsluiting

Na paneel 06 stopt de klok en verschijnt *Controlekamer stabiel* op paneel 06, met de eindtijd en de laatste opdracht. Iedere ploeg voegt één echte tip, tool of workflow toe aan de kennisbank: wanneer gebruik je het, wat levert het op, en een voorbeeld of link. Dit telt niet mee voor de eindtijd. Laat een paar ploegen hun tip hardop delen.

## Sessies en reset

- Iedere ploeg krijgt bij Start een eigen code van vier tekens, onderaan het scherm. Er worden geen namen gevraagd of bewaard.
- Voortgang en starttijd staan in de browser van die laptop. Verversen is veilig. Is het tabblad gesloten, open de app dan opnieuw en kies *Hervat sessie*.
- Voortgang gaat niet mee naar een andere laptop of browser. Een privévenster verliest alles bij sluiten.
- *Opnieuw beginnen* wist na bevestiging de huidige sessie. Doe dit op elke laptop na de oefenronde en tussen twee groepen.

## Oefenronde

Speel het spel één keer zelf met iemand die de antwoorden niet kent, op een laptop en netwerk zoals tijdens de workshop:

- [ ] De bijdragelink op het eindscherm opent met een deelnemersaccount.
- [ ] Alle zes items zijn vindbaar met woorden die op de panelen staan.
- [ ] De 3D-kamer loopt vloeiend op de gebruikte laptops.
- [ ] Alle teams klokken in met een ploegkaart en niet met *Dev mode*: die sleutel is altijd zichtbaar en vult antwoorden in.
- [ ] De hintknop telt af en komt na vijf minuten vrij.
- [ ] Paneel 01 wijst OPEN met `COUNT(*)` af, hoewel de uitkomst 2 is.
- [ ] De naam van Bart verschijnt pas na de juiste toggle en doelgroep.
- [ ] De drie papieren aanwijzingen liggen klaar en zijn leesbaar.
- [ ] De speelduur past in de planning.
- [ ] Alle laptops staan daarna weer op het startscherm.

## Goed om te weten

Het spel controleert antwoorden in de browser. Wie de broncode opent, kan ze vinden. De workshop gaat uit van normaal gebruik.
