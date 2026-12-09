# UX-E04-F15 · Clôture de campagne : snapshot final, projection, décision, clôture de l'exercice

**Epic** : UX-E04 · Campagne budgétaire, campagnes de période (revue du 6 décembre 2026)  
**Périmètre** : extension Budget ; domaine, application, API, fichiers (écran : F19)  
**Sources** : prérequis C8, C9 ; RV21 (option B, « on trace tout »), RV22, RV26 (sauf le reliquat hérité, remplacé par RV29), RV27 (1b), RV28 ; maquette `cloture.html` (« Ce que fait la clôture », « Et après », clôture de l'annuelle), `donnees.js` (`figerBilan`, `bilanFige`)  
**Dépend de** : F11 à F14 ; F04 (snapshots, acter), F10 (passage d'exercice)  
**LLD** : exigé, `docs/lld/UX-E04-F15.md` (natures de cliché, contenu du bilan, décision, commande composite et sa compensation)

## Contexte

Clôturer une campagne de période fige ce qui a été retenu, prend un **snapshot final** (distinct des snapshots de travail de F04) et l'acte en décision d'arbitrage budgétaire rattachée à une séance. Chaque clôture de période trace aussi l'état de la projection annuelle (« Projection après T1 »). L'annuelle reste ouverte toute l'année et ne se clôture qu'à la fin, une fois toutes les campagnes de période clôturées ; sa clôture vaut clôture de l'exercice et prépare le passage à N+1. Hors du bilan de clôture, rien n'est figé (RV21).

## Story

En tant qu'architecte, je veux clôturer une campagne en un geste qui fige son bilan, trace la projection de l'année et acte l'arbitrage au registre, pour que chaque période laisse une trace définitive sans empêcher l'exercice de continuer à vivre.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-CLO-01 | **Clôturer une campagne de période** en cours, en une commande : (1) figer le **bilan** (base et retenu par portefeuille et au total, RG-PER-03, RG-PER-06 ; atterrissage et projection de l'instant) ; (2) prendre le **snapshot final** (nature `cloture_campagne`) : montants, priorités, retenues, reste à faire revu (F14) ; (3) prendre le snapshot **« Projection après <campagne> »** de l'annuelle (nature `projection_periode`) ; (4) créer la décision `arbitrage_budgetaire` qui acte le snapshot final, avec le différentiel (RG-SNP-08) et l'écart d'atterrissage, rattachée à la séance choisie (`inscrit_a`) ; (5) passer la campagne à `cloturee`. | C8, C9, RV21, RV26, `cloture.html` |
| RG-CLO-02 | **Motif de l'écart** : facultatif, fortement conseillé (« les choses obligatoires sont un frein à l'usage ») ; repris dans la décision. | RV26 |
| RG-CLO-03 | **Snapshots finals ≠ snapshots de travail** : `cloture_campagne` et `projection_periode` sont pris sans geste de l'utilisateur ; ils ne se prennent pas à la main et ne s'actent pas par `acterSnapshot`. | RV21, RV26 |
| RG-CLO-04 | **Bilan figé** : après la clôture, une retenue modifiée, une revue du RAF ou un montant changé modifient l'atterrissage, **jamais** ce bilan (base et retenu affichés de la campagne clôturée). Le passé que lit la campagne suivante est en revanche le **constaté** (décision du porteur, F15 Q3, F13 Q5) : sa base suit les changements faits après la clôture. | RV27 (1b), RV30 ; F15 Q3, F13 Q5 |
| RG-CLO-05 | Les **non retenues** restent projetées dans l'annuelle et passent à la campagne suivante sans ressaisie (« à arbitrer d'abord », RG-RET-08). | `cloture.html` |
| RG-CLO-06 | **« Et après »** (aperçu servi avec la clôture) : campagne suivante (mêmes portefeuilles, qui commence à la fin de celle-ci) ; Σ de ses enveloppes, passé jusqu'à la fin de la campagne close, base suivante (RG-PER-06), **déjà pris** = consommation des retenues sur sa période, marge = base − déjà pris, atterrissage. Dépassement avant toute nouvelle initiative : signalé, sans action proposée (RV28). | RV28, RV29, `cloture.html` |
| RG-CLO-07 | **Annuelle** : clôturable seulement quand **toutes** les campagnes de période de l'exercice sont clôturées ; sinon refus `campagnes_de_periode_ouvertes` qui les nomme. | RV22, RV26 |
| RG-CLO-08 | **Clôturer l'annuelle = clôturer l'exercice** : snapshot officiel `cloture_exercice` (montants, priorités, retenues de toutes les campagnes), décision d'arbitrage de l'exercice (atterrissage final, écart au disponible), exercice `clos`. Le bilan de l'exercice liste, pour chaque campagne de période, la projection et l'atterrissage tracés à sa clôture. Le passage à N+1 (F10) se propose ensuite. | RV22, `cloture.html` (annuelle) |
| RG-CLO-09 | **Idempotente et atomique** : re-clôturer ne double rien ; un échec en cours de route défait ce qui a été écrit (compensation, comme le passage d'exercice). | F10 |
| RG-CLO-10 | Clôturer : architecte et décideur, exercice ouvert ; tracé dans l'historique de l'exercice (note d'écriture `cloturerCampagne`). | F03 |

## Critères d'acceptation

- [ ] `NatureCliche` gagne `cloture_campagne` et `projection_periode` ; le contrôle `officiel` du cliché (aujourd'hui réservé à `ouverture_exercice` et `cloture_exercice`) est revu en conséquence (voir Q1)
- [ ] `BudgetCliche` gagne le **bilan de campagne** (campagne, base et retenu par portefeuille, total, atterrissage, projection), nullable, défaut nul : les clichés d'avant restent valides
- [ ] `ArbitrageBudgetaire` gagne la campagne (nullable) et l'écart d'atterrissage ; la décision reste créée par le seul code de l'extension (`type_reserve` pour la rédaction libre)
- [ ] Commandes `cloturerCampagne` (période) et `cloturerExercice` (annuelle) avec les refus de RG-CLO-07, 10 ; requête d'aperçu (bilan, RAF à revoir, « Et après »)
- [ ] F10 : `ouvrirExerciceSuivant` accepte un exercice déjà clos par la clôture de l'annuelle et **réutilise** son cliché `cloture_exercice` (aujourd'hui : refus `etat_incompatible` quand N est clos sans N+1)
- [ ] Le passé des campagnes suivantes se lit dans le bilan figé (RG-PER-05)

## Critères Étant donné / Quand / Alors

Exemple fictif (K€).

- Étant donné T1 (Digital, Data) en cours, retenu 1 750 sur une base de 1 600, quand je clôture avec le motif « Portail distributeurs avancé à la demande du comité » et la séance du comité d'arbitrage de fin mars, alors un snapshot final « Clôture Campagne T1 2027 », un snapshot « Projection après T1 » (projection 7 920, atterrissage 10 100) et une décision d'arbitrage rattachée à la séance existent, et T1 est clôturée avec un bilan de 1 750 (Digital 1 050, Data 700).
- Étant donné T1 clôturée, quand je retire ensuite la retenue d'INI-012, alors le bilan de T1 reste 1 750, la base de T2 monte (son passé est le constaté, F15 Q3, F13 Q5) et l'atterrissage baisse.
- Étant donné T1 clôturée, alors « Et après : T2 » montre enveloppes 6 400, passé 1 750, base 1 550, déjà pris 1 950, marge −400 : « ça dépasse de 400 K€ avant toute nouvelle initiative ».
- Étant donné T2 encore en cours, quand je clôture l'annuelle, alors refus `campagnes_de_periode_ouvertes` (T2, T3, S2, T4 nommées).
- Étant donné toutes les campagnes de période clôturées, quand je clôture l'annuelle, alors le cliché `cloture_exercice` et la décision de l'exercice existent, l'exercice est clos, et « Ouvrir l'exercice 2028 » le réutilise sans en prendre un second.

## Impacts modèle et stockage

- `budget-snapshots.ts` : deux natures, bilan de campagne dans `BudgetCliche`, `InitiativeSnapshot` avec `campagneRetenue` (F12) et `resteAFaire` (F14), `ArbitrageBudgetaire` étendu ; `estActable` et `estRestaurable` à revoir pour les nouvelles natures.
- `objets/exercice.ts` : la campagne clôturée porte son snapshot final, sa décision, sa séance et son bilan figé (F11, RG-CPG-10). Le bilan est-il recopié dans l'exercice ou seulement lu dans le cliché ? Voir Q3.
- **Aucune migration** (défauts nuls ; les clichés existants restent valides).
- Conventions à mettre à jour : `typage.md` (§ Types de décision : `arbitrage_budgetaire` n'est plus créé **que** par `acterSnapshot`, la clôture en crée aussi ; § Passage d'exercice : `NatureCliche`) ; `stockage.md` (§ Snapshots : natures `cloture_campagne`, `projection_periode`, bilan ; § Passage d'exercice : clôture de l'exercice avant le passage).

## Écrans

Page Clôturer (F19).

## Tests

- Domaine : contenu du bilan figé ; validation des natures et de `officiel` ; différentiel depuis le dernier snapshot acté ; « Et après » sur l'exemple.
- Application : clôture complète avec adaptateurs en mémoire ; idempotence ; compensation sur échec d'écriture du cliché, puis de la décision ; refus de l'annuelle ; passage d'exercice après clôture de l'annuelle (cliché réutilisé).

## Questions ouvertes

1. ~~**Officiel et restaurable**~~ **Sans objet (RV33, 6 décembre 2026)** : la restauration des snapshots est retirée ; aucun snapshot n'est restaurable. Le snapshot final et « Projection après T1 » restent en lecture et comparaison.
2. ~~**Séance**~~ **Tranché (porteur, 6 décembre 2026)** : **facultative, choisie à la clôture** (maquette). Sans séance, la décision d'arbitrage est créée sans `inscrit_a` ; on peut l'inscrire à une séance plus tard (lien existant).
3. ~~**Bilan**~~ **Tranché (porteur, 6 décembre 2026)** : « A… snapshot juste pour mémoire, on fige les paramètres dans la campagne ». Le bilan figé (base et retenu par portefeuille, paramètres de la période) est **stocké dans la campagne** (fichier de l'exercice), qui **fait foi** pour le bilan affiché et la base de la campagne. Le passé et la base réévaluée lisent la consommation **constatée** des retenues (F13 Q5 : une retenue tardive y compte), le bilan figé restant intact. Le snapshot final est pris **pour mémoire** (trace, comparaison). À une réouverture, le bilan de la campagne est remplacé à la nouvelle clôture ; l'ancien reste dans l'historique de l'exercice.
4. ~~**Campagne prévue jamais ouverte**~~ **Tranché (porteur, 6 décembre 2026)** : seules les campagnes de période **ouvertes et non clôturées** bloquent la clôture de l'annuelle. Une période jamais ouverte ne bloque rien : ses trimestres restent non traités (base réévaluée) ; l'écran le signale sans bloquer. Maquette corrigée.
5. ~~**Motif**~~ **Tranché (porteur, 6 décembre 2026)** : dans le **corps markdown** de la décision, sous un titre « Motif de l'écart » ; aucun champ ajouté au schéma.
6. ~~**Clôturer et passage**~~ **Tranché (porteur, 6 décembre 2026)** : **deux gestes**. La clôture de l'annuelle clôture l'exercice (snapshot `cloture_exercice`, décision). `ouvrirExerciceSuivant` (F10) ouvre N+1 et ne prend le snapshot `cloture_exercice` que si l'exercice n'est pas déjà clôturé (exercice sans campagne annuelle ou jamais clôturé) : rien n'est bloqué, jamais de second snapshot de clôture.
7. ~~**Rouvrir**~~ **Tranché par F11 Q3 (6 décembre 2026)** : rouvrir une campagne clôturée est permis, motif facultatif mais fortement conseillé ; le bilan figé est remplacé à la nouvelle clôture, l'ancien reste dans l'historique. Dans le périmètre de F15 (commande `rouvrirCampagne` de L7 à compléter : bilan, snapshot).

## Réalisation (lot L9, 6 décembre 2026)

LLD `docs/lld/UX-E04-F15.md` (V15-1 à V15-13). Commandes `cloturerCampagne`, `cloturerExercice` (architecte, décideur), aperçu `previsualiserCloture` ; `ouvrirExerciceSuivant` accepte un exercice déjà clos (Q6). Décision du porteur (Q3, F13 Q5) : la base d'une campagne suivante suit le passé **constaté**, donc monte après le retrait d'une retenue de la campagne clôturée (le bilan de la campagne clôturée, lui, ne bouge pas) ; RG-CLO-04 et le critère GWT 2 sont alignés, la maquette figée n'est pas modifiée. Écarts : le snapshot final et « Projection après » portent la même photo (seule la nature diffère) ; la séance créée sur place reste un geste de l'écran F19 (commande existante `planifierRevue`).
