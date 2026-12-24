# Journal des modifications

Format inspiré de [Keep a Changelog](https://keepachangelog.com/fr/1.1.0/). Versions datées.

## [1.1.0] — 2026-12-24

### Ajouté

- **Import de ses propres sociétés** (collage depuis un tableur ou fichier CSV) : chaque ligne est notée sur 100 avec la grille de l'espace, preuve à l'appui, puis l'e-mail, l'accroche d'appel et la note LinkedIn sont préparés. Tout reste dans le navigateur.
- **Export CSV** des leads dans la démonstration ; les cellules qui commenceraient par une formule sont neutralisées.
- Tests de l'import, du score et de l'export. README en anglais.
- Contrôle d'accessibilité WCAG 2 A et AA (axe-core) après chaque geste des parcours de test.

### Corrigé

- Les dates du jeu fictif avancent avec le calendrier : la fiche affichait « il y a 63 jours » à côté d'une preuve « il y a 20 jours », et les signaux se périmaient.
- Téléphone : la navigation prenait trois lignes et les barres de score étaient écrasées.
- Tableaux défilants accessibles au clavier.

## [1.0.0] — 2026-11-25

### Ajouté

- Sources découpées en modules (`src/js`, `src/styles`, `src/data`) et build vers un fichier unique `dist/vigie.html`.
- Tests d'intégrité (node:test) et parcours de bout en bout bureau et mobile (Playwright), CI GitHub Actions.
- Publication de la démonstration sur GitHub Pages.
- Documentation : architecture (accès aux données, cycle de vie d'un lead, garde-fous), captures, sécurité, contribution.

### Modifié

- En-tête HTML complet (description, couleur de thème, icône).
