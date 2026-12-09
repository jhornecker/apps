# UX-E10-F06 · Note d'architecture à trois niveaux

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : cœur ; domaine, application, API, fichiers (écrans : F08 pour la notation, F11 pour l'évaluation)  
**Sources** : décisions N2 (critère « évaluation de l'architecture »), N3, N3 bis, N3 ter ; maquette validée le 6 décembre 2026, `04_evaluation.html` (« Note d'architecture »), `06_saisie_criteres.html` (« Évaluation de l'architecture », `archNote`)  
**Dépend de** : F01 ; F07 pour le niveau « règle par règle »  
**LLD** : exigé, `docs/lld/UX-E10-F06.md`

## Contexte

Le quatrième critère de la santé technique est une note d'architecture de 1 à 5. N3 ter : trois façons de l'obtenir, **toutes facultatives** : une note globale de l'architecte, une évaluation **par principe ou par famille** de règles (sans descendre sur chaque règle), ou une évaluation **règle par règle** (N3 bis, jamais obligatoire). L'assistant peut proposer une note à partir de tout ce qui existe (F12, F13) ; l'architecte retient. Le référentiel de règles existe (`regle` : famille, niveau `principe | urbanisme | standard_technique`, force, vérification) ; aucune évaluation d'application n'existe aujourd'hui (seul le lien `initiative evaluee_sur regle` évalue une **initiative**).

## Story

En tant qu'architecte, je veux noter l'architecture d'une application d'un seul chiffre, ou famille par famille, ou règle par règle si je le souhaite, pour alimenter la santé technique sans être obligé d'évaluer des centaines de règles.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-NAR-01 | **Niveau 1, note de l'architecte** : 1 (hors cadre), 2 (écarts lourds), 3 (écarts connus), 4 (écarts mineurs), 5 (conforme) ; commentaire facultatif, « fortement conseillé ». | N3, maquette 04, 06 |
| RG-NAR-02 | **Niveau 2, par principe ou famille** : un avis par famille de règles applicable (familles du référentiel) ou par règle de niveau `principe` : `conforme` (5), `ecarts_mineurs` (3), `ecart_majeur` (1) ; vide = non évalué. Note = moyenne arrondie (règle d'arrondi de F01) des avis renseignés. | N3 ter, maquette 04 (« Barème ») |
| RG-NAR-03 | **Niveau 3, règle par règle** : vient de la dernière évaluation d'architecture validée (F07) : conforme = 5, NC (écart) = 1, indéterminée et non applicable ne comptent pas. Note = moyenne arrondie. | N3 bis, maquette 04, 06 (« 11 règles tranchées … → 4 ») |
| RG-NAR-04 | **La plus fine compte** : si plusieurs niveaux sont remplis, la note d'architecture est celle du niveau 3, sinon du niveau 2, sinon du niveau 1. Aucune moyenne entre niveaux. Les autres restent visibles. | maquette 04, 06 (« À valider ») |
| RG-NAR-05 | Les avis de niveau 2 sont portés par **l'application** et restent valables d'une évaluation à l'autre, sauf changement. | maquette 04 (« À valider ») |
| RG-NAR-06 | Dans la colonne « Règle par règle (si faite) » du niveau 2, chaque famille rappelle les comptes du niveau 3 (« 1 NC proposée, 1 conforme ») : calculés, jamais saisis. | maquette 04 |
| RG-NAR-07 | La note d'architecture alimente le critère « évaluation de l'architecture » de la santé (F01, barème 1 à 5 tel quel) ; elle ne change jamais la note retenue (F02). | N2, N1 |
| RG-NAR-08 | Une note proposée par l'assistant (F12) est un quatrième élément, **distinct** : elle ne compte qu'une fois retenue, et alors comme note de niveau 1 (provenance `assistant`). | N3, `ia.md` |
| RG-NAR-09 | Commandes : `noterArchitecture(application, note, commentaire)`, `evaluerFamilles(application, avis[])` ; tracées ; architecte. Une famille ou un principe inconnu est refusé (`famille_inconnue`, `regle_inconnue`). | — |

## Critères d'acceptation

- [ ] Schéma `NotationArchitecture` dans l'application : `noteArchitecte` (`{ note, commentaire, provenance, par, le }` ou nul) et `avisFamilles` (liste `{ cible: famille | REG-…, avis, par, le }`), **omis tant que vides**
- [ ] Fonction pure `noteArchitecture(notation, verdicts)` → `{ note, niveau, details }` ; F01 l'appelle
- [ ] Les familles proposées au niveau 2 sont celles du référentiel actif (`FamilleRegle`) et les règles de niveau `principe` actives
- [ ] Requête : les trois niveaux, leur note, le niveau qui compte, les comptes par famille du niveau 3

## Critères Étant donné / Quand / Alors

Données fictives de la maquette (APP-002).

- Étant donné seulement une note de l'architecte à 3, alors note d'architecture 3 (niveau 1).
- Étant donné une note de l'architecte à 3 et des avis Intégration `ecart_majeur`, Données `ecarts_mineurs`, Sécurité `conforme`, alors (1 + 3 + 5) / 3 = 3 → 3 (niveau 2).
- Étant donné une évaluation validée avec 8 conformes et 3 NC (5 indéterminées), alors 43 / 11 = 3,9 → 4 (niveau 3), quel que soit le niveau 2.
- Étant donné aucune note, alors critère vide, ignoré dans la santé proposée.

## Impacts modèle et stockage (existant → cible)

- `objets/application.ts` : `architecture` (`noteArchitecte`, `avisFamilles`) ; YAML `architecture`, omis tant que vide.
- **Écart avec la maquette** : la maquette montre les familles Intégration, API, Événements, Données, Sécurité, Code et build ; le référentiel a `donnees`, `integration`, `build`, `saas`, `code`, `securite` (liste fermée). « API » et « Événements » viennent de l'import de règles (écran 05, hors epic) : voir Q1.
- **Aucune migration**.
- Conventions à mettre à jour lors du dev : `typage.md` (schéma, énumération `conforme | ecarts_mineurs | ecart_majeur`), `stockage.md` (clé `architecture`).

## Maquette de référence

`04_evaluation.html`, bloc « Note d'architecture » (trois onglets, barème) ; `06_saisie_criteres.html`, bloc « Évaluation de l'architecture » de la santé.

## Tests

- Domaine : barème ; « la plus fine compte » sur toutes les combinaisons ; indéterminées ignorées ; arrondi.
- Application : commandes, refus, trace ; avis conservés entre deux évaluations.

## Questions ouvertes

1. ~~**Familles API et Événements**~~ **Tranché (porteur, 6 décembre 2026)** : rien d'ajouté dans cet epic ; on attend les familles paramétrables d'UX-E09. Le niveau 2 montre les familles existantes (les règles API restent dans « Intégration »). Les règles et familles seront propres à chaque client ou apportées par la mission de conseil.
2. ~~**Principe ou famille**~~ **Tranché au LLD (N6-2, au plus simple)** : les deux dans la même liste ; une cible est une famille ou une règle active de niveau `principe`.
3. ~~**« La plus fine compte »** avec peu de règles~~ **Tranché au LLD (N6-3)** : oui, même avec deux règles tranchées ; la sortie donne le nombre de règles comptées.
4. ~~**Une évaluation brouillon**~~ **Tranché au LLD (N6-4)** : non, seule la dernière évaluation validée compte.
