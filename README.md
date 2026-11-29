# Konglomerat

Tycoon-spill i nettleseren: start en liten bedrift og bygg et konglomerat over flere generasjoner.

## Spille

Spill i nettleseren: https://folkemel-ui.github.io/Konglomeraten/

Eller åpne `index.html` lokalt. Ingen installasjon, ingen byggesteg. Spillet lagres i nettleseren (3 lagringsplasser, med eksport og import under Innstillinger).

## Dele spillet via GitHub Pages

Spillet er bare statiske filer, så GitHub Pages kan vise det direkte.

1. Lag et nytt repository på github.com (for eksempel `konglomerat`). Med en gratis konto må det være offentlig for at Pages skal virke.
2. Koble prosjektet til og last opp:
   ```
   git remote add origin https://github.com/<brukernavn>/konglomerat.git
   git push -u origin main
   ```
3. På github.com: **Settings → Pages → Build and deployment**. Velg **Deploy from a branch**, grenen `main` og mappen `/ (root)`, og trykk **Save**.
4. Etter et minutt eller to ligger spillet på `https://<brukernavn>.github.io/konglomerat/`.

Hver gang du laster opp nye endringer (`git push`), oppdateres siden av seg selv.

Merk: lagringene ligger i hver spillers egen nettleser, så de følger ikke med lenken. Bruk eksport og import for å flytte et spill.

## For utviklere

Se `CLAUDE.md` (struktur og regler) og `ROADMAP.md` (plan). Tester: `node tests/run.js`, `node tests/balance.js`, `node tests/perf.js`, og `tests/ui.html` i nettleseren.
