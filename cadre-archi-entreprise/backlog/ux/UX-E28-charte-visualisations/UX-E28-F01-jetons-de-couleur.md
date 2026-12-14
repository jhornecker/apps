# UX-E28-F01 · Cinq jeux de couleurs à sens unique

**En tant que** lecteur d'un graphique, **je veux** qu'une couleur ait toujours le même sens, **afin de** lire sans consulter la légende à chaque écran.

1. **État, alerte** : rouge, orange, vert (`--statut-*`), toujours avec pictogramme et mot ; réservés aux états.
2. **Niveau** : une teinte bleue du clair au foncé (`--niveau-1` à `--niveau-3`) pour criticité, priorité, score ; l'inverse en thème sombre (le plus intense reste le plus lumineux).
3. **Portefeuille** : couleur fixe partout (`--portefeuille-1` à `-6` : Digital bleu, Finance orange, Data vert d'eau, Socle technique ocre).
4. **Gestes** : décision à rendre (`--geste-decision`, ambre), proposé par l'assistant (`--geste-assistant`, violet), calculé (`--geste-calcule`, gris), recommandé (`--geste-recommande`, vert léger).
5. **Dans le temps** : plein = engagé, contour = projeté, pointillé = à placer (code visuel, couleur du portefeuille).

**Critères** : jetons définis dans les quatre thèmes (test de parité) ; contrastes des couleurs de portefeuille ≥ 3:1 sur la surface et sur le dégradé des matrices, ≥ 4,5:1 sous le texte des blocs de la frise ; `--cout-valeur-*` supprimés.
