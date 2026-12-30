# Kennisbankitems om te publiceren

Zes items om te kopiëren naar de kennisbank van het Developers Gilde.

## Zo publiceer je

1. Maak per item een nieuw item in de bestaande lijst van de genoemde categorie. Maak geen nieuwe categorieën aan.
2. Neem titel en type over. Zet de zoekwoorden in het bestaande veld daarvoor. Is dat er niet, zet ze dan onderaan de beschrijving.
3. Geef ieder item het label **Oefening · Controlekamer 1977**, zodat niemand het voor een echte richtlijn aanziet.
4. Neem de tekst letterlijk over. Voeg geen antwoorden toe van de papieren aanwijzingen of de puzzelschermen. Die staan bewust alleen daar.
5. Publiceer minstens een dag vooraf: nieuwe items verschijnen soms pas later in de zoekresultaten.
6. Zoek met een deelnemersaccount op de zoekwoorden en vul daarna het bijdrage-adres in `workshop-config.js` in.

---

## 01 · Unieke alarmen tellen in SQL

**Categorie/type:** Backend · How-to
**Zoekwoorden:** alarmteller, sensorregister, dubbele regels, SQL, COUNT DISTINCT
**Label:** Oefening · Controlekamer 1977

In het sensorregister kan één alarm aan meerdere sensoren gekoppeld zijn. Daardoor staat dezelfde alarm_id soms op meerdere regels. Gebruik COUNT(*) voor het aantal registerregels en COUNT(DISTINCT alarm_id) voor het aantal unieke alarmen. Pas eerst het statusfilter toe en tel daarna. De operator bepaalt welke statussen als actief meetellen.

---

## 02 · API-contracten voor consoles

**Categorie/type:** Backend · Richtlijn
**Zoekwoorden:** API-contract, API-versie, oude console, response, statusveld
**Label:** Oefening · Controlekamer 1977

De consoles gebruiken twee versies van het alarmbericht. Kies het profiel dat past bij de verwachte veldnamen. Gebruik beide velden uit hetzelfde profiel.

| Profiel | Alarmcode | Status |
|---|---|---|
| LEGACY_V1 | alarm_code | alarm_state |
| STANDARD_V2 | code | state |

---

## 03 · Pompstatus ontvangen op de controleconsole

**Categorie/type:** Cloud · Richtlijn
**Zoekwoorden:** firewall, pompstatus, verbinding geweigerd, console, poort
**Label:** Oefening · Controlekamer 1977

De controleconsole ontvangt in de simulatie pompstatus via bestemmingspoort 8443. De pomp is de bron en de console de bestemming. Gebruik de aansluitkaart om te bepalen welke pomp bij de console hoort. Het firewalllog kan geweigerde verbindingen van meerdere pompen tonen.

---

## 04 · Quality gate rood terwijl tests slagen

**Categorie/type:** Backend · How-to
**Zoekwoorden:** SonarCloud, quality gate, dekking, coverage, testrapport
**Label:** Oefening · Controlekamer 1977

Bekijk welke controle faalt. Bij Coverage on New Code open je het dekkingsrapport van de gewijzigde code. Zoek het gedrag dat als ‘Uitgevoerd door tests: Nee’ staat gemarkeerd. Voeg een test toe die precies dat gedrag uitvoert. Als ‘klep open’ al getest is en ‘klep dicht’ ontbreekt, voeg je de test voor ‘klep dicht’ toe.

---

## 05 · Overlappende verversingen op een live meter

**Categorie/type:** Frontend · Kennisitem
**Zoekwoorden:** live meter, oude waarde, verversen, response, volgorde
**Label:** Oefening · Controlekamer 1977

Bij overlappende verzoeken kan een eerder gestart verzoek later antwoorden. De response mag dit paneel alleen bijwerken als die bij het laatst gestarte verzoek hoort. Gebruik de verzendtijden of oplopende verzoeknummers en neem de meetwaarde uit de bijbehorende response.

---

## 06 · Noodweergave gefaseerd inschakelen

**Categorie/type:** Cloud · How-to
**Zoekwoorden:** feature toggle, noodweergave, doelgroep, NOOD-06, vrijgave
**Label:** Oefening · Controlekamer 1977

Zoek het paneelnummer op en vul de gekoppelde toggle en doelgroep in. Na controle van die combinatie verschijnt op het bedieningspaneel de digitale dienstkaart voor de vrijgave.

| Paneel | Feature toggle | Doelgroep |
|---|---|---|
| TEST-02 | emergency-display-preview | Testploeg |
| NOOD-06 | emergency-display | Operators |
