# UX-E04-F11 · Objet campagne et cadence des portefeuilles

**Epic** : UX-E04 · Campagne budgétaire, campagnes de période (revue du 6 décembre 2026)  
**Périmètre** : extension Budget ; domaine, application, API, fichiers (aucun écran : F16)  
**Sources** : prérequis C1, C2 ; RV1, RV3, RV7, RV22, RV25 ; maquette figée `docs/maquettes/campagne-budgetaire/parcours/` (`donnees.js` : `CAMPAGNES`, `PORTEFEUILLES`, `etatCampagne` ; `budget.html` : dialogue « Ouvrir une campagne »)  
**Dépend de** : F01 (exercice), F10 (passage d'exercice)  
**LLD** : exigé, `docs/lld/UX-E04-F11.md` (schéma de l'exercice, ID, commande)  
**État** : réalisée, lot L7, en attente d'audit (décisions et écarts : `docs/lld/UX-E04-F11.md`)  

## Contexte

Aujourd'hui, une campagne n'existe pas : c'est une vue de l'exercice (`EXE-2027`). La revue du 6 décembre a montré qu'ouvrir « T1 2027 » comme un second exercice est impossible et faux (RV3). Décision : un exercice porte **une campagne annuelle** (projection, tous portefeuilles) et des **campagnes de période** (trimestre ou semestre), chacune sur les portefeuilles de sa cadence ; elles coexistent (RV7). La campagne devient un objet, avec un état, une période et ses portefeuilles. La cadence de chaque portefeuille se fixe dans les paramètres de l'exercice.

## Story

En tant qu'architecte, je veux ouvrir une campagne annuelle pour projeter et des campagnes de trimestre ou de semestre pour traiter chaque portefeuille à sa cadence, pour arbitrer au rythme réel des portefeuilles sans créer de faux exercices.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-CPG-01 | Une campagne appartient à **un** exercice. Nature : `annuelle` ou `periode`. | C1, RV3, RV7 |
| RG-CPG-02 | Période exprimée en **trimestres de l'exercice** (`debutMois` de F01 respecté) : début (rang 1 à 4) et durée (1 trimestre, 2 trimestres, 4 trimestres). Un semestre commence au 1er ou au 3e trimestre de l'exercice (S1, S2) ; un trimestre à l'un des quatre (T1 à T4) ; l'annuelle couvre les quatre. Mois de la campagne = durée × 3. | C1, `budget.html` (`PERIODES`) |
| RG-CPG-03 | Portefeuilles : l'annuelle couvre **tous** les portefeuilles de l'exercice (rien de stocké) ; une campagne de période porte une liste **non vide** de codes de portefeuilles de l'exercice. À l'ouverture, ceux dont la cadence correspond au type sont proposés cochés ; on peut en cocher d'autres (un portefeuille d'une autre cadence peut être ajouté). | C1, RV7, dialogue `budget.html` |
| RG-CPG-04 | **Une seule** campagne annuelle par exercice. Refus `annuelle_existante`. | `budget.html` (note du dialogue) |
| RG-CPG-05 | Un portefeuille n'a **qu'une campagne de période à la fois** : deux campagnes de période non prévues (en cours ou clôturées) ne peuvent pas partager un portefeuille sur un même trimestre. Refus `chevauchement_campagne`, qui nomme la campagne en conflit. | `budget.html` (`conflit`) |
| RG-CPG-06 | États : `prevue` → `en_cours` (ouvrir) → `cloturee` (clôturer, F15). Une campagne prévue n'a ni retenu ni bilan (« à venir »). | C1, `etatCampagne` |
| RG-CPG-07 | L'ordre d'ouverture n'est pas imposé : on peut ouvrir T2 avant d'avoir clôturé T1, tant que RG-CPG-05 est respectée. | maquette (aucun contrôle d'ordre) ; à confirmer, voir Q3 |
| RG-CPG-08 | **Cadence** d'un portefeuille : `trimestre` ou `semestre`, saisie dans les paramètres de l'exercice. Elle sert à proposer les portefeuilles à l'ouverture (RG-CPG-03) et à calculer les campagnes prévues (RG-CPG-09) ; elle n'interdit rien. | C2, RV7 |
| RG-CPG-09 | Campagnes **prévues** : celles que la cadence des portefeuilles appelle sur l'exercice et qui ne sont pas encore ouvertes (frise et tableau de la page Exercice). Proposition : calculées, non stockées ; une campagne n'est écrite qu'à son ouverture. | `CAMPAGNES` de la maquette ; voir Q1 |
| RG-CPG-10 | Une campagne porte, une fois clôturée (F15) : son snapshot final, sa décision d'arbitrage, sa séance et son **bilan figé**. Rien de cela n'est saisi à l'ouverture. | C1, RV27 (1b) |
| RG-CPG-11 | Ouvrir une campagne : exercice `ouvert`, en mode édition (F03), tracé dans l'historique de l'exercice (note d'écriture `ouvrirCampagne`). Exercice `clos` : refus `etat_incompatible`. | F03, F10 |
| RG-CPG-12 | Le nom (« Campagne T1 2027 », « Campagne annuelle 2027 ») et le code court (T1, S1, Annuelle) se composent à l'écran à partir de la nature et de la période, dans les fichiers de langue ; ils ne sont jamais stockés. | `typage.md` (pas de libellé dans le domaine) |

## Critères d'acceptation

- [ ] Schéma zod `Campagne` (nature, début, durée, portefeuilles, état, et les champs posés par la clôture) et liste `campagnes` dans l'exercice, **omise du fichier tant qu'elle est vide**
- [ ] `cadence` dans `ParametresPortefeuilleExercice`, omise tant qu'elle est nulle
- [ ] Commande `ouvrirCampagne` (nature, début, durée, portefeuilles) avec les refus de RG-CPG-04, 05, 11 ; architecte et décideur (comme `retenirInitiative`)
- [ ] Fonction pure `campagnesPrevues(exercice)` (RG-CPG-09) et `etatCampagne` ; requête `listerCampagnes(exercice)` : nature, période, portefeuilles, état (les montants viennent de F13)
- [ ] Un exercice existant sans `campagnes` se lit sans erreur (voir Q2)
- [ ] Extension Budget inactive : aucune trace ; aucun libellé dans le domaine

## Critères Étant donné / Quand / Alors

Données fictives de la maquette : Digital et Data trimestriels, Finance semestriel ; exercice 2027, début en janvier.

- Étant donné ces cadences, alors les campagnes prévues sont : Annuelle ; T1, T2, T3, T4 sur Digital et Data ; S1, S2 sur Finance.
- Étant donné T1 (Digital, Data) en cours, quand j'ouvre un trimestre T1 cochant Data, alors refus `chevauchement_campagne` (T1 nommée).
- Étant donné S1 (Finance) en cours, quand j'ouvre T2 avec Digital, Data **et** Finance cochés, alors refus (Finance déjà sur S1, qui couvre T2).
- Étant donné une annuelle ouverte, quand j'en ouvre une seconde, alors refus `annuelle_existante`.
- Étant donné T1 en cours et non clôturée, quand j'ouvre T2 (Digital, Data), alors T2 passe en cours (RG-CPG-07).

## Impacts modèle et stockage

- `objets/exercice.ts` : `campagnes: z.array(Campagne).max(…).default([])` ; `ParametresPortefeuilleExercice.cadence: z.enum(['trimestre', 'semestre']).nullable().default(null)`. YAML : `campagnes`, `cadence`, champs en `snake_case` (`duree_trimestres`, `snapshot_final`), omis tant que vides.
- **Proposition (à trancher au LLD)** : la campagne est un **sous-objet de l'exercice** (fichier `EXE-AAAA.md`), pas un nouveau type d'objet : pas de dossier, pas d'index, historique de l'exercice. Un ID typé est nécessaire pour la rattacher (F12, F15) : par exemple `CampagneId` de la forme `EXE-2027-T1`, `EXE-2027-S1`, `EXE-2027-A` (voir Q4).
- **Aucune migration** : champs facultatifs à défaut nul ou vide ; `ETAPES_MIGRATION` inchangé.
- Conventions à mettre à jour (non modifiées ici) : `typage.md` (schéma `exercice`, nouvel ID `CampagneId` dans la liste des ID typés, énumérations `nature`, `etat`, `cadence`) ; `stockage.md` (clés `campagnes` et `cadence` de l'exercice, omises tant que vides ; note d'écriture `ouvrirCampagne`).

## Écrans

Aucun dans cette feature. Le dialogue « Ouvrir une campagne » et la frise sont dans F16 ; la saisie de la cadence dans les paramètres aussi (F16).

## Tests

- Domaine (Vitest) : validation du schéma (semestre qui commence au 2e trimestre refusé, portefeuille inconnu refusé, liste vide refusée en période) ; `campagnesPrevues` sur les cadences de l'exemple ; chevauchement (trimestre dans semestre, semestre sur deux trimestres déjà pris) ; exercice avec `debutMois: 4` (T1 = avril-juin).
- Application (adaptateurs en mémoire) : `ouvrirCampagne` écrit l'exercice avec historique et note d'écriture ; refus sur exercice clos, hors mode édition, annuelle en double ; relecture d'un exercice sans `campagnes`.
- Fichiers : aller-retour YAML, clés omises tant que vides, ordre de clés stable.

## Questions ouvertes

1. ~~**Campagnes prévues**~~ **Tranché (porteur, 6 décembre 2026)** : **ouvertes à la main**, ni calculées ni créées d'avance. Seules les campagnes ouvertes ou clôturées existent ; la frise montre les autres périodes comme des cases « à ouvrir » (libellé corrigé dans la maquette), sans objet stocké. RG-CPG-09 est à réécrire en ce sens.
2. ~~**Exercice existant sans campagne**~~ **Tranché (porteur, 6 décembre 2026)** : on **ouvre à la main la campagne annuelle** (rien d'implicite ; le bandeau y invite). **Les campagnes de période sont facultatives** : un exercice peut se mener avec la seule annuelle ; la clôture de l'annuelle n'attend alors aucune campagne de période.
3. ~~**Ordre et retour arrière**~~ **Tranché (porteur, 6 décembre 2026)** : **libre**. Ouvrir une période sans avoir clôturé la précédente est permis ; annuler l'ouverture d'une campagne est permis tant qu'aucune initiative n'y est retenue ; rouvrir une campagne clôturée est permis avec un motif (facultatif mais fortement conseillé) : le bilan figé est remplacé à la nouvelle clôture, l'ancien reste dans l'historique.
4. ~~**Identifiant**~~ **Tranché (porteur, 6 décembre 2026)** : **une seule campagne par période** et par exercice (`EXE-2027-T2` suffit). Un portefeuille s'ajoute à une campagne déjà ouverte quand il est prêt ; base et bilan restent ventilés par portefeuille ; la clôture vaut pour tous les portefeuilles de la campagne.
5. ~~**Cadence non saisie**~~ **Tranché (porteur, 6 décembre 2026)** : **aucune cadence n'est obligatoire, pas de défaut** : un portefeuille peut se gérer à l'année seulement (« on reste libre »). Sans cadence, il n'a pas de case « à ouvrir » sur la frise et n'est pas pré-coché ; il reste cochable à la main dans toute campagne de période. La cadence n'est qu'un repère (frise, pré-cochage).
6. ~~**Changer de cadence**~~ **Tranché par conséquence de Q5 (6 décembre 2026)** : libre à tout moment ; la cadence n'étant qu'un repère, la changer ne touche que les cases « à ouvrir » de la frise, jamais une campagne ouverte ou clôturée.

> **Révision (porteur, 6 décembre 2026, F16 Q1)** : la cadence est **retirée**. Les portefeuilles se cochent à chaque ouverture ; le dialogue pré-coche ceux de la dernière campagne de période de même durée. Retrait du champ et des fonctions qui en dépendent au début de L9.
