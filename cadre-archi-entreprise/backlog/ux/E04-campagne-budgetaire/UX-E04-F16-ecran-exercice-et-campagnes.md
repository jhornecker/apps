# UX-E04-F16 · Écran « Exercice et campagnes »

**Epic** : UX-E04 · Campagne budgétaire, campagnes de période (revue du 6 décembre 2026)  
**Périmètre** : extension Budget ; front (et l'API des requêtes de F11, F13) ; saisie de la cadence dans les paramètres  
**Sources** : RV1, RV3, RV7, RV20, RV22 ; maquette figée `docs/maquettes/campagne-budgetaire/parcours/budget.html`  
**Dépend de** : F11, F13, F15 (états et lien « Voir la clôture »)  
**LLD** : non ; la maquette figée et les schémas de sortie de F11 et F13 en tiennent lieu (workflow : écran)

## Contexte

La page `budget` (F01) montre aujourd'hui l'exercice et ses paramètres. Elle devient la page d'entrée des campagnes : l'exercice, la frise des campagnes (annuelle et une ligne par portefeuille à sa cadence), le tableau des campagnes avec leurs gestes, l'atterrissage et la lecture par portefeuille, et le dialogue « Ouvrir une campagne ».

## Story

En tant qu'architecte, je veux voir d'un coup d'œil les campagnes de l'exercice, leur état, leur base, leur retenu et l'atterrissage de l'année, et ouvrir la campagne suivante, pour piloter l'exercice au rythme de chaque portefeuille.

## Règles d'affichage

| RG | Règle | Source |
| --- | --- | --- |
| RG-VEX-01 | **Cartouche** : enveloppe globale, charges fixes (structure, run), reliquats engagés, **disponible** (et son montant par mois), **atterrissage projeté** (écart et %, en couleur d'alerte au-delà du disponible). | `budget.html` (`#cadre`) |
| RG-VEX-02 | **Frise** sur les mois de l'exercice : une ligne « Annuelle · projection » (bloc pleine largeur : état, projeté sur disponible), puis une ligne par portefeuille (nom, cadence) avec ses campagnes de période placées sur leurs mois, en trois styles : en cours, clôturée, prévue (hachurée). Un bloc en cours mène à sa grille. | RV7, `#frise` |
| RG-VEX-03 | **Tableau des campagnes** : campagne (l'annuelle en tête, « projection »), portée, période, état, base, retenu (« retenu + projeté » pour l'annuelle ; « à venir » si prévue), écart (pour l'annuelle : « reste » à affecter), gestes : en cours → **Arbitrer** (« Projeter » pour l'annuelle) et **Clôturer** (annuelle : infobulle « se clôture en fin d'exercice ») ; clôturée → **Voir la clôture** ; prévue → **Ouvrir**. Base d'une période qui ne commence pas au premier trimestre : mention « enveloppe − passé, au prorata ». | RV22, RV29, `#campagnes` |
| RG-VEX-04 | **Atterrissage de l'exercice** : graphe cumulé (disponible, bases cumulées, retenu jusqu'à la fin des trimestres traités, projection à périmètre constant jusqu'à la fin de l'exercice) et détail du calcul (consommé sur les trimestres traités, + trimestres non traités, + réserve, = atterrissage, − disponible, = écart ; projection de l'annuelle en dessous). | RV1, RV28, `#graphe`, `#calc-att` |
| RG-VEX-05 | **Par portefeuille** : portefeuille, cadence, campagne en cours, enveloppe, base, retenu (et écart à la base), projeté (annuelle), atterrissage (et écart) ; ligne « Réserve non affectée » ; ligne de total « Exercice ». | `#ptf` |
| RG-VEX-06 | **Ouvrir une campagne** (dialogue) : exercice ; type Annuelle, Semestre ou Trimestre ; période (T1 à T4, S1 et S2, ou l'année) ; portefeuilles cochés d'après la cadence, modifiables (annuelle : « tous les portefeuilles ») ; calcul de la base affiché ; message de conflit (une seule annuelle ; un portefeuille déjà pris sur la période) servi par le serveur. | RV7, F11, `#dlg` |
| RG-VEX-07 | **Cadence** : une colonne « Cadence » (trimestrielle, semestrielle) dans le tableau des portefeuilles de l'onglet Paramètres (F01), en mode édition. | C2 ; non maquetté (voir Q1) |
| RG-VEX-08 | Tous les tableaux sont **triables** (clic sur l'en-tête : croissant, décroissant, ordre d'origine) ; lignes de total et de réserve fixes. | RV20 |

## Critères d'acceptation

- [ ] Page fidèle à `budget.html` (structure, ordre des cartes, libellés), composants du socle (`Carte`, `Tableau`, `Dialogue`, `InterrupteurChoix`, `BarresEmpilees` ou graphe SVG du socle)
- [ ] Le front n'additionne rien : montants, états, gestes permis et messages de conflit viennent du serveur (F11, F13)
- [ ] Sélecteur d'exercice (2026, 2027) conservé
- [ ] Aucun texte en dur ; noms de campagne composés par les fichiers de langue
- [ ] Accessibilité : frise et graphe doublés d'un équivalent textuel ; dialogue au clavier
- [ ] Capture Playwright comparée à la maquette ; parcours « ouvrir T2 après la clôture de T1 »

## Tests

- Composants : frise (trois états), tableau des campagnes (gestes selon l'état), dialogue (bascule de type, cadence pré-cochée, conflit).
- Playwright : ouvrir une campagne, la retrouver dans la frise et le tableau, aller à sa grille.

## Questions ouvertes

1. ~~La saisie de la **cadence**~~ **Tranché (porteur, 6 décembre 2026)** : « à l'ouverture d'une campagne on coche les portefeuilles concernés, c'est modulable ». **Pas d'écran de saisie de la cadence** : le choix des portefeuilles se fait à chaque ouverture (dialogue « Ouvrir une campagne » de la maquette, cases à cocher). **Le champ `cadence` livré en L7 est retiré** (porteur, 6 décembre 2026, question suivante, réponse A) : au début de L9, on le retire du modèle (`ParametresPortefeuilleExercice.cadence`), du domaine (`portefeuillesProposes`, `periodesAOuvrir` qui en dépendent) et des conventions ; aucune migration (champ omis tant que vide). Le dialogue d'ouverture pré-coche les portefeuilles de la **dernière campagne de période de même durée** (ouverte ou clôturée), on coche ou décoche librement ; les périodes « à ouvrir » se déduisent des campagnes déjà ouvertes, plus de la cadence. Maquette corrigée.
2. ~~**Écart dans la maquette**~~ **Corrigé (6 décembre 2026)** : la frise et le tableau « Par portefeuille » lisent la base de la campagne (`baseAffichee` : RV29, figée si clôturée), comme le bandeau ; RG-PER-06 partout. Repère trimestriel : F13 Q3.
3. ~~Fin du retenu sur le graphe~~ **Tranché (porteur, 6 décembre 2026)** : le trait plein du retenu cumulé va jusqu'à la **fin du trimestre traité le plus avancé** de l'exercice, tous portefeuilles confondus ; au-delà, l'atterrissage projeté (pointillé), où un portefeuille en retard compte à sa base réévaluée (F13 Q1).

## Réalisation (lot L9, 6 décembre 2026, corrigée après audit)

Onglet **« Exercice et campagnes »** de la page Budget, premier et ouvert par défaut (`components/budget/exercice/`). `ExerciceCampagnes` lit `GET /budget/exercices/:id/syntheses-campagnes` (`listerSynthesesCampagnes`, enrichie en L9 de `aOuvrir` avec la base de chaque portefeuille, `portefeuilles` (`lecturePortefeuilles`, avec la `periode` de la campagne en cours), `dernierTraite`, `ordre` (lignes du tableau, `ordreCampagnes`) et, dans l'atterrissage, `ecartPart`) ; le cartouche lit `chargesFixes` et `disponibleParMois` dans les compléments de l'exercice. Dialogue d'ouverture : `GET .../apercu-ouverture` (`previsualiserOuvertureCampagne`) puis `ouvrirCampagne`. Le front n'additionne, ne divise ni n'ordonne rien : il formate et place (frise en classes, graphe SVG sans style en ligne) ; seul le tri au clic des tableaux (RG-VEX-08) reste chez lui (« Par portefeuille » en `triExterne` pour garder la réserve et la ligne « Exercice » en bas). Une seule carte « Campagnes de l'exercice » : frise puis tableau, bouton « + Ouvrir une campagne ». Accessibilité : équivalent textuel de la frise (base par portefeuille), graphe décrit (`aria-describedby`) par le détail du calcul, qui nomme le dernier trimestre traité. Sans cadence (Q1) : RG-VEX-07 et les colonnes « cadence » de RG-VEX-02 et 05 sont sans objet.

Écarts à la maquette et aux règles :

- **Clôturer** et **Voir la clôture** sont affichés désactivés, avec une infobulle (« l'écran de clôture arrive avec le lot L11 » ; pour l'annuelle, « se clôture en fin d'exercice ») : la page Clôturer est F19.
- L'écran est un **onglet** de la page Budget, à côté de Paramètres, Snapshots et Historique (la maquette en fait la page ; accepté à l'audit) ; le bouton « + Ouvrir une campagne » est dans la carte « Campagnes de l'exercice », pas dans l'en-tête de page.
- La **reprise des engagés** proposée par `ouvrirCampagne` (`repriseProposee`) n'est pas affichée après l'ouverture (geste de la grille, F17).
- Les blocs « en cours » de la frise mènent à la grille à la souris ; au clavier, ce sont les gestes du tableau des campagnes.
- Pas de parcours Playwright (« ouvrir T2 après la clôture de T1 ») : tests de composants Vitest seulement (`tests/socle/exercice-campagnes.test.ts`).
