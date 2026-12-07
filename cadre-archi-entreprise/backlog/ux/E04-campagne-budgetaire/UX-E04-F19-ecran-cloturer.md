# UX-E04-F19 · Écran « Clôturer » : bilan, reste à faire, et après ; clôture de l'exercice

**Epic** : UX-E04 · Campagne budgétaire, campagnes de période (revue du 6 décembre 2026)  
**Périmètre** : extension Budget ; front (requête d'aperçu et commandes de F14, F15)  
**Sources** : RV21, RV22, RV25, RV26, RV27, RV28, RV29 ; maquette figée `parcours/cloture.html`  
**Dépend de** : F14, F15, F17 (étapes, sélecteur, bandeau)  
**LLD** : non ; la maquette figée et les schémas de F14 et F15 en tiennent lieu

## Contexte

L'étape **3 · Clôturer** remplace le bouton de clôture. Pour une campagne de période, elle montre le bilan, recueille le motif de l'écart, permet de revoir le reste à faire des initiatives engagées, annonce ce que fait la clôture et ce qui attend la campagne suivante. Pour l'annuelle, elle montre le bilan de l'exercice et n'autorise la clôture qu'en fin d'exercice.

## Story

En tant qu'architecte, je veux clôturer une campagne en voyant son bilan, en revoyant le reste à faire des engagées et en mesurant l'effet sur la campagne suivante, pour acter l'arbitrage en séance en connaissance de cause.

## Règles d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-VCL-01 | Étapes, sélecteur et bandeau de F17 ; titre « Clôturer <campagne> » avec son état. | RV25 |
| RG-VCL-02 | **Bilan de la campagne** : par portefeuille, base, retenu, écart ; ligne de total ; mention « figé au snapshot final » une fois clôturée (valeurs du bilan figé). | RV27, RG-CLO-04 |
| RG-VCL-03 | **Motif de l'écart** (repris dans la décision) : zone de texte avec la phrase « Facultatif, mais fortement conseillé : il éclaire l'atterrissage et la campagne suivante. » | RV26 |
| RG-VCL-04 | **Ce que fait la clôture** : liste des effets (snapshot final, « Projection après <campagne> », RAF figé et hausse tracée, décision rattachée à la séance, non retenues passées à la suivante) ; choix de la **séance** ; boutons « Revenir à l'arbitrage » et « Clôturer et acter » (grisé une fois clôturée) ; confirmation après clôture. | RG-CLO-01 |
| RG-VCL-05 | **Reste à faire des initiatives engagées** (si au moins une, RG-RAF-09) : initiative (ID cliquable, ouvre la fiche dans un nouvel onglet), coût total, passé (et % du coût), features livrées (%), reste au budget, reste à faire, durée restante (défaut, +1, +2), par trimestre, coût total revu (« = » ou « avant → après (écart) », en couleur d'alerte si hausse) ; note d'explication sous le tableau. | RV29 |
| RG-VCL-06 | **Et après : <campagne suivante>** : enveloppes, − passé, base suivante (au prorata des mois restants), RAF des engagées sur la suivante, marge pour de nouvelles initiatives, atterrissage ; message « Ça dépasse de x K€ avant toute nouvelle initiative » s'il y a lieu ; rappel que Cadre indique sans décider ; lien « Ouvrir <suivante> depuis la page Budget ». | RV28, RV29, RG-CLO-06 |
| RG-VCL-07 | **Annuelle** : bilan de l'exercice (« provisoire » tant que l'exercice n'est pas fini, « définitif » ensuite) par portefeuille (enveloppe, retenu, atterrissage, écart), réserve, total ; tableau des campagnes de période (portée, état, projection et atterrissage tracés à leur clôture) ; ce que fait la clôture de l'annuelle ; alerte « N campagnes de période à clôturer d'abord » ; bouton « Clôturer l'exercice » grisé tant qu'il en reste ; après clôture, renvoi vers « Ouvrir l'exercice N+1 » de la page Budget. | RV22, RG-CLO-07, 08 |
| RG-VCL-08 | Tableaux triables (RV20). | RV20 |

## Critères d'acceptation

- [ ] Fidèle à `cloture.html` (période et annuelle) ; le bouton « simuler la fin d'exercice » de la maquette n'est **pas** repris (outil de maquette)
- [ ] Les saisies du tableau de RAF appellent `reviserResteAFaire` (F14) une ligne à la fois et rafraîchissent l'aperçu ; la clôture appelle `cloturerCampagne` ou `cloturerExercice` (F15)
- [ ] Aucun calcul dans le front ; aucun texte en dur ; séance choisie par recherche (`ReferenceRecherche`), jamais un ID à taper
- [ ] Playwright : clôturer T1 avec un motif et une séance, retrouver le snapshot et la décision, voir T1 « clôturée » sur la page Exercice — **non fait en L11** (dette de l'epic, voir EPIC.md)

## Tests

- Composants : bilan (en cours / figé), tableau de RAF (hausse en alerte), bloc « Et après » (dépassement / marge).
- Playwright : refus de clôturer l'annuelle tant que des périodes restent ouvertes.

## Questions ouvertes

1. ~~Motif pré-rempli~~ **Tranché (porteur, 6 décembre 2026 : « si fidèle à la maquette, on valide »)** : le texte de la maquette est un exemple ; dans l'application le champ est vide, facultatif, fortement conseillé.
2. ~~Choix de la séance~~ **Tranché (porteur, 6 décembre 2026)** : « il faut que ce soit passant ; on la crée à la volée ». Le champ « Réunion » (facultatif) cherche parmi les réunions existantes **et** permet de **créer la réunion sur place** en un clic (nom proposé « Comité d'arbitrage budgétaire du <date> », date modifiable) ; la décision d'arbitrage budgétaire y est rattachée (`inscrit_a`). Création par la commande existante de création d'instance, mêmes droits. Maquette corrigée.
3. ~~Mode édition pour le RAF~~ **Tranché (porteur, 6 décembre 2026 : « si fidèle à la maquette, on valide »)** : la revue du RAF sur la page Clôturer ne demande pas le mode édition (les droits restent ceux de F14 : chef de projet, architecte, décideur).