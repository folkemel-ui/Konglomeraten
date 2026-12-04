# Konglomerat – notater for Claude

Tycoon-spill i nettleseren: start en liten bedrift og bygg et konglomerat. Plan og fremdrift: `ROADMAP.md`.

## Kjøre spillet
Åpne `index.html` direkte i nettleseren. Ingen byggesteg, ingen avhengigheter.
For testing i Claude sitt nettleserpanel: start `konglomerat` fra `.claude/launch.json` (Python-server på port 8123) – panelet kjører ikke JS fra `file://`.

## Struktur
- `js/config.js` – alle tall for balansering (bransjer i `Config.industries`, lån, investor, regninger). Juster tall her, ikke i logikken. Hver bransje har også `texts` (tekster til hendelsene), `tagline` (startskjermen) og `unitSingular`. Nye bransjer trenger produkter i `Config.products` og grenser i `BANDS` i tests/balance.js.
- `js/engine.js` – ren spillogikk. Ingen DOM-tilgang. `Engine.tick(state)` simulerer én dag.
- `js/staff.js`, `js/marketing.js`, `js/events.js`, `js/achievements.js`, `js/supply.js`, `js/competitors.js` – ren logikk for ansatte, markedsføring/omdømme, tilfeldige hendelser, prestasjoner, forsyningskjede og AI-konkurrenter. Kalles fra `Engine.tick`.
- `js/world.js`, `js/group.js`, `js/stock.js` – markeder/valuta, datterselskaper/direktører/oppkjøp og børs. Kartkonturene ligger i `js/map-data.js` (må lastes før world.js).
- `js/products.js` – produktutvikling (`state.research`): `Products.demandFactor`/`priceFactor` brukes i `Engine.expectedDemand`.
- `js/investments.js` – private investeringer (`state.investments`): seks fond (`Config.investments.funds`, med krise-effekt), boliger med type, land, oppussing og lån (`propertyTypes`), oppstartsselskaper, fast sparing og porteføljehistorikk. Kjøres månedlig fra `Personal`. Avkastning = `value` − `paidIn`, så alle inn- og utbetalinger må oppdatere `paidIn`. Gamle lagringer oppgraderes i `Investments.migrate`.
  - Fase 18: markedssyklus og rente (`state.investments.market`, `Investments.marketPhase`/`mortgageRate`), utbytte i desember (`reinvest`, `dividends`). Ny tilfeldighet bruker `Investments.dayNoise(dag, n)` med eget frø, så hovedstrømmen `rand()` (og testene med faste tall) ikke endres.
  - `js/build.js` (Build) – tomter og utbygging (`state.investments.projects`: tomt → bygger → ferdig). `js/collect.js` (Collect) – samleobjekter fra månedens auksjon (`collection`, `lots`); `Collect.relief`/`prestige` brukes i Personal. Begge kjøres fra `Investments.monthly`.
- `js/score.js` – poengsum (`Score.calc`) og rader til dynastitavlen. Tavla lagres av `Save.hall/addToHall` i `konglomerat-hall`; sluttskjermen registrerer et spill én gang (`state.ui.hallRank`).
- `js/manager.js` – daglig leder for hjemmebedriften (`state.business.manager`): egne timer (`Manager.hours`, med i `Engine.totalHours`), ukentlig prisjustering og automatikk. Kjøres først i `Engine.tick`.
- `js/space.js` – romselskapet (`state.space`, `Config.space`): deler → rakett → oppskyting, versjon for versjon. Kjøres daglig fra `Engine.tick`; `Space.valuationFactor` brukes i `Engine.valuation`, poeng i `Score.calc`.
- `js/grouprd.js` (GroupRD) – felles forskning i konsernet (`state.groupRD`, `Config.groupRD`): nivå per bransje, `subFactor` brukes i `Group.revenueFactor`, `homeFactor` i `Products.demandFactor`. Kjøres daglig fra `Engine.tick`.
- `js/rivals.js` (Rivals) – rangering mot oppdiktede konsern (`state.ranking`, `Config.rivals`), målt på `Engine.valuation`. Oppdateres ved månedsslutt (`Rivals.tick`), egen tilfeldighet via `Investments.dayNoise`.
- `js/spacebiz.js` (SpaceBiz) – virksomhet etter rakettene (`state.space.ventures`, `Config.space.ventures`): satellitter, romturisme og månebase. Kjøres fra `Space.tick`; `valueBonus` inngår i `Space.valuationFactor`.
- Fase 22 ellers: bransjer kan ha `leftover` (bakeriet selger svinn billig), utsalgssteder har beliggenhet (`business.outletList`, `Config.growth.locations`, `Engine.openOutlet(state, loc)`), faste markedsføringsprogrammer (`state.programs`, `Config.marketing.programs`, `Marketing.setProgram`), land med `risk`/`fxFloor` (valutakrise og uro i `World.risks`, egen tilfeldighet), og eiendeler med `perk` (`Personal.perk`, brukt i `Group.manualHours`/`forSalePrice` og `Personal.repBonus`). Bruk `Group.manualHours(state)`, ikke `Config.group.manualHours`.
- `js/projects.js` – megaprosjekter (`state.megaprojects`). Andre moduler leser effektene via faktorene (`Projects.valuationFactor` osv.).
- Kostnader: bruk alltid `Engine.addCost(state, beløp, kategori)` (kategorier i `Config.costCategories`), ikke `state.month.cost +=`. Månedsrapporten viser fordelingen (fase 19). Datterselskapene legges også i `state.month.subRevenue`/`subCost`.
- Logg: `Engine.inArea(område, fn)` gir logglinjene et område (`ansatte`, `konsern`, `privat`; ellers drift) til grupperingen i månedsrapporten. Rekorder i `state.records`.
- Økonomi: skatt for hjemmebedriften ved månedsslutt i `Engine.tick` (datterselskapenes tall holdes utenfor via `state.month.subNet`/`subTax`). Låntyper i `Config.loanTypes`; `Engine.takeLoan(state, beløp, typeId)`. Husleie via `Engine.monthlyRent` (utsalgssteder og lokale).
- `js/personal.js` + `js/ui-personal.js` – personlig liv, familie og arv (`state.person`, `state.dynasty`, `state.personalWealth`).
- Faner: hvert panel i `index.html` har `data-tab="oversikt|drift|marked|ansatte|konsern|finans|privat|logg"`. Nye paneler må få en `data-tab`. Fanelogikk og varselmerker ligger i `ui.js` (`initTabs`, `renderBadges`).
- Visningen er delt i filer:
  - `js/ui-kit.js` – felles byggeklosser (`UIKit`): `h`, `fmt` (kort fra 1 mill.), `short`, `trend`, `setList`, `bar`, grafer (`lineChart` med `extra`/`legend`, `monthChart`, `chartTip`), `labelCells` (tabeller som kort på mobil), `pill`, `sparkline` (SVG-minigraf), `stackChart` (stablet flategraf), `icon`/`titled`/`countryBadge`, og ordlisten for «i»-forklaringer (`GLOSSARY`, `addInfo`).
  - `lineChart` kan også ta `extra[].offset` (linje som fortsetter etter hovedlinjen), `extra[].dots`, `extra[].tip` og `margin` (fase 20).
  - Kortene har samme rekkefølge: tallet som betyr noe øverst (`.card-summary` eller KPI-kort), handlingen til høyre (valgkort `.channel`), forklaringer og detaljer nederst (`.hint`, `details.more` «Vis mer»).
  - Undermenyen i lange faner bygges automatisk fra kortenes `h2` (ui.js, `initSubnav`). Nye kort trenger bare en tittel. Varslene vises som én linje og en bjelle (`renderAlerts`).
  - `js/ui.js` – kjernen: faner, toppfelt, varsler, valg, månedsrapport, innføring, sluttskjerm. Sender tegningen videre til fanen som vises (`panels()`).
  - `js/ui-invest.js` (UIInvest) – Portefølje- og Investeringer-kortene i Privat, tegnes fra UIPersonal. Bruker `data-iaction` og felles valgkort (`vcard`).
  - Én fil per fane, alle med `init(handlers)` og `render(state)`: `ui-overview.js` (UIOverview), `ui-drift.js` (UIDrift), `ui-market.js` (UIMarket), `ui-staff.js` (UIStaff), `ui-group.js` (UIGroup), `ui-finance.js` (UIFinance), `ui-personal.js` (UIPersonal), `ui-log.js` (UILog).
  - Fanefilene bruker `UI.isUnlocked` og `UI.showTab`; ui-group.js og ui-personal.js bruker fortsatt `UI.helpers`.
- `js/ui-group.js` – kart, konsern, oppkjøp og børs. Knapper bruker `data-action` og går til `handlers.group(...)` i main.js. Konserntabellen og direktørlisten bygges bare på nytt når selskapene endres; ellers oppdateres tallene.
- Spillet slutter via `Engine.endGame(state, kind, reason)` – `kind` er `'bankrupt'`, `'sold'`, `'fired'`, `'retired'` eller `'died'`.
- Python-serveren lar nettleseren mellomlagre JS. Etter endringer: hent filene med `fetch(url, {cache: 'reload'})` før `location.reload()` når du tester i panelet.
- Hendelser som krever et valg legges i `state.decisions` og løses med `Engine.resolveDecision`; spillet pauser til spilleren har valgt.
- Hendelser som henger sammen over tid: `Events.schedule(state, id, dager, data)` legger en oppfølging i `state.pendingEvents`, som kjøres fra `Events.FOLLOWUPS`. Sesong: `Config.industries[x].season` og `Config.calendarDays` (`Engine.seasonFactor`). Hendelser i privatlivet ligger i `Personal.LIFE_EVENTS`.
- Lagringslenke: `Save.toCode(state)` / `Save.fromCode(tekst)` (asynkrone, gzip via CompressionStream). `main.js` sjekker `#spill=` ved oppstart. Testene i `tests/*.test.js` kan returnere et løfte.
- `js/save.js` – lagring i `localStorage` med 3 lagringsplasser (`konglomerat-save-1..3`, aktiv plass i `konglomerat-active-slot`), eksport og import. Nye felter legges til i `Engine.ensureFields`, så gamle lagringer fortsatt virker.
- Tegning: bare fanen som vises tegnes. Fra spill-løkken kalles `UI.render(state, speed, { lazy: true })`: toppfeltet tegnes hver gang, men fanene høyst hvert 200. ms. Handlinger og pause tegner alt med en gang.
- `js/advisor.js` – månedsrapport, rådgiver og milepælene som låser opp faner (`Advisor.TAB_MILESTONES`). Ren logikk, testes.
  - Råd per fane: `Advisor.tabStatus(state, fane)` (regler i `TAB_RULES`). Varsler: `Advisor.alerts`; råd og varsler har et emne (`topic`), og `Advisor.alertLine(state, fane)` holder unna det «Nå bør du» i fanen sier. Oversikten bruker `Advisor.todo` og `Advisor.tabFigures`. Når Oversikt er låst opp, gir Drift bare råd om hjemmebedriften (`Advisor.headStatus`). Innføringer: `Advisor.INTROS`, sett-status i `state.ui.intros`. Visningen tegnes av `UI.statusStrip` og `renderTabHead` i ui.js (elementene `status-<fane>` og `intro-<fane>`).
  - Historikk per år: `state.yearHistory` (lagres ved nyttår), `Engine.yearSnapshot(state, true)` for året så langt. Vises i Statistikk-kortet i Logg (ui-log.js).
- Kalender: `Engine.calendar(day)` / `Engine.dateText(day)`. Dag 1 = mandag 1. januar år 1, 12 måneder à 30 dager.
- `js/ui-settings.js` – innstillingsdialogen, lyd og skjermleserbeskjeder. Animasjoner: `UISettings.animations()` (innstilling + `prefers-reduced-motion`), klassen `no-anim` på body. Små varsler: `UI.toast(tekst, type)`. Innstillinger lagres i `konglomerat-settings`, uavhengig av spillet. Månedsrapporten: `UISettings.reportMode()` = `dialog` | `toast` (`UI.reportToast`, «Åpne» → `handlers.openReport`) | `off`.
- `state.ui` er visningsvalg som lagres med spillet (opplåste faner, lukkede varsler, innføringen). Det er det eneste stedet visningen skriver til state.
- Tema: farger er CSS-variabler i `:root`, med lyst tema under `[data-theme="light"]` og `prefers-color-scheme`. Ikke bruk faste fargekoder utenfor dem. Hver fane har en egen `--area`-farge.
- `js/main.js` – spill-løkken (tid, hastighet, autolagring).
- PWA: `manifest.webmanifest`, `icons/` (lages med et lite Python/PIL-skript) og `sw.js` (nettet først, mellomlager uten nett; filene i index.html lagres automatisk). Registreres i `ui-settings.js` (`initInstall`), ikke fra `file://`. Bytt `CACHE` i sw.js bare hvis strategien endres.

## Tester og utviklerverktøy
- Kjør testene med `node tests/run.js` (filter: `node tests/run.js børs`). Kjør dem etter hver endring i spillogikken.
- Testene laster alle `js/*.js` fra `index.html` unntatt `ui*.js` og `main.js`, med faste tilfeldige tall og falsk localStorage. Nye logikkfiler blir med automatisk.
- Nye tester legges i `tests/*.test.js` med `T.test(navn, fn)`. Hjelpere: `T.world()`, `T.run(w, state, dager)`, `T.assert`, `T.noNaN`.
- Tester for visningen: åpne `http://localhost:8123/tests/ui.html` (krever serveren). `confirm`/`alert` stopper testen: spørsmål ved oppstart går via `ask`/`tell` i main.js, som testene svarer på med `localStorage['konglomerat-test-answer']`. Siden laster spillet i en ramme, går gjennom alle faner og dialoger, og legger resultatet i `window.uiTestResults`. Lagringene tas vare på og legges tilbake. Kjør etter endringer i `ui*.js` eller `index.html`.
- Ytelse: `node tests/perf.js` måler tiden per spilldag med opptil 100 datterselskaper (skal være godt under 5 ms).
- Balanse: `node tests/balance.js` (valgfritt antall spill per bransje, standard 16, ca. 25 s) lar boten i `tests/bot.js` spille 5 år med begge bransjer og sjekker konkursandel og median verdi mot grensene i `BANDS`. Kjør etter endringer i balansen; juster grensene bevisst. Boten regner på hva som lønner seg (timer, pris, ansettelser, kampanjer, vekst, datterselskaper).
- `js/dev.js` – utviklerpanelet (F9 eller Innstillinger). `DevTools.apply(state, handling, arg)` er ren logikk og testes. Bruk setter `state.stats.devUsed`.

## Regler
- Spillogikk og visning holdes adskilt (slik at spillet kan flyttes til Electron senere).
- Vanlige `<script>`-filer med globale objekter (`Config`, `Engine`, `Save`, `UI`), ikke ES-moduler – moduler virker ikke når filen åpnes via `file://`.
- All spilltilstand ligger i ett serialiserbart `state`-objekt. Legg nye felter til i `Engine.ensureFields`; øk `Save.VERSION` bare hvis gamle lagringer ikke kan oppgraderes.
- Balanser med simulering i Node: bruk `tests/balance.js` / `tests/bot.js`, eller `T.world()` fra tests/run.js og kjør `Engine.tick` mange dager.
- Tekst i spillet er på norsk.
