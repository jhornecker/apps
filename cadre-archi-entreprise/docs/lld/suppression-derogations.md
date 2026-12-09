# LLD — Suppression de la notion de dérogation (ADR + non-conformité)

**Branche** : `lot/suppression-derogations` (epic `epic/UX-E05-refonte-adherences`, tête 1978853) · **Date** : 9 décembre 2026 · **Décision du porteur** : « les dérogations sont des ADR en réalité, on supprime la notion de dérogation, ce sera ADR + non conf et on a déjà les objets ».

Pas d'ADR projet (décision du porteur du 3 décembre 2026) : la décision est notée ici, puis dans `docs/conventions/typage.md` et `docs/conventions/stockage.md` (étape E7). Le mot « ADR » désigne ici l'**objet métier** de l'application : une décision de type `adr`.

## 0. En bref

- Le mot « dérogation » recouvre aujourd'hui **deux mécanismes** différents (§ 1.2). Le premier (accepter un écart à une règle) est **déjà** fait d'un ADR et d'une NC : on le garde tel quel et on retire seulement le doublon `agit_sur { action: deroge }` et le vocabulaire. Le second (la décision de type `derogation` qui « classe » l'alerte d'une dépendance) disparaît.
- **Aucun type, aucun lien, aucun champ ajouté.** On **retire** : la valeur `derogation` de `TypeDecision`, le lien `deroge`, la valeur `deroge` de `agit_sur.action`, l'alerte `derogation_sans_effet`, la commande `proposerDerogationDependance`, le champ calculé `classeePar` des dépendances. On **renomme** : `accepterNcParDerogation` → `accepterNcParAdr`, l'option d'arbitrage `deroger` → `assumer`, la relation de jurisprudence `deroge` → `accepte_ecart` (devenue calculée), la raison d'ordre du jour `derogation_echue` → `ecart_a_revoir`, l'indicateur `revuesDerogationEchues` → `revuesEcartsEchues`, le jeton de couleur `derogation` → `nuance`. On **ajoute une règle** de cohérence : seul un ADR porte le lien `accepte` vers une NC.
- Une étape de migration `sans_derogation` (idempotente, à blanc possible) convertit les référentiels ; la lecture tolérante garde l'historique lisible.
- **Question au porteur tranchée** (§ 6, Q1) : option (a) retenue. L'écart de dépendance « assumé » ne se « classe » plus ; on l'arbitre (option « assumer l'écart ») puis on requalifie la dépendance en `souhaitable`.

## 1. Inventaire de l'existant

### 1.1 Chiffres

`grep -rli "derogation\|dérogation"` (hors `node_modules`, `.nuxt*`, `.output*`, `dist`, `.git`) : **277 fichiers**. En ajoutant les formes `deroge`, `déroge`, `deroger`, `déroger` : **303 fichiers**.

| Zone | Fichiers | Traitement |
| --- | ---: | --- |
| `docs/site-statique/` | 140 | **Ne pas toucher** (§ 1.4) |
| `packages/front` (36 sources, 10 tests) | 46 | modifié |
| `packages/application` | 34 | modifié |
| `packages/domaine` | 18 | modifié |
| `packages/api` | 7 | modifié |
| `packages/maquette` | 2 | modifié (scénario) et régénéré (`jeu.json`) |
| `packages/adaptateurs` | 1 (test de rendu) + 2 fichiers à créer/modifier sans le mot (`migration.ts`, `format.ts`) | modifié |
| `services/rendu-python` | 2 | modifié |
| `seeds/` | 4 | régénéré |
| `docs/` hors site statique | 32 | 6 vivants modifiés, le reste historique (§ 1.4) |
| `backlog/` | 16 | historique, non touché |
| `SYNTHESE.md` | 1 | modifié |

### 1.2 Ce que le mot recouvre

| # | Mécanisme | Où | Constat |
| --- | --- | --- | --- |
| A | **Écart accepté à une règle** : l'ADR `agit_sur` la règle avec `action: deroge`, porte le lien `accepte { dateRevue }` vers la NC, la NC passe `acceptee` par `accepterNcParDerogation` (décideur). Une date de revue échue fait revenir l'ADR en séance (« dérogation maintenue »). | domaine `liens.ts`, `coherence.ts`, `liens-gerables.ts`, `statuts-directs.ts` ; application `non-conformites.ts`, `decisions.ts` (`deciderAdr`), `commun.ts` (`estDecidable`), `seances.ts`, `flash.ts`, jurisprudence | **C'est déjà « ADR + NC »**. Le seul doublon est `agit_sur { action: deroge }` : la règle se déduit de la NC (`nc viole regle`). |
| B | **Décision de type `derogation`** sur une dépendance : lien `decision deroge initiative|lot { dependance }`, posé par `proposerDerogationDependance` ; acceptée, elle **classe** l'alerte de dépendance (`classeePar`, RG-DEP-04) ; alerte `derogation_sans_effet` si la dépendance a disparu. Cœur (pas d'extension). | domaine `objets/decision.ts`, `decisions.ts`, `liens.ts`, `couples.ts`, `graphe-dependances.ts` ; application `derogation-dependance.ts`, `requetes/dependances.ts`, `lire-lots.ts`, `validation.ts`, `matrice-adherences.ts`, `roadmap-vues.ts` ; API ; front dépendances, roadmap, validation | Le front **n'appelle jamais** `proposerDerogationDependance` (route API seule). Seeds : aucune décision de ce type ; maquette : une seule, créée par `scenario-instances.ts`. |
| C | **Option d'arbitrage `deroger`** (« Assumer l'écart par une dérogation »), calculée par `optionsArbitrage`, stockée dans `decision.arbitrage.options`. | domaine `arbitrage.ts`, `objets/decision.ts` ; rendu Python ; seed `DEC-012` | Simple code d'option, aucun effet à l'acceptation. |
| D | **Jeton de couleur** `derogation` (violet) : NC acceptée, mais aussi lot `en_cours`, TIME `tolerate`, capacité redondante, priorité `non_retenue`, application `a_decommissionner`, fonds décoratifs. | front `utils/statuts.ts`, `assets/themes/clair.css` et 17 composants/utils | Le nom est un reste du MVP ; la couleur ne change pas. |
| E | **Textes** : libellés, aides, erreurs, commentaires, titres de seeds. | partout | Reformulés. |

### 1.3 Inventaire par zone : ce qui existe, ce qui change

**Domaine (`packages/domaine/src`)**

| Fichier | Existe | Change |
| --- | --- | --- |
| `objets/decision.ts` | `TypeDecision` avec `derogation` ; `CodeOptionArbitrage` avec `deroger` ; commentaire « nulle pour une dérogation » | retirer `derogation` ; `deroger` → `assumer` ; commentaire |
| `decisions.ts` | `TOUS_TYPES_DECISION`, `instanceParDefaut` (cas `derogation`), alerte `derogation_sans_effet` et `contexte.dependances` | retirer le type, le cas, l'alerte et le champ `dependances` du contexte |
| `liens.ts` | lien `deroge { cible: SourceDependance, dependance }` ; `agit_sur.action` : `cree`, `modifie`, `deroge` | retirer `deroge` (lien et action) |
| `couples.ts` | `['decision', 'deroge', 'initiative']` | retirer |
| `graphe-dependances.ts` | type `DerogationDependance`, `ContexteDependances.derogations`, `DependanceCalculee.classeePar`, filtre dans `dependancesNonTenues` | retirer les trois ; l'alerte n'est plus « classée » (§ 2.4, Q1) |
| `dependances.ts` | commentaire « source d'une dépendance ou d'une dérogation » | commentaire |
| `arbitrage.ts` | option `deroger` | `assumer` |
| `coherence.ts` | `nc_acceptee_sans_adr` ; commentaire « par dérogation » | commentaire ; **nouvelle erreur `accepte_hors_adr`** (§ 2.2) |
| `liens-gerables.ts`, `statuts-directs.ts` | commentaires | commentaires |
| `jurisprudence.ts` | `RelationJurisprudence` : `cree`, `modifie`, `deroge`, `applique` | `deroge` → `accepte_ecart` |
| `conversation.ts` | `ValeurChamp` : `{ regle, action: cree|modifie|deroge }` | `cree|modifie` |
| `observabilite.ts` | `accepterNcParDerogation` dans les commandes de l'extension Architecture | `accepterNcParAdr` |

**Application (`packages/application/src`)**

| Fichier | Existe | Change |
| --- | --- | --- |
| `commandes/derogation-dependance.ts` | `proposerDerogationDependance` | **supprimé** (et sa ligne dans `index.ts`, `composition.ts`) |
| `commandes/non-conformites.ts` | `accepterNcParDerogation` ; refus `adr_ne_deroge_pas_a_la_regle` | renommé `accepterNcParAdr` ; refus `accepte_hors_adr` et `adr_sans_rapport_avec_nc` (§ 2.3) |
| `commandes/decisions.ts` | `deciderAdr` : `derogue` (agit_sur deroge), `derogation_sans_date_revue`, boucle des règles qui saute `deroge` ; `regles` de `redigerBrouillonDecision` | retirer `derogue` et l'erreur (devenue inatteignable) ; la date de revue reste exigée dès qu'il y a un lien `accepte` ; `regles.action` : `cree|modifie` |
| `commandes/commun.ts` | `estDecidable` (ADR accepté avec `accepte` : « dérogation ») ; commentaire cible de lot `deroge` | commentaires seulement |
| `commandes/seances.ts` | raison `derogation_echue` | `ecart_a_revoir` |
| `commandes/dependances.ts` | `calculerDependances(…, { derogations: [] })` | retirer `derogations` |
| `commandes/changer-statut.ts`, `transcription-propositions.ts` | commentaires | commentaires |
| `requetes/flash.ts` | `revuesDerogationEchues`, variable `derogations` | `revuesEcartsEchues` ; même calcul |
| `requetes/dependances.ts` | construit `derogations` ; `DependancesNonTenues.classees` ; filtre `classeePar === null` | retirer ; plus de compte « classées » |
| `requetes/lire-lots.ts`, `validation.ts`, `matrice-adherences.ts`, `roadmap-vues.ts` | `classeePar` / `classee` | retirer (une alerte non tenue est non tenue) |
| `requetes/registre-decisions.ts` | passe `dependances` à `alertesDecision` | ne plus le passer |
| `jurisprudence/calcul.ts` | `agit_sur` (dont `deroge`) | relation `accepte_ecart` **déduite** : l'ADR `accepte` une NC qui `viole` la règle ; lecture des NC visibles (§ 4) |
| `chat/creation.ts`, `chat/registre.ts` | `action: deroge` ; description du Flash « dérogations échues » | `cree|modifie` ; « écarts acceptés à revoir » |
| `ports/rendu-documents.ts` | commentaire « déroger » | « assumer » |
| `securite/permissions.ts` | `proposerDerogationDependance: ARCHITECTE_PORTEUR`, `accepterNcParDerogation: DECIDEUR`, commentaires | retirer la première ; renommer la seconde, **même rôle** |

**API (`packages/api`)**

| Fichier | Change |
| --- | --- |
| `src/routes.ts` | retirer la route `proposerDerogationDependance` ; `accepterNcParDerogation` → `accepterNcParAdr` (même schéma d'entrée) ; `regles[].action` : `cree|modifie` ; raisons d'ordre du jour : `ecart_a_revoir` |
| `src/sorties.ts` | `revuesEcartsEchues` ; retirer `classeePar` (lots, validation, dépendances) et `classees` |
| `scripts/generer-seeds.ts` | § 3.4 |
| `scripts/generer-diagramme-adr.ts` | « Dérogation maintenue » → « Écart maintenu » ; régénérer `docs/metamodele/statuts-decision.svg` |

**Front (`packages/front`)**

| Zone | Change |
| --- | --- |
| `pages/flash.vue` | clé `revuesEcartsEchues` ; libellé (§ 2.5) ; couleur `nuance` |
| `components/dependances/LigneDependance.vue`, `BlocDependancesNonTenues.vue`, `components/roadmap/DependancesRoadmapTableau.vue`, `components/validation/AlertesValidation.vue` | retirer l'affichage « classée par » et le compte des classées |
| `utils/dependances.ts`, `utils/validation.ts`, `utils/lots.ts`, `utils/roadmap.ts` | retirer `classeePar` / `classee` / `classees` des types ; `arbitrable` sans la condition |
| `utils/actions.ts` | `TYPES_DECISION` sans `derogation` ; action NC `deroger` → `accepter_par_adr`, commande `accepterNcParAdr` |
| `utils/listes.ts` | options `typeDecision` sans `derogation` |
| `utils/liens.ts` | `agit_sur` : `cree`, `modifie` |
| `utils/decision.ts` | commentaire |
| `utils/statuts.ts`, `utils/environnement.ts`, `utils/capacites.ts`, `utils/lots.ts`, `composables/useGrilleGestes.ts`, `assets/themes/clair.css`, `components/socle/Pill.vue`, `Indicateur.vue`, `fiches/CarteLot.vue`, `OngletPlanning.vue`, `OngletDocuments.vue`, `capacites/AlertesCapacites.vue`, `CarteCapacites.vue`, `adherences/PanneauAdherence.vue`, `validation/OngletValidation.vue`, `pages/import.vue` | jeton `derogation` → `nuance` (`--statut-nuance`, `.pill--nuance`, `.c-nuance`, `.carte--nuance`, `.cellule--nuance`) ; **même valeur de couleur** |
| `locales/fr/*.json` | § 2.5 |

**Maquette, seeds, Python, docs** : § 3.4, § 3.5, § 1.4.

**Tests touchés (34)** : domaine `couples`, `decisions`, `graphe-dependances`, `arbitrage`, `fixtures/exemples.ts` ; application `changer-statut`, `controle-acces`, `decisions-decision`, `decisions-seances`, `dependances`, `gerer-lien`, `jurisprudence`, `referentiel`, `requetes`, `revue-actions`, `roadmap-vues`, `arbitrage`, `note-arbitrage`, `chat-creation` ; API `decisions-instances`, `jurisprudence`, `routes` ; adaptateurs `rendu/tests/rendu.test.ts` ; front `capacites`, `colonnes-cartes`, `composants`, `decisions-instances`, `dependances`, `jurisprudence`, `liens-gerables`, `pastilles`, `saisie-codes`, `utils`, `roadmap-fixtures.ts`, `lots`, `planning-initiative` ; Python `test_rendu.py`.

### 1.4 Ce qu'on ne touche pas

- **`docs/site-statique/` (140 fichiers)** : captures HTML **générées** par `capturer.cjs` sur les seeds, en un seul commit (57f2216). Les éditer à la main n'a pas de sens : elles divergeraient du rendu réel. On **les laisse** ; elles seront régénérées (procédure de son `README.md`) au prochain passage global, hors de ce lot. Le dire dans le compte rendu du lot.
- **Documents historiques** : `backlog/` (16), `docs/epics/` (11), `docs/lld/` (11 anciens LLD), `docs/adr/` (3 ADR projet), `docs/audit-*`, `docs/spec.md` (le `CLAUDE.md` dit qu'il n'est plus tenu à jour). Ils décrivent ce qui a été décidé à l'époque ; on n'y touche pas.
- **Documents vivants mis à jour (E7)** : `docs/conventions/typage.md`, `docs/conventions/stockage.md`, `docs/spec-roadmap.md` (une note datée en tête des lignes 30, 55, 85, 117, 290, 392, 695, sans réécrire la spec), `SYNTHESE.md`, `seeds/README.md`, `docs/maquettes/refonte/13_initiative_arbre_ajout_par_type.html` et `14_synthese_ajout_regles.html` (le choix « Dérogation » de l'évaluation sur règle n'existe pas dans le code, `evaluee_sur.evaluation` vaut `conforme|ecart|a_confirmer` : le remplacer par « À confirmer »), `docs/metamodele/*.svg` (régénérés).
- **Les `_historique/` des référentiels** : jamais réécrits ; la lecture tolérante (§ 3.3) les garde lisibles.

## 2. Modèle cible

### 2.1 Principe

Un écart à une règle est **une NC** (objet existant : `viole` la règle, `concerne` l'initiative ou l'application). L'accepter, c'est **un ADR** (objet existant, décision de type `adr`) qui porte le lien existant `accepte { dateRevue }` vers cette NC, et qui est accepté par le décideur. La NC passe `acceptee` (commande existante, renommée `accepterNcParAdr`). La date de revue fait revenir l'ADR en séance quand elle est échue. Rien d'autre.

Les deux objets existent avec l'extension Architecture (NC, ADR). Un écart de **dépendance** n'est pas un écart à une règle : il n'entre pas dans ce modèle (§ 2.4, Q1).

### 2.2 Changements de schéma (le strict minimum)

| Changement | Pourquoi |
| --- | --- |
| `TypeDecision` perd `derogation` | décision du porteur |
| `Lien` perd `deroge` ; `couples.ts` perd le couple | n'existait que pour le type `derogation` |
| `agit_sur.action` perd `deroge` | doublon : la règle se lit dans `nc viole regle` ; garder deux sources de vérité permettait des incohérences (un ADR qui « déroge » à R et accepte une NC sur R') |
| `CodeOptionArbitrage` : `deroger` → `assumer` | même sens (accepter l'écart), sans le mot |
| `ALERTES_DECISION` perd `derogation_sans_effet` | n'existait que pour le type `derogation` |
| `RelationJurisprudence` : `deroge` → `accepte_ecart` | relation désormais **déduite** de `accepte` + `viole` |
| `DependanceCalculee.classeePar`, `ContexteDependances.derogations`, `DerogationDependance` retirés | plus de décision qui classe (Q1) |
| **Règle de cohérence ajoutée** `accepte_hors_adr` : un lien `accepte` n'est admis que dans une décision de type `adr` | « ce sera ADR + non conf » ; sans elle, un arbitrage ou un avis pourrait devenir une dérogation déguisée. Contrôlée dans `erreursCoherence` (une seule place, couvre `gererLien`, `accepterNcParAdr`, l'import et le chat) |

Aucun nouveau type, lien, champ, port ni route.

### 2.3 Règles métier actuelles : où elles vont

| Règle actuelle | Cible |
| --- | --- |
| Une NC `acceptee` exige un ADR accepté qui la porte en `accepte` (`nc_acceptee_sans_adr`) | **inchangée** (texte reformulé) |
| `acceptee` ne se choisit pas d'un clic sur la NC (`statuts-directs.ts`) | inchangée |
| `accepterNcParDerogation` : décideur, ADR `acceptee`, transition valide, date de revue future, l'ADR doit `agit_sur … deroge` la règle violée | `accepterNcParAdr` : décideur, ADR `acceptee`, **de type `adr`** (`accepte_hors_adr`), transition valide, date de revue future, et l'ADR doit **être en rapport** avec la NC : il porte déjà `accepte` vers elle (préparé avant décision), ou il `decide_pour` une initiative que la NC `concerne`, ou il `agit_sur` (crée, modifie) la règle qu'elle `viole` — sinon `adr_sans_rapport_avec_nc`. Ce contrôle remplace `adr_ne_deroge_pas_a_la_regle` (même intention : ne pas accepter une NC avec n'importe quel ADR). |
| Le lien `accepte` se prépare sur un ADR brouillon ou soumis (`LIENS_GERABLES`) | inchangée ; la cohérence refuse désormais ce lien sur une autre décision qu'un `adr` |
| `deciderAdr` : un ADR qui « déroge » (agit_sur deroge) sans lien `accepte` est refusé (`derogation_sans_date_revue`) | disparaît (inatteignable). Reste : un ADR qui porte `accepte` doit avoir une date de revue **future** à l'acceptation ; le maintenir (ADR déjà accepté, date échue) exige une **nouvelle** date (`date_revue_requise`, `date_revue_passee`) |
| `estDecidable` : soumis, ou accepté avec `accepte` (revue échue) | inchangée (commentaire « écart maintenu ») |
| Ordre du jour proposé : ADR accepté dont une date de revue est échue et la NC pas levée (`derogation_echue`) | même calcul, raison `ecart_a_revoir` |
| Flash : « Revues de dérogation échues » = ADR acceptés avec `accepte` dont `dateRevue < aujourd'hui` et NC non levée | même calcul, `revuesEcartsEchues`, libellé « Écarts acceptés à revoir » |
| Flash, dette « assumée (dérogations) » = NC `acceptee` | même calcul, libellé « assumée (NC acceptées par ADR) » |
| Jurisprudence d'une règle : ADR qui `agit_sur` (`cree`, `modifie`, `deroge`) ou décide pour une initiative évaluée sur la règle (`applique`) | `cree`, `modifie` (lien `agit_sur`), **`accepte_ecart`** (l'ADR `accepte` une NC qui `viole` la règle), `applique`. Priorité : `agit_sur` > `accepte_ecart` > `applique`. Les comparables (`comparablesPour`, raison `regle_ecart`) comptent aussi les règles violées par les NC acceptées par l'ADR |
| Type `derogation` : instance par défaut comité du portefeuille | disparaît |
| `proposerDerogationDependance` (architecte, porteur sur ses initiatives) | disparaît (Q1) |
| RG-DEP-04 : une dépendance bloquante non tenue lève une alerte rouge ; **une décision de dérogation peut la classer** | la première moitié reste ; la seconde disparaît (Q1). L'écart se traite par l'arbitrage existant puis, s'il est assumé, par la requalification de la dépendance (`declarerDependance` : `criticite: souhaitable`, `justification`) |
| Alerte `derogation_sans_effet` | disparaît |
| Option d'arbitrage `deroger` (toujours proposée, sans initiative) | `assumer`, même règle |

### 2.4 Usages actuels couverts

| Usage | Aujourd'hui | Demain |
| --- | --- | --- |
| Éteindre l'alerte d'une NC | ADR de dérogation accepté + `accepterNcParDerogation` | ADR accepté + `accepterNcParAdr` (rien ne change pour l'utilisateur, hors libellés) |
| Revue échue (tuile Flash, ordre du jour, notification « dérogation à échéance » de la spec) | `accepte.dateRevue` | identique, libellés « écart accepté à revoir » |
| Maintenir un écart à son échéance | `deciderAdr` sur l'ADR accepté avec nouvelle date | identique |
| Dette assumée | NC acceptées | identique |
| Dépendance non tenue | alerte rouge/orange, « classée » par une décision de dérogation acceptée, hors du bloc Flash | alerte rouge/orange jusqu'à ce que le planning tienne, que l'arbitrage décale/avance/découpe/abandonne, ou que la dépendance soit requalifiée `souhaitable` (orange) ou retirée (Q1). Plus de mention « classée par » |
| Adhérences (matrice) | case « non tenue » si non classée | case « non tenue » si `non_tenue` ou `en_retard` |
| Capacités | seulement la couleur violette | jeton renommé, même couleur |
| Jurisprudence | relation « Déroge » | relation « Accepte un écart », déduite de la NC |
| Chat / assistant | peut proposer un ADR `regles: [{ action: deroge }]` ; décrit le Flash avec « dérogations échues » | `action: cree|modifie` ; pour un écart, l'assistant propose une NC (création existante) et l'humain prépare l'ADR. Rédaction d'arbitrage : « Option calculée : assumer » |
| Registre des décisions | filtre et création avec le type « Dérogation » | type absent des listes |

### 2.5 Libellés (à relire par le porteur, aucun nouvel écran)

Pas de nouvel écran ni de nouveau geste : aucune maquette HTML préalable. Libellés `locales/fr` :

| Clé | Nouveau texte |
| --- | --- |
| `flash.indicateurs.echues` (clé renommée `ecarts_a_revoir`) | « Écarts acceptés à revoir » |
| `flash.dette_assumee` | « assumée (NC acceptées par ADR) » |
| `action.nc.deroger` → `action.nc.accepter_par_adr` | « Accepter par un ADR » |
| `action…dateRevue` / `lien_dateRevue` | « Nouvelle date de revue de l'écart » / « Date de revue de l'écart » |
| `fiche.entrant_accepte_decision` | « Écart accepté par » |
| `seance.raisons.derogation_echue` → `ecart_a_revoir` | « écart accepté à revoir » |
| `arbitrage.options.deroger` → `assumer` | « Assumer l'écart » |
| `jurisprudence.aide_regle` | « Décisions rendues sur cette règle : les ADR qui la créent, la modifient, l'appliquent ou acceptent un écart (NC) à cette règle. » |
| `jurisprudence.relations.deroge` → `accepte_ecart` | « Accepte un écart » |
| `erreur.nc_acceptee_sans_adr` | « Une non-conformité acceptée exige un ADR accepté qui l'accepte. » |
| `erreur.date_revue_requise` (×2) | « Maintenir un écart accepté exige une nouvelle date de revue. » |
| `erreur…statut_non_direct` | « Ce statut ne se choisit pas ici : il passe par un ADR ou par la séance. » |
| `erreur.accepte_hors_adr` (nouvelle) | « Seul un ADR peut accepter une non-conformité. » |
| `erreur.adr_sans_rapport_avec_nc` (nouvelle) | « Cet ADR ne concerne ni cette non-conformité, ni son initiative, ni sa règle. » |
| `erreur.derogation_sans_date_revue`, `instances.alertes.derogation_sans_effet`, `dependances.flash.classees`, `dependances.classee`, `dependances.classee_par`, `roadmap.metro.etat_classee`, `choix…derogation`, `choix…deroge`, `code…derogation`, `code…deroge` | **retirées** |

## 3. Conversion des données

### 3.1 Stockage

Vérifié dans `docs/conventions/stockage.md` et `packages/adaptateurs/fichiers/src/migration.ts` : le référentiel est un répertoire de fichiers `.md` (en-tête YAML en `snake_case`, corps markdown), écrits par `DepotFichiers` (écriture atomique, version précédente copiée dans `_historique/`), et un **index SQLite dérivé**, reconstruit au démarrage et en fin de migration. L'index n'a donc **aucune migration propre**. Les conversions passent par `pnpm migrer <répertoire> [--a-blanc]`, qui enchaîne `ETAPES_MIGRATION` et écrit son journal dans `_migrations/` (codes et ID seulement, jamais de contenu). Un script dédié n'est pas nécessaire : on **ajoute une étape**.

### 3.2 Étape `sans_derogation` (fin de `ETAPES_MIGRATION`)

Fichier : `packages/adaptateurs/fichiers/src/migration.ts` (export `etapeSansDerogation`). Elle lit l'**en-tête brut** (fonction `entete`, comme `valeur_sur_5`), parce que l'ancien contenu n'est plus valide pour le schéma ; elle écrit par `depot.ecrire(objet, 'migration')`. Elle parcourt `decisions/` puis, pour la règle R2, les `initiatives/`. Règles, dans cet ordre :

| # | Si (en-tête brut) | Alors | Journal |
| --- | --- | --- | --- |
| R1 | `arbitrage.options[].code == deroger` | `code: assumer` | `modifie` `option_deroger>assumer` |
| R2 | `type_decision: derogation`, statut `acceptee`, lien `deroge { cible: S, dependance: D }` | **d'abord** les initiatives : chaque dépendance `depend_de` de la source S (vers D, ou toutes si D est nul) encore `bloquante` passe `criticite: souhaitable` ; si sa `justification` est nulle, elle reçoit `Écart assumé par <ID de la décision>.` (texte composé par le code, ID seulement). Écrite par le dépôt (historique, auteur `migration`). Dépendance absente : rien. | initiative : `modifie` `dependance_requalifiee:<S>><cible>` ; `ignore` `deja_souhaitable` |
| R3 | `type_decision: derogation` (tout statut) | `type_decision: arbitrage` (même instance par défaut, comité du portefeuille : les inscriptions `inscrit_a` restent valides) ; le lien `deroge { cible: S }` devient `decide_pour { cible: <initiative de S>, bloquant: false, requis_avant: null }` s'il n'existe pas déjà. Écrit **après** R2. Corps, trace et tâches inchangés. | `modifie` `derogation>arbitrage` ; en plus, si statut `brouillon` ou `soumise` : `a_saisir` `requalifier_si_accepte` |
| R4 | lien `agit_sur { cible: R, action: deroge }` et l'ADR porte `accepte` vers une NC qui `viole` R | retirer ce lien `agit_sur` (doublon) | `modifie` `agit_sur_deroge_retire:<R>` |
| R5 | lien `agit_sur { cible: R, action: deroge }` **sans** NC acceptée qui viole R | retirer ce lien ; **ne rien inventer** (ni NC, ni date de revue) | `modifie` `agit_sur_deroge_retire:<R>` + `a_saisir` `ecart_a_relier:<R>` (+ `:<NC>` si une seule NC non levée `viole` R et `concerne` l'initiative du `decide_pour` : candidate à relier) |
| R6 | lien `accepte` dans une décision dont le type (après R3) n'est pas `adr` | rien (le fichier reste lisible ; la cohérence le refusera à la prochaine écriture) | `a_saisir` `accepte_hors_adr` |
| — | rien de ce qui précède | rien | `ignore` `deja_migree` |

**Idempotence** : après un passage, aucun fichier ne porte plus `derogation`, `deroge` ni `deroger` ; un second passage n'écrit rien (`ignore`). L'ordre R2 puis R3 rend la reprise sûre après une panne : si les initiatives ont été requalifiées mais pas la décision, le second passage refait R2 (déjà `souhaitable` : `ignore`) puis R3. Un objet en erreur (en-tête illisible, lien symbolique, schéma invalide après conversion) est laissé intact et journalisé `erreur`, comme les autres étapes. À blanc, rien n'est écrit.

### 3.3 Lecture tolérante

Pour que les versions de `_historique/` et un référentiel pas encore migré restent lisibles :

- `packages/adaptateurs/fichiers/src/format.ts`, dans `tolerer` (nouvelle fonction `sansDerogation`, appliquée aux décisions) : `typeDecision: derogation` → `arbitrage` ; lien `deroge` → `decide_pour` (initiative de la source, sans doublon) ; `agit_sur` d'action `deroge` → retiré ; option `deroger` → `assumer`. **Aucune requalification de dépendance à la lecture** : l'API doit tourner sur un référentiel migré (même règle que `valeur_sur_5`, à écrire dans `stockage.md`).
- `packages/adaptateurs/fichiers/src/conversations.ts` : dans une proposition de création de décision, une entrée `regles[]` d'action `deroge` est retirée avant validation (la proposition reste un brouillon revérifié à la confirmation). Les conversations sont hors référentiel : aucune migration.

### 3.4 Seeds

Source : `packages/api/scripts/generer-seeds.ts` (les fichiers de `seeds/referentiel/` en sortent par `pnpm seeds:generer`). Le jeu ne contient **aucune** décision de type `derogation`. Modifications :

- `ADR-003` (brouillon, INI-002) : retirer `regles: [['REG-SAAS-02', 'deroge']]` ; préparer `accepte: ['NC-001', '2027-06-30']` (NC-001 existe : ouverte, majeure, `viole` REG-SAAS-02, `concerne` INI-002) ; titre « Accepter l'absence de réversibilité de l'ERP SaaS ».
- `ADR-009` (accepté) : retirer `regles: [['REG-INT-02', 'deroge']]` (NC-004 `viole` déjà REG-INT-02, `accepte` déjà présent) ; titre « Accepter temporairement la facturation sans description OpenAPI » ; corps : « Déroger » → « Accepter l'écart ».
- `DEC-012` : option `deroger` → `assumer`.
- Puis : `pnpm seeds:generer`, `pnpm --filter @cadre/maquette jeu:generer` (`jeu.json` est lu depuis les seeds, un test compare), `pnpm --filter @cadre/api metamodele:generer`, `pnpm --filter @cadre/api adr:diagramme`.
- `seeds/README.md` : lignes 17, 18, 25 (« écart accepté par ADR (`ADR-009` → `NC-004`) », « écart à accepter préparé (`ADR-003` → `NC-001`) »).

Données fictives uniquement, comme aujourd'hui.

### 3.5 Maquette

`packages/maquette/src/scenario-instances.ts` ligne 61 : la décision `typeDecision: 'derogation'` devient `typeDecision: 'arbitrage'`, même portefeuille `data`, titre « Assumer le démarrage de l'entrepôt avant le référentiel client ». Le scénario passe par les vraies commandes : rien d'autre à changer. `jeu.json` est régénéré (§ 3.4).

## 4. Sécurité

- **Aucun droit élargi.** `permissions.ts` : `proposerDerogationDependance` est retirée (sa route aussi : elle répond 404) ; `accepterNcParAdr` garde `DECIDEUR` ; `declarerDependance` (requalification) reste `ARCHITECTE_PORTEUR`, avec le contrôle « porteur sur ses initiatives » (`roleSurObjet`) dans le use case. Les deux commentaires qui parlent de dérogation sont reformulés.
- **Extension Architecture** : `accepterNcParAdr` remplace l'ancien nom dans `COMMANDES_EXTENSION.architecture` (`observabilite.ts`) : sans l'extension, la commande reste refusée. La jurisprudence lit les NC par `tousVisibles(deps, 'nc')` (ou l'index filtré par extensions), jamais par le dépôt brut : sans l'extension, aucune NC lue, aucune trace.
- **Écritures par le code seulement** : `accepterNcParAdr` garde son ordre d'écriture (ADR puis NC, cohérence vérifiée avant). La migration écrit par `DepotFichiers` (atomique, historique, auteur `migration`) ; la justification de requalification est composée par le code avec des ID ; aucun appel à l'assistant. Le journal `_migrations/` ne contient que des ID et des codes.
- **Refus journalisés** : les refus de rôle de `accepterNcParAdr` passent par `autoriser` comme aujourd'hui ; `accepte_hors_adr` et `adr_sans_rapport_avec_nc` sont des refus de validation.
- **Tests de garde** :
  - `application/tests/controle-acces.test.ts` : la table est exhaustive (un use case sans cas fait échouer le test) ; retirer `proposerDerogationDependance`, renommer `accepterNcParDerogation` → `accepterNcParAdr` avec le même jeu de rôles autorisés/refusés.
  - `application/tests/extensions-aucune-trace.test.ts` : `accepterNcParAdr` commence par `accepter`, verbe d'écriture déjà connu ; vérifier que la jurisprudence sans extension Architecture ne renvoie aucune relation `accepte_ecart`.
  - `api/tests/routes.test.ts` : la route retirée répond 404, la route renommée applique le même schéma strict.

## 5. Découpage

Un agent à la fois sur la branche ; chaque étape est un commit qui passe les contrôles **du périmètre touché** (tests liés, lint et typecheck des paquets touchés et de leurs dépendants) ; la suite complète (`pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise`) à la fin de E7. Après E3, le **contrat** (§ 5.1) est figé : le front (E6) peut partir sur sa propre branche pendant E4 et E5.

### 5.1 Contrat (ce que le front doit connaître)

- Route `POST /commandes/accepterNcParDerogation` → `/commandes/accepterNcParAdr` (entrée identique `{ nc, adr, dateRevue? }`) ; nouveaux codes de refus `accepte_hors_adr`, `adr_sans_rapport_avec_nc`.
- Route `proposerDerogationDependance` supprimée.
- `redigerBrouillonDecision.regles[].action` : `cree|modifie` ; `typeDecision` sans `derogation`.
- Flash : `indicateurs.revuesEcartsEchues` (au lieu de `revuesDerogationEchues`).
- Dépendances (`lireDependancesInitiative`, `lireDependancesNonTenues`, lots, validation, roadmap) : plus de `classeePar`, `classee`, `classees`.
- Ordre du jour : raison `ecart_a_revoir` ; registre : plus d'alerte `derogation_sans_effet` ; option d'arbitrage `assumer` ; jurisprudence : relation `accepte_ecart`.

### 5.2 Étapes

| Étape | Contenu | Fichiers | Tests à adapter / ajouter |
| --- | --- | --- | --- |
| **E1 Domaine** | § 2.2 : enums, liens, couples, cohérence `accepte_hors_adr`, alertes de décision, graphe des dépendances sans classement, jurisprudence `accepte_ecart`, option `assumer`, `conversation.ts`, `observabilite.ts`, commentaires | `domaine/src/objets/decision.ts`, `decisions.ts`, `liens.ts`, `couples.ts`, `graphe-dependances.ts`, `dependances.ts`, `arbitrage.ts`, `coherence.ts`, `liens-gerables.ts`, `statuts-directs.ts`, `jurisprudence.ts`, `conversation.ts`, `observabilite.ts` | `couples.test.ts` (liste des liens de décision, cas `deroge` retirés), `decisions.test.ts` (types disponibles, `instanceParDefaut`, plus de `derogation_sans_effet`), `graphe-dependances.test.ts` (cas « classée » retirés ; une alerte bloquante non tenue reste rouge), `arbitrage.test.ts` (`assumer`), `fixtures/exemples.ts` ; **ajout** : cohérence `accepte_hors_adr` (refus sur un arbitrage, accepté sur un `adr`) |
| **E2 Application** | supprimer `derogation-dependance.ts` ; `accepterNcParAdr` (§ 2.3) ; `deciderAdr` ; flash ; séances ; requêtes de dépendances, lots, validation, matrice, roadmap, registre ; jurisprudence calculée (lecture des NC visibles) ; chat ; permissions ; composition, index | `application/src/commandes/*`, `requetes/*`, `jurisprudence/calcul.ts`, `chat/creation.ts`, `chat/registre.ts`, `ports/rendu-documents.ts`, `securite/permissions.ts`, `composition.ts`, `index.ts` | `dependances.test.ts` (tests `proposerDerogationDependance` retirés ; **ajout** : requalifier en `souhaitable` change l'alerte rouge en orange), `requetes.test.ts` (Flash), `decisions-seances.test.ts` (`ecart_a_revoir`, maintien avec nouvelle date), `decisions-decision.test.ts`, `referentiel.test.ts` et `revue-actions.test.ts` (`accepterNcParAdr` ; **ajout** : refus `accepte_hors_adr`, refus `adr_sans_rapport_avec_nc`, acceptation par lien préparé, par initiative commune, par règle modifiée), `jurisprudence.test.ts` (**ajout** : `accepte_ecart` déduit, priorité `agit_sur`), `gerer-lien.test.ts`, `changer-statut.test.ts`, `roadmap-vues.test.ts`, `arbitrage.test.ts`, `note-arbitrage.test.ts`, `chat-creation.test.ts`, `controle-acces.test.ts`, `extensions-aucune-trace.test.ts` |
| **E3 API (contrat figé)** | § 5.1 | `api/src/routes.ts`, `api/src/sorties.ts`, `api/scripts/generer-diagramme-adr.ts` | `routes.test.ts`, `decisions-instances.test.ts`, `jurisprudence.test.ts` ; fixtures front régénérées par le serveur si le lot en a (`front/tests/socle/roadmap-fixtures.ts`) |
| **E4 Adaptateurs** | étape `sans_derogation` (§ 3.2), lecture tolérante (§ 3.3), rendu | `adaptateurs/fichiers/src/migration.ts`, `format.ts`, `conversations.ts`, `adaptateurs/rendu/tests/rendu.test.ts` | `fichiers/tests/migration.test.ts` (**ajout** : R1 à R6, second passage sans écriture, reprise après panne entre R2 et R3, à blanc), `format.test.ts` (**ajout** : ancienne décision `derogation`, ancien `agit_sur deroge`, ancienne option `deroger` lus), `conversations.test.ts` (**ajout** : `regles` `deroge` retirées) |
| **E5 Données** | seeds, maquette, Python | `api/scripts/generer-seeds.ts`, `seeds/referentiel/**` (régénérés), `seeds/README.md`, `maquette/src/scenario-instances.ts`, `maquette/src/jeu.json` (régénéré), `services/rendu-python/rendu/libelles/fr.py`, `services/rendu-python/tests/test_rendu.py`, `docs/metamodele/*.svg` (régénérés) | `fichiers/tests/seeds.test.ts`, `maquette/tests/jeu.test.ts`, `concordance.test.ts`, `serveur.test.ts`, `pytest` (rendu) ; vérifier `pnpm migrer --a-blanc` sur une copie de seeds **d'avant** E5 : R1, R4, R5 attendus, aucune erreur |
| **E6 Front** | § 1.3 (front) et § 2.5 ; jeton `derogation` → `nuance` (mêmes valeurs de couleur dans les quatre thèmes : seul `clair.css` le définit aujourd'hui, les autres en héritent) | fichiers du tableau front § 1.3 | `dependances.test.ts`, `decisions-instances.test.ts`, `jurisprudence.test.ts`, `liens-gerables.test.ts`, `pastilles.test.ts`, `saisie-codes.test.ts`, `utils.test.ts`, `composants.test.ts`, `colonnes-cartes.test.ts`, `capacites.test.ts`, `lots.test.ts`, `planning-initiative.test.ts` ; test des clés i18n (aucune clé orpheline, aucun texte en dur) |
| **E7 Docs vivantes et contrôle final** | § 1.4 (vivants) ; `typage.md` (enum, couples, actions `agit_sur`, règle `accepte_hors_adr`) ; `stockage.md` (étape `sans_derogation`, lecture tolérante) ; une ligne dans `backlog/ux/E05-refonte-adherences/EPIC.md` (la décision du porteur et le renvoi à ce LLD) | docs listées | suite complète ; garde par recherche (ci-dessous) |

### 5.3 Garde finale

`grep -rniE "derog|dérog" packages services seeds docs/conventions SYNTHESE.md docs/maquettes docs/metamodele docs/spec-roadmap.md` (hors `node_modules`, `.nuxt*`, `.output*`, `dist`) ne doit plus trouver que :

- `adaptateurs/fichiers/src/migration.ts`, `format.ts`, `conversations.ts` et leurs tests (lecture et conversion des anciens fichiers) ;
- la note datée de `docs/spec-roadmap.md` et la section de `stockage.md` qui décrit l'étape.

Restent verts à chaque étape où ils s'appliquent : `pnpm depcruise` (`domaine-pur`, `application-sans-infra`, `application-sans-node`, `adaptateurs-isoles`, `api-sans-front`, `front-sans-domaine`, **`maquette-isolee`**, `pas-de-cycle`, `module-introuvable`), `controle-acces.test.ts`, `extensions-aucune-trace.test.ts`, `seeds.test.ts`, `maquette/tests/jeu.test.ts` et `concordance.test.ts`, `api/tests/routes.test.ts`.

### 5.4 Hors périmètre (noté, non développé)

- Accepter l'ADR pourrait passer d'office en `acceptee` les NC qu'il porte en `accepte` (une étape de moins pour le décideur). Pas fait : changement de comportement non demandé.
- Régénérer `docs/site-statique/`.

## 6. Points ouverts

**Aucun point ouvert.** Q1 est tranchée par le porteur (9 décembre 2026) : **option (a) retenue**, plus de « classement » d'une alerte de dépendance ; un écart assumé passe par l'arbitrage (`assumer`) puis la dépendance est requalifiée `souhaitable` avec une justification (rouge → orange) ; la migration fait de même (R2). Rappel de la question :

**Q1. L'écart de dépendance « assumé » : que devient-il sans la décision de dérogation ?** Aujourd'hui (cœur, sans extension), une décision de type `derogation` acceptée « classe » l'alerte rouge d'une dépendance non tenue : elle sort du bloc Flash et s'affiche « classée par DEC-… ». Une dépendance n'est pas une règle : « ADR + NC » ne la couvre pas (et la NC comme l'ADR n'existent qu'avec l'extension Architecture).

- **(a) Retenu** : plus de « classement ». L'écart se traite par l'arbitrage existant (options décaler, avancer, découper, abandonner, **assumer**). Si le comité l'assume, on requalifie la dépendance en `souhaitable` avec une justification (commande existante `declarerDependance`) : l'alerte passe de rouge à orange et reste visible tant que l'écart dure. Aucun lien, aucun champ ; la migration fait cette requalification pour les dérogations déjà acceptées (R2). Le front n'appelait pas la commande de dérogation : seul l'affichage « classée par » disparaît.
- (b) Garder le classement, en déplaçant le lien `deroge` sur la décision `arbitrage` (renommé, par exemple `assume`). Même service rendu qu'aujourd'hui, mais c'est la dérogation sous un autre nom.

Si (b) est retenu : E1, E2 et E3 gardent `classeePar` et le lien renommé, R2 devient une simple réécriture du lien, et le § 2.4 « Dépendance non tenue » est à reprendre.
