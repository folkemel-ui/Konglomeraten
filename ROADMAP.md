# Roadmap – Konglomerat

Prinsipp: spillet skal alltid være spillbart. Hver funksjon starter i en enkel versjon og utvides senere.
Den opprinnelige idélisten (med numrene under) ligger i `Documents/Claude/Ideer.md`.

## Fase 0 – Kjernen
- [x] Tiden går (dager), med pause og hastighet (1x / 2x / 5x)
- [x] Penger, én bedrift (kaffebar) som produserer og selger
- [x] Spilleren styrer pris og produksjon per dag
- [x] Faste kostnader (husleie hver 30. dag) og enkel konkurs
- [x] Lagring i `localStorage` (autolagring + nytt spill)
- [x] Graf over pengeutvikling og hendelseslogg

## Fase 1 – Tidlig spill
- [x] 7 Kontantstrøm – regninger med forfall, purregebyr, konkurs etter 14 dager ubetalt, fakturaer til butikker (30 dager), leverandørkreditt (14 dager), oversikt over neste 30 dager
- [x] 3 Garasjefasen – 10 timer per dag fordelt på produksjon (kapasitet), salg (etterspørsel) og administrasjon (etterslep stopper automatisk betaling og fakturering)
- [x] 1 Valg av startbransje – kaffebar og klesmerke, med startskjerm og eget firmanavn
- [x] 2 Startkapital – banklån (10/25/50k, 9 %, 12 mnd) og investor (25 % per runde, verdi = 12 x månedsoverskudd)

Notater til senere:
- Balansering: begge bransjer gir ca. 17–20k overskudd i måneden med fornuftig spill. Trolig for lett – vurder strammere tall når flere utgifter (ansatte, markedsføring) kommer inn.
- Flere bransjer (app-utvikling, matbil, verksted) kan legges til i `Config.industries`.

## Fase 2 – Drift og vekst
- [x] 4 Ansatte – søkere med ferdighet 1–5 og lønnskrav, roller, motivasjon (styrt av lønn og omdømme), lojalitet, lønnsøkning, oppsigelse, sykdom og headhunting
- [x] 5 Markedsføring og omdømme – fire kanaler, merkevare som bygges og forfaller, omdømme som påvirkes av tomme hyller, kampanjer og hendelser
- [x] 12 Tilfeldige hendelser – 15 hendelser (vær, influencer, dårlig anmeldelse, råvarepriser, reparasjoner, skattekontroll, storm, finanskrise, pandemi …) og 4 der du må velge (skandale, leverandøravtale, ny maskin, headhunting)
- [x] 15 Prestasjoner og milepæler – 14 prestasjoner

Endringer i fase 2:
- Salgseffekten avtar mindre med flere timer (0,4 + 0,2 · timer^0,85), så det lønner seg å ansette selgere.
- Med etterslep i papirarbeid betales regninger en uke for sent med gebyr, i stedet for aldri.
- Når kredittgrensen hos leverandøren er nådd, betales nytt stoff kontant i stedet for at produksjonen stopper.
- Simulering: vekst med ansatte og kampanjer gir 30–80k/mnd etter et år, men du må ha nok folk på administrasjon og nok kontanter (klesmerket trenger ofte lån når det vokser).

## Fase 3 – Dybde
- [x] 6 Forsyningskjede – tre leverandører per bransje (pris, leveringstid, pålitelighet, minstebestilling, kreditt/forskudd), råvarelager med plassgrense, tre lagernivåer, forsinkelser, automatisk bestilling, hendelser (streik, leverandør stenger)
- [x] 13 AI-konkurrenter – lavpris (priskrig), premium (kampanjer mot ditt omdømme) og oppkjøper (fiendtlig oppkjøp; med under 50 % eierandel må du kjøpe tilbake aksjer eller selge). Konkurrenter vokser, krymper og kan gå konkurs.

Endringer i fase 3:
- Råvarer bestilles nå på forhånd i stedet for å kjøpes automatisk hver dag. Varekostnad føres når du bestiller.
- Merkevaren din beskytter mot konkurrentene (merkevare 50 halverer kundetapet).
- Spillet kan nå også slutte med at selskapet blir solgt.
- Simulering: uten vekst ca. 5–17k/mnd (konkurrentene tar ~25 %), med vekst og markedsføring ca. 10–70k/mnd. Klesmerket går fortsatt av og til tomt for kontanter når det vokser.

## Fase 4 – Ekspansjon
- [x] 8 Nye markeder + 14 Verdenskart – 9 land med valuta (svinger daglig), skatt, kostnadsnivå, konkurranse og kultur per bransje. Klikkbart SVG-kart med ruter fra Oslo.
- [x] 11 Datterselskaper – 7 bransjer, nivå 1–20, ledes av deg selv (koster 2 t/dag), en direktør med personlighet (forsiktig, aggressiv, visjonær, grådig, lojal) eller ingen
- [x] 9 Oppkjøp og fusjoner – selskaper til salgs i hele verden, kjøp konkurrenter og slå dem sammen med hovedbedriften eller behold dem som datterselskap
- [x] 10 Børsnotering – krav (verdi 2 mill., 2 datterselskaper), selg 20/30/40 %, aksjekurs, kvartalsrapporter med 5 % vekstkrav, aksjonærpress, utbytte, emisjon, og du kan bli sparket hvis aksjonærene har flertall

Endringer i fase 4:
- Lånegrensen vokser med selskapet (30 % av verdien), med lån på 250k og 1 mill.
- Selskapsverdien inkluderer nå datterselskapenes eiendeler.
- Utbytte gir deg privat formue (brukes i fase 5).
- Simulering (enkel strategi): ca. 1 mill./mnd etter 4 år, børsnotert etter 2–3 år, noen tusen ansatte.
- Siden har blitt lang – vurder faner eller meny for å dele opp visningen.

## Fase 5 – Sent i spillet
- [x] 17 Personlig liv – alder, stress (fra arbeidsmengde og kriser, ned med fritid, ferie og eiendeler), helse, omdømme som leder (påvirker selskapets omdømme og verdi), toppsjeflønn, privat formue, 8 eiendeler fra leilighet til privat øy, ferie, veldedighet, partner som trenger fritid, skilsmisse, utbrenthet
- [x] 16 Arv og etterfølger – du eldes (1 år = 360 dager), barn med talent som kan læres opp, pensjon fra 55 år, risiko for død fra 68 år, etterfølger: barn (spill videre som neste generasjon), ekstern toppsjef eller salg. Familiens historie og sluttskjerm med oppsummering.

Endringer i fase 5:
- Hastighetene 10x og 20x er lagt til, siden et liv varer mange spillår.
- Din effektivitet avhenger av talent og stress (over 50 i stress gir mindre arbeid per time).
- Ny fane: Privatliv (tast 6). Logg og prestasjoner er nå tast 7.
- Simulering: et dynasti over 70 år med tre generasjoner fungerer. En spiller som aldri tar fri, får høyt stress og kan dø tidlig.

## Fase 6 – UI-forbedringer
Numrene viser til UI-gjennomgangen. Foreslått rekkefølge: grunnmuren først (1, 2, 3), så toppfelt og Drift (5, 6, 8, 10), så resten.

Grunnmur
- [x] 1 Tegn bare fanen som vises – ikke alle sju hver spilldag (bedre ytelse, nedtrekkslister lukker seg ikke)
- [x] 2 Lås opp fanene gradvis – Konsern og børs når første datterselskap er innen rekkevidde, Privatliv senere, med «Ny!»-merke
- [x] 3 Kompakte varsler som kan lukkes og som tar deg til riktig fane ved klikk

Toppfelt og Drift
- [x] 5 Mindre trangt toppfelt – pause/spill og én hastighetsvelger i stedet for sju knapper
- [x] 6 Nøkkeltall i toppfeltet – månedens resultat med pil, år og alder, liten stressindikator
- [x] 8 «I går» som nøkkeltallskort (kunder, solgt, resultat, kassa) med pil mot dagen før
- [x] 10 Flere grafer – inntekt mot kostnad per måned, markedsandel over tid, større aksjekurs

Forklaringer
- [x] 12 Kort innføring for nye spillere – tre–fire hint de første dagene

Konsern og kart
- [x] 14 Bedre kart – mer realistiske konturer, zoom på Europa, informasjon ved hover
- [x] 15 Sortering og filtrering av konsernlisten – etter resultat, land og nivå, klikk på land i kartet filtrerer

Utseende og tilgjengelighet
- [x] 16 Mer visuell identitet – ikoner per fane og seksjon, egen farge per område (ingen illustrasjon)
- [x] 18 Tilgjengelighet – ikoner/tegn i tillegg til rød/grønn, beskjeder til skjermlesere, valg av lys modus
- [x] 19 Bunnmeny med faner på mobil, og bedre tabeller på smal skjerm
- [x] 20 Innstillinger – flere lagringsplasser, eksport/import av lagring, lyd, standardhastighet og en «Start på nytt»-knapp

## Fase 7 – Testspilling og trygghet
- [x] 1 Utviklerpanel for testspilling – skjult bak en hurtigtast: hopp fram i tid (f.eks. 30/90/360 dager), gi deg selv penger, utløs hendelser, lås opp alle faner. Så du kan teste sene deler av spillet uten å spille i timevis.
- [ ] 1b Testspill og juster balansen – spill et helt løp, noter hva som er kjedelig, urettferdig eller uklart, og juster tallene i `js/config.js`
- [x] 2 Automatiske tester for spillmotoren – kjøres med én kommando (Node, ingen avhengigheter). Dekker blant annet økonomi og regninger, konkurs, lagring/oppgradering av gamle lagringer, konsern og børs, arv og generasjonsskifte.

## Fase 8 – Tempo i starten
Fra testspilling: starten går for fort, og dagene går litt for raskt.
- [x] 1 Tregere dager – 1x = 2,5 sekunder per dag, de andre hastighetene skaleres likt (2x = 1,25 s, 5x = 0,5 s, 10x = 0,25 s, 20x = 0,125 s)
- [x] 2 Pause med månedsrapport – ved månedsslutt pauser spillet og viser inntekt, kostnader, resultat, hva som endret seg og ett råd. Kan slås av i innstillingene.
- [x] 3 Kalender i stedet for dagnummer – f.eks. «Mandag 3. mars, år 1»
- [x] 6 Nye faner ved milepæler i stedet for antall dager – f.eks. «Ansatte» etter en hel måned med overskudd, «Konsern» ved 250 000 kr

## Fase 9 – Bedre Drift-fane
Fanen skal svare på «hva bør jeg gjøre nå?». Forslag og skisser i designsystemet: https://claude.ai/artifact/SSrPK4b5s41s35Rd7wJRim
- [x] 1 Statusfelt øverst – rådet fra `Advisor.advice` vises i Drift med tone (rød/gul/nøytral) og én knapp til løsningen (betal, til timene, til Finans). Reglene i rådgiveren må gi tone og handling, ikke bare tekst.
- [x] 2 Balanse i én figur – forventede kunder, ønsket produksjon og kapasitet som tre stolper, med lager og én setning om du lager for lite eller for mye. Erstatter «Forventede kunder» og «På lager» i fakta-listen og kapasitetshintet.
- [x] 3 Prisen viser hva den gjør – hintet viser margin i prosent, forventede kunder ved denne prisen og konkurrentenes snittpris (når Marked er låst opp)
- [x] 4 Fjerne det som står to steder – KPI-kortet «Kassa» byttes med «Tapte kunder», «Resultat denne måneden» tas ut av fakta-listen (står i toppfeltet), «Solgt totalt» flyttes til Logg
- [x] 5 «Lag det kundene trenger» – en bryter som setter produksjonen lik forventede kunder hver dag (+5 %), så du slipper å justere for helger og hendelser. Du kan fortsatt styre selv.
- [x] 6 Ingen tomrom mellom kortene – kortene i Drift har ulik høyde, så det blir hull i rutenettet. Pakk dem tettere, eller legg «Din tid» rett under «I går».
- [x] 7 Synlige pengebevegelser – kassa blinker kort grønt/rødt når den endres, og en liten «+1 350 kr» flyter opp ved saldoen
- [x] 8 Verdier i grafen – dato og beløp når du holder musa over, en kort oppsummering under grafen («Kassa har økt fra … til … siste 30 dager»), og store hendelser merket som prikker

## Fase 10 – Oppgradering av spillet
Numrene viser til gjennomgangen av hele spillet. Foreslått rekkefølge: kode og ytelse først (18, 19), så økonomi og innhold (10, 3, 6, 11, 9, 8, 12), og til slutt grensesnitt (14, 15, 16, 17).

Spillmekanikk og innhold
- [x] 3 Hjemmebedriften kan vokse – flere utsalgssteder, større lokale, egen kjede, så starten ikke blir uviktig når konsernet tar over
  - Kortet «Vekst» i Drift: opptil 20 utsalgssteder (+80 % kunder hver, egen husleie og papirarbeid) og tre størrelser lokale (mer produksjon, høyere husleie)
- [x] 6 Balanse senere i spillet – større mål og dyrere muligheter etter hvert, så pengene ikke bare hoper seg opp når konsernet flater ut
  - Konsernadministrasjon koster mer jo flere selskaper (de to første er gratis, deretter 4 000 kr × antall^1,3 i måneden)
  - Fem megaprosjekter i Konsern (25–100 mill.): hovedkontor, logistikksenter, mediehus, forskningssenter og familiestiftelse
- [x] 8 Flere og bedre hendelser – hendelser som henger sammen over tid (rettssak, storkunde), og hendelser knyttet til sesong og bransje
  - Sesong per bransje (kaffe selger best om vinteren, klær før jul) og faste dager: 17. mai, Black Friday, julehandel, romjul, fellesferie
  - Hendelser som henger sammen: rettssak (forlik eller dom 30–60 dager senere), storkunde (vurderes etter 60 dager), oppfølging fra Skatteetaten
  - Bransjehendelser: hetebølge og NM i barista for kaffebaren, viralt plagg og kopivarer for klesmerket. Kaldt vær bare om vinteren
- [x] 9 Ansatte når det blir mange – flere roller, opplæring, og team/avdelinger eller en leder for de ansatte, så listen ikke blir uhåndterlig
  - Ny rolle personalleder: tar seg av 8 ansatte, som gir halvparten så mye papirarbeid og blir mer motivert
  - Kurs gir +1 ferdighet etter 10 dager borte (men høyere lønnskrav). Lønnsøkning til alle. Listen er gruppert etter rolle
- [x] 10 Økonomi som henger sammen – skatt også for hjemmebedriften, flere typer lån, rente på penger i kassa
  - 22 % skatt på overskuddet i Norge, med fradrag for tidligere underskudd. Datterselskapene skattes fortsatt i sine land
  - Banklån, gründerlån (5 %, bare første år) og investeringslån (7 %, fem år, krever verdi på 1 mill.)
  - 2 % rente i året på penger i kassa
- [x] 11 Forsyningskjede med flere valg – faste avtaler med leverandører og forskjell på billig og god kvalitet
  - Leverandørene har kvalitet (lav −8–12 %, høy +10–12 % kunder). Lageret har en snittkvalitet
  - Fast avtale: levering hver uke i 90 dager, 10 % billigere og mer pålitelig. Du betaler for hele mengden, og oppsigelse koster 25 % av resten
- [x] 12 Privatliv med mer historie – hendelser knyttet til familien og eiendelene, barn med mer personlighet
  - Barn er ambisiøse, kreative, avslappede eller sosiale. Det påvirker opplæring, omdømmet som arving og hendelser i oppveksten
  - Hendelser for hytte, sportsbil, kunst, villa, yacht og partner (jubileum)

Grensesnitt
- [x] 14 De andre fanene får samme løft som Drift – statusfelt og råd i Marked, Konsern og Privatliv
  - Statusfelt med råd og snarvei øverst i Marked, Ansatte, Konsern og Privatliv (`Advisor.tabStatus`)
- [x] 15 Forklaring når nye faner låses opp – kort innføring for konsern, børs og arv når de dukker opp
  - Innføring øverst i fanen første gang (Marked, Ansatte, Konsern, Børs, Privatliv, Arv). Lukkes med «Skjønner»
- [x] 16 Bedre logg – filter på type og søk
  - Filter (bra, dårlig, advarsler, info) og søk med markering. Loggen holder nå 300 hendelser
- [x] 17 Statistikkside – historikk over år og generasjoner: omsetning, ansatte og formue over tid
  - Kortet «Statistikk» i Logg: graf og tabell år for år (verdi, omsetning, ansatte, formue) og liste over generasjoner

Teknisk
- [x] 18 Ryddigere kode – dele opp `js/ui.js` (ca. 1 500 linjer) og legge til tester for visningen
- [x] 19 Ytelse senere i spillet – test og forbedre med 30+ datterselskaper på 20x hastighet

## Fase 11 – Innhold, balanse og deling
Numrene viser til forslagslisten etter fase 10. Foreslått rekkefølge: balanse først (9, 8, 10), så innhold (6, 7), opplevelse (11, 12) og til slutt deling (14).

Mer innhold
- [x] 6 Forskning og produkter – bruk penger på nye produkter eller bedre kvalitet, så du har mer å konkurrere på enn pris
  - Kortet «Produktutvikling» i Marked: fem produkter per bransje (flere kunder og/eller høyere pris) og fem nivåer bedre kvalitet. Ett prosjekt om gangen
- [x] 7 Eiendom og investeringer privat – aksjer i andre selskaper eller utleiebolig med den private formuen, med egen risiko og avkastning
  - Kortet «Investeringer» i Privatliv: aksjefond (ca. 7 % i året, svinger), utleieboliger (leie + verdiøkning) og oppstartsselskaper (de fleste går konkurs, noen blir en suksess). Teller i formuen og deles ved arv

Balanse og kvalitet
- [x] 8 Klesmerket må gå an å vinne med – simuleringsboten går konkurs med klesmerket hver gang; undersøk om det er boten eller balansen, og juster
  - Det var den gamle boten: den ansatte langt flere enn bedriften tålte. Med den nye boten går klesmerket faktisk best
  - Funnet underveis: ubegrenset med selgere ga 5–9 ganger normalpris. Nå har hvert utsalgssted plass til 30 salgstimer og lokalet et visst antall produksjonstimer (30/70/160); timer ut over det gir 20 %
  - Forfalte regninger kan delbetales: dekker det minst en firedel av resten, starter fristen på nytt
- [x] 9 Bedre simuleringsbot – en bot som spiller fornuftig med begge bransjer, brukt i en fast balansetest som varsler når spillet blir mye lettere eller vanskeligere
  - `tests/bot.js` og `node tests/balance.js`. Grensene ligger i `BANDS`
- [ ] 10 Gå gjennom fase 10-tallene – skatt, utsalgssteder, megaprosjekter og faste avtaler, etter egen testspilling
  - Funn fra boten: megaprosjektene nås ikke de første 5 årene (kassa topper rundt 30 mill. fordi pengene går til datterselskaper), og skatt i utlandet tar nesten halvparten av resultatet. Venter på egen testspilling

Utseende og opplevelse
- [x] 11 Animasjoner – tall som teller opp, kort som glir inn, små effekter ved milepæler og prestasjoner
  - Pengene teller seg fram, fanene og dialogene glir inn, og små varsler (toasts) ved prestasjoner og nye faner. Kan slås av i innstillingene, og følger systemets «redusert bevegelse»
- [x] 12 Årsrapport – egen oppsummering ved nyttår med høydepunkter, grafer og hvordan det går
  - Ved nyttår blir månedsrapporten en årsrapport: omsetning, resultat, verdi og ansatte mot året før, årets prestasjoner og største hendelser. Vises alltid ved nyttår, også når månedsrapporten er slått av

Deling
- [x] 14 Dele spillet via GitHub Pages – en lenke andre kan spille fra i nettleseren
  - https://folkemel-ui.github.io/Konglomeraten/ (repository folkemel-ui/Konglomeraten, grenen main). `git push` oppdaterer siden

## Fase 12 – Mål, rivaler, mobil og deling
Numrene viser til forslagslisten etter fase 11. Foreslått rekkefølge: mål først (1), så rivaler (6) og kart (14), deretter mobil (11) og til slutt deling (15, 16).

Mål og innhold
- [x] 1 Poengsum og dynastitavle – familiens formue og prestasjoner blir til en poengsum ved slutten av spillet, med en liste over dine beste dynastier på denne maskinen
  - `js/score.js`: formue (50 000 kr = 1 poeng), 100 per prestasjon, 500 per generasjon etter den første, 20 per år; pensjonert med arving +10 %, sparket −10 %, konkurs −25 %. Sluttskjermen viser poengene og plassen, startskjermen og Statistikk viser dynastitavla (`konglomerat-hall`, 20 beste)
- [x] 6 Rivaler med personlighet – konkurrentene får navn og ansikt, svarer på priskutt og kampanjer, og kan prøve å kjøpe deg opp
  - Hver konkurrent har en leder (navn, ansikt) som er aggressiv, stolt, forsiktig eller lur. De svarer på priskutt (priskrig), kampanjer (motkampanje) og nye produkter (kopierer), med replikker i loggen og på kortet. Rivaliseringen (0–100) stiger når du presser dem, og ved 80 kan også vanlige rivaler prøve å kjøpe deg opp
- [x] 14 Bedre kart – zoom og flere detaljer på verdenskartet, og en animasjon når du etablerer deg i et nytt land
  - Zoom med musehjul, klyping og +/−, dra for å flytte (`World.zoomView/panView/clampView`). Land der selskapene går med underskudd er røde, høykonjunktur og uro får en pulserende ring, og verktøytipset viser marked, konkurranse og skatt. Nytt land: ruten tegnes, prikken spretter og en toast vises

Opplevelse
- [x] 11 Mobil og nettbrett – full gjennomgang på liten skjerm og med berøring, nå som spillet ligger på nettet
  - Sjekket alle faner i 375 px (mobil) og 768 px (nettbrett): ingen vannrett rulling. På berøringsskjerm er knappene minst 36–40 px høye og feltene 16 px (ellers zoomer iPhone inn). Én finger ruller siden over kartet, to fingre flytter og zoomer det. Trykk i grafen i Drift viser verdien, varsler (toasts) ligger nederst over fanelinjen, og fanelinjen tar hensyn til hjem-linjen på iPhone. Barn-raden i Familie krymper på nettbrett. Resten av mobilarbeidet ligger i fase 13 (undermeny, mindre toppfelt, leverandørkort)

Deling
- [x] 15 Lagringskode – flytt et spill mellom PC og mobil med en kort kode eller lenke
  - «Kopier lagringslenke» under Innstillinger: hele spillet komprimert i lenken (`#spill=K1.…`, 5–18 000 tegn, de siste 30 hendelsene i loggen). Åpnes lenken, spør spillet om det skal hentes inn. Kan også limes inn som kode. Uten server går det ikke an å lage en virkelig kort kode
- [x] 16 Del dynastiet – et lite «kort» med familiens historie og nøkkeltall som kan deles med andre
  - «Del dynastiet» i Statistikk og på sluttskjermen: et bilde (1200 x 630) med poengsum, formue, år, generasjoner, ansatte, land og generasjonene. Kan deles (på mobil), lastes ned eller kopieres som tekst med lenke til spillet

## Fase 13 – Bedre grensesnitt
Numrene viser til listen over forbedringer av grensesnittet etter fase 12 (sjekket i mobilbredde, 375 px). Passer godt sammen med punkt 11 (mobil) i fase 12.

Oversikt og rekkefølge
- [x] 1 Kortere faner med undermeny – hopp rett til Forsyning, Produkter, Konkurrenter eller Markedsføring i Marked (Marked er nesten tre skjermhøyder lang på mobil). Det samme i Konsern og Privatliv
  - Undermeny (knapper som fester seg under toppfeltet) i Drift, Marked, Konsern, Privatliv og Logg. Bygges fra kortenes titler, og markerer kortet du ser på
- [x] 3 Mindre toppfelt på mobil – toppfelt, varsel og nøkkeltall tar nesten en tredel av skjermen. Samle varslene i én linje med teller og nøkkeltallene i én kompakt rad
  - På mobil: dato, penger og knapper på én linje, varsel og bjelle på én linje, nøkkeltallene på én linje (172 px i stedet for rundt 250)
- [x] 4 Samlet varselsenter – én bjelle med alle varsler, råd og frister i stedet for «+5 flere varsler» øverst på hver fane
  - Det viktigste varselet står på én linje; bjellen viser antallet og åpner alle varsler og aktive effekter. På PC gikk toppfeltet fra 188 til 71 px

Lesbarhet
- [x] 5 Leverandørtabellen på mobil – kolonneoverskriftene forsvinner; vis hver leverandør som et lite kort med navn på verdiene
  - `UIKit.labelCells` kopierer kolonneoverskriftene inn i cellene, så leverandør- og konserntabellen viser navn på hver verdi på mobil
- [x] 6 Ett felles kortformat for valg – kampanjer, produkter, megaprosjekter, eiendeler og investeringer får samme oppsett for tittel, knapper og tekst
  - Alle valgkort (`.channel`): tittel til venstre, handling til høyre, forklaring under. Statuslapper («Lansert», «Bygget», «12 d igjen») bruker `UIKit.pill`
- [x] 7 Forklaring ved å holde over eller trykke – små «i»-merker ved begreper som omdømme, merkevare, papirarbeid og lånegrense
  - Ordliste i `UIKit.GLOSSARY` (20 begreper). `UIKit.addInfo` legger «i» bak kjente etiketter etter hver tegning; trykk/klikk viser forklaringen
- [x] 8 Tydeligere tall – samme format overalt (1,2 mill., 350 k), farge bare der den betyr noe, og pil opp/ned ved tall som endrer seg
  - `UIKit.fmt`: fra 1 million kort («2,5 mill. kr»), ellers fullt. Kassa i toppfeltet og loggen viser fortsatt fullt beløp

Følelsen av å spille
- [x] 9 Bedre grafer – verdier når du holder over eller trykker i statistikkgrafen, og flere linjer samtidig (for eksempel omsetning mot kostnader)
  - `UIKit.lineChart` kan tegne flere linjer med forklaring (`extra`, `legend`), og `UIKit.chartTip` viser verdier ved peker eller trykk. Statistikk viser omsetning mot kostnader og alle årets tall ved peker
- [x] 10 Hurtigtaster og snarveier – mellomrom for pause, tall for hastighet, og en oversikt under «?»
  - Nytt: V åpner varslene, og ? (tast eller knapp i toppfeltet) viser alle hurtigtastene. Mellomrom, + og −, og 1–7 fantes fra før
- [x] 12 Månedsrapporten åpner øverst – nå hopper den ned til Fortsett-knappen, så du må rulle opp for å se tallene
  - Fortsett-knappen får fokus uten å rulle. Det samme i Del dynastiet

Utseende
- [x] 13 Illustrasjoner og ikoner – små tegninger for bransjer, land, eiendeler og produkter
  - Emoji-ikoner (`icon` i config) for bransjer, sektorer, eiendeler, produkter og megaprosjekter; land får et merke med landkode (flagg vises ikke på Windows). `UIKit.icon/titled/countryBadge`
- [x] 14 Bedre lyst tema – gå gjennom kontrast og farger i det lyse temaet
  - Oransje, grønt og gult er gjort mørkere i lyst tema, så all tekst har minst 4,5:1 kontrast mot panel og bakgrunn (før 3,3–4,5)

## Fase 14 – Sent i spillet, romfart og app
Numrene viser til forslagslisten etter fase 13. Bakgrunn: balansetesten viser at median verdi går fra 1,3 mill. (år 1) til 44 mill. (år 2) og 363 mill. (år 5), med 27 mill./mnd i overskudd. Et liv varer rundt 40 spillår, så pengene trenger noe å gjøre. Foreslått rekkefølge: innhold og grep i spillet først (2, 6, 8, 15), så teknisk (18, 19, 20).

Innhold
- [x] 2 Romselskap – et stort mål for pengene sent i spillet. Start et romselskap som først utvikler deler til et romskip (v1: motor, skrog, styring osv.), og bygger videre derfra mot større versjoner og oppskytinger
  - `js/space.js` og kortet «Romselskap» i Konsern. Grunnlegges for 50 mill. (drift 1 mill./mnd + 0,5 mill. per ferdig versjon). Fem versjoner: testrakett, bærerakett, gjenbrukbar rakett, romstasjon og måneferd (til sammen ca. 2,5 mrd.)
  - Hver versjon: 4–5 deler som utvikles (høyst to om gangen) og får en kvalitet på 55–100 % (+8 % med forskningssenteret). Svake deler kan testes på nytt (30 % av prisen). Så bygges raketten, og oppskytingen lykkes med en sjanse ut fra delene (minus en risiko som øker per versjon)
  - Mislykket: raketten må bygges på nytt, den svakeste delen blir bedre. Vellykket: omdømme, selskapet blir verdt 3–10 % mer, og fra bæreraketten inntekter (6–25 mill./mnd). 250 poeng per versjon, tre nye prestasjoner, og råd når raketten er klar
- [x] 6 Daglig leder for hjemmebedriften – en du ansetter som styrer pris, produksjon og innkjøp, så du slipper å styre alt selv når konsernet tar over. Drift kan da vise en kort oversikt
  - `js/manager.js` og et valg i Vekst-kortet (når Ansatte er låst opp). Lønn 25 000 kr/mnd + 3 000 per ekstra utsalgssted
  - Lederen jobber 10 timer selv og fordeler dem hver dag (nok til papirarbeidet, resten der det gir mest), justerer prisen hver uke og slår på automatisk produksjon og innkjøp. Dine egne timer settes til 0 og frigjøres til konsernet og familien
  - Pris og produksjon er låst i Drift så lenge lederen styrer. Simulering: lederen styrer bedre enn starttimene, men koster netto rundt 15–20 000 kr/mnd tidlig i spillet – den lønner seg når timene dine trengs andre steder
  - Den korte oversikten i Drift tas i fase 15 (punkt 1 og 5)
- [x] 8 Flere startbransjer – app-utvikling, matbil og verksted (sektorene finnes allerede for datterselskapene)
  - App-utvikling (lisenser til bedrifter: høy margin, 60 % på faktura, stille i helgene og i fellesferien), matbil (lav leie, kontant, sterk sommersesong, maten kastes) og bilverksted (få, gode jobber, dekkskift vår og høst). Hver med leverandører, konkurrenter, sesong, fem produkter og faste dager
  - Hendelsestekstene ligger nå i `texts` per bransje i config (vær, reparasjon, rettssak, storkunder, viral omtale). Fakturaer står som «kunder» i stedet for «butikker»
  - Startskjermen viser fem små kort, og beskrivelsen for bransjen du har valgt under
  - Balanse (bot, 16 spill): alle innenfor grensene. Boten går oftere konkurs med app (3/16) og bilverksted (4/16) enn med kaffebar (1/16) og klesmerke (0/16) – bilverkstedet er det mest risikable valget. Funnet underveis: med elastisitet rundt 1 eller lite kapasitet per time lønner det seg å sette prisen 5–7 ganger høyere, så nye bransjer må ha elastisitet over 1,2 (testes)

Opplevelse
- [x] 15 «Hva skjedde mens jeg spolte?» – en kort oppsummering når du pauser etter rask spoling: viktige hendelser, endringen i kassa og nye varsler
  - Når du har spilt på 5x eller mer i minst 7 dager og setter farten ned (eller pauser), vises et kort nede til høyre: dager, kassa, selskapets verdi, ansatte og nye prestasjoner med endring, antall gode/dårlige hendelser, de seks viktigste (dårlige først, uten rutinelinjer) og rådet akkurat nå
  - Månedsrapporter og valg underveis avbryter ikke oppsummeringen; den dekker hele spolingen. Lukkes med × eller når tiden går igjen. `Advisor.catchUpStart/catchUp` (testes), `UI.showCatchUp`

Teknisk og deling
- [x] 18 Automatisk test av oppstart via lagringslenke (`#spill=`) – i dag stopper nettleserens `confirm` testen
  - Spørsmålet ved oppstart går via `ask`/`tell` i main.js. Testene svarer på forhånd med `localStorage['konglomerat-test-answer']` (`yes`/`no`), og visningstestene åpner spillet med en ekte lenke: ja henter inn, nei beholder, ugyldig lenke gir beskjed (5 nye sjekker)
- [x] 19 Oppdatere designsystemet – det speiler fortsatt fase 9
  - Fem nye komponenter i designsystemet (https://claude.ai/artifact/SSrPK4b5s41s35Rd7wJRim): undermeny, varsellinje med bjelle, valgkort med statuslapper, landkoder og «i»-forklaringer, «Mens du spolte» og bransjevalget på startskjermen. README-en har fått lyst tema, ikoner, innføringer og nye bruksregler. Fordeler og ulemper på startskjermen har fått ▲/▼, så de ikke bare vises med farge
- [x] 20 Installerbar app – PWA (installeres på mobil og PC, virker uten nett, passer med GitHub Pages). Electron senere hvis spillet skal på Steam
  - `manifest.webmanifest`, app-ikoner i `icons/` (tre stigende søyler i aksentfargen) og `sw.js`. Service workeren henter nettet først (alltid nyeste versjon) og bruker mellomlageret uten nett. Filene index.html peker på, lagres ved første besøk, så listen holder seg selv oppdatert
  - «Installer som app» i Innstillinger: knapp der nettleseren tilbyr det (Chrome, Edge, Android), ellers forklaring (iPhone: Del → Legg til på Hjem-skjerm). Fra `file://` registreres ingen service worker
  - Testet i nettleserpanelet: service workeren lagret 42 filer, og spillet lastet med serveren stoppet. Selve installeringsknappen er ikke testet (panelet tilbyr ikke installering) – sjekk på GitHub Pages etter push

## Fase 15 – Bedre oversikt
Numrene viser til tipslisten om oversikt (etter fase 14 ble planlagt). Funn i testlagringen (år 4): i Marked starter første innholdskort ca. 40 % ned på skjermen (varsellinje, innføring, «Nå bør du» og undermeny ligger over), varsellinjen og «Nå bør du» sier ofte det samme, Konsern er 3–4 skjermhøyder, og første kort i Drift er ca. 1 100 px. Foreslått rekkefølge: 2, 1, 9, så 5, 6, 8.

- [x] 1 Oversiktsfane først – én skjerm med kassa, resultat, verdi og trend, de 3 viktigste tingene å gjøre, og ett nøkkeltall per fane («Konsern: 5 selskaper uten leder»). Drift blir bare hjemmebedriften
  - Ny første fane «Oversikt» (låses opp etter første måned): kassa, resultat, verdi og formue, «Gjør nå» med de tre viktigste rådene og varslene fra alle faner (ett per emne, det som haster først), og «Fanene» med ett tall per fane og tegn når noe trenger deg. Klikk tar deg dit. Drift gir da bare råd om hjemmebedriften. Tast 1 er nå Oversikt
- [x] 2 Én kanal for råd og varsler – varsellinjen, «Nå bør du» og fanemerkene skal ikke si det samme. Det viktigste rådet vises ett sted, og varsellinjen skjules når den gjentar det
  - Varslene er flyttet til rådgiveren (`Advisor.alerts`), og hvert varsel og råd har et emne (`topic`). `Advisor.alertLine` holder unna det «Nå bør du» i fanen allerede sier, så linjen viser neste varsel, eller bare bjella. Bjella har fortsatt alle. «Vis» åpner fanen og viser kortet som løser det
- [x] 5 Dele opp det store Drift-kortet – pris og produksjon som to mindre kort, med detaljene bak «Vis mer»
  - «Bedriften» er delt i to kort: pris (med fortjeneste og kunder på én linje) og «Produksjon» (med konklusjonen fra balansen). Kostnad, konkurrentenes pris, stolpene, lageret og sesong ligger bak «Vis mer» (`details.more`). I testlagringen gikk kortet fra ca. 1 100 px til 231 + 290 px på mobil
- [x] 6 Konserntabell som viser problemene først – selskaper med underskudd eller uten leder øverst, «Ansett direktør» rett på raden, og gruppering etter land eller bransje med sumrad når det er mange
  - Ny standardsortering «Problemer først» (`Group.problemOrder`): uten leder, så underskudd (verst øverst), så de beste. Selskap uten leder har «Ansett direktør» på raden, som ansetter den beste kandidaten (`Group.bestDirector`). Fra 6 selskaper kan tabellen grupperes etter land eller bransje, og fra 12 grupperes den etter land av seg selv. Hver gruppe har en sumlinje (antall, resultat, forventet, uten leder), og grupper med problemer står først
- [x] 8 Samme rekkefølge i hvert kort – tallet som betyr noe øverst, handlingen til høyre, detaljene nederst. Også i tabeller og lister
  - Gikk gjennom alle kortene. De fleste startet alt med tallet. Produktutvikling, Oppkjøp, Megaprosjekter, Romselskap og Finansiering har fått en tallinje øverst (`.card-summary`: lansert/bygget/versjon, til salgs, gjeld og eierandel), og forklaringene er flyttet nederst. Valgkort og tabeller hadde allerede handlingen til høyre
- [x] 9 Tall i fanemerket – hvor mange ting som venter («Konsern 5»), og klikk på merket tar deg til den første
  - Tallene regnes nå i rådgiveren (`Advisor.tabCounts`), sammen med hvor det første som venter ligger. Klikk på en fane med tall åpner den der og viser kortet (f.eks. Konsern → direktørene). Antallet står også i navnet på fanen for skjermlesere

## Fase 16 – Flere private investeringer
Numrene er fra forslagslisten for investeringsmenyen i Privatliv.
- [x] 1 Fond med ulik risiko – rentefond (trygt, lav avkastning), indeksfond (som i dag), bransjefond som følger konsernets bransjer, og fond for fremvoksende markeder som svinger med valutaene
  - Seks fond i `Config.investments.funds`, hvert med egen avkastning og svingning. Bransjefondet følger endringen i konsernets omsetning (maks ±5 % i måneden), fremvoksende markeder følger snittet av valutaene ute. Det gamle aksjefondet blir indeksfondet i gamle lagringer (`Investments.migrate`)
- [x] 3 Gull og statsobligasjoner – trygge plasseringer som stiger når «Finanskrise» eller «Pandemi» slår inn, så det lønner seg å spre risikoen
  - Hvert fond har en `crisis`-effekt per måned: aksjefondene faller 5–8 %, gull stiger 5 % og obligasjoner 1,5 %
- [x] 5 Mer liv i boligene – hytte, leilighet eller næringsbygg i ulike land (valuta), oppussing som øker verdien, hendelser som vannskade og tomme måneder, og boliglån med boligen som sikkerhet
  - Leilighet, feriebolig (i stedet for hytte, som alt finnes under Eiendeler) og næringsbygg i ni land. Prisen følger kostnadsnivået, verdien følger valutaen. Oppussing (to ganger, to måneder uten leie) gir +15 % verdi og høyere leie. Tomme måneder (oftere i krise) og skader samles i én logglinje. Boliglån opptil 60 % til 5 % rente. Renta legges til lånet når du ikke har penger, og lånet betales ved salg
- [x] 10 Porteføljekort – formue og avkastning i år øverst, graf per type investering og en enkel risikomåler
  - Nytt kort «Portefølje»: netto investert, avkastning i år (og totalt), leie per måned og risiko (vektet svingning, forsterket av lån). Graf over totalen, fond, trygt og boliger, med én rad per måned i `investments.history`. Avkastning = nettoverdi − `paidIn`
- [x] 11 Fast sparing – en valgt andel av lønna går automatisk til fond hver måned
  - Velg 0–50 % av lønna etter skatt og hvilket fond i porteføljekortet. Spares bare så lenge du har pengene

## Fase 17 – Penere investeringer
Numrene er fra forslagslisten for visningen av investeringene i Privatliv.
- [x] 1 Mini-graf i hvert fondskort – kurve for de siste 12 månedene, grønn når fondet er opp og rød når det er ned
  - Hvert fond har en kurs (`fundIndex`) som følger avkastningen også når du ikke eier det. Minigrafen er SVG (`UIKit.sparkline`) med endring siste 12 måneder
- [x] 2 Tallet stort og tydelig – verdien med stor skrift og gevinsten som en farget pille (▲ +66 k / ▼ −32 k)
  - Felles `vcard` med verdien i stor skrift og gevinsten som pille. Boligene viser endring siden kjøpet (`paid`)
- [x] 5 Tomme fond tones ned – fond du ikke eier vises mindre, de du eier løftes fram med fanens farge
  - Fond du eier står først, med fanens farge. De andre er nedtonet med «Ikke investert»
- [x] 6 Eget beløp – felt for å skrive beløpet selv, i tillegg til +100 k og +1 mill., og «Ta ut halvparten»
  - «Beløp …» åpner et felt i kortet (Enter setter inn, Escape avbryter). «Ta ut ½» og «Ta ut alt» når du eier fondet
- [x] 7 Kjøp av bolig med kort i stedet for nedtrekkslister – tre kort for boligtype (ikon, leie, prisvekst) og land med flagg
  - Tre typekort med pris i valgt land, leie, vekst og tomme måneder, og landbrikker med landkode
- [x] 8 Boligene som kort med flagg og statuslinje – verdi, leie, stolpe for hvor mye som er lånt, og merker for «Pusses opp» og «Sto tom forrige måned»
  - Landkode, verdi, leie/mnd til høyre, merker for oppussing, tom måned og skade (`lastEmpty`/`lastDamage`), og en stolpe for lånet mot lånerammen
- [x] 9 Gruppering etter land når du har mange boliger, med sum per land
  - Fra 7 boliger, med antall, verdi og leie per land
- [x] 10 Oppstartsselskapene som egne linjer med beløp og fremdriftsstolpe til svaret kommer
  - Egne linjer sortert etter når svaret kommer, med stolpe for ventetiden (`startupProgress`)
- [x] 11 Historikk over tidligere oppstartsselskaper («Fjordbyte – konkurs», «Tindra – 5 ganger pengene»)
  - De siste 12 i `startupLog`, med utfall som pille og sum for alle
- [x] 12 Fordeling som ring eller stablet stolpe – hvor stor del som er fond, trygt, boliger og oppstart
  - Stablet stolpe under tallene i Portefølje, med prosent per type
- [x] 13 Porteføljegraf med fylte flater (stablet) og tall ved hover (`chartTip`)
  - Ny `UIKit.stackChart` (stablede flater). Pekeren viser hver type, lån og netto for måneden
- [x] 15 Undermeny inni Investeringer-kortet: «Fond · Boliger · Oppstart» som faner
  - Faner med sum/antall. Investeringsvisningen er flyttet til egen fil (`ui-invest.js`)
- [x] 16 Felles kortstil i valgkortene – ikon i farget rute til venstre, tall øverst, knapper til høyre
  - `.vcard`: ikon i farget rute, tittel og tall, noe til høyre, knapper og forklaring under. Brukt i fond, boliger, oppstart og fast sparing

## Fase 18 – Dypere investeringer
Numrene er fra den andre forslagslisten for investeringsmenyen i Privatliv.
- [x] 3 Samleobjekter – kunst, vin og veteranbiler som tar lang tid å selge, men gir omdømme og lavere stress, og der verdien kan stige mye
  - `js/collect.js`: tre objekter på auksjon hver måned med et bredt anslag; den virkelige verdien ser du først etter kjøpet. Salg tar 1–3 måneder og koster 10–15 %. Gir mindre stress og prestisje (malerier). Egen fane «Samling».
- [x] 4 Tomter og utbygging – kjøp en tomt, bygg boliger over noen måneder, og selg eller lei dem ut. Mer risiko, høyere avkastning enn å kjøpe ferdig
  - `js/build.js`: boligprosjekt (4 leiligheter, 6 mnd) og næringsprosjekt (9 mnd) i alle boligland. Tomt 20 % + bygging 55 % av ferdig verdi; forsinkelser koster 4 % og stopper byggingen hvis du mangler penger. Ferdig: selg eller behold og lei ut.
- [x] 6 Markedet beveger seg i sykluser – gode og dårlige år for børs og boliger, og en rente som går opp og ned (boliglånsrenta følger med)
  - Syklus på 6–10 år (`Config.investments.cycle`) som påvirker aksjefond, boligpriser og samleobjekter. Renta (2–7 %) følger syklusen; rentefondet følger renta, obligasjoner faller når den stiger, boliglån = rente + 1 %. Vises øverst i Portefølje.
- [x] 8 Utbytte fra fond – indeksfondet og rentefondet betaler ut litt hvert år, og du velger om det skal reinvesteres eller tas ut
  - Utbetales i desember (2,5 % og 3 %). Avkrysning på fondskortet; utbytte tatt ut regnes som penger ut av porteføljen.
- [x] 17 Investeringer på Oversikt – ett tall og varsler (f.eks. «Boliglånet er over 80 % av rammen») på Oversikt-fanen
  - Privat formue-tallet tar med investeringene og markedsfasen. Varsler for boliglån over 80 % av rammen, bygg som står stille og ferdige prosjekter.

## Fase 19 – Bedre månedsrapport
Numrene er fra forslagslisten for månedsrapporten.
- [x] 1 Hvor pengene gikk – stolpe med kostnadene delt opp (lønn, varer, husleie, markedsføring, renter, skatt), med det som økte mest markert
  - Alle kostnader går gjennom `Engine.addCost(state, beløp, kategori)` (kategoriene i `Config.costCategories`). Den som økte mest (minst 10 % og 1 000 kr) får et merke.
- [x] 2 Hjemmebedriften og konsernet hver for seg – to kolonner eller faner når du har datterselskaper
  - To kolonner med inntekt, kostnader og resultat; datterselskapene med skatt.
- [x] 5 Privatøkonomi i en egen linje – lønn ut, formue, avkastning på investeringene og stress
  - Vises når Privatliv er låst opp. Avkastningen er endringen i gevinsten siden forrige måned.
- [x] 7 Hendelser gruppert og med ikon – Drift, Konsern, Ansatte, Privat, og «Vis alle» når det er flere enn fem
  - Logglinjer får et område med `Engine.inArea` rundt modulene i tick og rundt handlingene i main.js.
- [x] 12 Stemning etter resultat – tydelig overskrift og farge («Rekordmåned! 🎉», «Tung måned», «Stabilt»)
  - Åtte stemninger (`Advisor` `mood`), og rammen på rapporten får samme farge.
- [x] 13 Rekorder – «Beste måned noen gang», «Første måned med overskudd», «Høyeste omsetning hittil» som merker
  - `state.records` (gamle lagringer starter fra månedshistorikken). Den første måneden setter bare nivået.
- [x] 14 Mindre avbrytende – velg mellom dialog, lite varsel i hjørnet med «Åpne», eller av
  - Valget finnes i innstillingene og nederst i rapporten. Årsrapporten vises fortsatt alltid.

## Fase 20 – Penere faner
Numrene er fra forslagslisten for UI-oppgraderinger etter fase 19.
- [x] 1 Gjeldsoversikt i Finans – kort per lån med restgjeld, rente, måneder igjen og framdriftsstolpe
  - Pluss nøkkeltall øverst: gjeld mot taket, avdrag og renter, renter forrige måned og kassa.
- [x] 2 Graf for gjeld og kassa over tid i Finans, med rentekostnad per måned
  - Nytt kort «Gjeld og kassa». Månedshistorikken lagrer nå `debt`.
- [x] 3 Eierskap som ring eller stolpe i investorkortet (du / investor)
  - SVG-ring. Investorteksten viste negative dager etter børsnotering; rettet.
- [x] 4 Finans bruker bredden – lån og investor side om side, nøkkeltall øverst som i Portefølje
- [x] 5 Ansatte som kort med initialer, stjerner, rolle og små målere for motivasjon og lojalitet, i rutenett på bred skjerm
  - Søkerne også som kort, med «Rimelig»/«Dyr» mot markedslønna.
- [x] 8 Leverandørene som valgkort – pris, kvalitet og leveringstid som små stolper, den beste markert
- [x] 11 Datterselskapene med minigraf for resultatet, sortering og filter for land og bransje
  - `sub.profitHistory` (12 måneder) fra `Group.monthEnd`.
- [x] 14 Loggen med filter (Drift, Ansatte, Konsern, Privat) og søk, gruppert per dag
  - Viser de 300 nyeste linjene; resten med søk eller filter.
- [x] 15 Statistikkgrafen viser måneder når det bare finnes ett år
  - Månedshistorikken lagrer verdi, ansatte og formue.
- [x] 17 Tydeligere kontantstrøm-graf i Drift – forklarte prikker for regninger og innbetalinger, og tekst ved peker
  - Stiplet linje med forventet kassa de neste 30 dagene. Aksen starter ikke på null når kassa er langt over.

## Fase 21 – Konsernet vokser sammen
Numrene er fra forslagslisten etter fase 20.
- [x] 5 Forskning på tvers av konsernet – en felles FoU-avdeling som gir datterselskapene i samme bransje bedre produkter
  - Kortet «Felles forskning» i Konsern: fem nivåer per bransje, +8 % omsetning per nivå for alle datterselskapene i bransjen. Datterselskaper i samme bransje som hjemmebedriften får +3 % per produkt utviklet hjemme, og hjemmebedriften får +2 % kunder per nivå.
- [x] 8 Rangering mot rivalene – en liste over de største konsernene der du klatrer
  - Kortet «Rangering» i Konsern: 14 oppdiktede konsern fra 5 mill. til 400 mrd. som vokser hver måned. Du måles på selskapsverdien og får beskjed i loggen når du går forbi noen eller faller.

## Fase 22 – Mer å bygge
Numrene er fra listen over deler av spillet som kan utvides.
- [x] 1 Flere hjemmebransjer – bakeri, verksted eller app-selskap som startbransjer med egne regler
  - Bakeri som sjette startbransje (verksted og app fantes fra før). Egen regel: halvparten av svinnet selges for 40 % av prisen på kvelden. Fullt i desember og på lørdager, egne produkter og hendelsestekster.
- [x] 3 Utsalgssteder med beliggenhet – sentrum, kjøpesenter eller forstad med ulik husleie, kunder og sesong
  - Velg nabolag, sentrum, kjøpesenter eller forstad når du åpner et nytt utsalgssted (Vekst i Drift). Ulik pris, husleie og kunder, og sentrum er rolig i helgene mens kjøpesenteret er fullt i helgene og i desember. Gamle utsalgssteder blir «nabolag».
- [x] 5 Flere markedsføringskanaler – sosiale medier, sponsing og lojalitetsprogram med effekt som bygger seg opp over tid
  - «Faste programmer» i Markedsføring: fast i sosiale medier, hovedsponsor (omdømmet stiger) og lojalitetsprogram (3 % av salget, konkurrentene tar færre kunder). Effekten bygges opp over måneder og faller sakte når du stopper.
- [x] 10 Flere land og regioner – Midtøsten, Afrika og Sør-Amerika med egne risikoer (valutakrise, politisk uro)
  - Emiratene, Nigeria, Sør-Afrika og Argentina. Hvert land har en sjanse per måned for valutakrise (valutaen faller 25–40 %) og politisk uro (−40 % omsetning i 60 dager), vist som «Risiko» i landet. Egen tilfeldighet, så de gamle landene svinger som før.
- [x] 13 Flere megaprosjekter – hovedkontor, forskningssenter og logistikksenter med varig effekt
  - De tre fantes fra før, så det kom fire nye: bedriftsakademi (direktørene gir 6 % mer), datasenter (40 % mindre papirarbeid), containerhavn (+8 % for datterselskapene i utlandet) og landemerke i sentrum (+15 % verdi og 1,5 mill. i leie hver måned).
- [x] 14 Romselskapet videre – satellitter som gir inntekt, månebase eller romturisme etter raketten
  - «Virksomhet i rommet» i Romselskap: satellitter etter bæreraketten (nettverkseffekt, romskrot), romturisme i tre nivåer etter romstasjonen (ulykker stanser den en stund) og månebase i tre trinn etter måneferden (+15 % verdi, poeng og to nye prestasjoner).
- [x] 16 Eiendeler som betyr noe – yacht, privatfly og kunstsamling som gir omdømme, nettverk eller mindre reisetid
  - Kunstsamlingen holder selskapets omdømme 5 høyere, yachten gjør oppkjøp 10 % billigere, og privatflyet gjør at datterselskaper du leder selv tar 40 % færre timer. Fordelen står på kortet i Privat.

## Fase 23 – Leverandører og dynastiets historie
Numrene er fra listen over nye features etter fase 22.
- [x] 8 Leverandører du kan kjøpe – kjøp grossisten din, så blir råvarene billigere og ingen kan stenge leveransen
  - «Kjøp» på leverandørkortene i Marked (vises når du har råd til halve prisen). Prisen er rundt tre års normalt varekjøp i bransjen. En egen leverandør gir 22 % billigere råvarer, 99 % pålitelighet, kan ikke stenges eller gå konkurs, tjener 0,8 % av kjøpesummen i måneden på andre kunder og teller med i selskapsverdien. Kan selges for 70 %. Ny prestasjon «Hele kjeden».
- [x] 20 Tidslinje for dynastiet – viktige øyeblikk på en tidslinje (første overskudd, børsnotering, måneferd, generasjonsskifter)
  - Kortet «Dynastiets historie» i Logg, gruppert per år, med filter for de store øyeblikkene. Milepælene hentes fra prestasjonene, rangeringen og selskapsverdien, og generasjonsskifter, dødsfall, bryllup, barn, skilsmisser, megaprosjekter, oppskytinger, leverandørkjøp og slutten på spillet legges til der de skjer. Gamle lagringer fylles ut med det som er kjent fra før.

## Fase 24 – Verdikjede, nye sektorer, lyd og nyheter
Numrene er fra listen over områder som kan utvides etter fase 23-planen.
- [x] 5 Vertikal integrasjon – bygger videre på leverandørkjøpet i fase 23: egne datterselskaper leverer råvarer til hverandre og til hjemmebedriften
  - Kortet «Verdikjeden» i Konsern med ni lenker (`Config.group.chains`): bakeri, dagligvare, rederi, verksted og app gir lavere varekostnad til bestemte sektorer, energi gir lavere faste kostnader for alle, hotell gir flere kunder, media gir omdømme hver måned og bank gir billigere nye lån. Full effekt ved 10 nivåer i leverandørsektoren. Hjemmebedriften får billigere råvarer når bransjen står på listen.
- [x] 11 Flere sektorer for datterselskaper – rederi, energi, media, bank, eiendomsutvikling og dagligvare, hver med sitt særpreg
  - Rederiet følger markedssyklusen, energi svinger nesten ikke, media gir omdømme, bank gir billigere lån, eiendom stiger i verdi hver måned (opptil det dobbelte) og dagligvare merker bare en fjerdedel av kriser og uro. Egne tall for hvor godt de passer i hvert land, og særpreget vises når du starter et selskap.
- [x] 26 Lyd og musikk – bakgrunnsmusikk og egne lyder for salg, månedsslutt, rekorder og kriser
  - `js/ui-sound.js` lager lyden i nettleseren. Musikken skifter mellom rolig, gode tider og krise etter hvordan det går. Innstillinger for lydeffekter, musikk og volum.
- [x] 27 Avis/nyhetsfeed – overskrifter om deg, rivalene og verden, laget fra loggen og hendelsene
  - «Kapitalposten» i Oversikt: nyheter fra tidslinjen, konkurrenter som kommer og går konkurs, rangeringen, valutakriser og uro i alle land, markedssyklusen, rekorder, rivaler som vokser og småsaker hver måned.
- [x] 28 Kart med mer liv – byer, ruter mellom datterselskapene og hendelser som vises på kartet
  - Datterselskapene fordeles på flere byer i hvert land (Bergen, Hamburg, Los Angeles …), med prikker og navn når du zoomer inn. Verdikjeden vises som bevegelige ruter mellom landene, og siste nytt fra et land vises som et ikon på kartet og i landpanelet.

## Fase 25 – Ryddigere og mer levende grensesnitt
Numrene er fra listen over forbedringer i design og UI etter fase 24.
- [x] 1 Lavere toppfelt på PC – dato, kassa og tidskontroller på én linje, varselet inn i bjella
  - Fra 1000 px står dato, varsellinje, nøkkeltall, kasse og tid på én linje, fanene under. Ukedagen skjules når det er trangt.
- [x] 2 Fanene får plass – korte navn, «Mer ▾»-meny eller rulle-piler når fanene ikke får plass
  - Korte navn når de lange ikke får plass (`fitTabs` i ui.js), og en glidende kant hvis det fortsatt er trangt. Valgt fane rulles fram.
- [x] 4 Færre og tydeligere badges – rødt bare for det som haster, dempet prikk for nytt
  - Rødt tall bare for `bad`, gul prikk for advarsler og grå prikk ellers. Antallet står fortsatt i skjermlesernavnet.
- [x] 6 KPI-kort med mindre tomrom og minigraf ved tallene
  - `UIKit.kpiCards` oppdaterer kortene på stedet med minigraf for de siste 12 månedene (Oversikt og Finansiering).
- [x] 7 Felles rutenett for kortene – fast rutenett med to kolonner på PC, like kort side om side
  - Fra 1200 px er siden bredere, og kort med klassen `pair` står side om side (produktutvikling og markedsføring, verdikjeden og forskning, børs og megaprosjekter).
- [x] 11 Glidere for pris, produksjon, timer og lønn, med knappene til finjustering
  - `UIKit.range`/`setRange`. Timeradene bygges én gang, og lønnskortet tegnes ikke på nytt mens du drar (`UIKit.sliding`).
- [x] 12 Egen bekreftelsesdialog i spillets stil, og «Angre» ved små handlinger
  - `UIKit.ask(tekst, { title, ok, danger }, vedJa)` erstatter `confirm`. Små handlinger (ansette, si opp, lønnsøkning, kurs, kampanjer, bestilling, lager, avtaler, utsalgssted, lokale, daglig leder) går gjennom `undoable` i main.js og gir et varsel med «Angre» samme dag.
- [x] 13 Én tydelig hovedhandling per kort, resten som sekundære knapper
  - Hovedknapp på nytt utsalgssted, bestilling hos valgt leverandør og søkeren som gir mest ferdighet for pengene.
- [x] 14 Tall som forklarer seg selv – etiketter og verktøytips i toppfeltet
  - «Resultat nov.» med inntekter og kostnader i verktøytipset, «Kasse» over pengene, stress med forklaring.
- [x] 16 Enhetlige tall – kort form overalt, fullt beløp bare i detaljer
  - Kassa i toppfeltet og nøkkeltallene bruker kort form, fullt beløp i verktøytipset.
- [x] 17 Stolper med farge etter nivå og en kort forklaring
  - `UIKit.levelBar` for papirarbeid og gjeldstaket. Stress, helse og omdømme er grønne når alt er bra.
- [x] 18 Animerte tall – kassa og resultat teller og blinker grønt eller rødt (respekterer redusert bevegelse)
  - `UIKit.countTo` i toppfeltet og nøkkeltallskortene.
- [x] 19 Feiring ved store øyeblikk – egen helskjerm for børsnotering, måneferd, generasjonsskifte og førsteplass
  - Nye store øyeblikk i tidslinjen gir en egen skjerm med konfetti og lyd (`checkCelebration` i ui.js). Spillet pauses til du trykker «Fortsett». Starten, slutten og dødsfall feires ikke.
- [x] 20 Illustrasjoner per bransje – SVG-motiv i Drift som vokser med utsalgsstedene
  - Garasjen, lokalet (tre størrelser) eller matbilen, med ett lite bygg per utsalgssted og en globus når du har datterselskaper (`renderScene` i ui-drift.js).

## Fase 26 – Bedre verdenskart
Numrene er fra listen over forbedringer til verdenskart-kortet.
- [x] 1 Større kart – over hele bredden, med landpanelet som en skuff under eller over kartet
  - Kartet går over hele kortet. Landet du har valgt, vises i en skuff under kartet som kan skjules.
- [x] 2 Tegnforklaring – hva grønn, rød, oransje og de stiplede linjene betyr
  - Under kartet, med en egen linje for fargene i kartmodusen som er valgt.
- [x] 3 Hjemlandet synes alltid – eget symbol for hovedkontoret, med ring for overskudd eller underskudd
  - Et hus på prikken i Norge, med grønn eller rød ring etter resultatet i hjemmebedriften.
- [x] 4 Navn som ikke kolliderer – skjules når det er trangt, vises ved peker, eller samles i klynger
  - `World.layoutLabels` prøver over, til høyre, til venstre og under prikken. Valgt land, hjemlandet og land med selskaper får plass først, og navn uten plass vises ved peker.
- [x] 5 Færre linjer – verdikjeden av og på med en bryter, eller bare for valgt land
  - Med bryteren av (standard) vises bare rutene til og fra landet du har valgt.
- [x] 7 Kartmodus med farger på landene – resultat, antall selskaper, hvor godt bransjen passer, risiko eller skatt
  - `World.mapValue(state, land, modus, bransje)` og `World.MAP_MODES`. «Passer for bransjen» bruker bransjen som er valgt i «Start ny virksomhet».
- [x] 8 Landgrenser og bedre konturer – trykk på selve landet, ikke bare prikken
  - Grove konturer for de 13 landene i `MapData.countries` (`World.COUNTRIES`), tegnet oppå kontinentene.
- [x] 12 Selskapene i landet som en liste – resultat, nivå og knapper, som en mini-konserntabell
  - Navn, nivå, resultat forrige måned og «Utvid», med merke for selskaper uten leder.
- [x] 13 Kortere landdetaljer – faktaradene som brikker, så «Start ny virksomhet» kommer høyere opp
- [x] 15 Graf per land – resultatet de siste 12 månedene og kurven for valutaen
  - `World.marketStats` summerer `profitHistory` for selskapene i landet. Valutakursen lagres ved hver månedsslutt i `state.fxHistory` (høyst 12).

## Fase 27 – Et kart som ser riktig ut
Numrene er fra forslagslisten etter fase 26.
- [x] 1 Ekte kartdata – forenklede, ekte grenser for alle land (lagret i prosjektet), så landene passer med kystlinjene
  - Natural Earth 1:110 mill. (fri til all bruk), forenklet med `tools/mkmap.py` til `js/map-data.js` (`MapData.world`, `codes`, `labels`). Tegnes med Natural Earth-projeksjonen (`World.project`).
- [x] 2 Prikkene på riktig sted – regnes fra midten av landet eller hovedstaden med samme projeksjon, og navnet havner ikke oppå prikken
- [x] 3 Alle land tegnes – land uten marked i dempet farge, markedslandene med tydelig kant også uten farge
- [x] 4 Bedre Europa-utsnitt – fra Storbritannia til Tyrkia, ikke bare Skandinavia
- [x] 5 Ryddigere linjer – tynne buer samlet i Norge som lyser opp når du peker på et land
- [x] 6 Hav og rutenett – svak gradient i havet og et svakt gradnett
- [x] 7 Mykere fargeskala – flere trinn, nøytral grå rundt null og tydelig skille mot land uten selskaper
- [x] 9 Navn i to nivåer – store land får navnet på landet, små ved prikken med en tynn strek når det flyttes
- [x] 10 Myk zoom – musehjul og dra for zoom og panorering, glidende overgang mellom Verden og Europa
  - Musehjul og dra fantes fra før; nå glir knappene (Verden, Europa, + og −) over på 0,4 s (`animateTo`), uten animasjon når den er slått av.
- [x] 11 Valgt land lyser opp – lysende kant på landet i skuffen, resten av kartet dempes litt
- [x] 13 Nye land på kartet – svakt «+» på land du kan etablere deg i når du har råd
- [x] 14 Lyst tema – kartfargene skal fungere i både mørkt og lyst tema
- [x] Mindre prikker – prikkene vokser med antall nivåer (opptil 20 px pluss ring) og tar for mye plass; hold dem små og med fast størrelse, og vis antallet som et lite tall i stedet

## Fase 28 – Kartet lever
Numrene er fra forslagslisten etter fase 27.
- [x] 13 Handelsruter med flyt – små prikker som beveger seg langs verdikjeden, raskere jo sterkere den er
  - Prøvd med prikker som gled langs rutene, men det så urolig ut. Ble i stedet rolige, hele linjer uten animasjon, tykkere jo sterkere kjeden er, som lyser opp når du peker på landet.
- [x] 14 Klynger når du zoomer ut – mange byer i et land samles til én prikk
  - `World.cityGroups(state)`. Zoomet ut: én prikk med antall byer; zoomet inn: hver by med navn.
- [x] 15 Kartet i Oversikt – et lite kart med de viktigste tallene, og et trykk tar deg til Konsern
  - `UIGroup.miniMap(boks, state)`, vises når Konsern er låst opp og du har datterselskaper.
- [x] 16 Tidsreise på kartet – en glider viser hvordan konsernet spredte seg år for år
  - Årsoppgjøret lagrer `markets` (selskaper per land) i `state.yearHistory`. `World.mapTimeline(state)` gir ett punkt per år; gamle lagringer anslås ut fra `foundedDay`. «Spill av» går gjennom årene.

## Fase 29 – Ryddigere Konsern og børs
Numrene er fra forslagslisten for Konsern og børs etter fase 28.
- [x] 1 Dele fanen i to – underfaner for «Konsern» (kart, selskaper, direktører, verdikjede, forskning) og «Børs og vekst» (børs, oppkjøp, rangering, megaprosjekter, romselskap)
  - Kortene har `data-sub`, og valget huskes i `konglomerat-konsern-sub`. `UI.goTo` bytter til riktig underfane.
- [x] 2 Konsernoversikt øverst – fire nøkkeltall med minigraf: konsernverdi, resultat, antall selskaper og selskaper uten leder
- [x] 4 Handling for mange på én gang – «Ansett beste direktør til alle uten leder» og «Utvid alle med overskudd», med samlet pris før du bekrefter
  - `Group.bulkPlan(state, 'directors'|'expand')` viser planen, `Group.bulk` gjør den.
- [x] 12 Rivalens profil – trykk på en rival for å se land, bransjer og vekst, og hva som skal til for å gå forbi
  - `Rivals.profile`, `Rivals.yourGrowth` (holdes mellom −90 % og +300 %), verdien per måned i `state.ranking.valueHistory`. Land og bransjer står i `Config.rivals.list`.
- [x] 13 Kursgraf – aksjekursen de siste 12 månedene, med merker for kvartalsrapporter, utbytte og emisjoner
  - `state.stock.chart` (hver 3. dag, høyst 120) og `state.stock.events` (`Stock.mark`). Gamle lagringer får grafen fra den daglige historikken.
- [x] 18 Byggeprosjekter med fremdrift – megaprosjektene får byggetid og en fremdriftsstolpe, ikke bare kjøp med en gang
  - `days` per prosjekt i `Config.megaprojects` (30–150 dager), `state.megaBuilding`, `Projects.tick`/`finish`/`progress`. Betales ved start. Balansen er sjekket.
- [x] 19 Romselskapet får sin egen scene – et SVG-bilde av raketten som bygges del for del

## Fase 30 – Kreditt, forsikring, veldedighet og årsrapport
Numrene er fra forslagslisten etter fase 29.
- [x] 10 Kredittvurdering – en karakter fra AAA til C som styrer renta på lån, ut fra gjeld, resultat og betalingshistorikk
  - `js/credit.js` (Credit): poeng 0–100 fra gjeld, margin, purringer siste år, størrelse og forsikring. Karakteren settes ved månedsslutt og når en regning ikke blir betalt, og ganges med renta i `Engine.loanRate`. Nytt spill starter på BBB (vanlig rente). Kort i Finans.
- [x] 12 Forsikring – betal litt hver måned for å dempe brann, innbrudd og søksmål
  - `js/insurance.js` (Insurance): tre forsikringer med premie etter omsetningen, egenandel 2 000 kr. Dekker reparasjon, storm, brann, innbrudd og rettssaker (`Insurance.damage`). Brann og innbrudd er nye og bruker egen tilfeldighet. Ny kostnadskategori «Forsikring». Balansen er sjekket.
- [x] 14 Veldedighet og stiftelser – gi bort penger for omdømme og prestasjoner, med en egen arv etter deg
  - `js/charity.js` (Charity): fire formål med ulik effekt (deg, selskapet, stress), stiftelse fra 1 mill. som deler ut 5 % i året også etter deg. Gitt bort teller 1,5 ganger i poengsummen. Nye prestasjoner: Stifter, Mesén, Toppkarakter, Føre var. Kort i Privat (erstatter knappen «Gi til veldedighet»).
- [x] 16 Årsrapport – en egen skjerm ved nyttår med årets tall, høydepunkter og sammenligning med året før
  - `js/ui-year.js` (UIYear) og `#year-report`. `Advisor.yearReport(state, år)` gir måneder, beste/svakeste måned, høydepunkter fra tidslinjen og en oppsummering. Månedsrapporten har ikke lenger årsdelen («Se desember» åpner den). Tidligere år åpnes fra «Årsrapporter» i Statistikk.

## Fase 31 – Ytelse
Numrene er fra ytelseslisten etter fase 30. Målt før start: 1,7 ms per spilldag med 100 datterselskaper, 4–9 ms per tegning av en fane (Logg opptil 39 ms), lagring 64–163 kB.
- [x] 1 Raskere tallformatering – én felles `Intl.NumberFormat` i stedet for `toLocaleString` (17 ganger raskere)
  - `Engine.num(n)`. Alle 26 kall til `toLocaleString('nb-NO')` er byttet ut; teksten er den samme.
- [x] 2 Kredittvurderingen regnes ut én gang per dag, ikke for hver regning som forfaller
  - `Credit.noteLate` markerer (`dirty`), `Credit.daily` regner ut etter regningene i `Engine.tick`. Listen over purringer holdes under 40.
- [x] 3 Logg-fanen legger bare til nye linjer i stedet for å bygge alle 300 på nytt
  - Nye linjer legges øverst i dagens gruppe, de eldste fjernes nederst. Sjekket at resultatet er likt en full ombygging. Logg: median 8,8 → 2,2 ms, 90 % 32 → 4,6 ms.
- [x] 4 Statistikkgrafen og prestasjonene i Logg tegnes bare når noe er endret
  - Grafen ved nytt år/måned, ny visning, ny bredde eller hver 7. dag; prestasjonene når antallet endres.
- [x] 5 Oppslag for sektorer og markeder i stedet for å lete i listene (`Group.sector`, `World.market`)
  - `World.market` bruker et oppslag som bygges på nytt hvis `Config.markets` endres. `Group.sector` var allerede et oppslag.
- [x] 6 Tall som er like hele dagen (`fixedPerDay`, `revenueFactor`, `chainStrength`, `levelSums`) regnes ut én gang per dag
  - `Group.tick` mellomlagrer verdikjeden, etterspørselen, konjunkturen og prosjektfaktorene mens den går gjennom selskapene (`shared`). Simuleringen gir nøyaktig samme tall som før. Motoren: 1,7 → 1,0 ms per dag med 100 datterselskaper.
- [x] 7 Varsler og råd (`Advisor.alerts`, `Advisor.todo`) regnes ut én gang per spilldag
  - Én gang per tegning: `UI.render` kaller `Advisor.beginRender/endRender`, og status, råd, varsler, «Gjør nå» og fanemerker gir samme svar uten å regnes på nytt. Utenfor tegningen (og i Node) er det ingen mellomlagring.
- [x] 8 Toppfeltet og varslene tegner bare det som er endret
  - Dato bare ved ny dag, tekst og attributter bare når de endres. Fanemerkene får en nøkkel. «i»-knappene legges bare til i fanen som vises. Varslene hadde nøkkel fra før.
- [x] 9 Minigrafene i nøkkeltallskortene tegnes bare når historikken endres
  - Minigrafene hadde nøkkel fra før. Nå skriver `UIKit.kpiCards` og `countTo` heller ikke tekst, klasser eller ekstrainnhold som er uendret.
- [x] 10 Lange lister (Logg, Konsern) viser de første 50 med «Vis flere»
  - Logg: 50 linjer, «Vis flere» gir 100 til. Konserntabellen: 50 rader, «Vis alle N selskaper».
- [x] 11 Kort under skjermkanten tegnes først når de rulles fram
  - Gjelder grafene (`lineChart`, `monthChart`, `stackChart`): en graf utenfor skjermen venter til den rulles fram (`IntersectionObserver`). `chartTip` bruker `canvas.__geom`.
- [x] 12 Mindre lagring – kortere logg og ingen felter som kan regnes ut igjen
  - Loggen er 200 linjer (`Config.logLength`), og desimaltall lagres med fire desimaler (`Save.wrap`). Lagringen med 100 datterselskaper: 163 → 128 kB.
- [x] 13 Autolagring i ledig tid (`requestIdleCallback`)
  - Bare autolagringen mens tiden går (høyst 2 s ventetid). Handlinger, pause, valg og slutten lagrer med en gang.
- [x] 14 Kartdataene lastes først når Konsern åpnes – målt og droppet
  - `map-data.js` tar ca. 2 ms å lese inn. Det er ikke verdt risikoen: kartet brukes også i Oversikt, i testene og uten nett (tjenestearbeideren lagrer bare filene i index.html).
- [x] 15 Ytelsestest for visningen og fase 30-modulene i perf.js
  - perf.js har forsikring og stiftelse med, og viser størrelsen på lagringen. tests/ui.html tegner hver fane 20 ganger og feiler hvis medianen er over 16 ms (nå 1,5–3,9 ms).

## Fase 32 – Franchise, kundeklubb og tilbakekjøp
Numrene er fra forslagslisten etter fase 31.
- [x] 1 Franchise – selg retten til å drive konseptet videre mot en fast andel av omsetningen; dårlige franchisetakere skader omdømmet
  - `js/franchise.js` (Franchise, `state.franchise`, `Config.franchise`): krever 3 utsalgssteder, omdømme 55 og merkevare 15. Engangssum = halve prisen på et utsalgssted, 6 % royalty ved månedsslutt, høyst 2 per eget utsalgssted (24 i alt). Kvaliteten (0,55–1,25) trekkes med egen tilfeldighet; svake franchisetakere kan gi omdømme −3, og avtalen kan sies opp. Hver franchise tar 1,5 % av kundene hjemme, gir litt papirarbeid og bygger merkevaren. Kort i Drift (skjult til det er låst opp, også i undermenyen).
- [x] 2 Kundeklubb og stamkunder – medlemsprogram som gir faste kunder og jevnere salg mot litt lavere pris; medlemmene faller fra ved tomme hyller
  - Lojalitetsprogrammet fra fase 22 fantes alt, så det ble bygget om til kundeklubben i stedet for å lage et nytt. `js/club.js` (Club, `state.club`, `Config.club`): medlemmer melder seg inn fra dagens kunder (mot et tak på 3,5 per vanlig kunde) og handler 6 % av dagene. Stamkundene kommer i tillegg til de vanlige kundene og påvirkes ikke av sesong, støy eller konkurrenter (`Engine.walkInDemand` + `Club.demand`). De melder seg ut ved tomme hyller, for høy pris eller når klubben stoppes. Fortsatt 3 % av salget i medlemspriser. Simulert: +5–18 % kunder etter et halvt år (før: +8 %). Medlemstallet vises i Faste programmer i Marked.
- [x] 10 Tilbakekjøp av aksjer – kjøp egne aksjer for å øke eierandelen og løfte kursen
  - `Stock.buybackPlan`/`buyback`: selskapet kjøper 5 % av aksjene 3 % over kursen. Antall aksjer synker, eierandelen din stiger, og kursen løftes 2 % med en gang (og verdien per aksje trekker den videre). Minst 10 % av aksjene må være på børsen. Knapp ved utbytte og emisjon, og merket 🔁 på kursgrafen.

## Fase 33 – Fotballklubb
Numrene er fra idélisten for fotballklubben etter fase 32. Punkt 24 kom fra brukeren.
- [x] 1 Klubber til salgs – tre oppdiktede lag i 4. divisjon, med pris etter gjeld og supporterbase
  - Sentrum IL (byens lag), Fjellstad FK og Elvebakken SK, 1,5–4 mill. Kjøpes med privat formue (`Football.buy`). Kjøpt midt i sesongen: rundene som er spilt, simuleres uten penger.
- [x] 3 Kobling til sponsoravtalen – har du vært hovedsponsor for byens lag, får du kjøpe det billigere og blir godt mottatt
  - Dagene som hovedsponsor telles (`state.stats.sponsorDays`). Etter et år: 30 % rabatt på Sentrum IL og 30 % flere supportere.
- [x] 4 Lagstyrke som ett tall (1–100) med enkle delverdier (angrep, forsvar, form) – ingen enkeltspillere å styre
  - Styrken går uke for uke mot målet (`Football.parts`: budsjett, trener, akademi, stjerner, styreleder), pluss form fra siste fem kamper. Trenerstilen gir angrep/forsvar.
- [x] 5 Spillerbudsjett – glider for lønn og kjøp; høyere budsjett gir sterkere lag, men koster hver måned
  - Glider i 19 trinn fra 10 000 til 5 mill./mnd. Styrke = 10 + 9 × log2(1 + budsjett/15 000): 40 k ≈ 27, 400 k ≈ 53, 2 mill. ≈ 73.
- [x] 6 Trener – ansett en trener med egen stil og pris; kan få sparken eller bli kjøpt av andre klubber
  - Tre kandidater (fornyes hver 120. dag), fire stiler. Sparking koster tre månedslønner. Fem tap på rad gir et valg (spark eller behold). Gode trenere på topp tre kan bli kjøpt (8 % i måneden), og du får ett års lønn.
- [x] 7 Ungdomsakademi – langsiktig investering som gir billige talenter og av og til en stjerne du kan selge dyrt
  - Fem nivåer (0,4–10 mill.), +0,8 lagstyrke per nivå, 18 % sjanse per nivå for et talent ved sesongslutt (ungdomstrener × 1,5).
- [x] 8 Kamper i bakgrunnen – én kamp i uka, resultatet regnes ut fra lagstyrke og flaks, tabellen oppdateres løpende
  - Seriekamp hver søndag fra april, cup og Europa på onsdager. Målene trekkes fra en Poisson-fordeling ut fra angrep mot forsvar, med hjemmefordel. De andre lagene spiller mot hverandre hver runde.
- [x] 9 Sesong med opprykk og nedrykk – følger spillåret, med sesongoppgjør i årsrapporten
  - 14 lag, 26 runder, to opp og to ned. Oppgjør 30. november med premie til topp tre og historikk per sesong. Årsrapporten er ikke endret – sesongen står i loggen og på kortet.
- [x] 10 Cup – utslagsrunder med overraskelser og store premier
  - Seks runder fra mai, sterkere motstand for hver runde, straffer ved uavgjort. Premier fra 20 000 til 2 mill.
- [x] 11 Europa-spill for toppklubbene, med store inntekter og mye prestisje
  - Topp tre i Eliteserien: seks gruppekamper neste høst, 2 mill. per kamp, 1 mill. per seier og 10 mill. for å vinne gruppa (13 poeng).
- [x] 12 Økonomi – billetter, TV-avtale etter divisjon, drakter og premier; kostnader til lønn, stadion og reiser
  - Billetter (tilskuere = supportere × interesse, høyst kapasiteten), TV etter divisjon, drakter, premier og overganger. Kostnader: spillere, trener, akademi, stadion og reiser. Simulert: 4. divisjon taper litt, 400 k/mnd gir tre opprykk på tre år men koster 5–9 mill. fra formuen; fra 2. divisjon kan klubben gå i pluss.
- [x] 13 Stadion – bygg ut kapasiteten i 25 trinn; fulle tribuner gir mer inntekt
  - 25 trinn med byggetid (10 + 2 dager per trinn), kapasitet 600 × 1,15^trinn (ca. 20 000 plasser til slutt), pris 150 000 × 1,22^trinn.
- [x] 14 Overgangsvindu to ganger i året – kjøp en stjerne eller selg en spiller
  - Januar og juli: tre spillere til salgs (+2–8 lagstyrke, med lønn). Stjerner (høyst fem) kan selges for 80 % av verdien når vinduet er åpent.
- [x] 15 Pengesluk-advarsel – de fleste klubber taper penger; klubben som eget punkt i månedsrapporten
  - Kortet viser hva klubben taper i måneden utenom kampene, månedsrapporten har en linje «⚽ Klubben ±», og et varsel kommer når verken kontoen eller formuen dekker neste måneds lønninger. Underskudd dekkes automatisk fra formuen; ellers halveres budsjettet.
- [x] 16 Omdømme og prestisje – seire, opprykk og trofeer løfter omdømmet til deg og selskapet; nedrykk og skandaler trekker ned
  - Opprykk +3/+2 (deg/selskapet), trofeer +2 til +6, nedrykk −2/−1. Divisjon og trofeer gir varig prestisje (`Football.prestige` i `Personal.prestige`).
- [x] 18 Reklame på drakta – hjemmebedriften eller et datterselskap som draktsponsor gir flere kunder
  - Hjemmebedriften eller et datterselskap (`Football.homeFactor`/`subFactor`) får +2–15 % kunder (datterselskaper halvparten), og selskapet betaler klubben et beløp per divisjon.
- [x] 20 Arv – klubben går i arv, og et barn med riktig egenskap kan bli styreleder
  - Klubben ligger utenfor personen (`state.football`) og følger med til arvingen. Et voksent barn som er sosialt eller ambisiøst kan bli styreleder: +2 lagstyrke og flere supportere.
- [x] 21 Salg – selg klubben igjen; verdien følger divisjon, stadion og resultater
  - Verdien følger divisjon, stadion, supportere, trofeer, stjerner og akademi. Klubbkontoen får du i tillegg. Klubben teller med i formuen (`Personal.netWorth`).
- [x] 22 Eget kort eller egen underfane med tabell, neste kamp, form (siste fem) og budsjett
  - To kort i Privat (`js/ui-football.js`): «Fotballklubb» (kjøp, fakta, tabell, konto, pengesluk) og «Laget og klubben» (budsjett, trener, akademi, stadion, overganger, draktreklame, styreleder, salg).
- [x] 23 Prestasjoner – Eier, Opprykk, Cupmester, Seriemester, Europa
  - Eier, Opprykk, Cupmester, Seriemester (Eliteserien) og Europa (`state.footballStats`).
- [x] 24 Klubbkonto – klubben har sin egen konto; du kan fylle på eller ta ut penger
  - Sett inn 100 k eller 1 mill., ta ut 100 k eller alt. Alle inntekter og kostnader går via kontoen.

## Fase 34 – Ryddigere faner
Numrene er fra listen med forslag til en ryddigere visning etter fase 33.
- [x] 1 Slå sammen toppen – innføring, statuslinje og varsellinje blir én linje; innføringen («Nytt: …») vises bare til fanen er åpnet første gang
  - Statuslinjen i hver fane (også Finans og Logg) viser rådet, det viktigste varselet (med Vis og ×) og innføringen første gang (`statusStrip(boks, råd, state, { alert, intro })`, `renderTabHead`). Innføringen regnes som sett når du går ut av fanen. Toppfeltet har bare bjella, ved innstillingene, så det er én rad lavere. Drift bruker `Advisor.headStatus`, som de andre fanene.
- [x] 2 Undermenyen fester seg øverst når du ruller
  - Fantes fra fase 13 (`position: sticky` under toppfeltet). Nytt: Finans har også undermeny, og på smal skjerm ruller menyen så valget du er på, synes (`markSubnav`).
- [x] 3 Fast plass for knappene – hovedhandlingen nederst til høyre, farlige handlinger (selg, avslutt, si opp) bak «Mer ▾»
  - Ny `UIKit.moreMenu(nøkkel, knapper)`: «⋯»-meny som holder seg åpen når kortet tegnes på nytt, og lukkes ved klikk utenfor eller Esc. Brukt for Si opp (ansatte, daglig leder, franchise, fast avtale), Spark (trener) og Selg selskapet (konserntabellen). Salg av eiendeler, leverandører og klubben står fortsatt fremme, fordi salget er hovedhandlingen der. Valgkortene (`.channel`) hadde allerede knappen til høyre.
- [x] 4 Én stil for forklaringstekst – én kort hint-linje per kort, resten i «Vis mer» eller «i»-knappen
  - De fleste kortene hadde allerede én forklaringslinje; problemet var lengden. Faste forklaringer over 120 tegn viser nå første setning og resten bak «Mer» (`UIKit.foldHints` ved oppstart, `UIKit.setHint` for tekst som skrives i koden, brukt for grafforklaringen i Drift). Det gjelder 11 kort. Grafforklaringen for kassa er skrevet om, så første setning sier det viktigste.
- [x] 5 Mindre luft i tomme kort – kort med lite innhold (Gjeld og kassa, Romselskap) blir smale stripekort
  - Ny klasse `.card.strip` (mindre luft, uten sammendrag og forklaring). Romselskap er en stripe til det er startet (199 → 131 px). «Gjeld og kassa» tas i punkt 15.
- [x] 6 Oversikt: «Konsernet i verden» står ikke alene i venstre halvdel (ved siden av Status, eller kartet i full bredde)
  - Når kartet vises, er avisen et halvt kort ved siden av det (`#ov-news-card` mister `wide`). Uten datterselskaper tar avisen hele bredden.
- [x] 7 Oversikt: Kapitalposten viser de tre siste overskriftene, resten bak «Hele avisen»
  - Hovedsaken og tre saker vises; opptil 12 til ligger i «Hele avisen (N saker til)», som holder seg åpen når nye saker kommer.
- [x] 8 Drift: Kontantstrøm som liten tabell med én «Betal»-knapp per rad, betalte skjules
  - Raden hadde allerede én «Betal»-knapp, og betalte regninger forsvinner fra listen. Nytt: seks rader og «Vis alle N» i stedet for rullefelt, og «Betal alle N forfalte» når to eller flere er forfalt (`Engine.payOverdue`, eldste først, så langt kassa rekker).
- [x] 9 Drift: «Din tid» og «Vekst» blir ett kort med to faner
  - Kortet «Tid og vekst» har to faner (Din tid | Vekst). Faner i kort er en felles løsning: `.pane-tabs`, `data-pane-btn`, `.pane` og `UIKit.showPane`. Valget huskes i `konglomerat-pane-<kort-id>`, og `UI.goTo` åpner riktig fane når et råd peker inn i kortet.
- [x] 10 Marked: Forsyningskjede som tabell, én rad per leverandør, handlingene i en meny per rad
  - Leverandørene er en tabell (`.subs.supplier-table`): navn med merkene og vilkårene, pris, kvalitet, levering og pålitelighet med korte stolper, og Bestill, Velg og «⋯» (kjøp eller selg leverandøren) i raden. På mobil blir radene kort med etiketter. Kortet gikk fra 771 til 668 px.
- [x] 11 Marked: kort side om side får egen høyde (`align-items: start`)
  - `.layout { align-items: start }`: Produktutvikling og Markedsføring er nå 544 og 786 px i stedet for 806 begge. Gjelder alle kort side om side.
- [x] 12 Ansatte: del kortet i «Folk» (listen) og «Ansettelse» (valgkortene)
  - To kort: «Ansatte» (listen) og «Ansettelse» (søkere og stillingsannonse).
- [x] 14 Konsern: Megaprosjekter som små ruter (ikon, navn, pris, status), detaljer bak et klikk
  - Ni ruter (ikon, navn, pris eller «✓ Bygget» / «N d igjen» med fremdrift). Ruten du trykker på, vises under med teksten og «Bygg». Uten valg vises det som bygges, eller det første du har råd til. Kortet gikk fra 825 til 381 px.
- [x] 15 Finans: slå sammen «Finansiering» og «Gjeld og kassa»
  - Grafen og sammendraget for gjeld og kassa står nederst i Finansiering-kortet. Finans har nå tre kort.
- [x] 16 Privat: underfaner som i Konsern – Liv (Deg, Familie, Eiendeler), Penger (Portefølje, Investeringer), Engasjement (Fotball, Veldedighet)
  - Underfanene «🏡 Liv og familie», «💰 Penger» og «⚽ Klubb og gaver» (`data-sub` på kortene, `UIPersonal.showSub`, huskes i `konglomerat-privat-sub`). `UI.goTo` åpner riktig underfane. Med testlagringen gikk den lengste delen fra 5580 til ca. 2700 px.
- [x] 17 Privat: Investeringer viser én type om gangen (Fond | Bolig | Tomter | Oppstart | Samling), handlingene bak «Handle ▾»
  - Fantes allerede (Fond | Boliger | Samling | Oppstart). Nytt: fondene viser +100 k og +1 mill., mens «Eget beløp», «Ta ut halvparten» og «Ta ut alt» ligger bak «⋯». Boligene viser «Pusse opp», med lån og salg bak «⋯». Hvert fond viser to knapper og «⋯» i stedet for opptil fem.
- [x] 18 Privat: fotballkortet viser formen som fargede prikker (S/U/T) og tabellen åpen når klubben ligger i toppen eller bunnen
  - Formen er fargede prikker (V grønn, U grå, T rød, med tekst for skjermlesere). Tabellen er åpen av seg selv når klubben ligger på de tre øverste eller i nedrykkssonen, til du åpner eller lukker den selv.
- [x] 19 Logg: rekkefølgen på kortene stemmer med undermenyen, og prestasjonene blir et rutenett med ikoner og navn i verktøytips
  - Prestasjoner flyttet sist i HTML-en, og CSS-regelen som flyttet kortet (`order: 2`) er fjernet. Prestasjonene er ruter med 🏆/🔒 og navnet, de du har først. Forklaringen står i verktøytipset og under rutenettet når du trykker (virker også på mobil).
- [x] 20 Logg: datoen som egen kolonne, linjene gruppert per dag, filterknappene som chips i én rad
  - Loggen var allerede gruppert per dag med datoen som overskrift, så en egen datokolonne trengtes ikke. Filtrene (type og område) er chips i én rad som ruller sidelengs på smal skjerm, med søket ved siden av (35 px høy).

## Fase 35 – Fotballklubben lever
Numrene er fra listen med forbedringer til fotballklubben etter fase 34.
- [x] 3 Kampdag – søndagens kamp minutt for minutt på kortet, med mål og sluttresultat
  - Hver kamp får et referat (`c.lastMatch`: mål med minutt og målscorer, tilskuere, straffer). På kampdagen spiller resultattavla kampen av over seks sekunder (bare med animasjoner på), ellers vises sluttresultatet.
- [x] 4 Derby – et fast rivallag; fullt stadion og ekstra prestisje, et tap svir mer
  - Rivalen (`c.rival`, fra `Config.football.clubs[].rival`) står i tabellen hver sesong, i samme divisjon som deg. Derby: fullt stadion, billetter × 1,5, seier gir +3 % supportere og +1 omdømme, tap trekker like mye.
- [x] 7 Stjerner med alder – form, skader og pensjon etter noen sesonger
  - Stjernene har alder og et år de legger opp (33–36). Ved sesongslutt blir de ett år eldre: til og med 24 år kan de vokse (+1, oftere med treningsanlegg), fra 30 faller de (−1). Unge er verdt mer. Mål i år telles per stjerne. «Form» per spiller ble ikke laget – laget har formen.
- [x] 8 Skader og karantener svekker laget en periode; medisinsk senter demper det
  - Etter hver kamp: 7 % sjanse for en skade (1–7 uker) og 2,5 % for rødt kort (én uke). Rammer en stjerne (hele styrken borte) eller en annen i troppen (−1,5, høyst fire). Trekkes fra med en gang. Medisinsk senter (3 nivåer): −22 % skader og −18 % skadetid per nivå.
- [x] 12 Treningsanlegg – egen bygning som gir bedre form og raskere utvikling
  - Fem nivåer (0,3–12 mill.), bygges over tid (ett anlegg om gangen, ved siden av stadion). +1,2 lagstyrke per nivå, laget når målet 15 % raskere per nivå, og unge stjerner vokser oftere.
- [x] 14 Sesongkort og supporterklubb, som kundeklubben
  - Sesongkort selges ved sesongstart (13 hjemmekamper med 20 % rabatt), andelen øker med medlemmene. Supporterklubben (60 000 kr å starte, 12 000 kr/mnd) får medlemmer over tid som betaler 25 kr/mnd, kjøper flere drakter og gjør flere til supportere.
- [x] 18 Navnerett til stadion – hjemmebedriften eller et datterselskap kjøper navnet
  - Hjemmebedriften eller et datterselskap betaler 1,5 × draktavtalen og får 60 % av draktreklamens kundeeffekt i tillegg. Stadion heter «<selskap> Arena» i sammendraget og på tegningen.
- [x] 19 Verdikjede – medieselskap i konsernet gir bedre TV-avtale, sportsbutikk selger flere drakter
  - Medieselskap gir opptil +30 % TV-avtale, klesmerke (det finnes ingen sportsbutikk-sektor) opptil +50 % drakter, full effekt ved 10 nivåer i sektoren (`Football.groupLink`). Hjemmebedriften i samme bransje teller som halv effekt.
- [x] 22 Balansetest med boten – at klubben kan lønne seg over tid
  - Test i phase35.test.js: en eier som satser, rykker opp og tjener på klubben over åtte år; en gjerrig eier taper lite. Simuleringen viste to feil som er rettet: supporterne vokste uten tak (nå tak per divisjon, 8 000–220 000) og trofeene ga draktsalg uten tak (nå høyst +50 %). En klubb som vinner alt i Eliteserien tjener fortsatt svært mye (billetter, premier og Europa fra fase 33).

Visningen – numrene (med V foran) er fra listen med forslag til visningen for fase 35:
- [x] V1 Egen underfane «Klubben» i Privat (ved siden av Liv, Penger, Engasjement)
  - Underfanen «⚽ Klubben» (`data-sub="klubb"`); den gamle heter nå «🤝 Veldedighet».
- [x] V2 «Laget og klubben» delt i faner i kortet: Laget, Anlegg, Sponsorer, Økonomi
  - Faner i kortet (`fb-pane-team/fac/spons/eco`). Kontoen og salget ligger i Økonomi.
- [x] V3 Nøkkeltallskort øverst: plassering, lagstyrke, supportere og klubbkonto med minigraf
  - `#football-kpis` med minigrafer fra `c.hist` (lagres ved hvert månedsskifte, 24 måneder). Minigrafene skjules på mobil.
- [x] V4 Resultattavle øverst – minutt, stilling og mål på kampdag, ellers neste kamp
  - `#football-board`: på kampdagen klokka, stillingen og målene (dine på din side), ellers neste kamp med styrken til begge lag og siste resultat.
- [x] V5 Kampprogram for de neste fem kampene, med ikon for serie, cup og Europa, og 🔥 for derbyet
  - `Football.fixtures(state, n)`. Senere cuprunder er gråe («hvis dere går videre»).
- [x] V7 Stjernene som tabell eller kort med alder, form, skade (🩹 dager igjen) og hvor lenge til de legger opp
  - Tabell med alder, styrke (↗ ung, ↘ eldre), mål i år, status (klar, 🩹 dager igjen, 🟥 karantene), når de legger opp og lønn. Andre i troppen som er borte, står under.
- [x] V9 Anleggene som ruter (stadion, treningsanlegg, medisinsk senter, akademi) med nivå og byggefremdrift
  - Rutene bruker samme stil som megaprosjektene; ruta du velger, vises under med byggeknappen.
- [x] V10 Tegning av stadion – tribuner som fylles, navnet på fasaden, vokser for hvert trinn
  - Stadion sett ovenfra (SVG): tribunene blir tykkere for hvert trinn, kortsidene kommer på trinn 3, lysmaster på trinn 5 og tak på trinn 12. Setene fylles etter tilskuerne.
- [x] V11 Tribunestolpe: sesongkort, løssalg og tomme plasser
  - Stolpe under stadion med sesongkort, løssalg og tomme plasser på en vanlig hjemmekamp.
- [x] V12 Inntekter og kostnader, med det konsernet bidrar med i egen farge
  - Stolper for faste tall per måned og forrige måned med kampene. Det konsernet bidrar med (TV og drakter), har fanefargen.
- [x] V13 Koblingen klubb ↔ medieselskap/sportsbutikk vises i verdikjeden i Konsern
  - To ekstra lenker nederst i Verdikjeden når du eier en klubb: medieselskap → TV-avtale og klesmerke → drakter.

## Fase 36 – Konsern, omdømme og et samlet liv
Numrene er fra den samlede listen over Senere etter fase 35.
- [x] 7 Børsnotering av ett datterselskap (spin-off)
  - Fra nivå 5 og med overskudd: 30 % selges med 25 % påslag (minus 4 % gebyr). Minoriteten tar sin del av overskuddet, verdien og salgssummen. Kan kjøpes tilbake for 15 % over markedsverdi. I «⋯»-menyen på raden.
- [x] 9 Fusjon av egne datterselskaper i samme land og sektor
  - Nivåene legges sammen (høyst 20) mot 5 % gebyr. Lavere faste kostnader, den beste lederen blir. I «⋯»-menyen.
- [x] 10 Patenter og lisenser fra produktutvikling og felles forskning
  - Ferdige produkter og forskningsnivåer kan patenteres i ti år. Lisens gir inntekt hver måned; eksklusivt gir +3 % kunder hjemme eller i bransjen. Eget kort i Børs og vekst.
- [x] 13 Valutasikring mot valutakriser
  - Låser kursen i ett år mot 1,2 % av omsetningen i landet, med fornyelse av seg selv. Kort i Finans (vises når du har selskaper med egen valuta).
- [x] 18 Kundetilfredshet som eget tall, med anmeldelser som påvirker omdømmet
  - 0–100 fra pris, fulle hyller, kvalitet, produkter og papirarbeid. Gir litt flere eller færre kunder og omdømme, og en anmeldelse hver uke. Prisen måles mot en rimelig pris, så den ikke straffes dobbelt. Kort i Marked.
- [x] 32 Samfunnsrolle – styreverv eller politikk som gir innflytelse men tar tid
  - Næringsforeningen, styreverv, bystyret og Stortinget: timer, stress, innflytelse, prestisje, honorar og fordeler. Valgkamp med sjanse for å tape, og en og annen habilitetssak. Kort i Privat (Liv og familie).
- [x] 33 Memoarer – livshistorie fra tidslinjen ved slutten
  - Ett kapittel per generasjon med de store øyeblikkene, og en etterskrift. I Logg (kan kopieres som tekst) og på sluttskjermen.
- [x] 39 Rekordtavle – beste måneder, største oppkjøp og raskeste vekst
  - Beste dag og måned, høyeste omsetning og verdi, største oppkjøp og salg, flest selskaper og ansatte, og beste år i vekst. Kort i Logg.
- [x] 59 Færre faner sent i spillet: Drift, Marked og Ansatte samlet under «Hjemmebedriften» når en daglig leder styrer den
  - Når Konsern er åpnet og en daglig leder styrer bedriften, blir fanene til «Hjemmebedriften» med overskrifter for hver del. Merkene samles på fanen. Uten leder er fanene tilbake.

## Fase 37 – Romfarten tegnet på nytt
Numrene er fra listen med forslag til illustrasjonene for romselskapet etter fase 36.
- [x] 1 Egen form for hver versjon – testrakett, bærerakett med nyttelast, gjenbrukbar med landingsben, romstasjon i moduler, måneferd med lander
  - Hver versjon har egne lag (`UISpace.LAYOUTS`): nyttelastkappe, landingsben og gitterfinner, stasjonsmoduler med solcellepaneler, lander og kapsel på måneraketten.
- [x] 2 Delene får eget utseende – motor med dyse, tank med striper, styring med antenner, mørkt varmeskjold
  - Også kappe, kuletanker for livsstøtte, dokkingring, gullfolie på landeren og vindu i kapselen.
- [x] 3 Kvaliteten synes – høy kvalitet er blank og hel, lav kvalitet har lapper og rust, med ⚠ for ny test
  - Over 85 % får en blank stripe, under 70 % lapper og rust. ⚠ under 80 % når delen fortsatt kan testes på nytt.
- [x] 4 Byggeplassen lever – tårn og kran som løfter neste del, blinkende lys om natta, folk på stillaset
  - Kranen løfter mens deler utvikles eller raketten bygges, med én person på stillaset per del (tre når raketten bygges).
- [x] 5 Animasjon av oppskytingen – nedtelling, flamme og røyk, raketten stiger mot bane; mislykket gir røyk, smell og risting (av med animasjoner av)
  - Spilles over bildet når en ny oppskyting skjer, og raketten under skjules så lenge. Spilles ikke når animasjoner er av.
- [x] 6 Feiringsskjerm med eget bilde når en ny versjon lykkes
  - Oppskytingene er store øyeblikk i tidslinjen. Feiringen viser raketten, og venter til animasjonen er ferdig.
- [x] 8 Jorda i bane – satellittene som prikker rundt jorda, flere jo flere du har, med nettverket som tynne linjer
- [x] 9 Romstasjonen i bane med solcellepaneler; romhotellet vokser modul for modul
  - En gullfarget modul med lys for hvert nivå av romturismen.
- [x] 10 Månebasen på månen – landingsplass, kupler og gruve trinn for trinn, med lys i vinduene
  - Trinnet som bygges, vises stiplet. Flagget står der etter måneferden.
- [x] 11 Ett stort bilde for hele romprogrammet – jorda nederst, banen i midten, månen øverst, fylt inn etter hvert
- [x] 12 Himmel som skifter med døgn og årstid, med nordlys om vinteren og stjerner som tindrer
  - Døgnet følger klokka hos spilleren, årstiden måneden i spillet (snø om vinteren).
- [x] 13 Bakgrunnen følger høyden – blå himmel på bakken, jordkrumning ved bæreraketten, svart rom ved måneferden
  - Det svarte rommet går lenger ned for hver versjon; jordkrumningen kommer med bæreraketten.
- [x] 14 Romsenter på bakken – kontrolltårn, hangar og skilt med navnet, større for hver versjon
  - Radar, ny hangar, kuppel og stor hall kommer til.
- [x] 15 Klikkbare deler i bildet – åpner delen i listen med «Utvikle» eller «Test på nytt»
  - Også med tastatur (Enter).
- [x] 16 Større bilde på PC; delenavnene ut på siden eller som verktøytips på mobil
  - Fra 1200 px står listen over delene ved siden av bildet; på mobil under, og navnene er verktøytips i bildet.
- [x] 17 Lite bilde av raketten i Oversikt når oppskytingen nærmer seg eller raketten er klar
  - Når raketten er klar eller under 14 dager fra ferdig. Et trykk går til romselskapet.

## Fase 38 – Romselskapet utvides
Numrene er fra listen med utvidelser til romselskapet etter fase 37.
- [x] 1 Mars – ny versjon med lang reise og oppskytingsvindu hvert annet år; robot, så mannskap, så koloni
  - Tre nye versjoner (marsrobot, mannskap, koloni) med egne raketter. Vinduet er åpent 90 dager hvert annet år, og ferden teller (inntekt, verdi, poeng) først når den er fram etter 200–220 dager.
- [x] 2 Gruvedrift på asteroider – sonder leter, gruveskip henter metaller; store, usikre inntekter, og prisen faller når du selger mye
  - Fra den gjenbrukbare raketten. Sonden finner noe 60 % av gangene, lasten varierer, skipet kan gå tapt, og metallprisen faller med hvert salg og henter seg inn igjen. Største last står på rekordtavla.
- [x] 3 Solkraft fra rommet – kraftverk i bane, koblet til energisektoren i konsernet (billigere drift der)
  - Fra romstasjonen. Inntil fem kraftverk; hvert gir inntekt og 5 % lavere varekostnad for energiselskapene.
- [x] 5 Månebasen vokser – forskningslab, helium-3-gruve og turistsenter, til en egen by med navn
  - Laben gir bedre rakettdeler og romteknologi. Med alle tre blir basen «Nye <etternavn>», et stort øyeblikk i tidslinjen og +10 % selskapsverdi.
- [x] 8 Satellitter med oppgaver – kommunikasjon, jordobservasjon og navigasjon hjelper hver sin sektor (telekom, landbruk, transport)
  - Spillet har ikke telekom, landbruk og transport, så oppgavene hjelper app og media, dagligvare og eiendom, og rederi og matbil. Gamle satellitter regnes som kommunikasjon.
- [x] 15 Forskning tilbake til konsernet – romteknologi gir patenter og felles forskning til materialer, energi og medisin
  - Oppskytinger og laben gir poeng; hvert nivå gir +2 % omsetning i sektorene for materialer og energi, og patenter på materialer, energi og medisin (medisin bare som lisens).

## Fase 39 – Ryddigere varsler og statuslinjer
- [x] Et varsel vises bare i fanen det gjelder og i bjella, ikke i statuslinjen i alle faner (nå står f.eks. «datterselskaper mangler leder» overalt). Gjerne med «Utsett til neste måned»
  - `Advisor.alertLine(state, fane, også)` tar bare med varsler for fanen (i den samlede Drift også Marked og Ansatte). Forfalte regninger står fortsatt overalt (`everywhere`), siden de kan gi konkurs
  - «Utsett» i statuslinjen og bjella holder emnet unna til den første dagen i neste måned (`state.ui.snoozed`). Bjella viser de utsatte nederst, uten å telle dem
- [x] Mindre luft før innholdet: underfanene og «Hopp til»-radene slås sammen til én rad som blir stående når du ruller (Privat og Konsern), og «Nytt»-boksene blir én linje som kan foldes ut
  - Underfanene flyttes inn i undermenyen (`.subnav.has-subtabs`), snarveiene ruller for seg (`.subnav-chips`). På mobil står de på to linjer
  - Bytte av underfane ruller til toppen når raden står fast. «Nytt» er en lukket linje med «Skjønner» ved siden av
- [x] Statuslinjen i Drift viser det største problemet i hjemmebedriften (nå står det «Stø kurs» mens Produksjon sier at kunder går tomhendt)
  - `Advisor.homeBalance` (kapasitet, for lite, for mye, ok) brukes både av rådet og av Produksjon-kortet, så de sier det samme
- [x] Varsler med en knapp som hopper rett til glideren som løser problemet (f.eks. kapasitetsvarselet → timer til produksjon)
  - Varsler og råd har `go` (knappetekst) og `focus`. Timeradene har id `hours-row-<rolle>`; `UI.goTo` lyser opp raden og setter fokus på glideren

## Fase 40 – Mobil og tilgjengelighet
- [x] Kompakt toppfelt på mobil: én linje med dato, kasse, ▶ og bjelle; resten vises når du trykker (nå tar toppfeltet omtrent en fjerdedel av skjermen)
  - Knappen «▾» (`#topbar-more`, bare under 720 px) viser nøkkeltallene, hastigheten og innstillingene (`body.topbar-open`, visningsvalg som ikke lagres)
- [x] Statistikktabellen i Logg vises som kort på mobil (`labelCells`); nå er kolonnen «Ansatte» kuttet
  - Året øverst, tallene i et rutenett med navn, lederen nederst
- [x] Raden «Gen. 1» under Generasjoner har større skrift enn resten av kortet
  - Generasjonene har nå samme skrift som tabellen (13 px)
- [x] Stress-feltet i toppfeltet er en knapp med «i»-knappen inni seg (ugyldig HTML). Gjør det ytre feltet om til en `div`
  - Måleren er knappen til Privat (`.stress-go`, med stressnivået i `aria-label`); den er avslått til Privat er låst opp

## Fase 41 – Drift: feil og styring
- [x] Feil: timeglideren blir stående der du slapp (f.eks. 9 t mens tallet viser 3 t) når spillet står på pause. Kortet tegnes ikke mens du drar (`UIKit.setRange`) og heller ikke etterpå når tiden står. Tegn kortet på nytt når glideren slippes
  - UIKit sender `konglomerat-slide-end` når en glider slippes, og ui.js tegner alt på nytt. Gjelder alle glidere
- [x] Feil: «+» på timer gjør ingenting når alle timene er brukt (`Engine.setHours` stopper uten beskjed). Grå ut knappen med «Alle timene er brukt», eller la «+» ta en time fra en annen rolle
  - «+» er grå (med forklaring) når `Engine.hoursRoom` er brukt opp, og linjen under timene sier «Alle timene er brukt – ta en time fra en annen oppgave»
- [x] Advarsel når prisen er under kostnaden («taper penger på hvert salg» i stedet for «−1400 %»). Prisglideren og tallfeltet bør ha samme nedre grense
  - Rød linje «⚠ Du taper X kr på hvert salg – kostnaden er Y». Glideren starter nå på 1 kr, som tallfeltet
- [x] Pris, produksjon og timer henger sammen: vis produksjonstimer med −/+ rett i Produksjon-kortet, eller la «Tid og vekst» alltid åpne på «Din tid»
  - «Dine timer til produksjon» med −/+, kapasiteten og ledige timer i Produksjon-kortet (`#prod-hours`), og «Alle timene →» til Din tid
- [x] Kassaprognosen bruker snittsalget de siste 7 dagene i stedet for «uten nytt salg», så den ikke stuper ved husleia (henger sammen med kontantstrømprognosen i Pakke 1 under Senere)
  - `state.salesDays` (7 dager: kontant, kreditt, varekjøp), `Engine.avgSales`/`salesForecast`. Kredittsalget regnes med først etter fakturering og kredittid. Både grafen og «Kassa om 30 dager» bruker det

## Fase 42 – Drift: innføring og småting
- [x] Innføringen: å trykke ▶ går videre fra tips 2, og tips som peker på noe utenfor skjermen ruller dit og står ved siden av målet (tips 3 dekker nå Kontantstrøm)
  - Målet rulles fram én gang per tips. På PC står tipset ved siden av oppsettet hvis det er plass, ellers nederst i samme kolonne som målet (`placeCoach`)
- [x] Statuslinjen sier ikke «Stø kurs – fortsett slik!» på dag 1, før du har gjort noe
  - Dag 1: «Første dag: sett prisen og hvor mye du vil lage, og trykk ▶ for å åpne.»
- [x] «▬ mot dagen før» blir «som dagen før»
  - `UIKit.trendNote(tr, 'dagen før')`, også brukt for «mot måneden før» i Oversikt og månedsrapporten
- [x] «Hopp til»-raden i Drift følger høyre kolonne og markerer feil kort; vurder å fjerne den på PC, der kortene nesten får plass
  - Skjult i Drift fra 1000 px (men ikke i den samlede fanen). Markeringen velger nå kortet som sist rullet forbi linjen, ikke det siste i rekkefølgen
- [x] Høyre kolonne i Drift slutter tidlig og etterlater et stort tomt felt
  - Grafen (Kassa/Måneder/Markedsandel) står nå i høyre kolonne under Kontantstrøm
- [x] Garasjebildet tar mye plass før prisen på mobil; gjør det lavere på smal skjerm
  - 64 px høyt under 720 px; himmelen kuttes, bakken og bygningene står (`preserveAspectRatio`)
  - I tillegg: kassaprognosen fra fase 41 venter til det finnes 7 dager med tall (det store første innkjøpet ga et skjevt snitt)

## Fase 43 – Marked: tydeligere valg
- [x] Advarsel når du starter en kampanje uten varer til flere kunder («Du har ikke varer til flere kunder nå») – nå går pengene til kunder som går tomhendt og trekker ned tilfredsheten
  - Rød linje på kampanjene og programmene, og en bekreftelse («Start likevel») når du starter uten ledig kapasitet
- [x] Kampanjer og faste programmer viser et anslag ut fra dagens kunder og fortjeneste per salg («≈ +10 kunder om dagen · ca. +9 000 kr fortjeneste»), ikke bare prisen
  - `Marketing.estimate`/`campaignEstimate`/`programEstimate`: ekstra kunder, hvor mange du har varer til (ledig kapasitet), fortjeneste på kampanjen (programmer per måned ved full effekt), og om det er mer eller mindre enn den koster
- [x] Kundetilfredshet: hver del som trekker ned, får en lenke dit du fikser den («Fulle hyller −12 → Til produksjonen», «Papirarbeid → Til timene»)
  - Pris → prisen, Fulle hyller → produksjonstimene, Kvalitet → leverandørene, Nye produkter → produktutvikling, Papirarbeid → administrasjonstimene
- [x] Fast avtale viser hva du sparer mot vanlige bestillinger («sparer ca. 315 kr/uke»), ikke bare pris per uke
  - `Supply.contractSaving(state, leverandør, mengde)`
- [x] Produktutvikling viser «Mangler 446 kr» på prosjekter du ikke har råd til, ikke bare prisen
  - «30 000 kr · mangler 29 000 kr», og beløpet følger kassa
- [x] Konkurrentkortene: «Størrelse 1» erstattes av ord (Liten/Middels/Stor) eller antall utsalgssteder, rivaliseringsstolpen får tall og forklaring, og kortene fyller bredden når det er få konkurrenter
  - `Competitors.sizeLabel` (Liten/Middels/Stor/Svært stor), «Rivalisering 24 / 100 – lav» med forklaring, én eller to konkurrenter fyller hele bredden
- [x] Leverandørtabellen: merkene (Best kvalitet, Raskest, Mest pålitelig) blir ikoner med forklaring, så raden ikke blir høy
  - 💰 billigst, ⭐ best kvalitet, ⚡ raskest, 🛡️ mest pålitelig (verktøytips og tegnforklaring under tabellen). «Din egen» og «Stengt» er fortsatt merker

## Fase 44 – Ansatte: riktig folk på riktig sted
- [x] Oversikt per rolle i Ansatte («Produksjon: trenger 6 t, har 3 t · Administrasjon: trenger 3,5 t, har 19,8 t»), og varsel når en rolle har mye mer enn den trenger – nå kan du ansette tre til administrasjon (16 t/dag ubrukt, 38 800 kr/mnd) mens statuslinjen sier «Stø kurs»
  - `Staff.roleBalance` (behov og timer per rolle; salg har ikke noe fast behov) og `Staff.idleRole`. Råd i Ansatte og varsel i bjella: «Administrasjon har 16 t/dag mer enn bedriften trenger – omtrent 2 ansatte (60 000 kr/mnd) gjør lite»
- [x] Nyansatte ser ikke ut som et problem: lojaliteten vises nøytralt de første ukene (med forklaring om at den vokser), og «Under markedslønn» vises ikke når lønnen er den de selv ba om
  - «Lojalitet (ny)» uten rødt de første 60 dagene. De ansatte husker lønnen de ba om (`asked`, `askedSkill`); `Staff.fairPay`/`underpaid` måler mot den til de har tatt kurs. Motivasjonen måles mot det samme (balansetesten er innenfor grensene)
- [x] Søkerkortet viser samme timer som den ansatte faktisk gir (nå «Ca. 7,5 t/dag» før og «bidrar 6,6 t/dag» etter, fordi motivasjonen starter på 70)
  - `Staff.startHours(ferdighet)`, med forklaring om at timene stiger når motivasjonen gjør det
- [x] Lønnsøkning viser hva den koster («Lønnsøkning +650 kr/mnd»), og «Lønnsøkning til alle» viser totalen
  - `Staff.raiseCost`, `raiseAllCost`, `raisedSalary`
- [x] Likere kort: rollevelgeren i spillets stil, «Lys ut stilling» like stor som de andre knappene, og søkerens rolle merket som noe som kan byttes etter ansettelsen
  - `.role-select`, «Lys ut stilling» som liten knapp, søkerens rolle som «Salg · kan byttes»
- [x] Angre-varsler slås sammen («3 ansatt · Angre») i stedet for én boks per handling som dekker fanene og kassa
  - Like handlinger rett etter hverandre blir ett varsel (`UI.undoToast(tekst, angre, { group, many })`). «Angre» legger tilbake alle sammen, og varselet står i 6 sekunder etter den siste

## Fase 45 – Konsern: tryggere valg og bedre plass
- [x] Konserntabellen holder rekkefølgen etter et klikk (til du bytter fane eller måneden er over), og raden som ble endret, markeres et øyeblikk – nå hopper raden fra toppen til bunnen, og neste selskaps «Ansett direktør» havner under musa
  - Også når du bytter sortering eller filter. Nye selskaper legges nederst så lenge rekkefølgen står.
- [x] «Utvid» viser hva du får igjen («≈ +X kr/mnd · tilbake på Y måneder»), ikke bare prisen
  - Under knappen i tabellen og som forklaring i landskuffen. «Gir ikke mer overskudd nå» når nivået ikke lønner seg.
- [x] Selskaper til salgs viser resultat både uten leder og med direktør («uten leder −8 k · med direktør ca. +X k») – nå ser et godt kjøp ut som et dårlig
  - Med direktøren som følger med, ellers den beste som søker jobb, ellers en vanlig direktør (tre stjerner).
- [x] Kravet «Ingen forfalte regninger» i Børs får en knapp («Betal nå» eller «Til regningene»)
- [x] Mindre tomrom i «Børs og vekst» på PC: Rangering og Oppkjøp har ulik høyde, og Patenter skjules (eller blir én linje) til noe kan patenteres
  - Kortene pakkes tett (murverk) fra 1000 px, så Børs står rett under Rangering. Patenter er skjult til noe kan patenteres, og da får Megaprosjekter hele bredden.
- [x] Navnene på megaprosjektene kuttes ikke («Eget logistikkse…», «Landemerke i se…»): to linjer eller kortere navn
- [x] Datterselskapene heter ikke «Kaffebaren Bank London» osv.: eget konsernnavn som kan endres, eller bare bransje og by
  - Uten navn: «Bank London». Konsernnavnet settes under tabellen og gir også selskapene du har startet selv nytt navn. Gamle lagringer ryddes ved lasting; kjøpte selskaper beholder navnet.
- [x] Sjekk om kartet i «Verden»-visning kutter noe øverst (oransje form over Sverige – muligens Nord-Norge)
  - Ingenting kuttes: kartet går til 85° nord, Grønland står helt øverst. Den oransje formen er Svalbard, som hører til Norge og markeres når Norge er valgt.

## Fase 46 – Finans: trygge valg og ærlige tall
- [x] Investortilbudet spør før du gir bort en del av selskapet (`UIKit.ask`, «Gi bort 25 % for 335 000 kr?»), og «Ta imot» er ikke hovedknappen – nå er det ett klikk uten angre
  - Spørsmålet sier også hvor mye du eier etterpå. «Ta imot …» er en vanlig knapp.
- [x] Investortilbudet viser full verdi og sammenligner med din egen («Investoren: 1,34 mill. · din verdi nå: X mill.»), ikke rundet til «1 mill.»
  - Hele kronebeløp, og hva andelen din er verdt nå og etterpå (med pengene i selskapet).
- [x] Lån: knappen viser hva lånet koster i måneden («Lån 50 000 kr · 4 400 kr/mnd»), og handlingen kan angres (`undoable`)
- [x] Lån kan betales ned før tiden: «Betal ned» (helt eller delvis) på hvert lånekort
  - «Betal ned» tar en fjerdedel av lånet, «Innfri alt» resten. Avdraget regnes ut på nytt for det som er igjen. Begge kan angres.
- [x] Grafen «Gjeld og kassa» får et «nå»-punkt til slutt, så den ikke viser «Kassa 38 k · banklån 0 kr» mens kortene over viser 1,1 mill. og et lån; forklaringen sier «Lån», ikke «Banklån»
- [x] Gjeldskortet viser ikke en flat minigraf når du ikke har lån

## Fase 47 – Privat: trygge kjøp og ryddigere visning
- [x] Kjøp og gaver kan angres eller må bekreftes: små kjøp med `undoable`, store beløp (f.eks. over 10 % av formuen) og alle gaver med `UIKit.ask` – nå er yachten (40 mill.) og «Gi 1 mill.» ett klikk, mens salg spør først
  - Gjelder eiendeler, boliger, tomter, bygging, samleobjekter og oppstartsselskaper. Grensen er 10 % av total formue (`UIKit.bigBuy`).
- [x] Lønnsglideren viser riktig fyll: den lages med `UIKit.range`, men får aldri `setRange`, så stolpen står halvfull (`--fill: 50%`) også ved 0 kr
  - Rettet i `UIKit.range` for alle glidere, og fyllet følger med mens du drar.
- [x] Stortinget får et ikon som vises i Windows (🇳🇴 blir «NO»), f.eks. 🗳️ eller en egen tegning
- [x] Porteføljen uten investeringer blir én linje («Ingen investeringer ennå → Til investeringene») i stedet for et tomt felt på ca. 350 px og «Netto har gått fra 0 kr til 0 kr»
  - Fast sparing står fortsatt under, så du kan sette den opp.
- [x] «Hopp til»-raden skjules når den bare har ett valg (Klubben → «Fotballklubb», Veldedighet → «Veldedighet»)
- [x] Lenker der teksten sier hvor du skal: Fast sparing («Sett opp lønna i «Deg»») og samfunnsroller som krever ledige timer (→ timene i Drift)

## Fase 48 – Logg: hendelsene først og riktig sortert
- [x] Selve loggen øverst i fanen (nå kort nr. 5 av 6, etter statistikk, historie, rekorder og memoarer) – eller underfaner som i Konsern/Privat, f.eks. «Hendelser» og «Historie»
  - Begge deler: underfanene «Hendelser» (loggen og prestasjonene) og «Historie» (statistikk, tidslinjen, rekordene og memoarene).
- [x] Private valg logges under Privat: valg som løses via `Engine.resolveDecision` (partner, barn osv.) havner nå under Drift (🏪), f.eks. «Du og Oda er et par» (personal.js:378) – pakk dem i `inArea('privat')`
  - Også direktørvalg og aksjonærer under Konsern, og hodejakt under Ansatte.
- [x] Prestasjonsvarslene vises bare én gang: `checkAchievementToasts` (ui.js) teller og sorterer på dag, så flere prestasjoner samme dag gir dobbelt varsel («Første million» ×2, «Sekssifret» ×2)
- [x] Ikke dobbelt ikon på logglinjene («🏪 ❤️ Du og Oda …»): vis området med farge eller en tynn stripe, eller dropp ikonet når teksten har sitt eget
  - Stripe i fanens farge. Området står i verktøytipset og leses opp for skjermlesere.
- [x] Lettere å finne eldre linjer: velg måned, eller lenke fra datoene i tidslinjen til loggen den dagen (nå 50 linjer + «Vis flere», maks 200)
  - Begge deler. Datoene er lenker så lenge loggen har linjer fra den dagen (loggen tar vare på 200 linjer).
- [x] Tomme rekorder samlet på én linje («Ikke satt ennå: beste måned, …») i stedet for tomme rader like store som de fylte
- [x] Tidslinjen på smal skjerm: datoen under teksten, så teksten ikke brytes etter to–tre ord (ca. 360 px)
- [x] Statistikken måned for måned til det finnes minst tre år (nå to punkter og en flat linje i år 2)

## Fase 49 – Oversikt: riktige tall og bedre plass
- [x] Nøkkeltallene brytes ikke på mobil: minigrafen under tallet eller skjult på smal skjerm (nå «892 / k» og «▼ mot / måneden / før» over flere linjer)
  - Under 720 px står minigrafen under tallet i full bredde, og teksten er kortere («i feb.», «mot jan.»)
- [x] Kassa i toppfeltet dekkes ikke av ▶ på mobil: kort format (892 k) under 720 px eller fast plass til feltet
  - Begge deler: kort format under 720 px (byttes når bredden endres) og fast plass til feltet
- [x] Ikke samme råd to ganger: fanerutene skjuler rådet når «Gjør nå» har samme emne (`topic`), ikke bare samme tekst (nå «2 datterselskaper mangler leder» og «2 selskaper uten leder (av 2)» side om side)
  - `Advisor.tabFigures` gir `topic`; ruta viser bare tallet og tegnet når «Gjør nå» har samme emne
- [x] Resultatkortet viser hvor mye: «▼ 12 k mot mars» i stedet for bare «▼ mot måneden før»
  - Beløpet for den måneden står også i forklaringen når du holder over kortet
- [x] Kassa den 1. i måneden: vis forrige måned til det har gått noen dager, ikke «▲ +0 kr denne måneden» i grønt
  - De tre første dagene: «▲ +12 k i feb.»; etterpå «uendret» i grått når kassa står stille
- [x] Mindre tomrom på PC: kartet opp under «Gjør nå» i venstre kolonne, eller fanelisten som rutenett over hele bredden (nå ca. 250 px tomt under rådene)
  - Fanelisten går over to rader når kartet vises, så kartet står under rådene; avisen får hele bredden (ved siden av romselskapet når det vises)
- [x] «Fanene» på mobil gjentar ikke menyen nederst: kompakt liste med bare ruter som har «!», eller kortet nederst
  - Bare rutene med «!» vises på mobil, og kortet skjules når ingen har det
- [x] Råvarer i Marked-ruten forklares: «levering i dag» / «levering forsinket» ved siden av «råvarer for 1 d»
  - «levering i morgen», «levering om 4 d» eller «levering forsinket» (leveransene kommer om morgenen); ingenting uten bestilling

## Fase 50 – Toppfelt og menyer: ryddigere og lettere å finne fram
- [x] Små varsler (toast) dekker ikke menyen og knappene: nede til høyre eller under toppfeltet, og flere samme dag slås sammen («4 nye prestasjoner») – nå dekket fire prestasjoner fanen «Logg» og «Til timene →»
  - Nede til høyre på PC, over menyen på mobil. Prestasjoner mens varselet står, blir ett: «🏆 3 nye prestasjoner: …» (`UI.toast(tekst, type, { group, item, many })`)
- [x] Innstillingene kortere (nå ca. 1500 px): faner som «Spill», «Lagring» og «Avansert», eller «Spill» (lyd, musikk, animasjoner, månedsrapport) øverst
  - Fanene Spill, Lagring og Avansert (installer, utviklerverktøy, start på nytt). Spill-fanen er ca. 360 px høy
- [x] «×» og «Utsett» på varslene forklarer hva de gjør: «Skjul til det er løst» og «Utsett til 1. april» (nå bare «Lukk»/«Utsett»)
  - «Utsett til 1. apr.» overalt; i bjella står «Skjul til det er løst» med ord, i statuslinjen som forklaring på ×
- [x] «?» gir mer enn hurtigtaster: «Vis innføringen igjen» og ordlisten
  - Vinduet heter nå «Hjelp»: hurtigtastene, knappen for innføringen (starter fra tips 1 i Drift) og ordlisten bak «Ordliste»
- [x] Hurtigtastvinduet lettere å lese: forklaringen venstrejustert rett ved tasten, og en tast for innstillinger
  - Tasten I åpner innstillingene
- [x] Hastigheten på mobil uten å åpne «▾»: langt trykk på ▶ eller ▶ som går gjennom hastighetene
  - Hold inne ▶ (et halvt sekund) for neste hastighet, også på PC. På mobil står hastigheten med små tall på knappen

## Fase 51 – Innføring og start: roligere første måned
- [x] Fanene låses opp én om gangen: Oversikt og Marked har samme krav (én måned i `TAB_MILESTONES`), så 1. februar kom Oversikt, Marked og Ansatte samtidig med fire varsler – spre dem (f.eks. Marked etter 1 mnd, Oversikt etter 2, Ansatte ved første overskudd) eller vis én kort velkomst per fane første gang den åpnes
  - Marked etter 1 måned, Ansatte ved første overskudd, Oversikt etter 2 måneder – høyst én fane om gangen, med minst 5 dager mellom (`Advisor.UNLOCK_GAP`)
- [x] Tipsene kommer ikke mens tiden går: pause når et nytt tips vises, eller rull fram målet bare når spillet står stille (tips 3 rullet siden ned på dag 3 mens spillet gikk)
  - Begge deler: et nytt tips setter spillet på pause (ikke tips 2, som ber deg trykke ▶), og siden rulles bare når tiden står
- [x] Tipset dekker ikke det det forklarer: pil mot målet og plass over/under kortet (tips 1 står over Produksjon, tips 3 dekker «10 av 10 timer brukt», tips 2 står i hjørnet langt fra ▶)
  - Tipset står utenfor kortene, i den andre kolonnen på høyde med målet, eller under/over det, med en pil mot målet. Tips 2 står under ▶. På mobil står det nederst når det ikke er plass
- [x] Valg med penger viser et anslag: f.eks. leverandørtilbudet på dag 11 («Betal 8 000 kr, −25 % varekostnad i 60 dager») sier «sparer ca. X kr»
  - Leverandørtilbudet regner med produksjonen og råvareprisen du har nå (`Events.dealSaving`), og sier om du sparer mer enn du betaler
- [x] Startskjermen viser hvilken bransje som passer første gang («Anbefalt første gang», gjerne lett/middels/krevende på de andre)
  - Kaffebar er anbefalt; de andre er Middels eller Krevende (`difficulty`/`recommended` i `Config.industries`)
- [x] Startskjermen på mobil: menyen nederst skjules (den legger seg over dialogen nå), og «Start bedriften» synlig uten å rulle (dialogen er 912 px på 812 px skjerm)
  - Menyen skjules (`body.on-start`), og «Start bedriften» står fast nederst i dialogen
- [x] «Har du en lagring? Hent den inn» på startskjermen, så en ny enhet ikke må starte et spill først
  - Fil eller lagringslenke/kode, rett fra startskjermen (spør ikke, det finnes ikke noe spill å erstatte)

## Fase 52 – Dialoger og månedsrapport: tryggere og tydeligere
- [x] Valgdialogen (`#decision`) virker med tastatur og skjermleser: `role="dialog"`/`aria-modal`, fokus på første valg når den åpnes (nå blir fokus liggende på siden), som `UIKit.ask` gjør
  - Tab går rundt mellom valgene, hurtigtastene stoppes mens den er åpen (mellomrom trykker valget), og fokus går tilbake når den lukkes
- [x] Bekreftelsen setter fokus på «Avbryt» når `danger: true` (nå alltid på OK, så Enter rett etter åpning sletter eller starter på nytt)
- [x] Like hendelser i månedsrapporten slås sammen («×2»): i april sto «En sur kunde skrev en slakt …» to ganger på rad
  - Samme tekst i samme område blir én linje med `count` (`groupEvents` i advisor.js)
- [x] Rådet i månedsrapporten passer til måneden og har en knapp som i «Gjør nå»: forfalte/kommende regninger går foran «Stø kurs – fortsett slik!» (januar: vannrør til 4 000 kr om 7 dager)
  - `Advisor.reportAdvice`: det øverste i «Gjør nå», ellers en regning som forfaller innen 10 dager, ellers vanlig råd. Rødt/gult etter tonen
- [x] Nytt denne måneden øverst i rapporten: nye faner med lenker («Oversikt, Marked og Ansatte»), ikke gjemt bak «Vis alle»
  - `monthReport().newTabs` (fra `state.ui.unlocked`), og «Ny fane»-linjene er tatt ut av hendelsene

## Fase 53 – Årsrapport og sluttskjerm: trygg avslutning og riktige høydepunkter
- [x] «Start på nytt» på sluttskjermen spør først (`UIKit.ask`) – nå kalles `Save.clear()` med en gang – og en knapp «Se tilbake på spillet» lukker sluttskjermen så fanene kan ses uten å spille videre (gjerne også «Last ned lagring»)
  - Spørsmålet starter på «Avbryt». «Se tilbake på spillet» lukker skjermen (en linje nederst viser den igjen), og «Last ned lagring» bruker `UISettings.exportSave`
- [x] Valg som avslutter spillet viser poengene: «≈ X poeng» per valg i «Tid for å gi stafettpinnen videre?», og valg som avslutter får samme bekreftelse som andre farlige handlinger
  - `Score.endPreview(state, kind, ekstra)`; valgene har `ends` (arvefølgen og det fiendtlige oppkjøpet), og et klikk spør først
- [x] Prestasjonene står én gang i årets høydepunkter: behold sammendraget («7 nye prestasjoner: …»), ikke i tillegg hver «Prestasjon låst opp: …»
- [x] Høydepunktene tar ikke med kalenderpåminnelser («📅 17. mai: flere kunder enn vanlig … Har du nok på lager?», julehandelen) – bare tidslinjen, rekorder og store hendelser
- [x] Søylene for resultat per måned bruker hele høyden: nullinja øverst når alle måneder er negative (nederst når alle er positive), og verdier på aksen
  - Skalaen går fra laveste til høyeste verdi (med null); aksen viser topp og bunn når de ikke står oppå nullen
- [x] Samme tallformat i årsrapporten («Beste måned: februar (−7 960 kr). Svakeste: desember (−37 k)»), og «minst tap» når beste måned er negativ
  - «Minst tap / Størst tap» når alle er negative, «Svakeste» blir «Størst tap» når den er negativ, og sammendraget sier «Minst tap var i …»
- [x] Statuslinjen og varslene skjules når spillet er over (bak sluttskjermen sto «Husleie er forfalt – betal innen 13 d, ellers konkurs»)
  - `body.game-ended` skjuler statuslinjene og bjella

## Fase 54 – Innstillinger og lagring: ingen blindveier
- [x] «Start nytt spill her» på en tom plass stenger deg ikke ute: startskjermen får «Tilbake til [spillet]» når du kommer fra en annen plass, og plassen blir aktiv først ved «Start bedriften» (nå dekker startskjermen tannhjulet, Esc virker ikke, og ny lasting åpner den tomme plassen)
  - `handlers.startInSlot`/`backFromStart` i main.js (`pendingSlot`); «← Tilbake til …» øverst, og Esc virker
- [x] Feilet lagring vises tydelig: varsel med forslag om «Last ned lagring», ikke bare «Kunne ikke lagre i denne nettleseren» i den lille teksten nederst
  - `UI.saveFailed()` – varselet blir stående til det lukkes, og kommer igjen først etter at en lagring har virket
- [x] Henting av lagring (fil eller kode) lar deg velge plass, med første ledige som forslag – nå erstattes alltid den aktive plassen
  - «Hent inn til» (`#import-slot`, `Save.firstFree`); spør bare når plassen har et spill
- [x] Lagringslenken du lager, står ikke i feltet der du limer inn en kode (nå kan «Hent inn fra kode» rett under hente inn ditt eget spill): eget felt eller bare «Kopiert»
  - «✓ Kopiert», eller et eget felt (`#save-link-out`) når nettleseren ikke lar oss kopiere
- [x] Volumglideren er grå når både lydeffekter og musikk er av
- [x] «Installer som app» brettes sammen eller skjules når nettleseren ikke tilbyr installering
  - Brettet sammen uten tilbud, åpen med tilbud, skjult i app-versjonen
- [x] Tomt kodefelt gir «Lim inn en lagringslenke først», ikke «Fant ingen gyldig lagring i koden»
  - Både i innstillingene og på startskjermen

## Fase 55 – Varsler og rådgiver: i tide og samstemte
- [x] Pause ved fare: spillet stopper når en forfalt regning har få dager igjen før konkurs (f.eks. 5 eller 3), gjerne som innstilling – nå kan 14 dager gå på sekunder på 20x
  - Innstillingen «Stopp ved konkursfare» (5 dager, 3 dager eller aldri, standard 5). `Advisor.dangerBill`/`markDanger` stopper én gang per regning
- [x] Forfalte regninger samlet i én linje i bjella («3 forfalte regninger, 15 157 kr») med «Betal alle» rett i varselet (`Engine.payOverdue`), ikke én linje per regning med bare «Til regningene»
  - Ett varsel `bills` med antall, sum og første frist; knappen «Betal alle» (`data-alert-pay`) står i bjella og i statuslinjen
- [x] Fanemerkene og varslene kommer fra samme liste: `tabCounts` og `alerts` bruker nå ulike grenser (stress 80/85, råvarer 2 d/1 d) og ulike ting (lav motivasjon, misfornøyd partner og aksjepress gir merke uten varsel)
  - `tabCounts` teller `alerts` (`count` per varsel). Nye varsler: lav motivasjon, misfornøyd partner, aksjepress, forsinkede leveranser og investortilbud (klassen `note`). Stress 80 og råvarer 2 dager begge steder
- [x] Bjella teller bare det som krever handling, ikke gode effekter («5 varsler og effekter», der én var «Kaldt og regnfullt: +30 % kunder»)
  - Effektene står fortsatt i panelet, og i navnet på knappen («2 varsler og 1 effekt»)
- [x] Statuslinjen sier hvor lang tid du har: «… første frist om 13 dager» ved forfalte regninger
- [x] Lukkede varsler kommer ikke tilbake bare fordi et tall endres: id-er som `leaderless-2` og `idle-rolle-antall` bytter når antallet endres – bruk emnet som nøkkel, eller vis det igjen bare når det blir verre
  - Faste id-er per emne og `level`; `Advisor.dismiss`/`isDismissed` (`state.ui.dismissLevel`). Eldre lukkinger uten nivå gjelder til det er løst

## Fase 56 – Kart og romselskap: kortere og lettere å planlegge
- [x] Forklaringen under romselskapet stemmer: «fra testrakett til måneferd» → til kolonien på Mars (8 versjoner siden fase 38)
  - «… fra testraketten til kolonien på Mars.»
- [x] Delene står ikke to ganger: bildet viser allerede status for hver del, så lista under har bare knappene (eller motsatt) – kortet ble ca. 1560 px høyt
  - Lista under bildet er borte; knappen (Utvikle / Sett i kø / Test på nytt) står i raden ved bildet, med dager igjen
- [x] Rombildet lavere på mobil (ca. 700 px på 375 px bredde, øverste halvdel tom himmel), eller mulig å brette sammen
  - Høyst 440 px på mobil (ca. 340 px på 375 px), og «Skjul bildet» bretter det sammen (huskes i nettleseren)
- [x] Kø for deler i romselskapet: neste del starter av seg selv når en av de 2 plassene blir ledig
  - «Sett i kø» / «Ta ut av køen»; delen starter (og betales) når en plass blir ledig, venter hvis kassa ikke rekker
- [x] Totalen for raketten øverst: «Testrakett: ca. 38 mill. kr og ca. 95 dager (2 deler om gangen)»
  - `Space.plan`: deler + bygging, «Igjen av …» når noe er i gang
- [x] Bransjene i landskuffen sortert etter «passer», eller den som passer best valgt som standard (nå står Kaffebar 120 % først og Rederi/Energi 130 % langt nede)
  - Sortert, og den beste står først med ★ (er valgt som standard)
- [x] Kortere tegnforklaring på kartet: bare det som gjelder kartmodusen som er valgt, resten bak «Mer»
  - Modusraden først, så hovedkontor, selskaper og tap; resten bak «Mer»

## Fase 57 – Fotballklubben: trygge overganger og tydelige tall
- [x] Salg av stjerner spør først (`UIKit.ask`), og kjøp av stjerner, trenerbytte (med sluttpakke) og spillerbudsjett kan angres (`undoable`) – nå skjer de med ett klikk, mens kjøp/salg av klubben og sparking spør
  - «Selg» spør med `UIKit.ask`; kjøp av stjerner, trenerbytte og spillerbudsjettet kan angres samme dag (like budsjettendringer slås sammen)
- [x] Grå knapper i troppen og overgangene sier hvorfor: vinduet er stengt, for lite på klubbkontoen eller full tropp (`maxStars`)
  - `Football.buyStarProblem`/`sellStarProblem`: grunnen står i knappens tittel og som rød linje under spilleren
- [x] Overgangsmarkedet er ikke tomt når vinduet er åpent: fyll det når klubben kjøpes, eller skriv «Nye spillere kommer i juli» (nå «vinduet er åpent» + «Ingen spillere til salgs»)
  - Markedet fylles når klubben kjøpes i et åpent vindu; ellers «Nye spillere kommer i juli» (`Football.marketNote`)
- [x] Lagstyrken leses riktig: «26 → 27 (går mot)» eller «mål 27» i stedet for «mot 27», som ligner motstanderens styrke
  - Nøkkeltallet viser «mål 31 ↗»
- [x] Stadionutbygging viser hva den gir når tribunen er full: «≈ +X kr per hjemmekamp, betaler seg på ca. Y måneder»
  - `Football.stadiumGain`: «Tribunen er full: neste trinn gir ≈ +X per hjemmekamp og betaler seg på ca. Y måneder» (ellers at den ikke er full)
- [x] Kampprogrammet viser «styrke 33» og farger tallet etter om motstanderen er sterkere eller svakere enn laget
  - Grønn når motstanderen er mer enn 2 svakere, rød når mer enn 2 sterkere
- [x] Cupkamp før trekningen: «?» som motstander på resultattavla og «Cupen, 1. runde» over (nå «Cupen, 1. r…» på motstanderens plass)
  - Overskriften «🏆 Cupen, 1. runde · ons. …», motstanderen «?»
- [x] Lagstyrken under spillerbudsjettet som en liten oversikt (budsjett, trener, akademi, stjerner, skader) og én linje om at endringer kommer gradvis, ikke én lang tekstblokk
  - Små brikker (budsjett, trener, akademi, trening, stjerner, styreleder, skader, mål) og én linje om at laget nærmer seg målet uke for uke

## Fase 58 – Investeringene: synlige tall uten tooltips
- [x] Det viktigste står under knappen, ikke bare som `title` (virker ikke på mobil): hva oppussing gir («Pusse opp (300 k) → ≈ +450 k i verdi, høyere leie»), renta på boliglån, «verdien ser du først etter kjøpet» på auksjonen og grunnen til grå knapper
  - Ny linje `note` i valgkortet (`vcard`): oppussing («→ ≈ +X i verdi, ca. +Y/mnd i leie»), boliglånsrenta, «Verdien ser du først etter kjøpet» og grunnen til grå knapper (bolig, tomt, bygging, auksjon, oppstart, fond)
- [x] Gevinsten på boligen tar med salgskostnaden: «+0 kr i verdi · −100 k ved salg nå» (nå «▲ +0 kr» mens salg gir ca. 2,9 mill. for en bolig til 3 mill.)
  - `Investments.sellNow`: «+0 kr i verdi · −150 k ved salg nå», og salgsknappen viser det du faktisk får
- [x] Boliglån og salg ut av ⋯-menyen: «Ta opp lån» som egen knapp, og lånet og renta på kortet når du har lån
  - Pusse opp, Ta opp lån / Betal ned lån og Selg står som egne knapper; lånelinja viser rente og kroner per måned
- [x] Landene for boligkjøp viser prisnivå og valuta («+15 % · USD») før du velger, ikke bare kode og navn
  - `Investments.marketLevel`: «+15 % · USD» under navnet (for valgt boligtype)
- [x] Innskudd og uttak i fond gir et lite varsel med «Angre», som boligkjøpet
  - Går via `personalUndo` med teksten «Satt inn X i …» / «Tatt ut X fra …»
- [x] Boligkortet viser hva du faktisk tjener: «Netto ca. 9 k/mnd etter tomgang og vedlikehold (≈ 3,6 %/år)», så det kan sammenlignes med fondene
  - `Investments.propertyNet`: leie etter tomgang, minus snittskader og renter, og %/år

## Fase 59 – Samfunnsroller og veldedighet: på ett sted, med synlige effekter
- [x] Samfunnsrollene flyttes fra «Liv og familie» til den fjerde underfanen (`data-sub="engasjement"`), som får navnet «🤝 Samfunn» eller «Engasjement» i stedet for «Veldedighet»
  - Kortet står først under «🤝 Samfunn», før Veldedighet
- [x] Gavene sier hva de gir: «≈ +X omdømme» (til deg eller selskapet) på eller under knappen, og et varsel med resultatet etter gaven (nå står effekten bare i loggen)
  - `Charity.giftEffect`: «Gi 100 k: ≈ +2 omdømme til deg, +1 til selskapet» på hvert formål og i spørsmålet; etter gaven et varsel «Takk! …»
- [x] «Halv effekt» rett etter en gave står på kortet («Neste gave gir full effekt om X dager»), ikke bare som `title`
  - `Charity.cooldownLeft`: «⏳ Neste gave gir full effekt om 22 dager – nå gir den halv effekt.» øverst i kortet
- [x] Valgsjansen vises før du betaler: «Still til valg (200 k) · ca. 45 % sjanse» (`Society.electionChance`), ikke først når valgkampen er i gang
  - «Still til valg (200 k) · ca. 61 % sjanse» på knappen og i spørsmålet
- [x] Gavebeløpene er pene tall (100 k, 500 k, 1 mill.) med prosenten av formuen i teksten, ikke «Gi 99 k · 495 k · 990 k»
  - `Charity.nice`/`options`: 1, 2 eller 5 ganger en tierpotens, «Gi 100 k (3 %)», uten like beløp
- [x] Stiftelsen kan opprettes og fylles på med eget beløp, og det doble punktumet i «Krever minst 1 mill..» fjernes
  - Felt for eget beløp (opprett og fyll på), og «Krever minst 1 mill.» med ett punktum
- [x] Låste verv sier hvordan du kommer dit: «Næringsforeningen gir +1 i måneden → om ca. 3 mnd»
  - `Society.path`: «→ Leder i næringsforeningen gir +1 i måneden → om ca. 3 mnd», eller hvilket verv som gir innflytelse

## Fase 60 – Romselskapet: mer realistiske raketter
- [x] Slankere raketter: 12–20 ganger så høye som brede (smalere `w` i `UISpace.LAYOUTS`), og de største vokser mest i høyden
  - Fra 14 (v1, 144 høy) til 18–19 (v8, 342 høy). UI-testen sjekker forholdet for alle åtte.
- [x] Lasten (marsbil, drivhus, boligmodul, solpaneler, landingsben) ligger inne i en glatt nesekappe under oppskytingen, eventuelt vist i et utsnitt mens den bygges, og i full størrelse i rommet eller på månen etterpå
  - `cargo` i nesekappa: et mørkt utsnitt med delene (fortsatt klikkbare) mens raketten bygges, lukket kappe når den bygges ferdig, står klar og i bildene. Rommet og månen var tegnet fra før.
- [x] Rakettene har trinn med smal overgang mellom: v1 ett trinn, v2–v4 to trinn, v5/v7/v8 to trinn med to–fire sideraketter
  - Laget `inter` (mørk, litt smalere) og `boosters` (2 på v5, 4 på v7 og v8, de ytre litt bak).
- [x] Finner bare på v1; v3 har gitterfinner og landingsben foldet inntil, de store rakettene styrer med motorene
- [x] Volum og skygge: svak gradient fra side til side, mørkere motorklokker med metallskinn, isolasjonsfelter på tankene og navn eller logo nedover siden
  - Navnet på romselskapet står nedover første trinn når raketten er bygget; bildene har et merke.
- [x] Motorene tegnes riktig: klokker nesten like brede som kroppen, 1 motor på v1, 3–9 tett i mønster på de store, med skjørtekant over
- [x] Mars-skipene (v6–v8) får egen form: store drivstofftanker, solid strålingsskjerm (ikke gule varselstriper) og et romskip i toppen med mørk varmeskjoldside
- [x] Etterpå: sjekk ytelsen (`node tests/perf.js`), lyst tema og mobil
  - Ytelsen er uendret (bare visning). Solkraftverkene er flyttet til venstre, så de ikke står bak de høye rakettene; kroken henger ved siden av raketten.

## Fase 61 – Romselskapet: rampen, himmelen og romsenteret
- [x] Oppskytingstårnet får armer inn til raketten (mannskapsbro, slanger), vanntårn, lynavledere, flammegrøft under rampen og kald damp når raketten er klar
  - Lynavlederen på tårnet har en vaier bort til vanntårnet. Dampen erstatter den lille flammen på rampa.
- [x] Tårnet står tett inntil raketten i stedet for et stykke unna
  - 2 px fra raketten (med sideraketter). Folkene på stillaset står på utsiden av tårnet, og ⚠ på svake deler står til venstre.
- [x] Oppskytingen: stor flamme med lys kjerne, damp og røyk som sprer seg langs bakken, raketten går sakte og så raskere, bøyer av mot øst, og trinn og sideraketter faller av
  - Første trinn (til og med overgangen) og resten tegnes i hver sin gruppe; andre trinn tenner når første faller av. Testraketten har bare ett trinn.
- [x] Riktig skala på himmelen: Mars som en liten rød prikk med navn, ikke en skive nesten like stor som månen, og månen mindre
  - Navnet viser også hvor langt du har kommet («Mars · robot/mannskap/kolonien»). Månebasen står litt ned på den mindre månen.
- [x] Skille mellom bakken og rommet (dis eller skylag), romstasjonen mindre og høyere opp, og satellittene som små lysprikker uten linjer mellom
- [x] Ingen stjerner i den lyse delen av dagshimmelen (de toner ut om dagen)
- [x] Romstasjonen med lang bjelke, store solpaneler i par, kjøleplater, moduler i kors og et dokket romskip; hotellet kan bli en ring eller en oppblåsbar modul
  - Turismen: turistskip ved stasjonen (nivå 1), oppblåsbar hotellmodul (2) og hotellring (3).
- [x] Romsenteret: stor monteringshall med høye dører og flagg, lavt kontrollbygg med lysende skjermer, drivstofftanker (kuler) ved rampen og en stripe med hav
  - Hallen vokser for hver versjon. Havet ligger i øst, der rakettene bøyer av.
- [x] Om natta lyses raketten opp nedenfra med flomlys (lyskjegler) fra rampen
- [x] Etterpå: sjekk ytelsen (`node tests/perf.js`), lyst tema og mobil
  - Ytelsen er uendret (bare visning). Sett på i panelet: dag, skumring, natt, oppskyting, lyst tema og mobilbredde.

## Fase 62 – Forsikring og kreditt: tallene som trengs for å velge
- [x] Hver forsikring viser risikoen fra `Config.insurance`: hvor ofte det skjer og hva det typisk koster («≈ 1 brann hvert 3. år, typisk 15 000–40 000 kr + 7 dager halv drift»)
  - `Insurance.risk`: brann og innbrudd fra sjansen per dag, reparasjoner, storm og rettssaker fra hendelsene (`Events.perYear`). Beløpene følger omsetningen nå.
  - Hver forsikring har også regnestykket for et år: «Uforsikret ca. X · forsikringen tar ca. Y · premie Z».
- [x] Forsikringskortet sier at alle tre gir kredittpoeng («Alle tre gir +X kredittpoeng»), og raden «Forsikret» vises alltid i kreditten («1 av 3 → +X med alle»), ikke bare når du har alle (`insuredBonus`)
- [x] Kredittpoengene summerer: en rad «Utgangspunkt 50» øverst, så delene (+15, +20, 0) går opp i 85
  - Summen står nederst. Over 100 eller under 0 sier raden at poengene holdes mellom 0 og 100.
- [x] «Alt betalt i tide» med 0 poeng forklarer seg selv («0 · purringer trekker fra»), eller gir et lite pluss
  - Forklaringen: «+2 per kvartal uten purring (opptil +10)». Ingen endring i balansen.
- [x] Kreditten viser hva karakteren sparer: «Banklån 7,2 % (vanlig 9 %)», eller «sparer ca. X kr i året på et lån på 1 mill.»
  - Begge deler (`Credit.savings`). Gründerlånet vises bare det første året, der det kan tas.

## Fase 63 – Oppkjøp og direktører: trygge kjøp og riktige anslag
- [x] Oppkjøp spør før store kjøp (`UIKit.ask` eller `bigBuy`, med pris og forventet resultat), og mindre kjøp kan angres (`undoable`); «Kjøp og slå sammen» for konkurrenter spør alltid, siden det ikke kan reverseres
  - Stort = over 30 % av kassa (`Config.group.bigBuyShare`, `Group.bigBuy`). Alle oppkjøp unntatt fusjon går via `handlers.groupUndo` og kan angres samme dag.
- [x] Å ansette en direktør som erstatter en annen spør først («Bytte ut Ines Becker ★★★ med Oskar Ito ★★★★★?»), og nedtrekkslista viser stjernene til den som sitter
  - Ansettelser kan også angres samme dag.
- [x] «Med direktør» for selskaper til salgs regner med kandidaten som gir best resultat for akkurat det selskapet, ikke den dyreste, eller sier «lønner seg ikke med direktør» (nå f.eks. «med Oskar Ito ca. −18 423 kr/mnd» for en liten kaffebar)
  - `Group.bestDirectorFor` prøver alle som søker og en vanlig direktør med tre stjerner.
- [x] Direktøren som følger med på et kjøp kan velges bort («Kjøp uten direktøren»), eller kortet sier at du kan si opp etterpå og hva det koster
  - Knappen «Kjøp uten direktøren», og kortet viser lønna til den som følger med.
- [x] Grå kjøpsknapper sier hvorfor: «Mangler 120 000 kr», og for konkurrenter som er «For stor til å kjøpes», hva som må til
  - Oppkjøperen (holding) kan nå kjøpes når konsernet er verdt 50 mill., til dobbel pris (`Config.group.holdingTakeover`). Det blir et stort øyeblikk på tidslinjen.
- [x] «Som datterselskap» for konkurrenter får en kort forklaring (resultat, ledelse, konkurrenten blir værende), som fusjonen har
  - Konkurrenten forsvinner fra markedet også når den blir datterselskap (slik koden alltid har gjort), men kundene blir ikke dine. Forklaringen sier det.

## Fase 64 – Børsen: store valg med tydelige følger
- [x] Børsnoteringen spør først med en oppsummering: hva du får, eierandelen etterpå, kravet om 5 % vekst per kvartal, og at du kan bli sparket etter 3 bom på rad om du eier under 50 % (nå skjer den med ett klikk, mens spin-off av et datterselskap spør)
  - `Stock.ipoPlan` gir tallene; spørsmålet sier også at noteringen ikke kan angres.
- [x] Emisjon og tilbakekjøp spør med tallene («Du får ca. X, eierandelen synker fra 80 % til 72,7 %»), og utbytte kan angres; emisjonsknappen viser hvor mye du får
  - `Stock.issuePlan`. Emisjonen advarer når eierandelen går under 50 %.
- [x] Aksjonærpresset sier hva det fører til, på kortet og ikke bare i «i»: «3 bom på rad → styret krever tiltak. Eier du under 50 %, kan du bli sparket», med eierandelen og 50 %-grensen tydelig
  - `Stock.pressureNote`, linjen `#stock-pressure` med farge etter nivå.
- [x] Utbytteknappen viser hva du får privat: «Betal utbytte 89 000 kr → du får ca. 71 000 kr privat»
  - `Stock.dividendPlan`.
- [x] Kvartalsmålet som fremdriftsstolpe («62 % av målet, 40 dager igjen»), farget etter om du ligger an til å nå det
  - `Stock.quarterProgress` (med måneden så langt og tempoet). Før første rapport står det når målet settes.
- [x] Runde tall på børsknappene (`short`): «ca. 560 k», ikke «ca. 560 501 kr»
- [x] Kursgrafen rett etter noteringen viser «Kursgrafen fylles ut fra i morgen» i stedet for en flat linje med tre etiketter

## Fase 65 – Megaprosjektene: nytten i kroner
- [x] Gevinsten regnes ut i kroner med dagens tall («≈ +4 mill. i verdi · +180 k/mnd»), ikke bare i prosent, så prosjektene kan sammenlignes
  - `Projects.gain(state, id)`: verdi, resultat per måned, timer papirarbeid (datasenteret) og hva arvingen får (stiftelsen). Logistikk og mediehus regner fra forrige måneds kostnader.
- [x] Rutene viser nytten i kortform («+10 % verdi», «+10 % omsetning datter») eller tilbakebetalingstiden («betaler seg på ca. 4 år»), ikke bare prisen
  - Det største av verdien og et års resultat vises; tilbakebetaling når den er under 30 år.
- [x] Bekreftelsen tar med nytten og kassa etterpå: «Kassa går fra 100 mill. til 75 mill. Effekten kommer først når bygget står ferdig om 60 dager»
- [x] Grå «Bygg» sier hvorfor: «Mangler 15 mill.» (`Projects.canBuild`)
  - `Projects.buildProblem`.
- [x] Rutene sorteres etter pris eller etter hva som passer konsernet, ikke i rekkefølgen fra `Config.megaprojects` (25, 40, 60, 75, 100, 30, 50, 120, 250 mill.)
  - Bryter «Passer best | Pris» (visningsvalg i `konglomerat-mega-sort`); «passer best» = fem års resultat pluss verdi per krone. Ferdige prosjekter står sist.
- [x] Prosjekter som bare gjelder noen selskaper sier hvor mange («gjelder 3 av 5 datterselskaper»: akademiet med direktør, havna utenfor Norge), og grås litt ut når de ikke gjelder noen ennå
- [x] Ferdige prosjekter viser hva de har gitt («har spart 2,3 mill. til nå») eller den faktiske effekten i dag, ikke bare «✓ Bygget»
  - Effekten i dag («gir +322 k verdi», «Gir nå: …»), ikke summen til nå.

## Fase 66 – Datterselskapene: forklarte tall og en side per selskap
- [x] Når forrige måned og forventet resultat spriker, står grunnen under tallet («nytt selskap, bygger opp kunder», «engangskostnad i februar»)
  - `Group.profitGap`: nytt selskap (dager med forrige måned), utvidet, ny ledelse eller mistet leder, kampanje, uro eller oppsving i markedet. Spillet har ingen engangskostnader i datterselskapene, så den grunnen finnes ikke.
- [x] «Problemer først» viser problemet på raden som en kort merkelapp («ingen leder», «taper 3 mnd på rad», «svak valuta»)
  - `Group.subTags`: også «underskudd forrige mnd», «uro i …», «svakt omdømme» og «grådig direktør».
- [x] En side per selskap (skuff eller dialog, som landskuffen): historikk, hendelser, direktørens stjerner og personlighet, verdi, hvorfor resultatet går opp og ned, og plass til knappene som nå ligger i ⋯
  - Skuffen `#sub-page` under tabellen åpnes med navnet eller «Mer ›». `Group.subPage`/`subFactors`. «⋯»-menyen på raden er borte; børsnotering, fusjon og salg står på siden.
- [x] «Deg selv (2 t/dag)» viser ledige timer og hvor mange du leder selv («du har 3 t ledig»), og grås ut når du ikke har tid
  - `Group.manualInfo`.
- [x] Mindre tette rader: «Ansett direktør» som ikon når massehandlingen finnes, og tilbakebetalingen som `title` på PC (under knappen bare på mobil)

## Fase 67 – Romselskapet: angre, riktige tall og neste steg ved delene
- [x] «Utvikle (8 mill. kr)» kan angres samme dag (`undoable`), som andre kjøp – nå starter og betaler den med en gang
  - Også «Test på nytt» og «Bygg» raketten (`handlers.spaceUndo`).
- [x] Prosent og dager stemmer rett etter start: ikke «Utvikles 4 % · 50 d igjen» for en del som tar 50 dager (rund prosenten eller dagene ned)
  - `Space.partProgress`: prosenten rundes ned (0 % ved start, høyst 99 % før delen er ferdig). Bildet viser fortsatt litt av delen fra start.
- [x] Rakettraden («Rakett: Testrakett · Bygg (15 mill. kr)») står oppe ved delene ved bildet, ikke nederst i kortet under versjonslappene og nøkkeltallene
  - Delene og raketten står i én kolonne (`.space-side`): ved siden av bildet på PC, under det ellers.

## Fase 68 – Drift og konsern: tall per sted, anmeldelser, regioner og franchise i utlandet
- [x] Tall per utsalgssted: omsetning og resultat for hvert sted (`business.outletList`), så dårlige steder kan flyttes eller legges ned
  - `Engine.outletStats` fordeler forrige måned etter kundene hvert sted gir; tabellen «Tall per sted» i Vekst med «Flytt» (halv nyetablering, `Config.growth.moveShare`) og «Legg ned» (spør først)
- [x] Svar på anmeldelser: spilleren kan be om unnskyldning, gi kompensasjon eller ignorere en anmeldelse fra kundetilfredsheten (`Satisfaction`), med ulik effekt på tilfredshet og omdømme
  - Anmeldelser med høyst 3 stjerner kan besvares innen 14 dager (`Satisfaction.reply`, `Config.satisfaction.replies`)
- [x] Regionkontor: land samles under en regiondirektør som tar de små avgjørelsene (ledelse, utvidelser), så 50+ selskaper blir lettere å styre og gode direktører får en ny rolle
  - Fem regioner (`Config.group.regions`), minst 3 selskaper; direktøren hentes blant søkerne eller fra et datterselskap. Ved månedsslutt ansetter den direktører der det lønner seg og utvider selskaper som betaler seg innen 24 måneder (begge kan slås av). +1 % omsetning per stjerne i regionen, lønn 1,5 × direktørlønn
- [x] Franchise i utlandet: selg retten til et helt land til en franchisetaker (`Franchise`), med engangssum, royalty og risiko for dårlig kvalitet
  - Krever 3 franchiser, omdømme 60 og merkevare 25. Engangssum etter landets størrelse, 4 % royalty, kvalitet 0,45–1,25 (svak gir dårlig omtale og omdømme −2). Kan kjøpes tilbake for halve summen

## Fase 69 – Selskapsverdien hopper ikke
Funnet i en lagring fra år 41: verdien gikk 16,8 → 0,65 → 16,6 mrd. fra én måned til den neste, fordi `Engine.valuation` bygger på `lastMonthProfit` (én måned med underskudd gir minsteverdien), og kassa (39 mrd.) var ikke med.
- [x] `Engine.valuation` bruker snittresultatet for de siste 12 månedene (eller så mange som finnes), ikke bare forrige måned
  - `Engine.avgProfit`: forrige måned (`lastMonthProfit`) + opptil 11 før fra `monthHistory`; `Config.investor.profitMonths`
- [x] Netto kassa (kassa minus gjeld) legges til i verdien
  - Bare når den er positiv (`Engine.netCash`, `cashShare`). `Engine.operatingValue` er verdien uten kassa – den brukes av megaprosjektenes nytte, så +10 % ikke ganges med kassa. «i»-forklaring på Selskapets verdi og Konsernverdi
- [x] Test: én måned med stort underskudd flytter verdien lite; rangering, poeng og lånegrense svinger ikke; balansetesten (`tests/balance.js`) justeres bevisst hvis grensene flytter seg
  - tests/value69.test.js. Grensene er ikke endret: app er nå innenfor, verksted år 1–2 er fortsatt under (som før). Verdien i vekstfasen blir lavere fordi snittet henger etter (bakeri år 3: 156 mill. mot 244 mill.)

## Fase 70 – Motoren: investeringer er ikke driftskostnad
- [x] Store investeringer (romdeler, megaprosjekter, produktutvikling) føres i en egen kategori (`investering`) som ikke tas med i resultatet som brukes til verdi, rangering og børs, eller fordeles over flere måneder. I lagringen fra år 41 ga 504–904 mill. i «utvikling» resultat på −378 og −256 mill.
- [x] Månedsrapporten viser investeringene for seg, og driftsresultatet uten dem
  - `Engine.addInvest` (romdeler, retest, raketten, romvirksomhet, grenselandet, megaprosjekter, produktutvikling og konsernforskning). Investeringene er fortsatt kostnader i måneden og trekkes fra skatten, men `lastMonthOperating`/`monthHistory[].operating` (uten dem) brukes i `Engine.avgProfit` og kvartalsrapporten på børsen. Rapporten har kortet «Driftsresultat» når det er investert, og «Investeringer (ikke i driftsresultatet)» i kostnadene (markeres aldri som økning). Den løpende driften av romselskapet er fortsatt «utvikling»
  - Lånegrensen og kredittvurderingen bruker hele resultatet (`Engine.creditValue`): uten det fikk verkstedet større lån etter produktutvikling og gikk oftere konkurs (7 mot 4 av 16 i balansetesten). Balansetesten måler nå kassa + driftsverdi (fra fase 69 hadde verdien kassa i seg, så kassa ble telt to ganger)

## Fase 71 – Motoren: riktig måned for alle kostnader
- [x] Den nye måneden starter helt til slutt i `Engine.tick`, etter at alle modulene er kjørt (nå starter den i steg 9, før Personal, Football og Marketing)
- [x] Test: draktsponsor, navnerett, lønn til deg og markedsføringsprogrammene på siste dag havner i riktig måned
  - `closeMonth` i engine.js kjøres etter ansatte, markedsføring, hendelser og privatlivet (steg 11). Børsen, rangeringen og avisen leser den avsluttede måneden og kjøres etter den (steg 12), som før. tests/month71.test.js (feilet før: lønn 29 000 av 30 000)

## Fase 72 – Finans og privat: refinansiering, obligasjoner, aksjer i rivaler og stiftelsen som aktør
- [x] Refinansiering: bytt et dyrt lån mot et billigere når kredittkarakteren blir bedre, mot et gebyr (nå beholder lånene renta de fikk)
  - `Engine.refinancePlan`/`refinance` (`Config.loan.refinance`: 1 % gebyr, minst 2 000 kr, renta må være 0,5 poeng lavere og gevinsten større enn gebyret). Knappen «Refinansier: 15 % → 9 % (spar …)» på lånekortet, kan angres samme dag
- [x] Obligasjoner: lån fra markedet som tredje valg mellom banklån og emisjon, der kredittkarakteren (`Credit`) bestemmer renta
  - `Config.bonds`: fra 50 mill. i verdi, 5,5 % × kredittvurderingen, fem år med bare renter og hele beløpet til slutt (`loan.bullet`), 1,5 % gebyr, egen grense på 25 % av verdien. `Engine.bankDebt`/`bondDebt`: banklånene har sin grense for seg, og kredittens gjeldsandel regnes mot begge grensene
- [x] Aksjer i rivalene: kjøp deg inn i konsernene i rangeringen (`Rivals`) med privat formue, selg med gevinst, eller forsøk å kjøpe hele konsernet med nok aksjer
  - `state.rivalStakes`, `Rivals.buyPlan`/`buyStake`/`sellStake`/`stakeValue`/`stakeGain` (`Config.rivals.stakes`: 1 % kurtasje, 2 % utbytte i året, høyst 49 %, styreplass fra 10 % med avis og tidslinje). Teller i `Personal.netWorth`. Kortet «Aksjer i rivalene» i Privat → Penger. Budet på hele konsernet er ikke laget her – det er fase 97
- [x] Stiftelsen som aktør: den kan dele ut en pris i navnet ditt og bygge noe synlig (bibliotek, sykehus) som kommer i avisen og på tidslinjen
  - «Berg-prisen» hver desember (1 % av kapitalen, minst 100 k, krever 5 mill. i kapital), og tre bygg (`Config.charity.buildings`: bypark, bibliotek, sykehus) betalt av kapitalen, med byggetid. Åpningen er et stort øyeblikk på tidslinjen. Det som brukes, teller som gitt bort i poengsummen

## Fase 73 – Fotballklubben: stadion hele året, fotballskole og sesongrapport
- [x] Konserter og arrangementer på stadion utenom sesongen (desember–mars): leieinntekter som vokser med stadionstørrelsen, så utbygging lønner seg mer
  - `Config.football.events`: kapasitet × 40 kr × (1 + 0,1 × trinn) × fyllingsgrad hver måned desember–mars (ikke mens stadion bygges ut). `stadiumGain` regner konsertene med i tilbakebetalingstiden; stadionteksten i Anlegg sier hva de gir nå og etter neste trinn
- [x] Fotballskole for barn: liten kostnad som gir omdømme til hjemmebedriften og flere supportere over tid, koblet til veldedigheten («Lokalsamfunnet»)
  - `Football.setSchool`: 50 k i oppstart og 15 k/mnd (mer i høyere divisjoner) fra klubbkontoen, ført som gave til lokalsamfunnet (`Charity.record`). Effekten (omdømme, supportere, antall barn) vokser over 12 måneder. Står i Sponsorer-fanen i klubbkortet
- [x] Sesongrapport for klubben 30. november (som årsrapporten, `UIYear`): sluttplassering, toppscorer, største seier, økonomi og supportere, med feiring ved opprykk eller trofé
  - `Football.seasonReport` (i `finalize`, lagret i `c.reports`), `reportDue`/`report`. Dialogen `#season-report` pauser spillet 30. november, med «Se november» til månedsrapporten, bla mellom sesongene og et feiringsbanner ved opprykk eller trofé. Knappen «📋 Sesongrapport» i klubbkortet. Resten av troppen har faste navn gjennom sesongen, så toppscoreren blir riktig

## Fase 74 – Flyselskapet: kjernen
- [x] Konsernet starter «[Konsernnavn] Air» med penger fra kassa (ikke privat formue), låst opp når konsernet har selskaper i f.eks. tre land; hovedkontorlandet er knutepunktet (eget `state.airline`, `Config.airline`, egen logikkfil)
  - `js/airline.js` (Airline): 50 mill. fra kassa (`Engine.addInvest`), krever tre land med hjemlandet medregnet. Navnet er konsernnavnet (eller hjemmebedriften) + «Air». Knutepunkt i Oslo
- [x] Flåten: tre flytyper (regionalfly, mellomdistanse, langdistanse) med seter og rekkevidde; rekkevidden bestemmer hvilke ruter flyet kan fly
  - 80/180/300 seter, 2 500/6 000/14 000 km (Australia er for langt for alle). Hvert fly har 90 flytimer i uka; tur-retur pluss snutid bestemmer hvor mange avganger flyene rekker. Fly kan selges for 70 % når de ikke trengs
- [x] Ruter fra knutepunktet til land på kartet: avstand fra `lon`/`lat`, etterspørsel = størrelsen på begge landene + turister + forretningsreiser (flere med datterselskaper i landet); du velger avganger per uke og billettpris
  - Storsirkelavstand, etterspørsel = base × √(størrelsene) × turisme × (1 + 15 % per datterselskap i landet) / avstand, og færre passasjerer med høyere pris (elastisitet 3). «Foreslå» gir avganger etter etterspørselen og prisen som gir mest (`Airline.suggest`/`bestPrice`)
- [x] Belegget (andel fulle seter) er nøkkeltallet; lavt belegg gir tap. Tynne marginer: jevn inntekt og prestisje, men ingen gullgruve
  - Kostnaden per sete er ca. 75–80 % av vanlig pris med fullt fly, så under ca. 70 % belegg taper ruten. Et godt rutenett gir rundt 10 mill. i måneden mot flere hundre millioner i fly. Prestisje per rute (`Airline.prestige` i `Personal.prestige`)
- [x] Kostnader: drivstoff med egen pris som svinger, mannskap og landingsavgifter etter `costLevel` i landet
  - Drivstoffprisen (`airline.fuel`, 0,6–1,6) svinger daglig mot 1 med egen tilfeldighet. Mannskap per flytime, landingsavgift per sete etter snittet av `costLevel` i begge ender, pluss administrasjon og vedlikehold per fly hver måned, og 22 % skatt
- [x] Kort i «Børs og vekst» med nøkkeltall (passasjerer per måned, belegg, resultat, flåte) og en rutetabell (rute, avstand, avganger, pris, belegg, resultat, ⋯ for å legge ned)
  - Kortet «Flyselskap» (`#airline-card`): nøkkeltall, flåten med kjøp og salg, skjema for ny rute med anslag, og rutetabellen med − / + avganger, «Pris …» (beste pris) og ⋯ Legg ned
- [x] Rutene på kartet som buer fra knutepunktet: tykkelse = avganger, farge = belegg eller resultat, i en egen kartmodus «Ruter»
  - Kartmodusen «Flyruter» (`routes` i `World.MAP_MODES`): buer fra Oslo, tykkelse etter avganger, farge etter belegg (over 80 %, 60–80 %, under 60 %), og landene farget på samme måte
- [x] Flyselskapets verdi i `Engine.valuation`, og tester i `tests/` (lønnsomhet, belegg, ingen NaN)
  - Resultatet føres som konsern (`subRevenue`/`subCost`/`subNet`), så det er med i snittresultatet. Flåten (70 % av prisen) legges til i `operatingValue` (`Airline.assetValue`). Tester i tests/airline74.test.js

## Fase 75 – Flyselskapet: drift og koblinger til konsernet
- [x] Kjøpe eller leie fly: kjøp koster mye med en gang, leie lite i starten men mer hver måned (leie 0,8 % av prisen i måneden, +2 % av startleien per måned; tilbakelevering koster to måneders leie; leide fly teller ikke i verdien)
- [x] Alder på flyene: eldre fly krever mer vedlikehold og står oftere på bakken (+6 % vedlikehold per år, verdien faller 4 % av prisen per år, fly på bakken gir færre avganger; det eldste flyet selges først)
- [x] Sesonger: sommer og jul er topper, vinteren er lav (`Engine.calendar`) (januar 75 %, juli 140 %, desember 120 %; vises i oppsummeringen)
- [x] Konkurranse på hver rute fra lokale flyselskap, og et lavprisselskap som dukker opp på de mest lønnsomme rutene og presser prisene (SkyBudget priser seg til 70 % og tar mer jo dyrere du er; kan gi opp når du matcher prisen; nyhet i avisen)
- [x] Sikring av drivstoffprisen, med samme mønster som valutasikringen (`World.hedge`) (ett år, 3 % av ventet drivstoffkostnad, fornyes automatisk)
- [x] Koblinger i verdikjeden (`Config.group.chains`): flere hotellgjester i landene du flyr til, litt lavere kostnader og mer omsetning for datterselskaper med rute til landet, billigere vedlikehold med verksted, billigere flyfinansiering med bank, bedre omtale med media (rute til landet: +3 % omsetning og −2 % varekostnad, hoteller +10 %; verksted −20 % vedlikehold, bank −20 % leie, media +6 % passasjerer ved full styrke; liste i flykortet)

## Fase 76 – Flyselskapet: flåten og kartet lever
- [x] Flyene kan døpes (f.eks. etter familiemedlemmer) og dukker opp på tidslinjen og i avisen (hvert fly har en fast registrering LN-xxx; forslag fra familien og forfedrene, ellers norske steder)
- [x] Flåteliste: flyene med navn, type, alder og hvilken rute de flyr (også eid/leid, verdi og hvor mye av uka flyet er i bruk, eller om det står på bakken)
- [x] Små fly som beveger seg langs rutene på kartet (ikke når animasjoner er av, `UISettings.animations()`) (i kartmodusen «Flyruter», ut og hjem på travle ruter)
- [x] Milepæler med feiring og avisoverskrift: første rute, første langdistanse, 1 mill. passasjerer, ruter til alle kontinenter (Oseania er utenfor rekkevidde og teller ikke)

## Fase 77 – Franchisen: valg i stedet for lotteri
- [x] Mellomvalg for svake franchisetakere: «Kurs og oppfølging» (koster litt, hever kvaliteten over tid) eller «Inspeksjon» (lavere sjanse for dårlig omtale en periode), ikke bare «Si opp» til halve engangssummen (kurs: +0,04 kvalitet i måneden i 5 måneder, opptil «flink»; inspeksjon: 60 % lavere risiko i 3 måneder; kortet viser sjansen for dårlig omtale)
- [x] Velg franchisetaker: 2–3 søkere med hint om kvalitet («erfaren fra bransjen», «ny, men ivrig»), gjerne med et høyere tilbud fra den svakeste, i stedet for neste by på lista med tilfeldig kvalitet (tre søkere med hint som stort sett stemmer; budet er høyere jo svakere søkeren er; søkerne står til en av dem får avtalen)
- [x] Salgsknappen leses som en knapp: «Selg (+45 000 kr)», ikke bare «+45 000 kr»
- [x] Kvaliteten avsløres ikke før franchisen er i gang («Ukjent ennå» til første måned er over), eller «Angre» tas bort for franchisesalg – nå kan svake franchiser angres og selges på nytt neste dag (valgt: «Ukjent ennå» til første månedsslutt; «Angre» er beholdt, og angre gir samme søkere)
- [x] Grensen forklares i sammendraget: «3 av 6 (2 per eget utsalgssted)», og at et nytt utsalgssted gir plass til to til

## Fase 78 – Kundeklubben: synlig vekst og varsel om tomme hyller
- [x] Kortet viser om klubben vokser eller krymper: «+24 inn · −6 ut siste 30 dager» og en minigraf (fra `state.club`: `joined`, `left`, `best`) (nytt: `state.club.days` med inn/ut per dag de siste 30 dagene og `hist` med medlemmer de siste 60 dagene til minigrafen)
- [x] Når medlemmene går tomhendte hjem, blir det et varsel i Drift og Marked med lenke til produksjonen, ikke bare en linje i loggen (varselet `club-empty` står når noen har meldt seg ut på grunn av tomme hyller de siste 3 dagene; varsler kan nå gjelde flere faner med `tabs`)
- [x] Stamkundene vises uten desimaler: hele kunder, eller per måned («ca. 33 besøk i måneden») i stedet for «ca. 1,1 stamkunder om dagen»

## Fase 79 – Patentene: lisens og eksklusiv i kroner
- [x] Lisens og eksklusiv kan sammenlignes: den eksklusive regnes om til kroner med dagens salg («Eksklusivt: ≈ +1 600 kr/mnd i fortjeneste»), og begge tallene vises ved siden av hverandre før du bytter (produkter: ekstra kunder du har varer til × margin; forskning: mer omsetning i datterselskapene × bidrag × eierandel; det beste valget er uthevet, og patentene du kan søke på viser også eksklusivt i kroner)

## Fase 80 – Daglig leder prøver seg fram
- [x] Daglig leder tester prisen litt opp og ned i stedet for en fast regel, husker hvordan kundene svarte, og forteller hva den lærte («Prøvde 48 kr: 6 færre kunder, men +300 kr/dag. Beholder 48 kr.»)
  (en uke måling, en uke test ±5 %, beholder den som tjente mer per dag; etter to bom hviler prisen en måned; husker opptil seks priser med kunder og fortjeneste; retter en pris som er langt unna med regnestykket; begynner på nytt hvis du endrer prisen selv)

## Fase 81 – Mindre AI-preg: font og tall
- [x] Én font med personlighet til overskrifter og store tall (smal grotesk eller serif med finansavis-preg); brødteksten beholder systemfonten
  - Smal grotesk av DIN-typen som allerede finnes på maskinen (Bahnschrift i Windows, DIN Alternate/Condensed på Mac, Roboto Condensed på Android) – ingen nedlasting, virker uten nett. Variablene `--font-head` (overskrifter) og `--font-display` (kassa og store tall i kortene).
- [x] Tall med fast bredde (`font-variant-numeric: tabular-nums`) i tabeller, nøkkeltall og toppfeltet
  - Gjelder nå alle tabeller, hele toppfeltet, nøkkeltallskortene, sammendragene og fanemerkene.

## Fase 82 – Mindre AI-preg: eget ikonsett
- [x] Et lite sett strekikoner i SVG (samme strektykkelse og stil, ca. 40) som virker i mørkt og lyst tema
  - 54 ikoner (de 9 fra før og 45 nye) i `index.html`, 24×24 med 2 px strek og runde ender, farget med `currentColor`.
- [x] Fanene og undermenyen bruker de nye ikonene i stedet for emoji
  - Underfanene i Konsern, Privat og Logg har ikon i stedet for emoji. Hvert kort har sitt eget ikon (`data-icon`) i overskriften, og snarveiene i undermenyen viser det samme. På mobil er underfanene strammet inn så alle fire i Privat får plass.

## Fase 83 – Mindre AI-preg: ikonene i kort, logg og varsler
- [x] Korttitlene (`K.titled`) og valgkortene bruker ikonsettet
  - Én oversetter i UIKit (`EMOJI_ICONS`, rundt 150 emoji til 99 ikoner – 45 nye i denne fasen). Korttitler, valgkort, tidslinjen, prestasjonene, rivalenes emblemer og leverandørmerkene tegnes med settet. Emoji uten et passende ikon vises som før.
- [x] Logglinjer, varsler og små varsler (`UI.toast`) bruker ikonsettet; emoji beholdes bare der de passer i tekst (som 🏆 for prestasjoner)
  - Emojien først i en logglinje eller et lite varsel blir et ikon foran teksten (`UIKit.leadIcon`), farget etter tonen. Pokalen i «Prestasjon låst opp» beholdes. Varselikonene og områdefilteret i loggen bruker også settet.

## Fase 84 – Mindre AI-preg: anmeldelser med stemme
- [x] Anmeldelsene bygges fra produktene, prisen, hyllene og bransjen («Kanelbollene er tilbake! Men 52 kr?»), ikke tre faste setninger
  - `js/reviews.js` (Reviews): ord per bransje (det kundene kjøper, hva som er utsolgt, hva som går galt, vinter og sommer), nye produkter de siste 45 dagene, prisen i kroner og om den er satt opp siden forrige anmeldelse, tomme hyller, kvalitet, papirarbeid, sesong, kundeklubben og flere utsalgssteder. Den største grunnen til misnøye teller dobbelt. Appen får egne tekster (ikke «sted» og «betjening»).
- [x] Stort nok utvalg til at samme tekst sjelden kommer to ganger på rad
  - 67 maler med bransjeord og tall. De siste 8 malene brukes ikke igjen (`reviewMemory`); er alt brukt, tas den som ble brukt for lengst siden. Et år gir 30–46 ulike tekster per bransje, aldri samme to ganger på rad.

## Fase 85 – Mindre AI-preg: avisen og loggen med stemme
- [x] Avisen skriver som en lokalavis, med varierte overskrifter («Kaffebaren i Storgata utvider – igjen»)
  - Bedriften har en fast gate (`business.street`), og avisen kaller den «Kaffebaren i Torggata». Overskriftene er maler i `Config.news.voice` (2–4 per hendelse), og samme mal kommer ikke to ganger på rad. Nye saker: når et utsalgssted åpner («Bønna vokser: nå også i nabolaget», så «– igjen», «Nummer 4 for …»). Kjente øyeblikk fra tidslinjen (første ansatte, første million, konsern, børs …) får egne overskrifter.
  - Mindre støy: kredittvurderingen høyst én sak per 90 dager, rekordmåneder høyst én per 120 dager, og ikke lenger to saker samme dag om første overskudd og AAA.
- [x] Logglinjene blir kortere og mer direkte, uten å forklare det spilleren allerede ser
  - Linjene som står for over 70 % av loggen (bestillinger, leveranser, kampanjer, utvidelser) er 30–40 % kortere: «Autobestilt: 1 599 kopper fra Storkjøkken-grossisten, 23 985 kr – kommer om 3 d.» Forsinkelser oppgis med dager og dato i stedet for dagnummer. Nye faner, ferie, konkurrenter og rangeringen har også fått kortere linjer.

## Fase 86 – Mindre AI-preg: avisen og årsrapporten får eget uttrykk
- [x] Avisen ser ut som en avis (spalter, avisnavn, dato, serif), ikke som et vanlig kort
  - Avishode med «Kapitalposten» i stor serif, ukedag og dato, nummer og «Lokalavis for Strandgata og omegn» (gata fra fase 85). Hovedsaken står midtstilt med stor overskrift, resten i tre spalter med strek mellom (én på mobil). Avispapir i begge temaer (litt mørkere i mørkt tema), uten emoji.
- [x] Årsrapporten ser ut som et trykt dokument (lys side, linjer, tabeller)
  - Lys side også i mørkt tema, serif i overskriftene, linjer under hver del og bunntekst med navn og år. Nøkkeltallene er en tabell med i år, året før og endringen i stedet for kort.

## Fase 87 – Mindre AI-preg: børsen og fotballklubben får eget uttrykk
- [x] Børsen ser ut som en terminal (tett, tall med fast bredde, rød/grønn)
  - Mørk terminal i begge temaer, med skrift i fast bredde og grønt/rødt/gult. Øverst står kurslinja: ticker (fire bokstaver fra navnet), kurs, endring siden i går (▲/▼, kroner og prosent), endring siden notering og børsverdi. Kurs og børsverdi er fjernet fra lista under, siden de står i kurslinja.
- [x] Fotballklubben ser ut som en kampplakat (klubbfarger, stort resultat)
  - Klubben får faste farger fra navnet (åtte drakter). Resultattavla er en plakat i klubbfargene med en skrå stripe, lagnavn i versaler og resultatet i 58 px. Klubbkortet har en stripe i draktfargene øverst.
  - Rettet i samme slengen: kampprogrammet gjorde siden bredere enn skjermen på mobil.
- [x] Vanlige kort forblir enkle
  - Bare børskortet, resultattavla og avisen (fase 86) har eget uttrykk. UI-testen sjekker at et vanlig kort har samme bakgrunn som før.

## Fase 88 – Mindre AI-preg: færre forklaringer på skjermen
- [x] Tall som kan stå alene, står alene; lange forklaringer flyttes til «i»-knappen
  - Faste forklaringer over 120 tegn står ikke lenger på kortet, men bak et «i» ved korttittelen (20 kort). Synlig forklaringstekst i et spill med det meste låst opp gikk fra ca. 2 500 til 960 tegn. Forklaringen under avisen er fjernet, og «Deg» viser bare hvor mye du jobber.
- [x] Færre meta-linjer, «≈»-anslag og «Vis mer» per kort – bare der de hjelper et valg
  - «ca.» og «≈» gikk fra ca. 68 til 27 på skjermen. De som er igjen står på knapper og i valg (salg, utbytte, megaprosjekter, gaver). Markedsføring gjentar ikke lenger «Du har ikke varer til flere kunder nå …» på hver kanal, Forsikring har to linjer per rad i stedet for tre, og oppkjøpskortene sier hva valget gir uten å forklare det på nytt hver gang. «Vis mer» var allerede sjelden (høyst én per kort).

## Fase 89 – Mindre AI-preg: færre tankestreker og faste mønstre
- [x] Gå gjennom spilltekstene og bytt «X – Y»-setninger med punktum eller vanlige setninger der det passer
  - Rundt 180 av 203 steder i koden og index.html er skrevet om til punktum, komma eller kolon: logg, råd, varsler, valg, produkter, sesonger, avisens overskrifter og faste forklaringer. Tankestrek står igjen der den hører hjemme: sitater («…» – navn), kampresultater (2 – 1), ruter (Oslo – Paris), titler og «utvider – igjen».
  - Valgene som avslutter spillet sier «Spillet er over. Du ender på 1 234 poeng.» i stedet for «Spillet er over – ≈ 1 234 poeng.».
- [x] Varier «≈ +N»-linjer og «·»-lister, så teksten ikke har samme rytme overalt
  - «≈» i visningen gikk fra 18 til 6 steder (etter fase 88). Utvidelser sier «+40 k/mnd, betaler seg på 8 måneder», Drift «rundt 40 kunder i dag», patenter «Lisens ca. 12 k/mnd i ti år, eller +30 k/mnd eksklusivt», boliger «Pusse opp for 200 k: +300 k i verdi og +2 k/mnd i leie, men 2 mnd uten leie».
  - «·»-listene er ikke gått gjennom hver for seg; noen få er byttet med komma der de leste som en setning.
  - Ny test (tests/text89.test.js): loggen i tre bransjer har høyst 3 % linjer med tankestrek (utenom sitater, kamper og ruter) og ingen «≈», og ingen `text`/`description` i Config har «X – Y».

## Fase 90 – Fokusmodus: velg systemene
- [x] Innstilling (og valg ved start) for å skru av systemer du ikke vil bruke: fotballklubben, romselskapet, franchisen, samfunnsrollene og investeringene
  - Ny fane «Systemer» i Innstillinger med én bryter per system. Startskjermen har den samme lista bak «Systemer: alle er på».
  - `js/focus.js` (Focus): `list`, `on`, `set`, `apply` (valget fra start), `inUse` og `offQuestion`.
- [x] Valget lagres i `state.ui` og kan endres når som helst; et system som er i bruk, spør før det skrus av
  - `state.ui.systems` har bare systemene som er av (`{ football: false }`). Gamle lagringer får alle på (`Engine.ensureFields`).
  - Spørsmålet sier hva du har, for eksempel «Du eier Ballbaren FK.» eller «Investeringene dine er verdt 35 mill. kr.», og at det du eier, går videre som før.
  - Fase 90 lagrer bare valget. Det er fase 91 som skjuler kortene.

## Fase 91 – Fokusmodus: skjulte systemer forsvinner
- [x] Kort, undermeny-chips, varsler, råd og fanemerker for avskrudde systemer skjules
  - Kortene har `data-system` i index.html: romselskapet (også i Oversikt), franchise, portefølje og investeringer, fotballklubben (med underfanen Klubben) og samfunnsrollen. `applySystems` i ui.js setter `data-system-off`, og CSS skjuler dem. Undermenyen hopper over dem.
  - `Focus.hides(state, mål)` sier om et varsel eller råd peker til et avskrudd system (`Focus.TARGETS`). `Advisor.alerts` og `tabStatus` hopper over dem, og dermed også fanemerkene og «Gjør nå». Månedsrapporten nevner ikke klubben eller investeringene, og sesongrapporten for klubben kommer ikke.
- [x] Låste prestasjoner og poeng fra avskrudde systemer vises ikke som mangler
  - Prestasjonene for rom og fotball har `system`. `Focus.achievements(state)` er lista som vises og telles («12 / 52», sluttskjermen og delekortet); de du alt har låst opp, står.
  - Poengsummen viser bare deler du har fått, så den trengte ingen endring.

## Fase 92 – Søk og hurtigmeny (Ctrl+K)
- [x] Et søkefelt som finner kort, handlinger og selskaper («forsikring», «lån», «direktør») og hopper dit med `UI.goTo`
  - `js/ui-search.js` (UISearch): rundt 30 handlinger med egne søkeord (`ACTIONS`, for eksempel «Ta opp lån», «Ansett direktør», «Kjøp et selskap», «Lagre og eksporter»), alle kort med overskrift (uten Oversikt) og datterselskapene. Et kort som en handling peker inn i, står bare som handlingen, med kortets navn som søkeord.
  - Bare det du kan bruke: låste faner, skjulte kort og avskrudde systemer (fase 90–91) er ikke med. Selskapene åpnes på siden sin (`UIGroup.showCompany`).
- [x] Piltaster og Enter, Esc lukker; virker også fra knapp i toppfeltet på mobil
  - Ctrl+K (Cmd+K) åpner og lukker, også mens du skriver i et felt. ↑ ↓ og Tab velger, Enter går dit, Esc lukker, og søket tar tastene før andre vinduer. Uten søkeord står handlingene.
  - Knappen med forstørrelsesglass står i toppfeltet, også i den lukkede raden på mobil.

## Fase 93 – Konsern: riktige tall i verdikjeden og antall ansatte
- [x] Verdikjeden viser «full effekt (160 nivåer)» når lenken er full og «4 av 10 nivåer til full effekt» før det, ikke «160 av 10 nivåer» (`Config.group.chainFull`, ui-group.js ved `r.levels`)
- [x] Antall ansatte bruker `Engine.num` i nøkkeltallet og i tabellraden («452 016», ikke «452016»)
  - Også på siden for et selskap og i «Ansatte i alt» i Oversikt.

## Fase 94 – Forvalter: investeringene
- [x] En forvalter kan ta seg av fond og fast sparing etter en profil (forsiktig, balansert, offensiv), med et lite honorar
  - `js/steward.js` (Steward, `state.steward.invest`, `Config.investments.steward`): profilene har vekter per fond og en spareandel av lønna (10, 20 eller 30 %). Ved månedsslutt tar forvalteren honoraret (0,6 % av fondene i året), sparer etter profilen og flytter fondene tilbake når en andel er mer enn 5 prosentpoeng fra målet. Den vanlige faste sparingen står mens forvalteren styrer.
- [x] Kort månedsrapport fra forvalteren i stedet for mange små valg; du kan ta over igjen når som helst
  - Én linje i loggen og i månedsrapporten («Forvalteren: satte inn 4 800 kr, flyttet 598 531 kr tilbake til profilen, honorar 499 kr. Fondene er verdt 1 002 352 kr.»). Kortet «Forvalter» i Portefølje har profilene som knapper og «Ta over selv»; fondene står som de er når du tar over.

## Fase 95 – Forvalter: forsikring og veldedighet
- [x] Forvalteren kan holde forsikringene oppdatert etter profilen (dekke det som er verdt det)
  - Bryteren «La forvalteren styre» i Forsikring. Ved månedsslutt (før premien) tegner og sier forvalteren opp etter `Insurance.risk`: forsiktig tar alle, balansert de som dekker rundt det de koster, offensiv bare de som lønner seg godt. Bryterne per forsikring er låst så lenge.
- [x] Og gi til veldedighet etter et fast budsjett og formål, med linje i månedsrapporten
  - «Fast gave» i Veldedighet: beløp (10 k til 1 mill. i måneden) og formål, via `Charity.give`. Uten nok penger hoppes gaven over, med varsel i loggen. Månedsrapporten viser gaven ved siden av forvalterens rapport.

## Fase 96 – Fest egne nøkkeltall i Oversikt
- [x] Et tall eller en minigraf fra hvilket som helst kort (fotballtabellen, kursen, kassa i et datterselskap) kan festes til Oversikt
  - Nåla øverst til høyre i 14 kort (grafen i Drift, Markedsføring, Kundetilfredshet, Ansatte, Konsern, Rangering, Børs, Flyselskap, Finansiering, Kredittvurdering, Deg, Portefølje, Fotballklubb, og Status med alle tallene) åpner en liste over tallene derfra. Datterselskapene har «Fest i Oversikt» på siden for selskapet; de har ikke egen kasse, så det er resultatet forrige måned som festes. Tall som ikke finnes ennå (kursen før børsnotering), står ikke i lista.
- [x] De festede tallene kan flyttes og fjernes, og lagres i `state.ui`
  - Tallene står under nøkkeltallene i Status, med minigraf der det finnes historikk, og ‹ › × → for å flytte, fjerne og gå dit (med mus vises knappene når du peker på tallet). Høyst 8. Et system som er skrudd av, eller et solgt selskap, forsvinner fra raden.

## Fase 97 – Sluttspill: rivalene kan nås
- [x] Rivalenes vekst følger markedssyklusen og konsernets størrelse i stedet for fast 6–12 % i året (i en lagring fra år 41 var de største på 1 000 og 500 mrd.)
  - Veksten er nå trend + syklus + støy. Trenden er den gamle veksten minus 1,8 prosentpoeng per tidobling over 100 mill., så de største krymper litt over tid. Syklusen er den samme som for fondene (±14 % i året), ganget med 0,4–1 etter størrelsen, og finanskrise og pandemi trekker 1,5 % i måneden. Gulvet er 15 % av startverdien (før 30 %).
  - Profilen til en rival viser veksten nå (kan være negativ: «de krymper 3 % i året nå»), og «går forbi om» sier ingenting over 30 år.
- [x] De største rivalene kan tape verdi i dårlige år, så en sterk spiller kan nå toppen sent i spillet
  - Boten (45 år, tre bransjer): toppen var 1 000 mrd. etter 40 år, nå 145–180 mrd. Boten når 2.–4. plass etter 40 år (før 7.), med 53–77 mrd. En spiller som vokser dobbelt så fort, når toppen rundt år 35–40. De første fem årene er som før.

## Fase 98 – Sluttspill: kjøp en rival
- [x] Bud på hele rivalkonsernet fra Konsern (bygger på aksjene i rivalene fra fase 72): pris etter verdien og andelen du alt eier
  - I profilen til en rival (Rangering): tre bud, 20, 35 og 50 % over verdien, med pris og sjanse for ja. Du betaler bare for aksjene du ikke eier privat, og en styreplass (10 %) gir bedre sjanse. Markedet teller også: bedre sjanse i nedgang, dårligere på toppen. Konsernet ditt må være verdt minst en fjerdedel av rivalen, og pengene må stå i kassa. Pengene trekkes først når handelen er klar.
- [x] Rivalen kan svare med motbud eller en «hvit ridder»; et vellykket kjøp gir deg selskapene deres, en plass høyere på rangeringen, avisoppslag og tidslinje
  - Styret svarer etter 20 dager: ja, nei (nytt bud tidligst om et halvt år), motbud (15 prosentpoeng mer) eller hvit ridder (den største andre rivalen byr 15 % mer; du kan by 5 % over den, ellers blir rivalen 10 % større). Motbud og hvit ridder er valg i vinduet.
  - Et rivalkonsern er verdt mye mer enn hundrevis av vanlige datterselskaper, så det blir et datterkonsern: verdien teller i selskapsverdien og følger samme vekstmodell som rivalene, og det betaler 3 % i utbytte i året. Du får også opptil seks av selskapene deres som datterselskaper med ledere. Rivalen forsvinner fra listen, og et kjøp over deg gir en plass høyere. Kjøpet er et stort øyeblikk i tidslinjen og står i avisen.

## Fase 99 – Patenter: velg det beste for alle
- [x] Knappen «Velg det beste for alle» øverst i patentkortet setter hvert patent til lisens eller eksklusivt etter `Patents.compare` (der `can` er sann), med angre og ett varsel med summen; i en lagring fra år 50 sto 48 av 56 patenter på det dårligste valget (60,5 mot ca. 74,6 mill. kr i måneden)
- [x] Sammendraget sier hvor mange som står på det dårligste valget, og hva det koster i måneden
  - Forsknings- og rompatentene avgjøres hver for seg. Produktpatentene deler kapasiteten hjemme, så de byttes ett om gangen, det som gir mest først, og et patent som gir under 1 000 kr mer i måneden blir stående. Knappen viser summen, byttet kan angres, og loggen får én linje.

## Fase 100 – Romselskapet: riktige tall og tekster
- [x] Satellittlinja bruker komma («+3,2 %», ikke «+3.2 %»)
- [x] Linja «Igjen av mannskap til mars: ca. 0 kr og ca. 0 dager» skjules eller sier «Raketten er klar» når alt er bygget, og «Mars» har stor M
  - Linja sier «Raketten er klar til oppskyting.» når alt er bygget, og «rundt» i stedet for «ca.». Mens raketten settes sammen (delene er ferdige), står bare dagene. `Space.lowerName` gjør bare første bokstav liten, også i loggens «Neste mål» og i tittelen på bildet når ferden er på vei.

## Fase 101 – Varsler som står halve året
- [x] Sjekk `idle-staff`, `stock-pressure` og `club-empty` med `tests/savecheck.js` på en sen lagring (de sto 182, 173 og 141 av 360 dager): enten får de en handling med ett klikk i varselet (for eksempel «Si opp 2», «Øk utbyttet»), eller de venter lenger / krever mer før de vises
- [x] Etter fasen står ingen av dem over 80 % av dagene i savecheck, og terskelen er forklart i en kommentar
  - `idle-staff`: kundetallet svinger mye fra dag til dag (i app-lagringen 88–295), så varselet krever nå ansatte for mye hver dag i 14 dager (`Config.staff.idleDays`, `Staff.steadyIdle`) og viser det minste antallet. 182 → 58 dager (år 50), 11 dager (år 46).
  - `stock-pressure`: venter når kvartalet ligger an til å slå forventningene (`Stock.quarterProgress().onTrack`), for da er det ingenting å gjøre. 173 → 0 dager.
  - `club-empty`: står som før (141 og 179 dager). Tapet er ekte: 431 medlemmer gikk på et år på grunn av tomme hyller, mot rundt 150 i klubben. Lengre vindu og høyere andel (7–30 dager, 5–20 %) endret lite. Teksten har ikke lenger «ca.».

## Fase 102 – Flyselskapet: tallene nå, ikke forrige måned
- [x] Rutetabellen viser belegg og resultat nå (med sesongen, `Airline.week`), og forrige måned ved siden av; i en lagring fra januar sto alle rutene med «100 %» fra desember mens de var 57–83 % fulle og ni av tolv tapte penger
- [x] Ruter som taper penger også ved den beste prisen (`bestPrice`), merkes «Taper penger ved alle priser: færre avganger, et annet fly eller legg ned»
- [x] Sjekk med lagringen fra dag 17941 (år 50): selskapet gikk fra +0,6 mill. til −6,1 mill. kr i måneden på et år med 100 % belegg i tabellen; etter fasen skal tabellen vise det, og `tests/savecheck.js` skal ikke vise jevnt underskudd med prisene fra fase 103
  - `Airline.routesNow` gir hver rute nå (sesong, drivstoff og pris i dag) per måned, med sin del av de faste kostnadene etter setene, som forrige måned. Tabellen og nøkkeltallene viser nå, forrige måned står under.
  - Funnet: de faste kostnadene (13 mill. i måneden i lagringen) ble ført i månedsslutten og så én gang til i neste måneds kostnader, og siste dag i måneden havnet i neste måned. Kassa var riktig, men «forrige måned» viste −5,8 mill. når rutene til sammen tjente +7,1 mill. Etter rettingen viser lagringen +5,6–5,9 mill. etter skatt fra april til oktober og underskudd i januar–mars (lavsesong og fornyet drivstoffsikring på 32 mill.).
  - «Taper ved alle priser» regnes på rutens egne kostnader (drivstoff, mannskap, landing), ikke de faste: en rute som dekker sine egne, bidrar. I lagringen gjelder det Argentina (og USA i februar). I et nytt testspill taper også flere av de foreslåtte rutene ved alle priser: verdt å se på i fase 103.

## Fase 103 – Flyselskapet: prisene følger sesongen
- [x] Knappen «Juster alle priser» øverst i rutetabellen setter hver rute til `bestPrice`, med angre
- [x] Bryter for automatisk pris per rute (eller for hele selskapet) som justerer prisen ved hvert månedsskifte etter sesongen, og logger det kort
  - Én bryter for hele selskapet (`airline.autoPrice`). Den justerer med en gang den slås på, og på første dag i hver måned («Prisene er justert for mars: 4 opp, 2 ned.»). Knappen viser hva justeringen gir i måneden.
  - Lagringen fra år 50 (dag 17941), ett år: med faste priser −13 mill. kr, med automatisk pris +86 mill. kr. Bare januar går i minus (fornyet drivstoffsikring på 32 mill.).

## Fase 104 – Sluttspill: en ny by bygd fra bunnen
- [x] Verdensprosjekt etter megaprosjektene: en ny by på et sted du velger, som koster mange mrd. og bygges i etapper over flere år
  - Kortet «Ny by» i Konsern → Børs og vekst kommer når seks av ni megaprosjekter står, og byen kan grunnlegges når alle ni står. Fem steder (fjord i Nord-Norge, ørken utenfor Dubai, kyst nord for Rio, prærien i Texas, bukt i Queensland) med egen pris og risiko, og et navn du velger (forslag: etternavnet ditt + vik/stad/havn …).
  - Fem etapper (planer og tomt, veier/vann/strøm, boliger, sentrum, skoler/sykehus/bane): 15–21 mrd. og rundt 4,3 år. Hver etappe betales når den starter, neste starter av seg selv eller venter til kassa rekker. En uferdig by teller 60 % av det den har kostet i selskapsverdien.
  - Lagringen fra år 40 (39 mrd. i kassa): byen sto ferdig etter 4,3–4,9 år, og kassa var aldri under 38 mrd.
- [x] Etappene kan bli forsinket eller sprenge budsjettet (egen tilfeldighet via `Investments.dayNoise`), med valg underveis
  - Forsinkelse (20–45 % av etappen): godta, eller sett inn flere folk for penger. Budsjettsprekk (15–40 %): betal, kutt i standarden (byen blir 8 % dårligere, brukes i fase 105) eller vent og forhandle (180 dager, halve regningen). Tekstene følger stedet (snøstorm, sandstorm, regntid, streik, syklon).

## Fase 105 – Sluttspill: byen lever
- [x] Den ferdige byen vises på kartet, gir datterselskapene i landet flere kunder og gir leieinntekter og prestisje
  - Stjerne med navnet på kartet (en stiplet ring mens byen bygges). Leie 5 % av det byen kostet i året, betalt ved månedsslutt (lagringen fra år 40: 70 mill. kr i måneden). Datterselskapene i landet +8 % omsetning (står på selskapssiden), prestisje +4. Alt ganges med standarden, så kutt underveis gir mindre.
  - Den ferdige byen teller fullt i selskapsverdien (60 % mens den bygges). Kortet viser leie, innbyggere, kunder i landet og prestisje.
- [x] Feiringsskjerm, avis og tidslinje når byen er ferdig, og byen vokser litt hvert år
  - Stort øyeblikk i tidslinjen (feiringen og avisen kommer derfra). Hvert år på dagen byen sto ferdig: +3 % (40 000 innbyggere ved start, høyst 1,6 ganger), mer leie, flere kunder og høyere verdi; avisen skriver om det hvert femte år.

## Fase 106 – Mars som marked: landet på kartet
- [x] Når kolonien (versjon 8) er nådd, blir Mars et marked med egen kontur/innfelt kart, egen risiko og transport via egne raketter
  - Mars er et innfelt kart nede til venstre på verdenskartet (rød planet med kolonien), og et klikk åpner landskuffen. Logg og tidslinje når Mars åpner (ikke egen feiring: kolonien er alt feiret dagen før).
  - Tallene: marked 0,4 x, kostnader 250 %, avgift 10 % til kolonien, ingen konkurranse og ingen valuta. Frakt 20 % av omsetningen med egne raketter i oppskytingsvinduene hver 24. måned (kuffen sier når neste vindu åpner).
  - Risiko: støvstorm (5 % per måned, halv omsetning i 30 dager), med egen tilfeldighet. Mars står ikke i listen over land, så alt som går gjennom landene på jorda er uendret. Følger bryteren for romfarten.
- [x] Landskuffen viser hva som passer på Mars (bransjer etter `World.culture`)
  - Alle 13 bransjer sortert med prosent, stolpe og en kort grunn: energi 160 %, eiendom 150 %, verksted 140 % øverst; klesmerke, rederi og matbil nederst.

## Fase 107 – Mars som marked: datterselskaper
- [x] Datterselskaper på Mars med høy risiko og store inntekter, forsinkelser når oppskytingsvinduet er stengt, og kostnader som faller med romteknologien
  - Selskapet bestilles i landskuffen for Mars og betales med en gang (6 ganger prisen i Norge). Utstyret går med neste oppskytingsvindu og er fram 150 dager etter. Når vinduet er stengt, kan det ta over to år. Utvidelser venter på raketten på samme måte, én om gangen («utvidelse på vei»).
  - Kolonistene betaler mye: omsetningen ×5, så et energiselskap tjener 2–3 ganger så mye som i USA. Frakten tar 20 % av omsetningen. Risikoen: støvstormer (fase 106) og trykkfall (2 % per selskap og måned, stengt i 20 dager, egen tilfeldighet).
  - Romteknologien (Frontier, nivå 0–4) gir 15 % mindre frakt og 10 % lavere faste kostnader per nivå. Energi på nivå 1 tjener 0,9 mill. kr i måneden uten romteknologi og 1,4 mill. kr med full.
- [x] Mars-selskapene teller i konsernet, rangeringen og poengsummen
  - De er vanlige datterselskaper (konserntabellen, selskapssiden med «Kolonistene betaler mye», verdien og dermed rangeringen). Poengsummen har en egen rad: 25 poeng per nivå på Mars. Første selskap på Mars er et stort øyeblikk.
  - Lagringen fra år 50 med fem Mars-selskaper i tre år: ingen NaN, 1,9 ms per dag.

## Fase 108 – Sluttspill: flaggskipnivåer over 20
- [x] Datterselskaper på nivå 20 kan bli «flaggskip» i noen få trinn som koster mye og gir lite ekstra, som et sted å bruke penger sent i spillet
  - Fem trinn. «Utvid» blir «Flaggskip N (pris)» på nivå 20. Trinn 1 koster 4 ganger utvidelsen til nivå 20, og hvert trinn dobbelt så mye som det forrige. Hvert trinn gir 3 % mer omsetning (står på selskapssiden), og en fjerdedel av prisen teller i verdien. Føres som investering.
  - Lagringen fra år 50: alle 48 selskapene på nivå 20 til topps koster 175 mrd. (kassa har 101). 27 mrd. brukt på flaggskip senket selskapsverdien fra 134 til 129 mrd., og ingen trinn betaler seg innen 10 år. Første flaggskip og første på øverste trinn går i tidslinjen.
- [x] Flaggskipene merkes i konserntabellen og på kartet
  - Tabellen: stjerne og trinn ved nivået, og sorteringen på nivå setter flaggskipene øverst blant nivå 20. Kartet: en stjerne ved landprikken, og antallet flaggskip når du holder over landet.

## Fase 109 – Sluttspill: pengene får noe å gjøre
- [x] Når kassa er mye større enn det spillet kan bruke (for eksempel over 10 × årsresultatet), gir rådgiveren et råd som peker på de store målene: kjøp en rival, den nye byen, Mars som marked, eller utbytte til deg selv
  - Grensen er 8 års resultat og minst 1 mrd. i kassa. Målene i rekkefølge: megaprosjektene, så byen, det største rivalkonsernet du har råd til, et selskap på Mars (eller å nå Mars), flaggskip, og utbytte. Rådet peker på det første du har råd til.
  - Nytt: utbytte til deg selv når konsernet ikke er på børs (Finans, under eierskap). To års resultat blir stående, skatten er 35 %, og du tar ut 10, 25 eller 50 % av resten. På børs går utbyttet som før via Børs.
  - Lagringene dine fra år 40 og 50 har kassa på 10 års resultat begge to, så rådet kommer der.
- [x] Oversikt viser hvor mye kassa har vokst siste år og hva som er neste store mål, så 100 mrd. kr i kassa ikke bare er et tall som vokser
  - Kortet «Kassa og neste mål» (fra 1 mrd. i kassa og et halvt års historikk): kassa, veksten siste år, hvor mange års resultat den er, neste store mål med knapp, og de andre målene med pris.

## Fase 110 – Motoren: konkurs bare én gang
- [x] `bankrupt` kalles høyst én gang per dag (ikke én gang per ubetalt regning i løkken), og grunnen er regningen som har vært ubetalt lengst
  - Løkken husker den eldste regningen over fristen (`tooOld`), og konkursen kommer etter løkken. Grunnen sier hvor mange dager den faktisk har vært ubetalt (før stod det alltid fristen, 14 dager).
- [x] Test med flere regninger som er for gamle samme dag (tests/bankrupt110.test.js: én logglinje, eldste som grunn, og fristen dag for dag)

## Fase 111 – Motoren: inntekter som kostnader
- [x] `Engine.addIncome(state, beløp, kategori)` som speiler `addCost`: kassa, `month.revenue` og `totals.revenue` på ett sted
  - `{ cash: false }` fører bare regnskapet: salget (kassa får pengene ved salg og når kundene betaler), datterselskapene og flyselskapet (kassa får resultatet netto). Null og minus gjør ingenting.
- [x] Inntektskategorier i `Config` (salg, renter, leie, leverandører, royalty, patenter, romfart, franchise, datterselskaper), og alle steder som i dag legger inn inntekter for hånd, bruker funksjonen
  - 16 steder i 9 filer er byttet ut (`Config.incomeCategories`, pluss «annet»). Utbytte fra kjøpte rivaler er «datterselskaper». En test sjekker at ingen logikkfil fører `month.revenue` for hånd. Et spill på 400 dager gir nøyaktig samme tall før og etter.
- [x] Månedsrapporten viser hvor inntektene kommer fra
  - «Hvor pengene kom fra» står over «Hvor pengene gikk», med samme stolpe, bare når det er mer enn én kilde. Den som økte mest, er merket i grønt. `monthHistory[].incomes`.

## Fase 112 – Motoren: systemliste for daglige steg
- [x] `Engine.tick` deles i navngitte steg, og modulene står i en liste (`Engine.SYSTEMS`) med fast rekkefølge i stedet for kall spredt i én funksjon på 280 linjer
  - 44 steg med `id`, `label`, `run(ctx)` og eventuelt `area` (loggområdet), `gate` (ser på nytt om spillet er slutt) og `alive` (hoppes over når spillet var slutt ved forrige gate). `tick` er nå 20 linjer.
- [x] Samme rekkefølge som før, så testene med faste tilfeldige tall gir samme resultat
  - Tre nye spill i 400 dager og lagringene fra år 40 og 50 i 200 dager gir byte for byte samme kasse, logg, aksjekurs og avis før og etter. Testene sjekker rekkefølgen og at konkurs eller død midt på dagen hopper over de samme stegene som før.
- [x] Gjøres før flere systemer kommer til: fase 144–146 bygger på systemlisten

## Fase 113 – Motoren: månedsslutt og årsslutt i systemlisten
- [x] Systemene kan ha `daily`, `monthEnd` og `yearEnd`; månedsslutten i `Engine.tick` flyttes dit
  - Krokene kjøres på stegets plass i lista. `month-bills` og `close-month` har bare `monthEnd`, årshistorikken (`recordYear`) er `yearEnd` i `close-month`, og det nye steget `new-month` starter måneden etterpå (som før). Modulene som sjekker månedsslutt inne i sin egen tick (konsern, fly, romfart, fotball …), er ikke flyttet: det ville endret rekkefølgen.
  - Tre nye spill og lagringene fra år 40 og 50 (over årsskiftet dag 18 000) gir byte for byte samme tall før og etter.
- [x] Et system kan skrus av (forbereder fokusmodusen i fase 90–91), og `tests/perf.js` kan vise tid per system
  - `Engine.setSystem(id, på)` (lagres ikke i spillet), og stegene for franchise, romfart, fotball og samfunn er merket med `focus`. Ikke koblet til fokusmodusen ennå, siden modulene i dag kjører også når systemet er skjult.
  - perf.js viser de seks tyngste stegene for det enorme konsernet: datterselskapene tar 75 % av tiden.

## Fase 114 – Timene dine: hvem som leder, og hvor tiden går
Funnet i en lagring fra dag 15843: 9 av 10 timer var brukt (5 t samfunnsroller, 4 t til to datterselskaper spilleren ledet uten å vite det), og timeraden viste bare 5 av dem.
- [x] Ved kjøp eller oppstart uten direktør blir du ikke leder i det stille (`Group.addSubsidiary` setter `manual` når du har ledige timer): spillet sier fra («Du leder Kronebanken selv: 2 t om dagen») eller lar deg velge
- [x] Regiondirektøren kan også ta over selskaper du leder selv (eget valg ved «ansett ledere»), og regionkortet viser «2 selskaper ledes av deg (4 t/dag)»
- [x] Timeraden i Drift viser alt som bruker timene: egne oppgaver, datterselskaper du leder, samfunnsroller (`Society.hours`, med lenke til Privat → Engasjement), og det som er fritt – og summen blir 10

## Fase 115 – Kreditt: en investering er ikke et tap
- [x] `Credit.calc` regner marginen av driftsresultatet (`monthHistory[].operating`, fase 70), ikke hele resultatet. I en lagring fra år 54 falt vurderingen fra BBB til C da konsernet investerte 5,5 mrd. kontant, med 49 mrd. i kassa og ingen gjeld
  - Gamle måneder uten `operating` bruker `profit` som før. Med lagringen gir måneden med investeringen nå +20 for resultatet (driftsmargin 53 %). Størrelsen (`Engine.creditValue`) ser fortsatt hele resultatet, slik fase 70 bestemte.
- [x] Test: en stor `Engine.addInvest` endrer ikke «Resultat»-delen av kredittvurderingen
  - `tests/credit115.test.js`. Begge testene feiler uten rettingen.

## Fase 116 – Kreditt: purringer per dag, ikke per regning
- [x] Regninger som går over fristen samme dag, teller som én purring i `credit.late`. I lagringen ga én dag (19050) 40 purringer og største straff (−30) i et helt år; med 116 datterselskaper kommer mange skatteregninger på samme frist
  - `Credit.noteLate` legger inn dagen bare én gang. Raden i kredittvurderingen sier «Purringer 3 dager siste år».
- [x] Finn ut hvorfor så mange regninger ikke ble betalt den dagen med milliarder i kassa (etterslep i papirarbeidet?), og om spillet sa tydelig fra før det skjedde
  - Etterslep i papirarbeidet: dag 19050 var 30. november, da skatten for alle datterselskapene forfaller, og en ansatt i administrasjonen ble ansatt dagen etter. Mangler administrasjonen mer enn daglig leder rekker (10 t), passerer etterslepet 3 t, og alle regningene blir purret samme dag (i lagringen 124 regninger med to færre i administrasjonen). Varselet om papirarbeidet sto, men sa ikke at regningene snart forfaller. Nå sier det «118 regninger forfaller om 5 dager og blir betalt for sent, med purregebyr» (`level` = antallet, så et lukket varsel kommer tilbake).

## Fase 117 – Drift: produksjonen bruker de rolige dagene
- [x] Automatisk produksjon ser på de neste dagene, ikke bare i dag: er det ledig kapasitet i helgen, lages det på lager før hverdagene (lagringen: rundt 216 kunder på hverdager mot kapasitet 203, og 128 i helgen). Bransjer der varen ikke holder seg (bakeriet), lager ikke på forhånd
  - `Engine.autoProductionTarget` ser 7 dager fram når lageret holder seg (`spoilRate` 0: klesmerke, app, verksted), med 5 % margin i dag og 15 % for dagene framover (kundetallet svinger ±20 % fra dag til dag). Får alle dagene plass innenfor kapasiteten, er tallet det samme som før. I lagringen holder lageret gjennom hverdagene fra andre uke, og verdien etter ett år ble 344 mrd. mot 337 mrd.
- [x] Varslene om tomme hyller i kundeklubben (`club-empty`) og «for mange ansatte i produksjon» (`idle-staff`) står ikke mot hverandre (91 og 128 av 360 dager i lagringen); rådet sier heller at kapasiteten er for liten på hverdager
  - Ansatte-regnestykket (`Staff.roleBalance`) bruker `Engine.productionNeed` (de neste dagene med samme marginer; uten lager som holder seg: den travleste dagen). Varselet om kundeklubben sier «Kapasiteten rekker ikke på travle dager» og går til timene når produksjonen alt går for fullt. I lagringen: `club-empty` 76 dager (34 av dem i uker der kundene er flere enn kapasiteten), `idle-staff` 36, og begge samtidig 1 dag.
- [x] Bransjer uten fysisk vare (app) får tekst som passer, ikke «tomme hyller»
  - `Config.industries[x].shortage` (`label`, `went`, `why`) via `Engine.shortage`: appen «får ikke lisens» / «Nok kapasitet», verkstedet «får ikke time» / «Ledige timer», ellers «tomme hyller». Brukt i varselet, loggen, klubblinja og kundetilfredsheten.
- Balansetesten (16 spill): appen 6 konkurser mot 4 før (grensen er 25 %), verkstedet år 1 var utenfor også før. Med 64 app-spill over to år: 13 mot 11 konkurser og median 1,8 mot 1,2 mill., så forskjellen i 16 spill er tilfeldig spredning (spillene tar ulik vei når lageret endres med noen få enheter). Grensene er ikke endret.

## Fase 118 – Flyselskapet: tap med fulle fly sier fra
- [x] Varsel i Konsern når flyselskapet går i minus en måned, og når en rute taper ved alle priser (`Airline.routesNow().losing`), med knapp til ruta. I lagringen var alle 11 rutene fulle, men tapet vokste fra 0,1 til 1,9 mill. i måneden uten et eneste varsel
  - `Airline.trouble(state)` (`losing`, `loss`, `priceGain`, `priceChanges`, `autoPrice`), mellomlagret per spill og måned (WeakMap, ikke i state). En rute regnes som tapende bare når den taper ved alle priser også over et helt år med den beste prisen hver måned (`yearOwn`): i januar er sesongen 0,75, og da tapte til og med rutene spillet selv foreslår. Varselet `airline` går til raden (`air-row-<land>`) og sier hva færre avganger gir. Uten tapende ruter: underskuddet forrige måned.
- [x] Rådet foreslår «Juster alle priser» når `Airline.pricePlan` gir en gevinst og automatisk prising er av
  - Råd i Konsern (emnet `air-price`) når gevinsten er minst `Config.airline.priceAdviceMin` (10 000 kr) og automatisk prising er av. I lagringen: «Nye priser på 10 flyruter gir rundt 6 481 627 kr mer i måneden.»
- [x] Balansen for de lengste rutene: Argentina (12 245 km) taper ved alle priser, fordi prisen som fyller flyet (7 550 kr) er langt under normalprisen (11 620 kr). Etterspørselen faller kanskje for bratt med avstanden (`demand.decayKm`)
  - Ikke endret: Argentina-ruta taper fordi den har 2 avganger i uka. Med 1 avgang og den beste prisen gir den rundt 4,1 mill. i måneden i snitt over året, og det sier varselet nå. Etterspørselen faller ikke for bratt med avstanden.

## Fase 119 – Daglig leder: sier hvorfor en bedre pris forkastes
- [x] Når testprisen ga mer, men under `trial.keepGain` (1 %), sier linja det («+2 596 kr/dag, for lite til å være sikker. Går tilbake til 4 287 kr.») i stedet for bare «Går tilbake»
  - `Manager.record`: tjente testprisen mer, men under terskelen, blir linja «Prøvde 4 501 kr: 8 færre kunder om dagen, men +2 596 kr/dag. For lite til å være sikker. Går tilbake til 4 287 kr.» Et tap er som før.

## Fase 120 – Beløp som vokser med formuen
- [x] Forvalterens sparing (180 000 kr i måneden i lagringen) og den faste gaven (høyst 1 mill. i måneden) har valg som passer en formue på mange mrd., eller følger en andel av formuen
  - Valget «Ledige penger» i forvalterkortet (`steward.invest.cash`: av, 1, 3 eller 5 % i måneden, `Steward.setCash`/`cashAmount`/`cashReserve`): setter inn en andel av privatkontoen over en buffer på 12 måneders lønn etter skatt (minst 1 mill.). Av som standard, så gamle lagringer er som før. Med 5 % i lagringen: rundt 1,1 mrd. i måneden. Faste gaver opp til 100 mill. i måneden (`giveBudgets`).
- [x] Skader med fast beløp (`Config.insurance.repairCost`, «Ny server etter krasj» 4 000 kr) skaleres med bedriften, så de ikke blir støy ved siden av forlik på 250 mill.
  - `Insurance.repairCost`/`stormCost`: minst det gamle beløpet, ellers 2 og 4 % av salget i måneden. Underveis: `Insurance.homeRevenue` målte all omsetning utenom datterselskapene (flyselskap, patenter, franchise og romfart med), 759 mill. i lagringen mot rundt 26 mill. i salg, så en brann i appselskapet kostet 303 mill. Nå brukes inntektskategorien salg (fase 111); måneder uten `incomes` bruker den gamle regelen. Premiene og brann/innbrudd følger samme tall. `Events.scaled` (rettssaker, forlik på 250 mill.) måler fortsatt all omsetning og er ikke endret.

## Fase 121 – Hendelser: rettssaker og bøter måles på salget
- [x] `Events.scaled` måler i dag all omsetning, også datterselskapene, flyselskapet, patentene og romfarten. I lagringen fra år 57 ble forlikene derfor rundt 250 mill. (premien for ansvar fulgte etter), mens appselskapet selger for rundt 26 mill. i måneden. Bruk salget i hjemmebedriften, som `Insurance.homeRevenue` (fase 120): inntektskategorien salg, og den gamle regelen for måneder uten `incomes`
  - `Engine.homeSales(m, extra)`: inntektskategorien salg når måneden har `incomes`, ellers omsetningen minus datterselskapene (og minus `extra`). `Events.scaled` og `Insurance.homeRevenue` bruker den. I lagringen etter en hel måned: salg 25 mill. av 3,4 mrd. i omsetning, og en rettssak koster 2,3–8,8 mill. i stedet for rundt 250 mill.
- [x] Gjelder rettssaken (`lawsuit`, og dommen i `court-verdict`), tilleggsboten fra Skatteetaten (`audit-followup`) og kopivarene (`counterfeit`), og risikoen for ansvar i `Insurance.risk`. Se etter andre hendelser som regner med all omsetning
  - Alle tre hendelsene går via `Events.scaled`, og risikoen for ansvar via `Events.scaled` i `Insurance.risk`. Ellers fant jeg `Engine.outletStats`: utsalgsstedene delte omsetningen minus datterselskaper og royalty, så flyselskap, patenter og romfart ble regnet som salg i butikkene. Nå 5–6 mill. per sted i lagringen. Markedsføringen bruker dagens salg og var riktig fra før.
- [x] Test: patenter og datterselskaper gjør ikke kravet større, og minstebeløpene er som før i et nytt spill
  - `tests/events121.test.js`. Testen «skaden følger omsetningen» fra fase 62 satte `month.revenue` direkte og fører nå salget med `addIncome`.

## Fase 122 – Konsern: patentkortet holder seg kort
- [x] Patentkortet viser de 5–6 viktigste patentene (snart utløpt eller mest inntekt) og resten bak «Vis alle 48»; med 48 patenter var kortet 8 779 px og ga et hull på 7 700 px i «Børs og vekst»
  - De 6 viktigste først (`rankPatents` i ui-group.js): de som står på feil valg, så de som utløper innen ett år (eldste først, «Utløper om N dager»), så de som gir mest. «Vis alle N patenter» / «Vis bare de viktigste» er et visningsvalg (`patentsAll`), ikke i state. Lista «Kan patenteres» var allerede kuttet til 6.
- [x] Eksklusiv-knappen er grå med grunnen når den gir +0 kr/mnd (ikke varer til flere kunder), og sammendraget sier hvor mange det gjelder, i stedet for samme forklaring på hver rad
  - `noRoomFor` (produktpatent på lisens, `room: 'none'`, +0 kr): knappen er grå med grunnen i `title`, og sammendraget sier «N produktpatenter gir ingenting eksklusivt nå, fordi du ikke har varer til flere kunder». «Eksklusivt er regnet med dagens salg, før skatt» står én gang i forklaringen, ikke på hver rad. UI-testene for fase 62 og 78 er oppdatert etter fase 115 og 117 (vanlig rente gir ikke «1 mill.», varselet kan gå til timene). 564 UI-tester består.

## Fase 123 – Konsern: romselskapet og flyselskapet får plass
- [x] Romselskapet og flyselskapet får egen underfane i Konsern («Rom og fly»), eller står først i «Børs og vekst» når de finnes (i dag nederst, under patenter og megaprosjekter)
  - Ny underfane «Rom og fly» (`data-sub="rom"`, ikonet `i-rocket`) med kortene Romselskap og Flyselskap. De står der også før de er startet (som smale kort med «Start»). «Børs og vekst» har nå rangering, oppkjøp, børs, patenter, megaprosjekter og ny by. CSS-reglene for underfanene i Konsern er skrevet som i Privat (`:not([data-sub=…])`), så nye underfaner bare trenger en linje til.
- [x] Snarveiene i undermenyen og `UI.goTo` peker til riktig underfane
  - Snarveiene får `data-sub` fra kortet (`initSubnav`), og `UI.goTo` åpner underfanen fra kortets `data-sub`, så varslene for flyselskapet og festede tall går rett dit. UI-testene for fase 37, 38, 74–76 åpner «Rom og fly», og fire nye tester sjekker underfanen, snarveien og `goTo`. 569 UI-tester består.

## Fase 124 – Romselskapet: satellitter, sjansen og et kortere kort
- [x] Bryter for å erstatte tapte satellitter automatisk, og hva tapene har kostet («56 tapt, 840 mill. kr»)
  - Knappen «Erstatt tapte automatisk» (`SpaceBiz.setAuto`, `ventures.auto`). Linja under satellittene sier «Tapt til romskrot: 85 (1,3 mrd. kr)» (`SpaceBiz.lossCost` = tap × prisen på en ny).
- [x] Kortet deles i faner (Rakett, Virksomhet, Lenger ut) eller får «Vis mer» rundt forklaringene (i dag 1 785 px høyt)
  - Fanene Rakett (bildet, delene, raketten og versjonene), Virksomhet (satellitter, turisme, månebase) og Lenger ut (asteroider, solkraft, månebyen). Fanene vises når satellittene er låst opp, «Lenger ut» når asteroidene er det (`spaceTabs` i ui-group.js).
- [x] Antall satellitter holdes oppe når erstatningen er på (lagringen fra år 50 hadde 22 av 24 og 68 tapt), og kortet sier fra når nettet er under fullt
  - Nettet som holdes oppe er det største du har hatt (`ventures.peak`; gamle lagringer: satellitter + tap, høyst 24). Tapte erstattes med samme oppgave (`missing`) ved månedsslutt, så langt kassa rekker. I lagringen: 18 av 24 før, 24 av 24 hele neste år (89 tapt).
- [x] Kortet viser hva sjansen består av (delene og risikoen ved ferden, `v.risk` i `Space.chance`), for eksempel «Delene 97 %, risiko ved ferden −14 %»; i en lagring sto sjansen på 83 % med deler på 96–100 %
  - `Space.chanceParts(state)` (`parts`, `risk`, `drill`, `chance`, `capped`). Rakettraden: «Delene 97 %, risiko ved ferden −15 % (øvelsene har tatt bort 5 %).»
- [x] Det finnes en måte å senke risikoen på, for eksempel mannskapsøvelser eller testferder som gir litt bedre sjanse per måned mens du venter på Mars-vinduet
  - «Øvelser og testferder» ved raketten (`Space.setDrill`, `Config.space.drill`): 1 % av byggeprisen i måneden, tar bort 10 % av risikoen hver måned, høyst 50 %, stanser selv ved taket og starter på nytt etter en vellykket oppskyting. For mannskap til Mars: 10 mill. i måneden, risiko fra 15 til 7,5 % på fem måneder.

## Fase 125 – Konsern: tabellen på smal skjerm
- [x] Landgruppene i konserntabellen er lukket som standard under ca. 900 px, eller radkortene gjøres mer kompakte (46 selskaper ga 12 483 px på ca. 800 px bredde)
  - Landet (eller bransjen) er en knapp med ▸/▾ og summen på raden; under 900 px er gruppene lukket til du åpner dem, og «Åpne alle»/«Lukk alle» står ved sorteringen
- [x] Valget husker hvilke land som er åpne (visningsvalg i localStorage)
  - `konglomerat-subs-open` (`market:<land>`/`sector:<bransje>` → åpen eller lukket); det du har valgt selv, gjelder på alle bredder

## Fase 126 – Flyselskapet: ny rute og en ryddigere tabell
- [x] «Ny rute» velger den beste ruten du kan åpne først, og land utenfor rekkevidde står nederst eller grå (i dag står Sydney først, «for langt»)
  - `Airline.rankDestinations` (kan åpnes nå etter resultat → trenger et annet fly → for langt); listen er delt i tre grupper, med resultat per måned for rutene du kan åpne. Forslaget følger den beste ruten til du velger et annet sted selv
- [x] Prisknappen og «⋯» står i egne kolonner, så hver rute er én linje i tabellen; flåten og drivstoffet kan legges bak faner i kortet (i dag 1 432 px høyt)
  - Kolonnene «Beste pris» og «⋯». Fanene Ruter (tabellen først, så ny rute), Flåten og Drivstoff og koblinger. Med 8 ruter: 953, 590 og 535 px

## Fase 127 – Penger: privatøkonomien i én oversikt
- [x] Kort øverst i Privat → Penger: penger inn og ut siste måned, fordelt på kilde (lønn, utbytte fra børsen, aksjer i rivaler, leie, fondsutbytte, styrehonorar, fotballklubben, salg) og bruk (eiendeler, gaver, kjøp, investeringer)
  - «Pengene dine» (`#wallet-card`): inn og ut forrige måned (denne måneden før første månedsslutt) med stolper, sortert etter beløp
- [x] Graf over privat formue måned for måned; inntektene registreres der de skjer (i dag `personalWealth +=` på over ti steder)
  - `js/wallet.js` (Wallet.add/spend) på alle 45 stedene; `Wallet.monthEnd` er et eget steg sist i `Engine.SYSTEMS`. Grafen viser hele formuen og kontantene (120 måneder). På lagringen: endringen over et år og summen som er ført, er like (8 726 253 og 8 726 254 kr)

## Fase 128 – Penger: hvor pengene kommer fra, beløp som passer og grå knapper forklart
- [x] Linjer øverst i Penger: «Lønn 0 kr/mnd · endre i Liv →» og «Utbytte fra konsernet: se Børs →», så det er tydelig hvordan penger flyttes fra selskapet til privat
  - I «Pengene dine» (`#wallet-links`): lønnen med beløpet etter skatt, og utbyttet til Børs (notert), Finans (kassa over 1 mrd.) eller når det blir mulig
- [x] Beløpsknappene i fondene følger formuen (for eksempel 1 %, 10 % og «alt»), og «Eget beløp» vises direkte i stedet for bak «⋯» (med 888 mill. privat er «+1 mill.» ca. 0,1 %)
  - 1 % og 10 % rundet ned til pene tall (`Charity.nice`), «Alt (…)» og «Eget beløp …»; uttak bak «⋯»
- [x] Aksjer i rivalene: grunnen til grå knapper («Høyst 2,6 mill. til», «Mangler 70 mill. i privat formue») står under knappene, ikke bare i `title` (virker ikke på mobil)
  - `#stake-why`; flere «Mangler …» blir én setning: «For lite i privat formue (du har …)»
- [x] Aksjer i rivalene: knapp for «Kjøp opp til 49 %»
  - `Rivals.maxBuy` (rundet ned til hele tusen), knappen `#stake-max`

## Fase 129 – Innstillingene: faste faner, ryddigere innhold og utviklerpanelet
- [x] Dialogen får fast høyde (eller fast topp), så fanerekken ikke flytter seg når du bytter fane (målt: 174, 74 og 224 px fra toppen i Spill, Lagring og Avansert)
  - `.dialog.settings` har fast høyde (min(680 px, skjermen)); målt: fanerekken 142 px fra toppen og dialogen 666 px i alle fanene
- [x] Fanerekken står fast øverst når innholdet ruller (Lagring er høyere enn dialogen)
  - Hodet og fanerekken står, bare `.pane` ruller
- [x] Fanen Spill får små overskrifter (Tid, Lyd, Visning), og forklaringen om musikken vises bare når musikken er på
  - Tid (hastighet, konkursfare, månedsrapport), Lyd og Visning; `#music-hint` skjules når musikken er av
- [x] I Lagring står «Hent inn til» ved importen, ikke over «Last ned lagring» (eller Eksport og Import deles i to)
  - Lagring er delt i Lagringsplasser, Eksport (fil og lenke) og Import («Hent inn til», fil og kode)
- [x] En linje sier at innstillingene gjelder alle spill på denne enheten, og Spill har en lenke for å starte innføringen og tipsene på nytt
  - `#settings-device` øverst i Spill, og `#restart-intro` («Vis tipsene fra starten igjen», `UI.restartIntro`)
- [x] Første gang i et spill spør «Åpne utviklerpanel» med `UIKit.ask` at spillet blir merket som testet (`devUsed`, vises i dynastitavla)
  - I `UIDev.toggle` (også F9); svaret huskes i `state.ui.devAsked`, og et spill som alt er merket, spør ikke
- [x] Teksten i Avansert sier det samme, ikke bare «for å teste spillet»
  - «Spill der et verktøy er brukt, merkes som testet i dynastitavla.»

## Fase 130 – Innstillingene: tilgjengelighet
- [x] Valg for tekststørrelse og høy kontrast
  - Vanlig/Større/Størst (×1,15 og ×1,3) skalerer all tekst og skriften i grafene, men ikke tekst i bildene (kart, rakett, stadion); høy kontrast i både mørkt og lyst tema
- [x] Farger som virker for fargeblinde: et valg som bytter rødt/grønt (resultater, børsterminalen, grafer) til blått/oransje, og tegn eller piler i tillegg til farge
  - Bra blir blått og dårlig oransje (også avisen, årsrapporten og børsterminalen); merker får ✓/✕/!, stolper og kostnadssøyler skraveres, hendelsesprikker blir trekanter opp/ned og dårlige linjer prikket; forklaringene i grafene sier riktige farger

## Fase 131 – Fotballklubben: stadion som passer klubben
- [x] Kapasiteten vokser mer per trinn, så et fullt utbygd stadion passer en toppklubb (i dag høyst ca. 19 700 plasser med `seats: 600, growth: 1.15`, mot 266 000 supportere og 72 000 medlemmer i en lagring fra år 45)
  - `growth` 1.17: trinn 25 har nå 30 390 plasser (trinn 18: 10 130, før 7 425); små klubber starter nesten som før
- [x] «Nytt stadion» som stort sluttprosjekt (40 000–60 000 plasser) med byggetid og navnerett, når det gamle er fullt utbygd
  - Tre størrelser i `Config.football.arena` (40 000 / 50 000 / 60 000 plasser for 400 mill. / 650 mill. / 1 mrd., 18–24 måneder). Dyrere billetter, større konserter, navnerett ×3, eget navn uten navnerett; stort øyeblikk i tidslinjen når klubben flytter inn
  - I lagringen fra år 56 betaler det nye stadionet seg på 4–5 år

## Fase 132 – Fotballklubben: noe å strekke seg etter på toppen
- [x] En Europa-turnering med sluttspill og finale etter gruppespillet
  - Minst 10 poeng i gruppa gir kvartfinale, semifinale og finale (én kamp, straffer ved uavgjort, finalen på nøytral bane). Premier 5/10/25 mill. og 40 mill. for seieren, trofeet «Vant Europa» og et stort øyeblikk. Gruppespillet starter i august (dag 220) så finalen rekker sesongslutt
- [x] Klubbrekorder (ubeseiret sesong, flest mål, lengste seiersrekke) og motstandere som blir sterkere når du har dominert flere sesonger
  - Rekordene (ubeseiret sesong, flest poeng, flest seriemål, lengste seiersrekke, største seier) står bak «Klubbrekorder» i klubbkortet og i sesongrapporten. Etter flere seriegull på rad i Eliteserien får motstanderne +3 lagstyrke per gull etter det første (høyst +15), også i Europa; et år uten gull tar det ned
  - I lagringen fra år 56: Europa vunnet 2 av 6 sesonger, og etter 6 gull på rad tok motstanderne flere poeng

## Fase 133 – Fotballklubben: overganger, draktreklame og trofeene samlet
- [x] Med full tropp står «Full tropp: høyst 5 stjerner. Selg en først.» én gang øverst, og hvert tilbud viser hvem det ville erstatte («Bytt ut Aksel Eide (+5) med Ole Lien (+6)»)
  - «Full tropp: høyst 5 stjerner. Selg en først, eller bytt ut den svakeste.» står én gang. Hvert tilbud har knappen «Bytt · netto» og linjen «Bytt ut … med …» (selger den svakeste og kjøper den nye, spør først)
- [x] Draktreklamen er sortert etter hva selskapet gir, med beløpet i lista, og den beste er foreslått (i dag over 40 selskaper i tilfeldig rekkefølge)
  - Lista (og navneretten) er sortert etter ekstra fortjeneste per måned med beløpet bak navnet, og «Gir mest: … · Velg» foreslår det beste. I lagringen fra år 56: 117 selskaper, de beste rundt 2 mill. kr/mnd
- [x] Trofeene vises samlet med antall («Seriemester ×5, Europa-gruppa ×5, alle fire divisjonene»), og hele lista med år bak «Vis alle»
  - «Seriemester ×18, Cupmester ×4, Europa-gruppa ×17, alle fire divisjonene» i lagringen fra år 56, og «Vis alle 43 trofeer» med år

## Fase 134 – Børsterminalen i lyst tema
- [x] Børskortet (`#stock-card`, fase 87) får lyse `--term-*`-farger under `[data-theme="light"]` og `prefers-color-scheme: light`, og `color-scheme: light` i kortet, i stedet for å være mørkt i begge temaer; det skal fortsatt se ut som en terminal (monospace, kurslinja, ravgult som aksent)
  - `--term-*` har lyse verdier i lyst tema (papir #f7f4ec, mørk tekst, ravgult #7f5200), og `--term-scheme` gir `color-scheme` i kortet. Monospace, kurslinja og ravgul aksent som før
- [x] Opp og ned (`--term-up`/`--term-down`), kursgrafen og knappene har god nok kontrast på lys bakgrunn, og kortet er sjekket i begge temaer
  - Alle terminalfargene har minst 6:1 mot bakgrunnen i begge temaer (5,5:1 med farger for fargeblinde i lyst tema). UI-test sjekker det, og kortet er sett i begge temaer

## Fase 135 – Ikoner: kran, penger, stadion, komet, stein, hakke og riktig ikon til emojien
- [x] Kranen (`i-crane`, 🏗) ser ikke lenger ut som en galge: skrå bjelke mellom stolpe og bom, krok i stedet for kloss, og motvekt bakerst (eller et hus med stillas til Eiendomsutvikling); 🧱 får eget ikon
  - Tårnkran med skråstag fra toppen, motvekt bakerst og krok i vaieren. 🧱 har eget ikon (`i-brick`, en mur)
- [x] Penger (`i-coins`, 💰 💵 💸) er en myntstabel eller en seddel, ikke tre sylindre som ligner databaseikonet
  - En seddel med mynt i midten
- [x] Stadion (`i-stadium`, 🏟) er et ovalt stadion med tribuner og lysmaster, ikke en ring som ligner en tapetrull
  - Tribuneskål med bane i midten og to lysmaster
- [x] Kometen (`i-comet`, 🌠 ☄) er en stjerne med buede striper bak, ikke en fyrstikk
  - Femtakket stjerne med tre buede striper bak
- [x] Steinen (`i-rock`, 🪨) er en rund, ujevn form med sprekk, ikke et telt
  - Rund, ujevn stein med sprekk
- [x] Hakken (`i-pickaxe`, ⛏) har et tykkere hode som er spisst i begge ender
  - Tykt hode som er spisst i begge ender, skrått med skaftet
- [x] Nye ikoner for dokument (📜 📄, i dag boka) og barn (👶 🧒, i dag en voksen person); 🎤 og 🌌 får ikon som passer, eller beholder emojien
  - `i-doc` (📜 📄, ark med brettet hjørne), `i-child` (👶 🧒), `i-mic` (🎤) og `i-galaxy` (🌌, spiral). 📚 er fortsatt boka
- [x] Ørnen (`i-bird`, 🦅) og duen (`i-dove`, 🕊) er tydelig forskjellige i 16 px, eller slås sammen
  - Ørnen er et ørnehode i profil med krokete nebb, duen er hele fuglen i flukt

## Fase 136 – Romillustrasjonen: natta er mørk, med nordlys på bakken
- [x] Bakke, snø, bygg, vanntårn og paraboler blir mørke om natta (egen klasse etter `sky-night`/`sky-dusk`, ikke bare `season-*`); bare det flomlyset treffer er lyst, og kontrollbyggets vinduer lyser
  - Klassene `land-night`/`land-dusk` på bildet gjør bakken, snøen, havet, byggene og tankene mørke (filter per del). Monteringshallen får lysende vinduer, og lyset fra kontrollbygget faller på bakken. Raketten, tårnet og rampa er som før
- [x] Skylaget er mørkt om natta (silhuett mot nordlyset), ikke lyst mot den mørke himmelen
  - Nordlyset tegnes bak skylaget, og skyene er mørke silhuetter om natta
- [x] Svakt grønt skjær på snøen og refleks i havstripa i øst
  - `aurora-glow` på snøen og `aurora-sea` (striper) i havet, sterkere jo kraftigere nordlyset er
- [x] Styrken varierer fra natt til natt via `Investments.dayNoise` (noen netter uten, sjeldne netter med kraftig rødt nordlys), og nordlys kan også vises sent på høsten og tidlig på våren
  - `UISpace.auroraLevel(dag, måned)` med `Investments.dayNoise(dag, 13600)`: 0 ingen, 1 svakt, 2 sterkt (et ekstra bånd), 3 kraftig med rødt (rundt 10 netter i året). Nov.–feb. oftest, oktober og mars sjeldnere og svakere, ikke om sommeren

## Fase 137 – Romillustrasjonen: sola og månen beveger seg
- [x] Sola går over himmelen om dagen og står lav og rød ved horisonten i skumringen; rakettens kant er lysere på solsiden
  - `UISpace.sunAt(time)`: lav og rød langs horisonten kl. 5–7 (øst) og 18–21 (vest), bue over himmelen kl. 7–18. Raketten får en lys kant mot sola (`sun-left`/`sun-right`, varmere i skumringen)
- [x] Månen har fase etter spilldagen og en bane over himmelen gjennom døgnet, i stedet for fast full måne på samme sted (`drawMoon`, `mx = 290, my = 70`)
  - `moonPhase(dag)` (29,5 dager), den lyse delen tegnes som halvsirkel + terminator, kratrene klippes til den. `moonAt(time, fase)` gir banen fra øst til vest (fullmånen høyest ved midnatt), alltid oppe så månebasen synes. Tittelen sier fasen

## Fase 138 – Romillustrasjonen: bildet fyller rammen, og navnet på små raketter
- [x] Utsnittet følger rakettens høyde: mer bakke og himmel for de små rakettene tidlig, mer rom senere (i dag står alt i nedre 40 %, og versjon 1 er liten i et stort bilde)
  - `UISpace.zoomFor(versjon)`: bakken, himmelen og raketten (`.near`) forstørres opptil 1,28× for de små rakettene (v1–v4, v6), mens månen, Mars, asteroidene og teksten står fast. Sola følger den forstørrede horisonten, og oppskytingen bruker samme utsnitt. v5 nesten hele, v7–v8 hele bildet
- [x] Romstasjonen gjøres mindre enn månen (i dag ca. 75 px mot månens 64), eller vises som et lite innfelt bilde
  - Tegnet med skala 0,45: rundt 45 px bred mot månens 64
- [x] Navnet nedover raketten bruker forkortelse eller initialer («RAS») når det ikke får plass, i stedet for «ROM AS R…»
  - `UISpace.shortName(navn, plass)`: hele navnet, ellers forbokstaver + AS/ASA («RAS», «NRASA»), ellers forbokstavene («TR»), aldri «…»

## Fase 139 – Nordlyset: gardiner med stråler som lever
- [x] Fargeovergang i høyden: lys grønn, skarp nedre kant som blekner oppover til gjennomsiktig, med svak rød-lilla topp (`linearGradient` i stedet for flat farge på `a1`/`a2` i `drawGround`)
  - Hver gardin (`CURTAINS` i ui-space.js) er en flate langs en kurve med `linearGradient` (`au-grad`): lys grønn og skarp nedre kant, gjennomsiktig midt på, svakt lilla topp (rød de kraftige nettene)
- [x] 30–60 tynne loddrette stråler langs båndet med ulik høyde og styrke, og lett uskarphet (`feGaussianBlur`)
  - 30 stråler svakt, 45 sterkt, 60 kraftig, med ulik høyde, bredde og styrke, og `feGaussianBlur` på strålene og gardinen
- [x] Strålene blinker hver for seg (ulik forsinkelse), gardinen bølger sakte, og av og til blusser nordlyset opp i noen sekunder; alt av når animasjoner er av
  - `sp-ray` med egen forsinkelse og lengde per stråle, `sp-aurora` bølger gardinene i ulikt tempo, og `sp-flare` blusser opp et par sekunder hvert 26. sekund. Alt står stille med `no-anim`
- [x] Stjernene bak nordlyset dempes der det er sterkt
  - Stjernene i nordlysbeltet får `behind-au` (dempet, tindrer ikke) når nordlyset er sterkt (`au-strong`)

## Fase 140 – Lyden: hendelsene sier hvilken lyd de har
- [x] Logglinjer og hendelser kan ha `sound` (achievement, crisis, record …), og `UISettings.onRender` spiller den i stedet for å lete etter 🏆 og kriseord i teksten (`CRISIS`-uttrykket), så nye tekster og ikoner ikke gjør lyden stum eller feil
  - `Engine.log(state, type, tekst, lyd)` lagrer `sound` på linja. Prestasjonene har `achievement`; storm, finanskrise, virus, streik, skandalen, priskrig, valutakrise, politisk uro og brann har `crisis`; klubbrekorder har `record`. `UISettings.soundFor(linje, månedsslutt)` velger lyden, og en linje med egen lyd går foran. `CRISIS`-uttrykket er borte
- [x] Test: prestasjon, krise og rekord gir riktig lyd uavhengig av teksten
  - `tests/sound140.test.js` (prestasjon, krisene, klubbrekord) og en UI-test av `soundFor` med tekster som før ville gitt feil lyd

## Fase 141 – Lyden: musikk som ikke gjentar seg
- [x] Flere progresjoner per stemning (calm, good, tense), som byttes etter noen runder, med pauser og litt tilfeldige toner over akkordene
  - `UISound.composer(frø)` planlegger takt for takt uten lyd: fire progresjoner per stemning, byttes etter 2–4 runder (aldri samme to ganger), pustetakt før en ny progresjon halvparten av gangene, takter uten melodi, og en melodi som går stegvis i skalaen og lander på en akkordtone på slaget
- [x] Myk overgang når stemningen skifter, i stedet for brått bytte ved neste takt
  - Hver stemning har egen buss. Ved skifte spilles den gamle videre i `FADE_BARS` (2) takter mens den tones ned, og den nye tones opp over halvannen takt. UI-tester for begge

## Fase 142 – Lyden: volum hver for seg, egne lyder for store øyeblikk, færre lyder og ingen skurring
- [x] Eget volum for musikk og effekter i innstillingene, og musikken dempes litt mens en stor lyd (fanfare, oppskyting) spilles
  - `#fx-volume` og `#music-volume` under hver sin bryter (`fxVolume`/`musicVolume` i innstillingene; gammelt `volume` blir begge). `UISound.setVolume(effekter, musikk)`. Musikken går via en `duck`-buss som dempes til 30 % mens lydene i `BIG` spilles
- [x] Egne lyder for oppskyting, fotballfest og feiringsskjermen, i stedet for prestasjonslyden
  - `launch` (brøl som stiger), `party` (jubel og trompet) og `celebrate` (stor akkord med cymbal), laget med filtrert støy og toner. Brukes av oppskytingen, sesongrapporten med fest og feiringsskjermen
- [x] Felles grense for lydeffekter, for eksempel høyst én per sekund der den viktigste vinner (krise > rekord > prestasjon > valg > resten). Målt ved 20x: 27 lyder på 40 sekunder, noen samtidig
  - `UISound.limiter(1000)` (`offer`, `flush`, `wait`) med `PRIORITY`: krise > rekord/store øyeblikk > prestasjon > valg > god/dårlig > måned > salg. Alle lyder fra `UISettings.beep` går gjennom den; lyder i samme tegning samles, og den viktigste spilles
- [x] Månedsslutt-akkorden er stille (eller svakere) fra 10x
  - Stille fra 10x (`onRender(state, fart)`). Rekorder ved månedsslutt spilles fortsatt
- [x] `DynamicsCompressor` på hovedvolumet (`master` i ui-sound.js), så lyder som kommer samtidig ikke skurrer
  - Kompressor etter `master`, effekter og musikk har egne busser inn i den

## Fase 143 – Lyden: spilleren får vite om den, og musikken følger spillet
- [x] Lyd og musikk er av som standard: et lite valg på startskjermen eller et engangstips («Vil du ha lyd og musikk?»)
  - Av som før, men startskjermen har avkrysningen «Lyd og musikk» (`#start-sound`). «Start bedriften» slår begge på eller av (`UISettings.setSoundAll`); klikket lar musikken starte med en gang. Boksen viser innstillingen du har
- [x] Prøvelyden ved volum er lengre enn salgs-«klinget» (0,1 s), for eksempel en kort akkord eller en takt med musikk
  - Ny lyd `preview` (en rolig akkord på 0,7–0,8 s) når du slipper volumet for effekter
- [x] Krisemusikken (`tense` i `UISound.moodFor`) bruker fare for konkurs (`Advisor.dangerBill`), negativ kassa eller en ekte krise, ikke én forfalt regning uansett størrelse
  - `moodFor`: negativ kassa, en forfalt regning høyst `UISound.DANGER_DAYS` (5) dager fra konkurs (samme grense som pausen), eller en krise som tar mange kunder. Ikke `dangerBill` direkte, fordi den hopper over regninger spillet allerede har pauset for
- [x] Valg i innstillingene om å dempe musikken når spillet er på pause og når fanen er skjult (`visibilitychange`)
  - «Dempet på pause» (av som standard, 30 %) og «Stille når fanen er skjult» (på) under musikken. `UISettings.hushLevel(pause, skjult)`, `UISound.setHush` (egen buss), `visibilitychange`

## Fase 144 – Motoren: faktorene i et register
- [x] Modulene melder inn faktorene sine med navn (`Engine.addFactor(type, id, fn)`, typene `demand`, `subRevenue`, `subVarCost`, `homeCost`), og `Engine.walkInDemand`, `Group.revenueFactor` og `Group.varCostRate` ganger sammen listen i stedet for å kalle rundt 12 og 10 moduler direkte
  - `Engine.addFactor(type, id, fn, { order, label, same })` med typene `demand`, `subRevenue`, `subVarCost`, `homeCost`, og `Engine.applyFactors(state, type, x, sub, memo)`. Modulene melder inn nederst i filen sin (funksjonen direkte, uten innpakning). `walkInDemand`, `Group.revenueFactor`, `Group.varCostRate` (frakten til Mars legges fortsatt til) og `Supply.price` bruker registeret; motoren og konsernet melder inn sine egne (timer i salg, sesong, helg, valuta, omdømme, kriser osv.)
- [x] `Engine.factorList(state, type, sub)` gir hver faktor med navn og verdi (brukes i fase 154)
  - `factorList(state, type, sub)` → `{ id, label, value }`, og `factorIds(type)`
- [x] Samme tall som før: testene med faste tilfeldige tall og `tests/balance.js` gir samme resultat, og mellomlagringen (`shared` i group.js) beholdes, så `tests/perf.js` ikke blir tregere
  - `order` følger den gamle rekkefølgen, så tallene er like helt ned til siste desimal: seks bransjer med 25 selskaper i 900 dager ga byte-like resultater, og balansetesten ga samme utskrift. Faktorer med `same` mellomlagres i `memo` fra `Group.tick`. Ytelsen er som før (1,28–1,33 ms per dag med 100 selskaper, mot 1,30–1,34). `tests/factors144.test.js`

## Fase 145 – Motoren: alle systemer har samme form
- [x] Hvert system i `Engine.SYSTEMS` (fase 112–113) kan ha `ensure`, `daily`, `monthEnd`, `yearEnd`, `value`, `netWorth`, `prestige` og `score`
  - Feltene `ensure`, `value` (kroner i verdien), `valueFactor` (ganger verdien), `netWorth`, `prestige` og `score` (en rad `{ id, label, detail, points }` eller null) står på radene i `Engine.SYSTEMS`. Poengradene ligger i modulene: `Charity.scorePart`, `Space.scorePart`, `Mars.scorePart`
- [x] `Engine.operatingValue`, `Personal.netWorth`, `Personal.prestige` og `Score.calc` summerer listen i stedet for å kalle hvert system for hånd, og `Engine.ensureFields` kaller `ensure`
  - `Engine.systemSum`/`systemProduct`/`systemScore`/`systemParts`. `ensureFields` kaller `ensure` for alle systemene på ett sted (Investments.migrate, Focus, Steward, Pins og Timeline står fortsatt for seg, fordi de ikke er systemer eller må komme sist). Rekkefølgen i poengsummen er nå romfart, Mars, veldedighet (lista), summen er den samme
- [x] Test: verdi, formue, prestisje og poeng er like før og etter på en sen lagring, og et nytt system trenger bare en rad i listen
  - `tests/systems145.test.js`: verdi, formue, prestisje og poeng mot summen for hånd i et sent spill (klubb, fly, romselskap, egen leverandør, gave), og et testsystem med alle feltene som bare legges inn som en rad. Seks sene spill (700 dager) og sammenligningen fra fase 144 gir byte-like tall før og etter

## Fase 146 – Motoren: tilfeldighetene i et register
- [x] Frøene til `Investments.dayNoise` (1950, 2500, 3200, 5000, 7000, 7400, 7450, 7500, 9800 …) står med navn i én tabell, og koden bruker navnet i stedet for tallet
  - `js/noise.js` (Noise): `SEEDS` med 37 navn (`base`, `span`, `text`), `Noise.seed(navn, ekstra)` og `Noise.day(dag, navn, ekstra)`. Alle 43 kallene i 18 filer bruker navnet; ingen `dayNoise` med tall er igjen
- [x] Test som sjekker at områdene ikke overlapper
  - `tests/noise146.test.js`: områdene overlapper ikke, bortsett fra seks som fantes fra før og står i `Noise.SHARED` med grunn (bl.a. habilitetssaken og stiftelsens pris på 7200, brann på 301 inni utbyggingen, avisens ordlyd 2500–3496 over franchisefrøene). Testen sjekker også at alle navnene er i bruk og at nye overlapp feiler
- [x] Ingen frø endres, så alle spill gir samme tall som før
  - Testen låser de gamle tallene. En sen lagring (fly, fotball, franchise, rivaler, Mars, avis) spilt 720 dager gir byte-lik tilstand før og etter, og balansetesten gir samme utskrift

## Fase 147 – Handlingene samlet per system
- [x] `handlers.act(system, handling, a, b, { info, done })` med tabellen `ACTIONS` i main.js (romselskap, konsern, fotball, Privat) i stedet for `personalAction`, `groupAction`, `spaceAction`, `footballAction`, `spaceUndo`, `groupUndo`, `personalUndo` og `footballBuyStar/Hire/Budget`
- [x] `undo` (tekst eller funksjon, null = ikke denne gangen) pakker handlingen i `undoable`, `ask` spør med `UIKit.ask`, `big` spør med `UIKit.bigBuy`. Spørsmålene for fotball og Privat er flyttet fra visningen til tabellen. Knappene i fotball, Privat og investeringene har `data-act="system:handling"` (`UIKit.actButton`); konsernets `data-action` står, fordi den også styrer visningen
- [x] UI-testene går som før (646 av 646, med en ny test for at et klikk i investeringskortene bare kjøres én gang), logikktestene 627 av 627

## Fase 148 – Visningen: ui-group.js og ui.js delt opp
- [ ] Flyselskapet til `ui-airline.js`, børsen (terminalen og kurslinja) til `ui-stock.js`, kartet og landskuffen til `ui-map.js`, rivalene og kjøp av rivaler til `ui-rivals.js`; ui-group.js (195 kB) beholder konserntabellen, selskapssiden og oppkjøp
- [ ] ui.js (95 kB): innføringen (`HINTS`, `renderHint`, `placeCoach`) og varslene (`renderAlerts`, `statusStrip`) i egne filer
- [ ] Ingen endring i oppførsel; UI-testene går som før

## Fase 149 – Config delt per system
- [ ] `js/config/*.js` (vanlige script-filer som legger til i `Config`) for rom, fly, fotball, investeringer, konsern, franchise osv.; config.js (116 kB) beholder bransjene, kalenderen og det felles
- [ ] Testene og `tests/balance.js` får med de nye filene (de leser index.html), og tallene er de samme som før

## Fase 150 – Dokumentasjonen: et kart, ikke fasehistorikk
- [ ] CLAUDE.md får én kort seksjon per modul (formål, state-felt, koblinger, regler) i stedet for punkter per fase; fasehistorikken flyttes til en egen fil
- [ ] Ferdige faser i ROADMAP.md flyttes til et arkiv, så roadmapen bare har det som gjenstår og «Senere»
- [ ] CLAUDE.md under 25 kB uten å miste regler som fortsatt gjelder

## Fase 151 – Innføringen: opplåsing på ett sted
- [ ] Én tabell i Advisor (`UNLOCKS`: fane, kort, betingelse, tekst) sier når hvert kort og system vises, i stedet for egne `unlocked`-sjekker i frontier.js, spacebiz.js, franchise.js, ui-group.js m.fl.
- [ ] Tabellen styrer også «Nytt» i statuslinjen, innføringen og søket (`UISearch.index` viser ikke det som er låst)
- [ ] Test: hvert kort i index.html har en rad eller er alltid synlig

## Fase 152 – Innføringen: spillet i trinn
- [ ] Fire trinn: Butikken, Bedriften, Konsernet og Dynastiet, hvert med et mål og en pakke systemer fra `UNLOCKS`
- [ ] Oversikt viser trinnet og hva som skal til for det neste; nytt trinn er et stort øyeblikk i tidslinjen (feiringsskjerm, avis)
- [ ] Gamle lagringer settes i trinnet de allerede er i (`Engine.ensureFields`)

## Fase 153 – Forklaringen: «Slik virker det» per system
- [ ] Én kort forklaring per system (hva det gjør, hva som påvirker det og hva det påvirker), åpnet fra kortets «i» og fra søket (Ctrl+K)
- [ ] Bygger på de faste `.hint`-tekstene og ordlisten (`GLOSSARY`), ikke en ny tekstsamling ved siden av; sammenhengene hentes fra registeret i fase 144

## Fase 154 – Forklaringen: hva påvirker salget
- [ ] Visning i Drift og på selskapssiden (`#sub-page`) med faktorene fra `Engine.factorList`, med navn og prosent (for eksempel +12 % kampanjer, −8 % konkurrenter), størst først
- [ ] Faktorer fra systemer som er av eller ikke låst opp, vises ikke; hver rad lenker til kortet der den kan endres (`UI.goTo`)

## Fase 155 – Eide virksomheter: felles kortmal
- [ ] Romselskapet, flyselskapet, fotballklubben og franchise bruker samme oppsett: nøkkeltall øverst, handlinger, økonomi (inntekt, kostnad og resultat per måned) og historikk, som `.pane`-faner i kortet
- [ ] Felles hjelper i UIKit (for eksempel `UIKit.venture(boks, { kpis, actions, economy, history })`), og nøkkeltallene kan festes (Pins)

## Fase 156 – Felles forskning: større konsern, mer forskning
- [ ] To prosjekter samtidig når konsernet har mange datterselskaper (`Config.groupRD.slots`, for eksempel 2 fra 20 selskaper), og høyeste nivå økes fra 5 med dyrere trinn
- [ ] Et ferdig nivå kan gi et patent i bransjen (`Patents.candidates`), så forskningen og patentene henger sammen (forbereder fase 157)
- [ ] Kortet viser nytten av neste nivå (`GroupRD.nextGain`) for hvert prosjekt som kan startes

## Fase 157 – Konsern: forskningen samlet
- [ ] Patenter og Felles forskning blir ett kort «Forskning» med `.pane`-faner (eller egen underfane), i tillegg til «Rom og fly» fra fase 123
- [ ] Høyst 10 kort per underfane i Konsern; snarveiene og `UI.goTo` peker riktig

## Fase 158 – Privat: livet og formuen hver for seg
- [ ] Underfanene i Privat ryddes i «Deg og familien» (person, familie, eiendeler, samfunn) og «Formue og eierskap» (portefølje, investeringer, aksjer i rivalene, veldedighet); fotballklubben står sammen med de andre virksomhetene du eier (fase 155) eller som egen underfane
- [ ] Bygger på fase 127 (privatøkonomien i én oversikt); `data-sub`, `markSubnav` og søket følger med

## Fase 159 – Hendelser på tvers av systemene
- [ ] Hendelser som rammer to systemer samtidig, med valg: fotballstjernen blir ansiktet utad for flyselskapet eller hjemmebedriften, en finanskrise gjør børsen, boligene og rivalbudene billigere samtidig, en satellitt finner malm som asteroidegruvene kan bruke, en flystreik stopper varene til datterselskapene
- [ ] Hendelsene har `systems` (listen over systemer de gjelder) og vises bare når alle er i bruk og ikke skrudd av (`Focus.on`); oppfølgingene går via `Events.schedule`/`FOLLOWUPS`, tilfeldigheten via `Investments.dayNoise` med eget frø
- [ ] Avisen og tidslinjen nevner begge systemene i samme sak, og en test sjekker at ingen slik hendelse kommer uten at systemene finnes

## Fase 160 – Synergier: systemene belønner hverandre
- [ ] Synergier som låses opp av kombinasjoner, i en tabell i Config (`Config.synergies`: krav, effekt, tekst), for eksempel flyselskap + romturisme gir turistruter til romhavnen, bank + eiendom gir billigere boliglån, medieselskap + stadion gir konserter med mer inntekt, satellitter + felles forskning gir raskere forskning
- [ ] Effektene går via faktorregisteret fra fase 144 (eller `Group.revenueFactor`/`Engine.walkInDemand` om fase 144 ikke er gjort), og en ny synergi er en stor hendelse i tidslinjen
- [ ] Visning: synergiene står i Verdikjeden-kortet, både de du har og de som er nær (mangler ett krav), med lenke til det som mangler (`UI.goTo`)

## Fase 161 – Produktutvikling: noe å utvikle hele spillet
- [ ] Hver bransje får en ny rad med 4–5 produkter i `Config.products` (`tier: 2`), som vises når de fem første er ferdige; dyrere og mer typiske for bransjen, med samme `demand`/`price`-form
- [ ] Produkter kan gå ut på dato: etter `Config.products.fadeYears` år taper et produkt litt av effekten til det fornyes (billigere enn første gang), så kortet har noe å gjøre også sent i spillet
- [ ] `tests/balance.js` innenfor grensene i `BANDS`; kvalitetsnivåene som før

## Fase 162 – Hendelser i konsernet
- [ ] 10–15 tilfeldige hendelser for konsernet, ikke hjemmebedriften: et datterselskap blir saksøkt, streik i et land, oppkjøpsrykter som løfter kursen, en storkunde til et datterselskap, brann på et anlegg, myndighetene gransker en fusjon (ikke direktører som slutter)
- [ ] Hendelsene gjelder ett selskap eller ett land, står på selskapssiden (`#sub-page`) og i avisen, og noen har valg (`state.decisions`) og oppfølginger (`Events.schedule`)
- [ ] Hvor ofte de kommer, følger antallet datterselskaper (ikke flere enn noen få i året), og beløpene skaleres med selskapet, ikke hjemmebedriften

## Fase 163 – Prestasjoner og rekorder for de nyere systemene
- [ ] 2–3 prestasjoner per system uten egne i dag: flyselskap, franchise, patenter, rivaler (bud og kjøp), den nye byen, Mars som marked, investeringer, veldedighet og samfunn; med `system` der fokusmodusen gjelder (`Focus.achievements`)
- [ ] Nye rader på rekordtavla (`Records.ROWS`, `optional` når de er tomme): flest seire på rad i fotball, flest passasjerer på en måned, største rivalkjøp, største gave
- [ ] Hver ny emoji har et ikon i `UIKit.EMOJI_ICONS` (UI-test)

## Fase 164 – Samleobjekter: serier og museum
- [ ] Flere navn per type i `Collect.NAMES`, så samme gjenstand sjelden kommer igjen
- [ ] Serier: tre malerier av samme kunstner, en vinkjeller fra samme distrikt eller tre biler av samme merke gir en bonus i verdi og prestisje (`Collect.prestige`)
- [ ] Samlingen kan lånes ut til et museum fra stiftelsen (`Charity`): ingen salg mens den er utlånt, men ettermæle og omdømme

## Fase 165 – Utviklerpanelet: hopp til systemene
- [ ] Handlinger i `DevTools.apply` for de nyere systemene: flyselskap med noen ruter, rakett ferdig til versjon N, fotballklubb kjøpt, rival klar til bud, ny by ferdig, Mars-kolonien landet
- [ ] Panelet grupperer handlingene per system, og hver handling setter `state.stats.devUsed` som før; testes i `tests/*.test.js` (logikken) og vises i panelet

## Fase 166 – Ledergruppen: styring med regler
- [ ] Daglig leder, regionkontorene og forvalteren samles i ett kort «Ledergruppen» der du gir mandater i stedet for å klikke selv: «hold kassa over X», «kjøp opp når avkastningen er over Y %», «oppgrader selskaper som betaler seg innen N måneder», «betal ut utbytte over Z»
- [ ] Mandatene ligger i state (`state.mandates`), kjøres ved månedsslutt som et steg i `Engine.SYSTEMS`, og hver handling logges med hvilket mandat som gjorde den
- [ ] Bygger på det som finnes (`Manager`, `Group.regionMonthly`, `Steward`) i stedet for å erstatte det; testen sjekker at et mandat aldri bruker penger under kassagrensen

## Fase 167 – Valg i bolker: kvartalsmøtet
- [ ] Valg som ikke haster (`urgent: false` i hendelsen) samles til et kvartalsmøte i stedet for å stoppe spillet ett og ett; hendelser som haster (konkursfare, brann, bud med frist) stopper som før
- [ ] Møtet er én dialog med alle valgene, anbefalt valg markert, og «Velg anbefalt for alle»
- [ ] Innstilling: av, fra 5x eller alltid; valg som venter har en frist, så de ikke blir liggende

## Fase 168 – Boten spiller hele spillet
- [ ] `tests/bot.js` får konsernsteg: oppkjøp, direktører, oppgraderinger, børs, lån og megaprosjekter, regnet på samme måte som hjemmebedriften (hva lønner seg)
- [ ] `tests/balance.js --long` spiller 20–30 år og sjekker grenser for sent spill: verdi, antall selskaper, kassa i forhold til resultat (`Endgame.idle`) og konkursandel
- [ ] Grensene står i `BANDS` med egne rader for sent spill; resultatet før endringen skrives i fasen som utgangspunkt

## Fase 169 – Fuzz-test: tilfeldige handlinger i mange år
- [ ] `tests/fuzz.js` gjør tilfeldige gyldige handlinger (kjøp, salg, lån, systemer av og på, valg) i tusenvis av dager med flere frø, og sjekker at spillet ikke krasjer, ikke får NaN (`T.noNaN`) og kan lagres og lastes (`Save.wrap`) underveis
- [ ] Feil skrives med frø og dag, så de kan spilles av på nytt (`node tests/fuzz.js --seed N`)
- [ ] Rask variant i `node tests/run.js` (kort kjøring), lang variant for hånd

## Fase 170 – Lagringen: migreringer med nummer
- [ ] `Save.MIGRATIONS` er en liste med nummererte steg (`{ v, run(state) }`), og `state.schema` sier hvilket steg lagringen er på; nye felter legges inn som et nytt steg i stedet for spredt i `ensure`/`upgrade` i mange moduler
- [ ] De eksisterende `ensure`/`upgrade`-funksjonene (`Engine.ensureFields`, `Football.upgrade`, `Airline.upgrade`, `Investments.migrate` m.fl.) blir første steg, så gamle lagringer virker som før
- [ ] Test: en lagring fra tidlig fase (fast fil i `tests/`, uten spillerdata) går gjennom alle stegene uten feil og gir samme tall som i dag

## Fase 171 – Lagringen: sikkerhetskopier
- [ ] De 3–5 siste autolagringene per plass tas vare på (`konglomerat-save-<plass>-bak-<n>`, med dag og tidspunkt), innenfor grensen for localStorage
- [ ] En lagring som ikke kan lastes, gir tilbud om å hente den siste som virker, i stedet for å starte på nytt
- [ ] Lagringsdialogen viser kopiene med dato og lar deg hente en av dem (spør med `UIKit.ask`)

## Fase 172 – Bransjene som data
- [ ] Alt om en bransje (tall i `Config.industries`, produkter i `Config.products`, ord i `Reviews.WORDS`, tekster til hendelsene, grenser i `BANDS`) samles i én fil per bransje (`js/industries/<id>.js`, vanlig script-fil som legger til i `Config`)
- [ ] En test sjekker at hver bransje har alt den trenger, så en ny bransje er én fil
- [ ] Samme tall som før (testene og `tests/balance.js`); bygger på fase 149 (Config delt per system)

## Fase 173 – Utseendet: ditt eget firmamerke
- [ ] Spillet lager en logo (form, monogram og to farger) fra firmanavnet ved oppstart (`state.brand`, fast per navn, kan byttes i innstillingene); ren SVG, ingen nedlasting
- [ ] Logoen og fargene brukes i toppfeltet, bildet i Drift (`renderScene`), avisen, børsterminalen (kurslinja), på flyene og som draktfarge når klubben ikke har egne
- [ ] Gamle lagringer får et merke i `Engine.ensureFields`; fargene sjekkes for kontrast mot begge temaer (UI-test)

## Fase 174 – Utseendet vokser med deg
- [ ] Fire trinn i utseendet som følger trinnene fra fase 152 (Butikken, Bedriften, Konsernet, Dynastiet): varm og enkel, så strammere, så mørkere flater og skarpere linjer, til slutt gulldetaljer og serif i overskriftene
- [ ] Styres med ett attributt på `<body>` (`data-stage`) og CSS-variabler, ikke egne regler i hver fane; overgangen til et nytt trinn er en del av feiringen
- [ ] Kan slås av i innstillingene (fast utseende), og fungerer med høy kontrast og fargeblindmodus

## Fase 175 – Utseendet: hierarki, luft og knapper
- [ ] Hovedkortet i hver fane (`data-main`) løftes med fanefargen og skygge; detaljkortene blir flatere, uten fargestripe øverst
- [ ] Fast avstand i trinn på 8 px (`--space-1..4`), færre skillelinjer og større etiketter: ikke små versaler i grått for alt; nøkkeltallene i kortene (`.kpi-card`) får mer luft
- [ ] Tre knappenivåer i CSS (`.btn-primary`, vanlig kantet knapp, `.btn-link`): høyst én fylt hovedknapp per kort; Finans (låneknappene), Konsern og Marked gås gjennom først
- [ ] UI-test: ingen kort har mer enn én hovedknapp

## Fase 176 – Undermenyen: én rad
- [ ] Underfanene i Konsern, Finans, Privat og Logg ser ut som faner (linje under den valgte), snarveiene til kortene som lenker, ikke to rader med like piller
- [ ] Bygger på `initSubnav` og `.subnav-chips`; mobilvisningen beholder rullingen sidelengs

## Fase 177 – Oversikt: fanene som kort med tall
- [ ] «Fanene» (`#ov-tabs-card`) blir små kort med ett stort tall og en minigraf (`UIKit.sparkline`) per fane, ved siden av kartet, i stedet for en liste med grå tekst
- [ ] Fanen med noe som haster har fargen sin og «!»; tallene kommer fra `Advisor.tabFigures` som før

## Fase 178 – Drift: større bilde og én melding
- [ ] Bildet av bedriften (`renderScene`) blir høyere og fyller kortet: kunder som kommer og går etter dagens salg, kø når kapasiteten er for liten, vær etter sesong og lys etter tid på døgnet
- [ ] Samme melding står bare ett sted: når «Nå bør du» sier at kapasiteten er for liten, viser Produksjon-kortet bare tallet, ikke teksten på nytt (`Advisor.homeBalance` som kilde)
- [ ] Animasjonene følger `UISettings.animations()`

## Fase 179 – Ansatte: bruk bredden
- [ ] De ansatte i et rutenett som fyller kortet (2–4 i bredden), ikke ett kort alene til venstre
- [ ] Rollebalansen (`Staff.roleBalance`) som stolper med behov og timer per rolle, ikke rød tekst

## Fase 180 – Logg: roligere linjer
- [ ] Farge bare på det viktige (kriser, rekorder, store kjøp); vanlige linjer i vanlig tekstfarge
- [ ] Like linjer samme dag slås sammen («7 prestasjoner låst opp», klikk for å se dem), med `prependEntry` og filtrene som før

## Fase 181 – Lyst tema fra bunnen av
- [ ] Egne skygger og en varmere bakgrunn i `[data-theme="light"]`, i stedet for de mørke fargene snudd
- [ ] Alle fanefargene (`--area`), merkene og kartfargene sjekkes for kontrast (4,5:1 for tekst) i lyst tema, også med høy kontrast og fargeblindmodus
- [ ] UI-test som går gjennom fanene i lyst tema og sjekker kontrasten på tekst i kortene

## Senere
Ideene er samlet i pakker på 3–5 punkter, i rekkefølge etter hvor mye de betyr for spillet. Pakkene blir egne faser etter tur, etter fase 181. «Sportsklubb som prestisjeprosjekt» er fjernet (ble fotballklubben i fase 33).

### Pakke 1 – Trygg spillflyt
- Kontantstrømprognose for de neste 60 dagene, med varsel før kassa går tom
- Viktige hendelser setter farten ned til 1x i stedet for å stoppe
- Lagre før store valg (øyeblikksbilde du kan gå tilbake til)
- Mål underveis med tidsfrist og belønning

### Pakke 2 – Balanse sent i spillet
- Datterselskapene gir mindre jo flere du har, så veksten flater ut i år 3–5
- Konjunkturer som rammer hele konsernet (lavkonjunktur hvert 8.–12. år som straffer gjeld og svake selskaper)
- Rivaler på konsernnivå som konkurrerer om oppkjøp og land
- Hjemmebedriften som merkevare for konsernet (gir datterselskaper i samme bransje flere kunder)
- Joint venture med lokal partner i vanskelige land

### Pakke 3 – Et levende marked for hjemmebedriften
- Konkurrenter som svarer på prisendringer og kampanjer
- Markedsundersøkelse som gir hint om hvilket produkt du bør utvikle
- Forhandling med leverandører – lavere pris mot lengre avtale
- Lager og svinn – varer som går ut på dato, og «bestill selv»-modus
- Ukeplan – timer og pris per ukedag

### Pakke 4 – Ansatte med liv
- Trivsel og oppsigelser, med lønnssamtaler og bonuser
- Opplæring og karriere – ansatte kan bli skiftleder, daglig leder eller direktør
- Nøkkelpersoner med navn som kan starte konkurrerende firma når de slutter
- Fagforening og streik som sjelden hendelse
- Aksjeprogram for ansatte – eierandeler mot lojalitet og lavere lønnskrav, blir ekte aksjer etter børsnotering

### Pakke 5 – Tilgjengelighet og visning
- Tilgjengelighet: full gjennomgang med tastatur og skjermleser
- Kompakt visning i innstillingene (mindre luft og skrift på PC)
- Kort som kan foldes sammen, og som husker valget (Forsyningskjede, Direktører, Oppkjøp)
- Innføringen i fanene blir en liten «?» ved tittelen når den er sett én gang (delvis løst i fase 34)
- Konsern: nøkkeltallene flyttes inn i statuslinjen eller underfane-raden (delvis løst i fase 34)

### Pakke 6 – Start og spillmoduser
- Gründerhistorier – små valg i første år (lån fra familien, venn som partner) som følger deg senere
- Velg mentor ved start (forsiktig, aggressiv, langsiktig)
- Scenarier og utfordringer med egne poengtavler, og vanskelighetsgrad
- Ukens utfordring med felles startfrø og egen poengtavle

### Pakke 7 – Hendelser og verden
- Flere hendelser for konsernet (Konkurransetilsynet, mediestorm, varslere, tilbud fra andre konsern)
- Toll og handelskrig mellom land
- Teknologiske epoker – nye sektorer dukker opp, gamle svekkes
- Lobbyvirksomhet for skatt og regler, med risiko for skandale

### Pakke 8 – Familie og arv
- Mer liv i familien (barn med egne karrierer, strid om arven, søsken)
- Helse og alder med valg (trening, legesjekk, ferie)
- Arvingens opplæring – skole eller arbeid i bedriften gir bedre egenskaper
- Direktører med historie (kan gå til rivaler, bli konsernsjef eller arving utenfor familien)

### Pakke 9 – Børs, avis og tall
- Shortselgere og analytikere med kursmål
- Intervjuer i avisen som påvirker omdømme og kurs
- Romselskapet på børs som eget selskap med egen kurs (passer med spin-off i fase 36)
- Eksportere statistikk som CSV

### Pakke 10 – Fotball: supporterne
- Supporterne som eget humørtall – glade kjøper mer, sure protesterer i avisen
- Billettpris som glider – høyere pris gir færre tilskuere og surere supportere
- Nyheter og tidslinje for klubben – kampreferater, store øyeblikk og feiringsskjerm for trofeer
- Derbyet varsles dagen før i statuslinjen
- Neste kamp og tabellplass i Oversikt

### Pakke 11 – Fotball: sportslig dybde
- Kontrakter – stjerner krever mer lønn ved suksess eller drar gratis
- Bud på akademitalenter fra storklubber, eller utlån for erfaring
- Taktikk før viktige kamper (angrep, balanse, forsvar)
- Styremål for sesongen med bonus eller trenerpress
- Stolpe som viser hva lagstyrken består av, med skadene i rødt

### Pakke 12 – Rom: kunder og kappløp
- Oppdrag for andre – stater og selskaper betaler per oppskyting; mislykket gir erstatning og tapt omdømme
- Statlige romprogrammer – kontrakter med land, med krav og oppsigelse ved uro
- Romkappløp – et rivalkonsern har eget romprogram; først til målet får bonus og overskrift
- Mål for romprogrammet («Først på Mars», «100 oppskytinger») med prestasjoner og feiring

### Pakke 13 – Rom: risiko
- Romsøppel – mange satellitter gir kollisjonsrisiko; opprydding koster, men gir omdømme
- Ulykker med mannskap – sjeldne, med valget om å stanse eller fortsette
- Forsikring av oppskytinger (Insurance)
- Rad med tidligere oppskytinger under bildet (🚀/💥, dato i verktøytipset)

### Pakke 14 – Fotball: klubben vokser
- Overtakelse av gjeld – billige klubber har gjeld du må ta over
- Lisenskrav i toppdivisjonen – trekk i poeng ved store underskudd
- Flere klubber i land der konsernet er, med talenter mellom dem
- Damelag som gir omdømme og supportere
- Graf over sluttplassering per sesong, toppscorer og rekorder

### Pakke 15 – Rom: folk og avslutning
- Astronauter med navn og erfaring, i avisen og på tidslinjen
- Oppskytingsbaser i flere land – nær ekvator gir bedre sjanse og lavere kostnad, vises på kartet
- Personlig romtur – du eller en arving flyr selv; stor prestisje, liten risiko
- Romheis eller romhavn som sluttprosjekt – billige oppskytinger og mye prestisje
- Ny slutt på spillet: koloni på Mars, med eget utfall i `Engine.endGame` og poengbonus
