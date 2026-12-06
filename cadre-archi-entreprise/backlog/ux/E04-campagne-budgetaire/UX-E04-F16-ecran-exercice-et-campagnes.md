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

1. La saisie de la **cadence** dans les paramètres n'est pas dans la maquette figée. Une colonne de plus dans un tableau existant suffit-elle, ou faut-il la maquetter (règle « maquette validée avant tout écran ») ?
2. **Écart dans la maquette** : la frise et le tableau « Par portefeuille » affichent la base au prorata fixe (`enveloppe × mois ÷ 12`), alors que le tableau des campagnes et le bandeau appliquent RV29 (`(enveloppe − passé) × mois ÷ mois restants`). Les deux coïncident au T1 et divergent ensuite. Proposition : RV29 partout (RG-PER-06).
3. Le graphe de la maquette arrête le retenu à fin mars (valeur fixe) : dans l'application, fin du dernier trimestre traité de l'exercice (le plus avancé des portefeuilles ?) À préciser.
