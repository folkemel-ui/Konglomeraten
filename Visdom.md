# Visdom – lærdom fra arbeidet med Konglomerat

Ting som er lært underveis (fase 0–17) og som sparer tid neste gang. Struktur og regler står i `CLAUDE.md`, planen i `ROADMAP.md`. Her står det som ikke synes i koden.

## Hvordan vi jobber
- Brukeren ber om en **nummerert liste** med forslag, velger numre («legg til 1, 3, 6»), og ber om at de legges inn i `ROADMAP.md` som en ny fase. Deretter: «Start fase N».
- Behold numrene fra forslagslisten i ROADMAP, også når noen hoppes over. Det brukeren ikke valgte, flyttes til «Senere».
- Når et punkt er ferdig: `[x]` og en kort underlinje om hva som faktisk ble gjort (tall, filer, funksjoner).
- **Commit etter hver logiske bit**, med norsk melding og en kort punktliste. Git-identitet er lokal i repoet.
- **Push bare når brukeren sier ja.** `git push` oppdaterer nettsiden med en gang (GitHub Pages), så det er en publisering. Spør etter hver fase.
- Alt i spillet og i svarene er på norsk. Brukeren vil ha korte svar med det viktigste først, og ærlig beskjed om hva som ikke er testet.
- Brukeren melder også synsinntrykk («ser rar ut på widescreen», «får ikke valgt bakeri i Danmark»). Gjenskap det først i nettleserpanelet (bred skjerm: `resize_window` 1600x900), finn årsaken, og forklar den kort i svaret. Slike feil gjelder ofte mer enn det brukeren så (bakeri-feilen gjaldt alle bransjer i alle land).
- Les «fjern punkt X» nøye: én gang tolket jeg punktnummeret feil, og brukeren mente et annet punkt («Trend mot snittet»). Spør eller sitér hvis det er tvetydig.

## Publisering
- Repo: `https://github.com/folkemel-ui/Konglomeraten` (grenen `main`). Spillet: `https://folkemel-ui.github.io/Konglomeraten/`.
- Pages bygger på 1–2 minutter. Sjekk med `curl -s "https://folkemel-ui.github.io/Konglomeraten/?v=N" | grep -c <noe nytt>` i en løkke (forhindre mellomlagring med `?v=`), og åpne så siden i nettleserpanelet og les konsollen.
- `.nojekyll` må ligge i roten. Alle stier i `index.html` er relative, så spillet virker fra en undermappe.
- `gh` er ikke installert. Innstillinger på github.com gjøres i nettleserpanelet (brukeren må selv logge inn der).

## Verktøy og fallgruver i dette miljøet (Windows)
- **Lange bash-kommandoer med heredoc feiler** («unexpected EOF while looking for matching `'`») når de blir store, selv med `<<'EOF'`. Skriv Python-skript til scratchpad med Write-verktøyet og kjør `python <fil>`.
- `cat > /tmp/fil` uten heredoc henger (venter på stdin). Ikke gjør det.
- `sed` med `\s`, `\/` og lignende i kode blir lett feil escapet. Bruk Edit-verktøyet for slike linjer.
- `sed -i 'Ns/…/'` på linjenummer: dobbeltsjekk etterpå, linjene flytter seg når noe er satt inn.
- Mønsteret som fungerer for store endringer: Python-skript med `assert gammel in s` før hver `replace`. Da feiler det høyt i stedet for å endre ingenting.
- `$TEMP` i Git Bash peker til `C:\Users\folke\AppData\Local\Temp`, ikke scratchpad. Python trenger `C:/…`-stier, ikke `/c/…`.
- Etter `git stash` eller `git archive` til en mappe utenfor prosjektet (for å sammenligne med en eldre versjon) går skallet tilbake til prosjektmappen.

## Testing i nettleserpanelet
- Start serveren `konglomerat` (port 8123). Python-serveren mellomlagrer: hent endrede filer med `fetch(url, {cache: 'reload'})` – **også `/` og `/index.html`** – før `location.reload()`. Ellers kjøres gammel kode («Score is not defined»).
- Fra fase 14 har spillet en service worker (`sw.js`) på `localhost:8123` også. Den henter nettet først med `cache: 'no-cache'`, så nye filer kommer fram – men stoppes serveren, laster siden fra mellomlageret (det er meningen). `/tests/` går forbi service workeren.
- Spill-løkken bruker `requestAnimationFrame`. I nettleserpanelet stod rammene av og til helt stille (dagen gikk ikke), så spoling kunne ikke testes der. Test logikken i Node og vis kort/dialoger direkte med `Save.load()` + UI-funksjonen.
- **Skjermbildet kan være gammelt** (rammene står stille). Rull ett hakk ned og opp i samme `browser_batch` før bildet, så tegnes siden på nytt. `scroll` med koordinat krever et skjermbilde først i samme omgang – ta et lite (`scale: 0.3`) først.
- `location.reload()` i samme kall som annen kode gir «The page navigated while this script was running». Bruk `setTimeout(() => location.reload(), 50)` og gjør resten i neste kall.
- CSS kan byttes uten omlasting: sett `href` på `<link>` til `style.css?v=<tid>` etter `fetch(…, {cache: 'reload'})`.
- Når noe ser rart ut: finn regelen som faktisk gjelder ved å gå gjennom `document.styleSheets[0].cssRules` og sjekke `el.matches(r.selectorText)`. Slik ble kollisjonen med `.info` funnet (se under Kode).
- Testtilstand lages raskest med utviklerpanelet: `UIDev.toggle(true)` og klikk på `[data-dev="…"]` (penger, dager, hendelser). Det som gjøres slik, kan forsvinne ved omlasting hvis autolagringen ikke har rukket å lagre.
- Rett etter `location.reload()` finnes ikke globale objekter ennå («Engine is not defined»). Vent ~1 s i neste kall.
- **Skjermbilder tatt rett etter fanebytte eller dialog er halvgjennomsiktige** fordi animasjonen (fade/slide) ikke er ferdig. Ta et nytt bilde før du konkluderer med at noe er galt.
- Spillet i panelet er testlagring på `localhost:8123`, ikke brukerens spill (som kjører fra `file://` eller Pages). Det er trygt å endre der.
- Valgdialoger (rettssak, kjærlighet osv.) dukker opp under spoling og blokkerer. Løs dem med `Engine.resolveDecision` i en løkke, ikke ved å klikke i en `while`-løkke (det kan henge siden).
- `resize_window` med `preset: 'mobile'` gir `pointer: coarse`, så mobil-CSS slår inn. Sett tilbake til `desktop` etterpå.
- Nyttig skann på mobil: finn elementer med `getBoundingClientRect().right > clientWidth`, knapper under 34 px høyde og felt med `font-size < 16px` (iPhone zoomer inn).
- `toLocaleString('nb-NO')` bruker **hardt mellomrom** mellom tusener. Sammenlign med `.replace(/\s/g, ' ')` i tester.
- I `tests/ui-tests.js`: husk hvilken fane som er åpen. Bare fanen som vises tegnes, så en handling i en annen fane gir ikke ny tekst før du bytter dit.

## Kode og arkitektur
- Ren logikk i `js/*.js` (ingen DOM), visning i `ui*.js`. Nye logikkfiler kommer automatisk med i Node-testene når de står i `index.html`.
- Nye felter i state: alltid i `Engine.ensureFields`. Tenk på **gamle lagringer** for hver endring (konkurrenter uten leder, barn uten personlighet, intros som skal regnes som sett for faner spilleren alt bruker).
- `UIKit.h(tag, attrs)` setter **alle** attributter, også `null`/`undefined` (blir til teksten «null»). Bygg attributtobjektet uten tomme verdier.
- Elementer som tegnes på nytt hvert 200. ms: bruk en nøkkel (`key === lastKey → return`) så animasjoner og fokus ikke starter på nytt (kartet, varslene, produktkortene).
- Klikk som tegner på nytt mens det behandles: `e.target` er da fjernet fra siden. Bruk `e.composedPath()` for å sjekke «klikket kom innenfra».
- `focus()` ruller siden. Bruk `focus({ preventScroll: true })` i dialoger som skal vises fra toppen.
- SVG-kartet: `touch-action: pan-x pan-y` lar én finger rulle siden og gir to-finger-gester til koden. Zoom-matematikken ligger i `World` (testbar).
- CSS i fil med mange regler: nye regler legges til nederst, og vinner når spesifisiteten er lik. Der eldre, mer spesifikke regler vinner (f.eks. skriftstørrelse i felt), måtte `!important` til.
- Farger kun som CSS-variabler. Lyst tema er justert til minst 4,5:1 kontrast – mål med et lite skript (WCAG-luminans) i stedet for å se.
- **Generiske klassenavn kolliderer.** `.info` er «i»-knappen (16×16 px, 10 px skrift). Da varsellinja fikk klassen `info` (bare effekter, ingen varsler), krympet linja og bjella til nesten ingenting. Bruk egne navn for tone (`quiet`) og søk i style.css før du gir et element et kort klassenavn.
- `.wide` virker bare som `.card.wide`. Andre elementer rett under `#layout` (undermenyen, innføringen) må ha `grid-column: 1 / -1` selv, ellers havner de i én kolonne og strekkes i høyden ved siden av et kort.
- **Valg i paneler som tegnes på nytt:** les aldri valget fra DOM-en etter `innerHTML = ''` – da er lista borte, og valget faller tilbake til standard (bakeri-feilen i Konsern). Hold valget i en variabel i modulen (`establishSector`, `buyType`).
- Felt og lister med fokus: hopp over tegningen mens de har fokus (`busy`), men fjern fokus (`blur`) før en tegning du selv starter etter en handling. Ellers skjer ingenting synlig etter Enter i et felt.
- Når ett kort får egne knapper i en fane som alt har en felles klikk-lytter (`.personal-panel` → `data-paction`), bruk et eget attributt (`data-iaction`) så klikket ikke håndteres to ganger.
- Sjekk om et navn finnes fra før før du legger til innhold: «Hytte» fantes alt under Eiendeler, så boligtypen ble «Feriebolig».
- Store visningsdeler kan få egen fil (`ui-invest.js` tegnes fra `UIPersonal`). Husk `<script>` i index.html før filen som bruker den.
- Flagg-emoji vises som bokstaver på Windows; bruk landkode-merker (`UIKit.countryBadge`). Annen emoji fungerer fint som ikoner.

## Tester
- `node tests/run.js` etter hver logikkendring, `tests/ui.html` etter hver visningsendring, `node tests/perf.js` ved noe som kjøres hver dag, `node tests/balance.js` ved balanseendringer.
- Testrammeverket kjører testene etter hverandre og støtter løfter (asynkrone tester returnerer et `Promise`).
- Node-verdenen (`T.world()`) mangler nettleser-API-er. Gi dem inn ved behov: `w.btoa = global.btoa` osv. (brukt for lagringskoden).
- **Faste frø i testene:** noen tester (daglig leder, romselskapet) avhenger av rekkefølgen på tilfeldige tall. Ny kode som trekker `rand()` oftere, kan få dem til å feile uten at noe er galt. For tall som bare er pynt (kursen for fond du ikke eier), bruk egen støy med frø fra dagen (`dayNoise` i investments.js), så hovedrekka er uendret.
- `richSave` i `tests/ui-tests.js` kan bygge tilstand direkte med logikken (`w.Investments.buyProperty` osv.). Legg inn nok innhold til at det du tester faktisk vises (gruppering fra 7 boliger, et merke på en fane). Sjekk at testen feiler uten endringen.
- Tester som «hopper over seg selv» med `if (…) return;` skjuler feil. Bruk heller `assert` på forutsetningen.

## Balanse – det simuleringene har vist
- **Den gamle boten var for dum** til å si noe om balansen (ansatte for mange, gikk konkurs med klesmerket hver gang). `tests/bot.js` regner på marginalverdi før den gjør noe. Bruk den.
- Konkurser i boten skyldtes ofte at boten ikke tok lån eller lot én stor regning stå. Sjekk alltid **årsaken** (`gameOverReason`, forfalte regninger) før du endrer spillet.
- Funn som førte til endringer i spillet:
  - Ubegrenset med selgere ga 5–9× normalpris → myk grense på timer per utsalgssted og per lokale.
  - En regning måtte betales i sin helhet → delbetaling med ny frist.
  - Konsernkostnaden straffet små konsern → de to første datterselskapene er gratis.
  - Skatt for hjemmebedriften senket veksten mye (median verdi år 2 fra 2 til 0,7 mill.) før konsernkostnaden ble justert.
- Små utvalg lyver: 6–12 spill gir mye støy. Bruk minst 16 (helst 40) og se på median og spredning.
- Sammenlign med en eldre versjon ved å pakke den ut med `git archive <commit> | tar -x -C <mappe>` og kjøre samme skript der.
- Rekkefølgen av tilfeldige tall endres når nye hendelser legges til, så enkeltspill kan endre utfall helt. Se på fordelingen, ikke ett spill.
- Nye bransjer (fase 14): med priselastisitet rundt 1, eller lite kapasitet per time (dyre enheter), presser boten prisen 5–7 ganger over normalen fordi etterspørselen fra salgstimer og utsalgssteder vokser fortere enn kapasiteten. Hold elastisiteten over 1,2 og sammenlign verdi per produksjonstime (pris x enheter per time) med kaffebaren og klesmerket. Små endringer (etterspørsel 2,0 → 2,6) kan flytte median verdi år 1 fra 0,5 til 21 mill. – se på hele fordelingen.
- `ONLY=app,matbil node tests/balance.js` kjører bare noen bransjer. Hele kjøringen tar nå rundt 70 s – kjør den i bakgrunnen eller med lang tidsgrense.
- Pengene hoper seg opp sent i spillet (boten når 60 datterselskaper på 5 år, ~30 mill./mnd). Megaprosjektene nås ikke innen 5 år. Dette er åpent i fase 11 punkt 10.

## Ting som fortsatt er åpne
- Fase 11 punkt 10: gjennomgang av tallene etter at brukeren har spilt selv.
- Designsystemet (artifact) har komponenter fram til fase 14, men ikke oversiktsfanen, kortrekkefølgen (fase 15) eller `vcard`, minigraf og stablet graf (fase 17).
- Ikke testet i et ekte spill: «Ansett direktør» på raden i konserntabellen, innhenting i ekte fart, installasjonsknappen for PWA på Pages, og et helt år med fast sparing og lønn.
