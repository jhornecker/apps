# UX-E12-F04 · Écran : onglet Lots de la fiche initiative

**Epic** : UX-E12 · Parcours portefeuille simplifié  
**Périmètre** : front (commandes et lectures posées par F02)  
**Sources** : décision D4 ; réponses R3, R7 ; maquette validée le 7 décembre 2026, `docs/maquettes/parcours-portefeuille/index.html`, écran 4  
**Dépend de** : F02  
**LLD** : non (maquette validée et schémas de F02)

## Contexte

L'onglet Lots (`front/components/fiches/OngletLots.vue`, `CarteLot.vue`, `FormulaireLot.vue`) liste les lots, leur statut, leurs liens et leur durée. Le placement au trimestre se faisait dans la Planification. Il passe ici.

## Story

En tant qu'architecte ou porteur, je veux découper mon initiative en lots datés dans sa fiche, nommer l'équipe si je le souhaite, et voir tout de suite un lot placé avant le démarrage.

## Règles d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-OLO-01 | En tête de l'onglet : « Démarrage de l'initiative : T2 2027 » (modifiable par le même geste que la fiche, F01) et rappel « Décaler l'initiative décale ses lots datés ». | D3, R2 |
| RG-OLO-02 | Chaque lot : titre, statut (`PastilleEditable`), **trimestre** (choix « à la suite » ou un trimestre), durée, **équipe** (texte court avec suggestions du serveur, `datalist` ou `RechercheObjet` en saisie libre), livrables. | D4, R7 |
| RG-OLO-03 | Un lot « à la suite » affiche son trimestre effectif en gris avec « à la suite de L1 ». | R3 |
| RG-OLO-04 | Un lot avant le démarrage porte la pastille d'alerte « Avant le démarrage de l'initiative » et une phrase d'aide ; l'enregistrement reste possible. | D4 |
| RG-OLO-05 | Une frise compacte, sous la liste, montre les lots sur les trimestres (lecture seule, équivalent textuel). | maquette écran 4 |
| RG-OLO-06 | Hors droit d'écrire (annoncé par le serveur) : lecture seule. Aucun texte en dur ; composants sous 250 lignes. | `front-nuxt.md` |

## Critères d'acceptation

- [ ] Fidèle à l'écran 4 de la maquette.
- [x] Dater un lot avant le démarrage affiche l'alerte et enregistre.
- [x] Les suggestions d'équipe viennent du serveur ; une équipe nouvelle se saisit librement.
- [ ] Navigation au clavier, contrastes AA, 390 px sans défilement horizontal.
