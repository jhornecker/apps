# UX-E04-F14 · Reste à faire des initiatives engagées

**Epic** : UX-E04 · Campagne budgétaire, campagnes de période (revue du 6 décembre 2026)  
**Périmètre** : extension Budget ; domaine, application, API, fichiers (écrans : F19, F20)  
**Sources** : prérequis C5, C6, C7 ; RV29 (remplace le « reliquat hérité » de RV26), RV30 ; maquette `donnees.js` (`initiative` : bloc `raf`, `consoTrimestre`, `dernierTrimestreClos`, `revueRaf`, `majRaf`), `cloture.html` (tableau « Reste à faire des initiatives engagées »), `fiche.js` (onglet Ajuster)  
**Dépend de** : F12, F13 ; F02 (phasage), F06 et L6 (ajustement du coût total, note d'écriture)  
**LLD** : exigé, `docs/lld/UX-E04-F14.md` (champ de l'initiative, phasage modifié, commande)

## Contexte

D'un trimestre à l'autre, il ne passe pas un reliquat mais un **reste à faire** (RAF, RV29) : on revoit ce qui reste à faire de chaque initiative engagée (« 10 % des features livrées pour 25 % du budget consommé : RAF 850 k€ ? un trimestre de plus ? »), on le répartit sur la nouvelle durée ; s'il dépasse le budget restant, le coût total augmente, et c'est tracé. L'initiative « vit sa vie » indépendamment de l'arbitrage du trimestre : le RAF se revoit **à tout moment** depuis la fiche (RV30), avec les mêmes champs qu'à la clôture.

## Story

En tant qu'architecte, je veux revoir le reste à faire et la durée restante d'une initiative engagée, à la clôture d'une campagne ou à tout moment, pour que l'atterrissage et la campagne suivante partent d'une estimation à jour, et que toute hausse du coût total soit tracée.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-RAF-01 | Une revue du RAF se fait **à la clôture** d'une campagne de période (tableau, F19) ou **à tout moment** (onglet Ajuster de la fiche, F20). Même calcul, mêmes champs. Rien n'est obligatoire : sans revue, le plan d'origine continue. | RV29, RV30 |
| RG-RAF-02 | **Trimestre d'arrêt du passé** `k` : à la clôture, le dernier trimestre de la campagne ; depuis la fiche, le dernier trimestre clos du portefeuille de l'initiative (fin de sa dernière campagne de période clôturée) ; aucun trimestre clos : « aujourd'hui », `k` = début de l'exercice. | `dernierTrimestreClos`, `revueRaf` |
| RG-RAF-03 | **Passé** = consommation (RG-PER-01, RG-PER-02 : le plan) jusqu'à `k` inclus ; **reste au budget** = coût total alloué − passé. | C5, C6, `revueRaf` |
| RG-RAF-04 | **Saisies** : RAF (euros ≥ 0 ; par défaut le reste au budget) ; durée restante en trimestres (par défaut celle du plan après `k` ; la maquette propose aussi +1 et +2) ; **features livrées** en % (0 à 100, facultatif, informatif : il éclaire l'estimation, n'entre dans aucun calcul) ; **motif** (facultatif, conseillé). | C6, RV29, `cloture.html`, `fiche.js` |
| RG-RAF-05 | **Répartition** : le RAF se répartit **à parts égales** sur la durée restante, trimestre par trimestre après `k` ; ce qui tombe après l'exercice part en **report**. Build de l'exercice = consommation jusqu'à `k` dans l'exercice + part du RAF dans l'exercice. | RV29, `initiative` (`dans2027`) |
| RG-RAF-06 | **Coût total revu** = passé + RAF ; **écart** = RAF − reste au budget. Écart non nul : le coût total alloué devient le coût revu ; les sous-enveloppes allouées suivent au prorata (RG-BUD-04) ; le geste est **tracé comme un ajustement** (historique de l'initiative, note d'écriture avec motif). Aucun plafond, aucun blocage. | C7, RV29, L6 (RG-AJU-10) |
| RG-RAF-07 | Une **campagne close ne bouge pas** (bilan figé, RG-CLO-04) ; une revue change tout de suite l'atterrissage (RG-PER-09), le retenu des campagnes en cours ou à venir (le « déjà pris » de la suivante) et, au-delà de l'exercice, le report repris en engagé reconduit au passage d'exercice (F10). | RV30 |
| RG-RAF-08 | **Une revue courante** par initiative et par exercice : une nouvelle revue part de la consommation courante (revue précédente comprise) et la remplace ; l'historique garde les précédentes. | `revueRaf` (`i.raf.k === k`) |
| RG-RAF-09 | **Initiatives concernées** dans le tableau de clôture : retenues datées, démarrées au plus tard en `k` et dont la fin est après `k`, ou déjà revues. Une initiative non datée n'a rien à revoir. | `cloture.html` (`engagees`), `fiche.js` |
| RG-RAF-10 | Revoir le RAF : exercice ouvert, mode édition ou stylo de la fiche (F20) ; note d'écriture `reviserResteAFaire`. | F03, RV30 |

## Critères d'acceptation

- [ ] Champ budget de l'initiative `resteAFaire` (nullable, omis tant qu'il est nul), dans `CLES_BUDGET_INITIATIVE` et `CHAMPS_SUIVIS`
- [ ] Le phasage (RG-BUD-08) sait **figer le passé** jusqu'à `k` et répartir le RAF après `k` (RG-RAF-05) ; parts antérieure, exercice et report restent cohérentes (`antérieure + exercice + report = coût total`)
- [ ] Fonction pure d'aperçu (avant / après : passé, reste au budget, RAF, durée, par trimestre, coût revu, écart) partagée par la fiche, la clôture et la commande
- [ ] Commande `reviserResteAFaire` (initiative, `k`, RAF, durée restante, features livrées, motif) ; écrit `resteAFaire` et, si l'écart est non nul, `coutTotalAlloue` ; architecte et décideur
- [ ] Une hausse s'affiche comme un ajustement dans l'historique (avant → après, motif)
- [ ] Extension inactive : aucune trace

## Critères Étant donné / Quand / Alors

Exemple fictif (K€ ; tests en euros × 1 000).

- Étant donné INI-009 (Finance, 1 600, T1, 4 T, 400 par trimestre) et S1 clôturée (`k` = T2) : passé 800, reste au budget 800. Quand je saisis RAF 1 000 sur 2 trimestres, alors 500 en T3 et T4, build 2027 1 800, report 0, coût total revu **1 800 (+200)**, tracé comme un ajustement.
- Même cas avec 3 trimestres (+1) : 333,33 par trimestre, 666,67 en 2027, build 2027 1 466,67, report 333,33, coût total revu 1 800.
- Étant donné INI-001 (Digital, coût total 2 800, build 2027 2 400, 600 par trimestre) et T1 clôturée (`k` = T1) : passé 600, reste au budget 2 200. Quand je saisis RAF 2 500 sur 4 trimestres, alors 625 par trimestre, 1 875 en 2027 (T2 à T4), build 2027 2 475, report 625, coût total revu **3 100 (+300)**.
- Étant donné une revue sans changement (RAF = reste au budget, durée par défaut), alors le coût total est inchangé et rien n'est écrit dans `coutTotalAlloue`.
- Étant donné T1 clôturée avec un bilan de 1 750, quand je revois le RAF d'INI-001 à la hausse, alors le bilan de T1 reste 1 750, la base de T2 aussi (1 550), et l'atterrissage et le retenu de T2 augmentent.

## Impacts modèle et stockage

- `budget.ts` : `resteAFaire: { exercice, arrete (Trimestre), passe (euros figés), montant, dureeTrimestres, featuresLivreesPct (nullable) }` ou équivalent ; YAML `reste_a_faire` (`features_livrees_pct`, `duree_trimestres`), omis tant que nul ; le motif reste dans la note d'écriture, jamais dans l'objet.
- **Phasage** : le phasage linéaire depuis le démarrage (RG-BUD-08) ne sait pas figer un passé dans l'exercice : changer le coût total ou la durée recalcule aussi les trimestres écoulés. Le LLD choisit entre stocker le passé (montant ou par trimestre) et le recalculer d'après l'état d'avant la revue. Effet sur `etalement` et `dureeTrimestres` (RG-ETA-05 : une durée modifiée annule l'étalement) à fixer au LLD.
- `InitiativeSnapshot` : `resteAFaire` figé dans le snapshot final de clôture (F15).
- **Aucune migration** (champ facultatif).
- Conventions à mettre à jour : `typage.md` (clés budget de l'initiative) ; `stockage.md` (§ Étalement, ajustement : clé `reste_a_faire`, note `reviserResteAFaire`, coût total revu).

## Écrans

Tableau de clôture (F19) et onglet Ajuster de la fiche latérale (F20).

## Tests

- Domaine : les exemples ci-dessus ; RAF inférieur au reste au budget (coût total en baisse) ; RAF nul (l'initiative s'arrête : « un sujet engagé peut s'arrêter », RV21) ; deux revues successives (T1 puis T2) ; initiative démarrée avant l'exercice (part antérieure) ; initiative étalée.
- Application : commande, note d'écriture, historique « ajustement », refus hors édition ou sur exercice clos.

## Questions ouvertes

1. ~~**Écart avec C7**~~ **Tranché (porteur, 6 décembre 2026)** : « ça augmente le coût… et donc le budget ; l'arbitrage peut allonger ». La revue du RAF **augmente (ou baisse) le coût total**, tracé comme l'ajustement L6 (coût total alloué, note d'écriture, motif facultatif, historique) ; l'impact budgétaire se lit dans l'atterrissage. Sa répartition est une règle propre (passé figé, reste à faire à parts égales sur la durée restante), distincte de l'imputation au prorata de RG-AJU-02. **Allonger** pour absorber la hausse est un **geste d'arbitrage** (voir Q3).
2. ~~**Passé et part antérieure**~~ **Tranché (porteur, 6 décembre 2026)** : « on fige le passé, il est constaté ». Le passé est **tout ce qui a été consommé** jusqu'à la revue, **part antérieure à l'exercice comprise** ; il est figé à la revue. Reste au budget = coût total − passé. L'écran détaille « dont avant 2027 ».
3. ~~**Durée restante**~~ **Tranché (porteur, 6 décembre 2026)** : « c'est manuel ; on augmente, ça explose le budget : soit on maintient [la durée] et on renforce, et on arbitre autre chose ; soit on garde le cap et on allonge ; arbitrage manuel ». Allonger, c'est changer la **durée de l'initiative** (4T → 5T). La revue propose la durée restante du **plan actuel** (étalement compris) ; elle se change **à la main, dans les deux sens** (1 à 8 trimestres, plus courte permise). Cadre ne propose ni ne calcule de durée : il montre la conséquence (par trimestre, report, atterrissage). Maquette corrigée (choix de 1 à 8 trimestres, « plan » repéré).
4. ~~**Baisse**~~ **Tranché (porteur, 6 décembre 2026)** : un RAF inférieur au reste au budget **baisse le coût total**, tracé comme un ajustement (historique, motif facultatif), comme la hausse ; la marge libérée se voit dans l'atterrissage.
5. ~~**Features livrées**~~ **Tranché (porteur, 6 décembre 2026)** : « le RAF est purement manuel, pas d'automatisme, il sera renseigné par le CP ». Reste à faire, durée restante et features livrées (% facultatif, simple repère) sont **saisis par le chef de projet** ; aucun calcul ni import ne les alimente (pas de source Jira pour le RAF). Sans revue, le plan continue. Le CP agit avec le rôle `porteur` de l'initiative (droits à vérifier au LLD).
6. ~~**Revue sur une initiative retenue mais non engagée**~~ **Tranché (porteur, 6 décembre 2026)** : « oui on peut ». La revue est permise pour **toute initiative retenue**, démarrée ou non (`entrant_roadmap` compris) ; sans passé constaté, le passé vaut 0 et la revue fixe le reste à faire et la durée. Même trace que l'ajustement.

## Réalisation (lot L8, 6 décembre 2026)

Commande `reviserResteAFaire` et aperçu `previsualiserResteAFaire` ; décisions de réalisation dans `docs/lld/UX-E04-F14.md` (V14-1 à V14-12). À retenir : seul le passé figé est stocké (`resteAFaire`), le reste se déduit du coût total alloué et de la durée ; l'arrêt est la fin de la campagne de clôture désignée, sinon de la dernière campagne de période clôturée du portefeuille, sinon le trimestre qui précède l'exercice ; le chef de projet (porteur ou créateur) revoit les siennes quel que soit leur statut non final, l'architecte et le décideur toutes ; une initiative revue ne s'étale plus (l'ajustement reste possible et garde le passé figé). Non fait en L8 : écrans (F19, F20), `resteAFaire` dans le snapshot final (F15).
