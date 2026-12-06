# UX-E04-F13 · Calculs de période : passé, base, retenu, atterrissage, arrondi des ETP

**Epic** : UX-E04 · Campagne budgétaire, campagnes de période (revue du 6 décembre 2026)  
**Périmètre** : extension Budget (ETP : extension Capacité) ; domaine, application (requêtes), API ; aucun écran  
**Sources** : prérequis C4, C5, C10 ; RV1 (et son ajout « pilotage de l'atterrissage »), RV24, RV27 (1a), RV28, RV29 ; maquette `donnees.js` (`planT`, `consoTrimestre`, `buildPeriode`, `passeAvant`, `basePtf`, `baseCampagne`, `retenuCampagne`, `traite`, `atterrissagePtf`, `atterrissage`), `roadmap.html` (`sup`, `etpH`, `totR`), `index.html` (exemple chiffré)  
**Dépend de** : F11, F12 ; F01 (disponible, réserve), F02 (phasage)  
**LLD** : exigé, `docs/lld/UX-E04-F13.md` (fonctions pures, schémas de sortie)

## Contexte

Une campagne de période compare une **base** (indicative) au **build qui tombe dans sa période**, la même mesure que la Roadmap (RV27, 1a). L'exercice se pilote par son **atterrissage à périmètre constant** : si la campagne prend 3 au lieu de 2,5, on projette déjà +0,5 sur l'exercice (RV1). Après une campagne, la base suivante se recalcule sur ce qui reste (RV29). Tant que le réalisé n'existe pas (UX-E07, prérequis T1), le passé se prend sur le plan (C5). Toutes ces règles sont des fonctions pures du domaine, partagées par toutes les pages.

**Vérification de C4** : le phasage existant (RG-BUD-08, `budget-montants.ts`) est linéaire, `total ÷ durée` par trimestre ; avec un étalement, chaque trimestre nominal de l'exercice reçoit `build ÷ n`. C'est bien **à parts égales**, comme la maquette (`planT` : build de l'exercice ÷ trimestres de l'exercice où l'initiative court). Seule nuance : le reste d'arrondi à l'euro va au dernier trimestre posé (RG-AJU-07).

## Story

En tant qu'architecte, je veux voir pour chaque campagne sa base, ce qui est retenu sur sa période et l'atterrissage de l'exercice, calculés partout de la même façon, pour savoir tout de suite si l'exercice dépasse.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-PER-01 | **Consommation d'un trimestre** par une initiative = son phasage (RG-BUD-08, parts égales) ; après une revue du reste à faire, celui de F14 (RG-RAF-05). | C4, `consoTrimestre` |
| RG-PER-02 | **Passé = plan** : tant que le réalisé n'existe pas (UX-E07, T1), ce qui est consommé sur un trimestre écoulé est ce que le plan y met. | C5 |
| RG-PER-03 | **Retenu d'une campagne de période** = Σ, sur ses portefeuilles et ses trimestres, de la consommation des initiatives **retenues** (dans cette campagne ou une autre : RG-RET-05), hors projetées. Campagne prévue : rien (« à venir »). Campagne clôturée : son **bilan figé** (F15). | C10, RV27 (1a, 1b), `retenuCampagne` |
| RG-PER-04 | **Retenu de l'annuelle** = build de l'exercice des retenues **et** des projetées (« retenu + projeté ») ; **reste à affecter** = disponible − ce montant. | `retenuCampagne` (annuelle), `bandeauCampagne` |
| RG-PER-05 | **Passé d'un portefeuille avant une campagne `c`** = Σ, sur les campagnes de période de ce portefeuille **terminées avant le début de `c`**, de leur bilan figé si elles sont clôturées, sinon de leur consommation courante (RG-PER-03, par portefeuille). | RV29, `passeAvant` |
| RG-PER-06 | **Base d'une campagne de période** = Σ sur ses portefeuilles de `(enveloppe − passé) × mois de la campagne ÷ mois restants de l'exercice à son début`. Au premier trimestre : `enveloppe × mois ÷ 12`. **Base de l'annuelle** = disponible de l'exercice (F01). Toujours calculée, jamais saisie ; indicative : on peut la dépasser, rien n'est bloqué. | C10, RV1, RV29, `basePtf`, `baseCampagne` |
| RG-PER-07 | **Écart à la base** = retenu − base ; positif : dépassement « autorisé », signalé. | `bandeauCampagne` |
| RG-PER-08 | **Trimestre traité** pour un portefeuille : couvert par une de ses campagnes de période en cours ou clôturée. | `traite` |
| RG-PER-09 | **Atterrissage d'un portefeuille** = Σ sur les quatre trimestres de l'exercice : trimestre traité → consommation de ses retenues ; trimestre non traité → `max(enveloppe ÷ 4, consommation de ses retenues)` (la base **au prorata fixe** de l'année, ou le déjà engagé si c'est plus). | C10, RV1 (ajout), RV28 (option A), `atterrissagePtf` |
| RG-PER-10 | **Atterrissage de l'exercice** = Σ atterrissages des portefeuilles + **réserve non affectée** (qui compte pour son montant tant qu'on n'y puise pas) ; **écart projeté** = atterrissage − disponible. Cadre **indique** le dépassement, par portefeuille et au total ; il ne propose ni ne décide (rattraper, reporter, demander une augmentation, réarbitrer : au comité). | C10, RV28, `atterrissage`, `budget.html` |
| RG-PER-11 | **Projection de l'annuelle** = retenu + projeté (RG-PER-04), affichée à côté de l'atterrissage, sans s'y substituer. | `atterrissage().projection` |
| RG-PER-12 | **Arrondi des ETP** : la valeur calculée (ramenée à deux décimales pour éviter le bruit de virgule flottante) est arrondie à la **demi-unité supérieure** (0,35 → 0,5 ; 4,67 → 5 ; 2 → 2), **par portefeuille et par trimestre** ; le total d'un trimestre est la **somme des portefeuilles arrondis** ; la comparaison à la capacité se fait sur la valeur arrondie ; la valeur calculée reste servie (affichée en petit) ; les graphes restent en valeur calculée. Pools transverses : même arrondi, par pool et par trimestre. Remplace, pour la vue Capacitaire, l'arrondi au centième au plus fort reste (RG-PAR-06). | C10, RV24, `roadmap.html` |
| RG-PER-13 | Montants non arrondis dans le domaine ; euros arrondis à l'euro en sortie de requête seulement (convention existante). Indicateur sans base calculable (enveloppe globale non saisie) : `null`, jamais 0. | `typage.md` |

## Critères d'acceptation

- [ ] Fonctions pures pour RG-PER-01 à 12 dans un module du domaine (nom au LLD), testées sur l'exemple de la maquette
- [ ] Schémas zod de sortie (`sorties-budget.ts`) : synthèse d'une campagne (base, retenu, écart, par portefeuille), atterrissage (consommé, trimestres non traités, réserve, total, écart, par portefeuille), projection, ETP arrondis et calculés
- [ ] Requêtes d'application : synthèse de toutes les campagnes de l'exercice (page Exercice), synthèse d'une campagne (bandeau commun des étapes Arbitrer, Planifier, Clôturer)
- [ ] La vue Capacitaire (F09, L6) sert les ETP arrondis de RG-PER-12 ; les vues Budget et Capacitaire restent sur l'horizon de huit trimestres (RV23), l'atterrissage sur les quatre de l'exercice
- [ ] Aucun calcul dans le front

## Critères Étant donné / Quand / Alors

Exemple fictif de la maquette, en K€ (les tests en euros × 1 000) : enveloppe 24 000, structure 5 000, run 7 500, reliquats 1 500 → disponible 10 000 ; Digital 4 000 et Data 2 400 (trimestriels), Finance 2 400 (semestriel), réserve 1 200. Retenues : INI-001 (Digital, T1, 4 T, build 2 400), INI-012 (Digital, T1, 2 T, 900), INI-018 (Digital, T3, 2 T, 260), INI-006 (Data, T1, 2 T, 1 400), INI-015 (Data, T2, 2 T, 400), INI-009 (Finance, T1, 4 T, 1 600) ; projetées : INI-020 (450), INI-022 (300), INI-024 (210). T1 et S1 en cours.

- Base T1 = (4 000 + 2 400) × 3 ÷ 12 = **1 600** ; retenu T1 = 600 + 450 + 700 = **1 750** ; écart **+150**.
- Base S1 = 2 400 × 6 ÷ 12 = **1 200** ; retenu S1 = 400 × 2 = **800** ; écart **−400**.
- Atterrissage : Digital 1 050 + 1 050 + 1 000 + 1 000 = 4 100 ; Data 700 + 900 + 600 + 600 = 2 800 ; Finance 400 + 400 + 600 + 600 = 2 000 ; + réserve 1 200 = **10 100**, écart **+100**.
- Annuelle : retenu 6 960 + projeté 960 = **7 920** ; reste à affecter **2 080**.
- T1 clôturée avec un bilan de 1 750 (Digital 1 050, Data 700) : base T2 = (4 000 − 1 050 + 2 400 − 700) × 3 ÷ 9 = **1 550** ; retenu T2 (plan) = 1 050 + 900 = 1 950, écart **+400**.
- S1 clôturée avec un bilan de 800 : base S2 = (2 400 − 800) × 6 ÷ 6 = **1 600**.
- ETP d'un trimestre : Digital 4,67 → **5**, Data 0,35 → **0,5**, Finance 2 → **2** ; total **7,5** (valeur calculée 7,02) ; Digital à 17,5 contre une capacité de 16 : au-dessus.

## Impacts modèle et stockage

- Aucun champ stocké : tout est calculé (le bilan figé vient de F15, le reste à faire de F14).
- Sorties nouvelles dans `sorties-budget.ts` ; le bandeau de toute campagne, annuelle comprise, lit la nouvelle synthèse ; `syntheseCampagne` (F08, RG-CAD-02) n'alimente plus le bandeau (Q2).
- Conventions à mettre à jour : `typage.md` (§ Roadmap de campagne : nouvelles sorties, arrondi des ETP) ; `front-nuxt.md` (vue Capacitaire : arrondi servi par le domaine).

## Écrans

Aucun ; servis à F16 à F19.

## Tests

- Domaine : chaque exemple ci-dessus ; trimestre non traité où l'engagé dépasse la base (Data T2 : 900 > 600) ; portefeuille sans campagne ouverte (tous ses trimestres non traités) ; exercice à `debutMois: 4` ; enveloppe globale non saisie (`null`) ; arrondi ETP aux bornes (0, 0,5 exactement, 0,51, 4,999 999 par bruit flottant).
- Non-régression : vues Budget et Capacitaire de F09 et L6 (le seul changement attendu est l'arrondi des ETP).

## Questions ouvertes

1. ~~**Deux bases différentes**~~ **Tranché (porteur, 6 décembre 2026 ; remplace RV28)** : « on a introduit la notion de RAF, il faut réévaluer, et c'est la nouvelle base de travail ». **Une seule base** : pour un trimestre non traité, l'atterrissage prend la base de travail réévaluée, (enveloppe − consommé des trimestres traités) ÷ trimestres restants, ou le déjà engagé (RAF compris) si c'est plus. Conséquence : une sous-consommation passée se redistribue sur la suite ; un dépassement se voit quand l'engagé dépasse la base réévaluée. Maquette corrigée (exemple : atterrissage 10 400, +400).
2. ~~**Bandeau actuel (F08)**~~ **Tranché (porteur, 6 décembre 2026)** : le bandeau de campagne (base, retenu, écart, atterrissage) **remplace** celui de F08 partout, annuelle comprise ; dans l'annuelle, base = disponible, l'écart de F08 reste donc lisible. Un seul composant, un seul calcul d'écart.
3. ~~**Repère des vues Budget**~~ **Tranché (porteur, 6 décembre 2026 ; remplace RG-ROA-06)** : le repère d'un trimestre est **la même base que l'atterrissage** (Q1) : trimestre couvert par une campagne de période, la base de cette campagne (figée si clôturée) au prorata de ses trimestres ; trimestre non traité, la base réévaluée. On y ajoute les **reliquats qui tombent dans le trimestre**, que les barres gardent en hachuré. Un repère par trimestre, plus de quart fixe. Maquette corrigée (`baseTrimestre`, vue Budget de la Roadmap).
4. ~~**Portefeuille sans enveloppe**~~ **Tranché (porteur, 6 décembre 2026)** : pas d'enveloppe, **pas de base** : la base de sa campagne et son repère trimestriel valent `null` (affichés « — »), jamais 0. Son atterrissage est ce qu'il engage ; dans l'atterrissage de l'exercice, cet engagé est pris **d'abord sur la réserve non affectée**, et ne crée de dépassement qu'au-delà. Aucun partage de la réserve entre portefeuilles sans enveloppe. La maquette n'a pas de tel portefeuille (cas couvert par les tests du domaine).
5. ~~**Retenu sur une période antérieure**~~ **Tranché (porteur, 6 décembre 2026)** : une initiative retenue dans T2 avec un démarrage en T1 **ne change pas le bilan figé de T1** (RV27) ; sa consommation de T1 compte dans le **passé** de T1 pour l'atterrissage et pour la base réévaluée des trimestres suivants, et le bilan de T2 la montre parmi les retenues de la campagne.
6. ~~**Périmètre des vues Roadmap**~~ **Tranché (porteur, 6 décembre 2026)** : les vues Budget et Capacitaire comptent les **retenues en plein** ; dans la **campagne annuelle seulement**, les **projetées** s'ajoutent en **segment clair** au-dessus (légende, infobulle et panneau les séparent : retenu, + projeté, projection ; écart à la base sur la projection). Une projetée sans démarrage se compte à son trimestre souhaité, comme dans la vue Simplifiée. En Capacitaire, une surcharge due aux seules projetées est signalée à part. Dans une campagne de période : les retenues seules. Maquette corrigée.

7. ~~**Run nouveau**~~ **Tranché (porteur, 6 décembre 2026)** : « on inscrit du run sur cette initiative pour l'année en cours ; elle sera dans le run global ; elle doit donc le déclarer mais il est porté par le projet ; il y a donc une enveloppe de run dans le budget projet, évidemment consolidée sur le run de l'année ». La consommation d'une retenue = **build + run nouveau de l'année** (déclaré sur l'initiative, porté par le budget projet) dans le passé, la base réévaluée, l'atterrissage et le bilan (RG-BUD-20). À l'affichage, ce run est aussi **consolidé** dans le run de l'année (run existant + run nouveau), sans double compte dans le disponible (qui ne retire que le run existant). L'année suivante, il bascule dans le run global (F10, passage d'exercice).

## Réalisation (lot L8, 6 décembre 2026)

Domaine `budget-periode.ts`, requêtes `listerSynthesesCampagnes` et `lireSyntheseCampagne`, repères et ETP arrondis dans les vues Roadmap ; décisions de réalisation dans `docs/lld/UX-E04-F13.md` (V13-1 à V13-14). À retenir : les reliquats engagés ne comptent pas (déjà retirés du disponible) ; une initiative close ou abandonnée compte au passé, jamais à l'avenir ; le passé avant une campagne se lit trimestre par trimestre (bilan figé, sinon consommé, période ouverte ou non) ; le bilan figé n'existe qu'avec la clôture (F15) : d'ici là, une campagne clôturée se lit sur sa consommation courante ; la consommation d'une retenue est build + run nouveau de l'exercice (Q7, V13-14 révisé) et l'annuelle consolide le run de l'année (existant + nouveau) ; dans l'annuelle, chaque portefeuille a pour base son enveloppe. Non fait en L8 : le bandeau F08 n'est pas rebranché (F17), Q6 relève des requêtes Roadmap par campagne (F18), l'infobulle Capacitaire reste au centième (F18).
