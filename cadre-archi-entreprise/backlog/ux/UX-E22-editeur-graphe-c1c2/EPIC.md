# UX-E22 · Éditeur de graphe C1/C2 de la fiche initiative

> **Maquette validée par le porteur le 14 décembre 2026** (« Ok c super go » ; PR 199, 201, 203 dans E05). Étape actuelle : **LLD écrite**
> (`docs/lld/editeur-graphe-c1c2.md`), toutes les questions tranchées. Dev serveur sur une branche partie de la branche API (`lot/catalogue-api`).

**Constat** : l'éditeur dessiné dans la maquette (onglet Architecture, « Modifier le schéma ») perd à l'enregistrement tout ce qui n'existe pas
encore côté serveur : positions des boîtes, schéma cible, mode d'échange des flux, technologies des boîtes ; la mise en page « par l'IA » est un
calcul local et la « dernière version » est reconstituée par le front.

**Images** : `graphe-c1c2/01-editeur-c2.png` à `05-mise-en-page-par-ia.png` (fichiers du projet).

## Features

| Feature | Sujet | Étape LLD |
| --- | --- | --- |
| UX-E22-F01 | Modèle du schéma : positions, technologies, mode d'échange, disposition aux positions | G1 |
| UX-E22-F02 | Enregistrer le schéma actuel ou cible, contrôle de version | G2 |
| UX-E22-F03 | Lire cible, écart nommé et dernière version | G3 |
| UX-E22-F04 | Mise en page proposée par l'IA | G4 |
| UX-E22-F05 | Éditeur branché sur le serveur | G5 |
| UX-E22-F06 | Schémas C1/C2 de la fiche application avec le même composant | G6 |
| UX-E22-F07 | Refaire le graphe depuis une image ou une diapositive pptx (IA) | G8 |

Lots : L1 = F01 + F02, L2 = F03 + F04, L3 = F05, L4 = F06, puis relecture Opus (G7) ; L5 = F07 (import), après validation de son PNG.

## Décisions

| N° | Sujet | Décision |
| --- | --- | --- |
| D1 | Positions | Enregistrées dans la source (coin haut gauche, pas de 10) ; sans positions, disposition automatique d'aujourd'hui. |
| D2 | Mode d'échange | Vocabulaire `ModeEchange` du domaine (déjà celui du graphe d'une application) ; `null` = non précisé. |
| D3 | Cible | Fichier source à part, sans pptx en V1 ; écart calculé à la lecture, jamais stocké. |
| D4 | IA | Le modèle ne propose que des positions ; le code refuse toute sortie qui change une boîte ou un flux ou qui fait chevaucher deux boîtes ; rien n'est écrit. |
| D5 | Dernière version | Genèse (origine, date) gardée ; auteur = celui de la pièce source. |
| D7 | Schéma libre | Q1 tranchée le 14 décembre : aucun refus de flux vers soi ni de flux en double. |
| D8 | Fiche application | Même composant de consultation que l'éditeur (mode lecture), même forme de disposition (demande du 14 décembre). |
| D9 | Import | Image ou diapo pptx → l'IA propose un graphe (et des marques demandées, ex. maîtres) ; le code rapproche du référentiel ; rien n'est écrit avant « Enregistrer » (demande du 14 décembre). |
| D6 | Conflit | Révision par face ; une révision périmée est refusée (`conflit_version`). |

## Questions au porteur (LLD § 6)

- Q1 : **tranchée le 14 décembre 2026** : « On ne bloque rien, schéma libre » (D7).
