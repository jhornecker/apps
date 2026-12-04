# UX-E05 · Refonte des adhérences : passer de la maquette à l'écran

Les maquettes validées de la matrice des adhérences (17, 15) et de la popup (16) n'ont été codées qu'en partie par UX-E01-F05 et F06 : l'écran garde l'ancienne matrice (colonnes verticales, cases teintées par score, cartes « Lecture » et « Assistant » à droite, popup centrée sur voile). Cet epic termine le travail.

**Branche** : `epic/UX-E05-refonte-adherences`, dérivée de `develop-cadre` ; développée **après** le lot L2 d'UX-E04 (un chantier à la fois)  
**Maquettes qui font foi** : `docs/maquettes/refonte/17_matrice_slide.html` (référence), `15_adherences_proposition.html` (en cas de silence de 17), `16_adherence_popup.html`  
**Remplace** : les critères non tenus d'UX-E01-F05 et F06 (rouverts ici, pas réécrits là-bas)  
**État** : à faire (backlog rédigé le 4 décembre 2026, non validé)

## Écart constaté (comparaison du 4 décembre 2026)

![Écran actuel](img/actuel.png)

![Maquette 17](img/17_matrice_slide.png)

Déjà en place et conservé : portefeuille fusionné, badge P0/P1/P2, conflit de priorité calculé, compteur « à traiter », filtres, popup avec signaux, abandon avec motif, réactivation, dépendances proposées. Les lectures API fournissent déjà tout ce que 17 affiche.

## Features

| Feature | Titre | Périmètre | Chaîne |
| --- | --- | --- | --- |
| UX-E05-F01 | Mise en page et matrice façon 17 | front pur | maquette = LLD → dev-front → audit |
| UX-E05-F02 | Popup ancrée sur la case et vue d'abandon (16) | front pur | dev-front → audit |
| UX-E05-F03 | Suggestion complète de l'assistant : sens, nature, criticité, autre suggestion | application, IA, front | LLD court → dev-back → dev-front → audit |

Lotissement : **L1** = F01 + F02 (front, en séquence) ; **L2** = F03.

## Hors périmètre

- Vue des adhérences sur un brouillon (maquette 19) : abandonnée avec le brouillon de roadmap ; une comparaison à un snapshot pourra venir avec UX-E04.

## À valider par le porteur

1. Symboles hors maquette (conflit qualifié rouge, doublon violet, dépendance qualifiée bleue) : proposition, un **cercle gris** pour toute adhérence qualifiée, le détail dans la popup.
2. « Dépendance non tenue dans les périodes » : 17 ne la montre plus, 15 la montrait (disque rouge sur case rosée). Proposition : la garder, en pastille du bandeau et en case rosée, comme 15.
3. Puce de score : pâle sous le seuil « élevé », foncée au-dessus (15), alors que 17 ne montre que des puces pâles. Proposition : deux intensités.
4. « Autre suggestion » de l'assistant (maquette 16, absente de F06) : à garder ?
