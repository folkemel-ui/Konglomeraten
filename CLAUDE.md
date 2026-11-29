# Konglomerat – notater for Claude

Tycoon-spill i nettleseren: start en liten bedrift og bygg et konglomerat. Plan og fremdrift: `ROADMAP.md`.

## Kjøre spillet
Åpne `index.html` direkte i nettleseren. Ingen byggesteg, ingen avhengigheter.
For testing i Claude sitt nettleserpanel: start `konglomerat` fra `.claude/launch.json` (Python-server på port 8123) – panelet kjører ikke JS fra `file://`.

## Struktur
- `js/config.js` – alle tall for balansering (bransjer i `Config.industries`, lån, investor, regninger). Juster tall her, ikke i logikken.
- `js/engine.js` – ren spillogikk. Ingen DOM-tilgang. `Engine.tick(state)` simulerer én dag.
- `js/staff.js`, `js/marketing.js`, `js/events.js`, `js/achievements.js`, `js/supply.js`, `js/competitors.js` – ren logikk for ansatte, markedsføring/omdømme, tilfeldige hendelser, prestasjoner, forsyningskjede og AI-konkurrenter. Kalles fra `Engine.tick`.
- `js/world.js`, `js/group.js`, `js/stock.js` – markeder/valuta, datterselskaper/direktører/oppkjøp og børs. Kartkonturene ligger i `js/map-data.js` (må lastes før world.js).
- `js/personal.js` + `js/ui-personal.js` – personlig liv, familie og arv (`state.person`, `state.dynasty`, `state.personalWealth`).
- Faner: hvert panel i `index.html` har `data-tab="drift|marked|ansatte|konsern|finans|privat|logg"`. Nye paneler må få en `data-tab`. Fanelogikk og varselmerker ligger i `ui.js` (`initTabs`, `renderBadges`).
- `js/ui-group.js` – visning av kart, konsern, oppkjøp og børs. Bruker `UI.helpers`. Knapper bruker `data-action` og går til `handlers.group(...)` i main.js.
- Spillet slutter via `Engine.endGame(state, kind, reason)` – `kind` er `'bankrupt'`, `'sold'`, `'fired'`, `'retired'` eller `'died'`.
- Python-serveren lar nettleseren mellomlagre JS. Etter endringer: hent filene med `fetch(url, {cache: 'reload'})` før `location.reload()` når du tester i panelet.
- Hendelser som krever et valg legges i `state.decisions` og løses med `Engine.resolveDecision`; spillet pauser til spilleren har valgt.
- `js/save.js` – lagring i `localStorage` med 3 lagringsplasser (`konglomerat-save-1..3`, aktiv plass i `konglomerat-active-slot`), eksport og import. Nye felter legges til i `Engine.ensureFields`, så gamle lagringer fortsatt virker.
- `js/ui.js` – tegner tilstanden og kobler knapper til handlinger. Bare fanen som vises tegnes (`render` har en `switch` på `activeTab`); bytter du fane, tegnes den nye med en gang.
- `js/advisor.js` – månedsrapport, rådgiver og milepælene som låser opp faner (`Advisor.TAB_MILESTONES`). Ren logikk, testes.
- Kalender: `Engine.calendar(day)` / `Engine.dateText(day)`. Dag 1 = mandag 1. januar år 1, 12 måneder à 30 dager.
- `js/ui-settings.js` – innstillingsdialogen, lyd og skjermleserbeskjeder. Innstillinger lagres i `konglomerat-settings`, uavhengig av spillet.
- `state.ui` er visningsvalg som lagres med spillet (opplåste faner, lukkede varsler, innføringen). Det er det eneste stedet visningen skriver til state.
- Tema: farger er CSS-variabler i `:root`, med lyst tema under `[data-theme="light"]` og `prefers-color-scheme`. Ikke bruk faste fargekoder utenfor dem. Hver fane har en egen `--area`-farge.
- `js/main.js` – spill-løkken (tid, hastighet, autolagring).

## Tester og utviklerverktøy
- Kjør testene med `node tests/run.js` (filter: `node tests/run.js børs`). Kjør dem etter hver endring i spillogikken.
- Testene laster alle `js/*.js` fra `index.html` unntatt `ui*.js` og `main.js`, med faste tilfeldige tall og falsk localStorage. Nye logikkfiler blir med automatisk.
- Nye tester legges i `tests/*.test.js` med `T.test(navn, fn)`. Hjelpere: `T.world()`, `T.run(w, state, dager)`, `T.assert`, `T.noNaN`.
- `js/dev.js` – utviklerpanelet (F9 eller Innstillinger). `DevTools.apply(state, handling, arg)` er ren logikk og testes. Bruk setter `state.stats.devUsed`.

## Regler
- Spillogikk og visning holdes adskilt (slik at spillet kan flyttes til Electron senere).
- Vanlige `<script>`-filer med globale objekter (`Config`, `Engine`, `Save`, `UI`), ikke ES-moduler – moduler virker ikke når filen åpnes via `file://`.
- All spilltilstand ligger i ett serialiserbart `state`-objekt. Legg nye felter til i `Engine.ensureFields`; øk `Save.VERSION` bare hvis gamle lagringer ikke kan oppgraderes.
- Balanser med simulering i Node: last `js/*.js` (unntatt ui/main) i en `vm`-kontekst og kjør `Engine.tick` mange dager.
- Tekst i spillet er på norsk.
