# Métamodèle de Cadre

`metamodele.svg` (et `metamodele.png`, rendu depuis le SVG) : les 13 types d'objets, leurs cycles de vie et les 24 types de liens (30 couples) (le lien est porté par l'objet source).

Le schéma est **généré depuis le domaine** (couples de liens, attributs des liens, statuts) : on ne le dessine pas à la main.

```bash
pnpm metamodele:generer   # réécrit metamodele.svg
```

Le PNG se rend depuis le SVG (Chromium lancé avec `--disable-gpu`, facteur d'échelle 2 ; le SVG est inséré par `setContent`, puis l'élément `svg` est capturé) :

```js
const { chromium } = require('playwright')
// page 1550 × 1330, deviceScaleFactor 2, goto('file://…/docs/metamodele/metamodele.svg'), screenshot('metamodele.png')
```

Diagramme des statuts d'une décision : `statuts-decision.png` (généré depuis le domaine, `pnpm adr:diagramme`).

Idée suivante (non faite) : un onglet « Métamodèle » dans l'application qui explique le modèle, avec ce schéma.
