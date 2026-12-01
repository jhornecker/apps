# Métamodèle de Cadre

`metamodele.png` (et `metamodele.svg`) : les 10 types d'objets, leurs cycles de vie et les 18 types de liens (22 couples) (le lien est porté par l'objet source).

Le schéma est **généré depuis le domaine** (couples de liens, attributs des liens, statuts) : on ne le dessine pas à la main.

```bash
pnpm metamodele:generer   # réécrit metamodele.svg
```

Le PNG se rend depuis le SVG (Chromium, facteur d'échelle 2) :

```js
const { chromium } = require('playwright')
// page 1550 × 1330, deviceScaleFactor 2, goto('file://…/docs/metamodele/metamodele.svg'), screenshot('metamodele.png')
```

Diagramme des statuts d'une décision : `statuts-decision.png` (généré depuis le domaine, `pnpm adr:diagramme`).

Idée suivante (non faite) : un onglet « Métamodèle » dans l'application qui explique le modèle, avec ce schéma.
