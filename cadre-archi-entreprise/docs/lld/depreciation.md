# LLD — Déprécier, jamais supprimer (UX-E42)

**Décision du porteur, 18 décembre 2026** (tests H4, C8) : aucun objet du référentiel ne se supprime. Une erreur de saisie se corrige en modifiant les champs ; un objet qui ne sert plus se **déprécie**, par un geste commun à tous les types, réversible par « Rétablir ». Premier usage : l'écran Enjeux. Epic et stories : `backlog/ux/UX-E42-deprecier-jamais-supprimer/`.

**Branche** : `claude/project-thread-n9turf`, partie de `lot/mobile-pwa` (3090d3c7). Aucun code avant le feu vert du coordinateur et les réponses aux questions du § 7.

## 0. En bref

- **Un champ commun, pas un statut de plus.** Chaque objet du référentiel (et deux sous-objets : résultat clé, lot) gagne `depreciation` : nul, ou `{ le, par, motif, cascade }`. Le **statut de cycle de vie ne bouge pas** : rétablir rend l'objet exactement dans l'état où il était. La date, l'auteur et le motif sont aussi dans l'historique (note d'écriture `deprecierObjet` / `retablirObjet` avec le motif), sans second journal.
- **Tout est calculé par le serveur** : gestes `deprecier` et `retablir` (avec leur raison quand ils sont refusés), aperçu de la fenêtre (sous-objets emportés, opérationnels à traiter, objets qui recevront une alerte), alertes « lien vers un objet déprécié » calculées **à la lecture** (jamais stockées), filtre des listes, exclusion des recherches de cible. Le front affiche ce qu'il reçoit.
- **Un déprécié ne compte plus** : ni dans les plafonds (stratégiques, résultats clés), ni dans la progression d'un enjeu, ni dans les charges et la Roadmap (traité comme un lot abandonné). Il reste lisible partout, grisé, avec la pastille « déprécié ».
- **Plus aucun nouveau lien vers un déprécié** (`cible_depreciee`) ; les liens existants restent et produisent l'alerte.
- **Cascade** : déprécier un parent déprécie ses sous-objets actifs (résultats clés d'un enjeu, lots d'une initiative) en notant `cascade: <parent>` ; rétablir le parent ne rétablit que ceux-là. Un stratégique déprécié propose, pour ses opérationnels actifs, « les déprécier aussi » ou « les rattacher à un autre stratégique ».
- **Enjeux d'abord** (étapes D1 à D3), puis conversion des données (D4), puis les autres types et les trois suppressions existantes (D5).

## 1. Inventaire de l'existant (`lot/mobile-pwa`, 3090d3c7)

### 1.1 Suppressions physiques

| Commande | Ce qu'elle fait | Écran | Traitement proposé |
|---|---|---|---|
| `supprimerCapacite` (`commandes/supprimer-capacite.ts`) | Supprime le fichier (dernière version dans `_historique/`), détache les enfants (orphelins), refus `capacite_referencee` si un lien entrant existe | `capacites/DialogueSuppression.vue` | Remplacée par Déprécier (D5) ; plus de refus pour liens entrants : ils deviennent des alertes ; les enfants **restent rattachés** et reçoivent l'alerte « parent déprécié » (pas de cascade : une capacité enfant est un objet du référentiel, pas un sous-objet) |
| `supprimerLot` (`commandes/lots.ts`) | Retire un lot `a_planifier` ou `abandonne` de l'initiative ; refus si une release le cite | `fiches/OngletLots.vue`, `preparation/PreparationPorte.vue` | Remplacée par Déprécier (D5), sauf exception à trancher (Q3) |
| `supprimerIdee` (`commandes/ideation-menage.ts`) | Déplace l'idée dans `_corbeille/idees/`, motif obligatoire, retire réactions et « Pas pour moi » ; refus si incorporée | `idees/DialogueMenageIdee.vue` | Remplacée par Déprécier, sauf exception à trancher (Q3) |
| `retirerResultatCle` (`commandes/resultats-cles.ts`, `DELETE stakes/{enjeu}/key-results/{resultat}`) | Retire le résultat clé de la liste | **aucun écran** | Remplacée par Déprécier le résultat clé (D2) ; route retirée (D5) |

Hors périmètre, gardées (suppressions techniques, pas des objets du référentiel) : `supprimerConversation`, `retirerFichierChat` (conversations privées) ; `passage-exercice.ts` (retour arrière d'un exercice créé par une écriture composite qui échoue) ; `remplacement-referentiel-memoire.ts` (chargement d'un jeu de données) ; les retraits d'éléments de travail embarqués (`retirerRelease` jamais inscrite, `retirerRevue`, `retirerVersion` du catalogue technologique, `retirerDemande`, `retirerRallonge`, `retirerDependance`, `retirerInscription`, `retirerEntreePassage`, `retirerCibleSchema`…) : ils ont déjà leurs garde-fous et leur trace ; à revoir un par un plus tard si le porteur le demande (Q3).

### 1.2 Statuts finaux qui veulent dire « ne sert plus »

| Type | Statut | Sens métier | Proposé |
|---|---|---|---|
| `enjeu` | `abandonne` | « ne sert plus » ; `plafondStrategiques` et `codesEnjeux` ne comptent que les non abandonnés ; refus `strategique_avec_operationnels` ; refus `enjeu_abandonne` sur un nouveau lien `sert` | **Remplacé par la dépréciation** (décision du porteur). Statut retiré, converti (§ 5) |
| `regle`, `capacite`, `technologie`, `donnee_maitre` | `retiree` | « n'est plus en vigueur », lisible, réversible pour technologie et donnée maître | Remplacé par la dépréciation (Q2, recommandé) |
| `gap` | `abandonne` | « on renonce à combler l'écart » | À trancher (Q2) : décision métier ou erreur ? |
| `initiative` | `abandonnee` | **issue métier** (no-go de porte, fusion d'un doublon, abandon arbitré) ; compte au passé dans le budget | Gardé ; la dépréciation est un autre geste (erreur, doublon de saisie) (Q1) |
| lot | `abandonne` | issue métier du lot | Gardé (Q1) |
| `application` | `decommissionnee` | fin de vie réelle du SI | Gardé (Q1) |
| `decision` | `depreciee` | cycle de l'ADR (une décision acceptée n'est plus en vigueur, motif tracé) | Gardé : une décision est un acte daté, pas un objet du référentiel ; hors du geste commun (Q1) |
| `idee` | `ecartee`, `archivee` | tri de l'idéation, expiration | Gardés |
| `nc` | `levee` | l'écart est résolu | Gardé ; une NC saisie par erreur se déprécie |
| `instance`, `exercice` | `close`, `clos` | actes datés | Hors du geste commun |

### 1.3 Lecteurs touchés (ordre de grandeur, `grep`)

- `'abandonne'` : 51 fichiers (domaine 17, application 20, front 13, chat 1) ; seule la part **enjeu** change en D1-D3 : `enjeux-okr.ts` (`codesEnjeux`), `commandes/referentiel.ts` (`plafondStrategiques`), `changer-statut.ts` (`refusAbandonEnjeu`), `gerer-lien.ts` et `commun.ts` (`enjeu_abandonne`), `resultats-cles.ts` (`etat_incompatible`), lectures `lireArbreEnjeux`, Flash (`okr_en_retard`), fiche initiative (enjeux servis), dossier de porte, matrice des gaps.
- `'retiree'` : 18 fichiers (D5). `'abandonnee'` (initiative) : 72 fichiers, **non touchés** si Q1 est tranchée comme recommandé.
- Front Enjeux : `pages/enjeux.vue`, `components/enjeux/ArbreEnjeux.vue` (une tuile opérationnelle émet `ouvrir` vers `FenetreEnjeu`, le stratégique n'a ni lien ni geste ; le code est un `span`), `FenetreEnjeu.vue`, `DialogueResultatCle.vue` (aucun retrait), `DialogueStrategique.vue`, `DialogueOperationnel.vue`.

## 2. Modèle cible

### 2.1 Domaine (`packages/domaine/src/depreciation.ts`, nouveau)

```ts
export const MotifDepreciation = z.string().trim().min(1).max(500)
export const Depreciation = z.strictObject({
  le: DateIso,
  par: Personne,
  motif: MotifDepreciation,
  /** Parent dont la dépréciation a emporté ce sous-objet (`ENJ-04`, `INI-009`) ; nul : déprécié seul. */
  cascade: ObjetId.nullable().default(null),
})
export type Depreciation = z.infer<typeof Depreciation>
/** Types qui portent le geste commun (Q1). */
export const TYPES_DEPRECIABLES = ['regle', 'enjeu', 'capacite', 'gap', 'application', 'initiative', 'nc', 'technologie', 'idee', 'donnee_maitre'] as const
export const estDeprecie = (o: { readonly depreciation: Depreciation | null }): boolean => o.depreciation !== null
```

- `champsDepreciables = { depreciation: Depreciation.nullable().default(null) }`, ajouté aux schémas des types de `TYPES_DEPRECIABLES`, à `ResultatCle` et à `LotInitiative`. **Pas dans `champsCommuns`** : `decision`, `instance` et `exercice` ne l'ont pas (le compilateur l'impose).
- `depreciation` n'est **jamais modifiable** (absent de `CHAMPS_MODIFIABLES`, refusé par `modifierObjet` comme le statut) : seules les deux commandes l'écrivent.
- `MAX_RESULTATS_CLES` (5) compte les résultats **actifs** ; le tableau passe à 20 au plus (`resultats_cles_trop_nombreux` au-delà, lecture tolérante d'un fichier existant).
- `StatutEnjeu` perd `abandonne` : `propose → valide`, `valide` final. La lecture tolérante (`format.ts`) lit `abandonne` comme `valide` + dépréciation (§ 5).

### 2.2 Règles pures

| RG | Règle | Fonction |
|---|---|---|
| RG-DEP-01 | Déprécier exige un motif (1 à 500 caractères) ; rétablir accepte un motif facultatif. Déprécier un déprécié ou rétablir un actif : `etat_incompatible`. | `controlerDepreciation` |
| RG-DEP-02 | Rétablir efface `depreciation` ; le statut ne change pas. | — |
| RG-DEP-03 | Cascade : déprécier un enjeu opérationnel déprécie ses résultats clés actifs, une initiative ses lots actifs (non livrés compris : tous), avec `cascade = parent`. Rétablir le parent rétablit les sous-objets dont `cascade = parent`, pas ceux dépréciés seuls avant. | `cascadeDepreciation`, `cascadeRetablissement` |
| RG-DEP-04 | Un sous-objet se déprécie seul. Il ne se rétablit pas tant que son parent est déprécié (`parent_deprecie`). | `gesteRetablirSousObjet` |
| RG-DEP-05 | Un résultat clé déprécié sort de la progression de l'enjeu et du Flash « OKR sous leur trajectoire » ; ses valeurs restent lisibles. | `progressionEnjeu` (filtre) |
| RG-DEP-06 | Aucun nouveau lien vers un déprécié, quel que soit le chemin (lien géré, rattachement d'un gap, opérationnel créé sous un stratégique, dépendance vers un lot, import, assistant : tout lien typé) : `cible_depreciee`. Remplace `enjeu_abandonne`. Les liens existants restent. | `refusLienVers` |
| RG-DEP-07 | Alerte de lien, **calculée à la lecture** : sur chaque objet **actif** qui porte un lien (il en est la source, il peut donc le remplacer ou le retirer) vers un objet déprécié : `{ code: 'lien_deprecie', lien, type, id, titre, le }`. Rien sur un déprécié lui-même, ni sur un acte clos (décision `acceptee`, `rejetee`, `remplacee`, `depreciee` ; instance `close`), ni sur le parent pour ses propres sous-objets. Enjeu opérationnel dont le stratégique (`repond_a`) est déprécié : même alerte. Capacité dont le parent est déprécié : `parent_deprecie`. | `alertesLiensDeprecies` |
| RG-DEP-08 | Un déprécié ne compte dans aucun calcul : plafond des stratégiques (déprécier libère une place), plafond des résultats clés, codes d'affichage (`S1`, `O1.2` : calculés sur les actifs, comme pour l'abandonné aujourd'hui), progression, charge des équipes, Roadmap (lot déprécié dessiné grisé, sans charge), « à qualifier ». Initiative dépréciée : traitée comme `abandonnee` dans les calculs du budget (consommé passé compté, rien à venir), statut inchangé. | `estActif` (`statut` hors finals **et** non déprécié) |
| RG-DEP-09 | Rétablir un stratégique est refusé si le plafond est atteint (`maximum_strategiques_atteint`, 409). Rétablir un opérationnel dont le stratégique est déprécié est refusé (`strategique_deprecie`) : on le rattache d'abord à un stratégique actif (lien géré `repond_a`). | `gesteRetablir` |
| RG-DEP-10 | Déprécier un stratégique qui a des opérationnels actifs exige un choix : `operationnels: { mode: 'deprecier' }` (cascade, `cascade = stratégique`) ou `{ mode: 'rattacher', vers: EnjId }` (stratégique actif, autre que lui : le lien `repond_a` de chaque opérationnel est remplacé, même écriture). Sans choix : `choix_operationnels_requis` avec la liste. Remplace `strategique_avec_operationnels`. | `planDepreciationStrategique` |

Les codes neutres s'ajoutent à `erreur.ts` : `cible_depreciee`, `choix_operationnels_requis` (`{ id, operationnels }`), `parent_deprecie`, `strategique_deprecie`. `enjeu_abandonne` et `strategique_avec_operationnels` sont retirés (textes gardés pour l'historique des journaux).

### 2.3 Commandes (`packages/application/src/commandes/depreciation.ts`)

```ts
type CibleDepreciation = { id: ObjetId } | { lot: LotIniId } | { enjeu: EnjId; resultat: string /* KR-n */ }
deprecier({ cible, motif, empreinte?, operationnels?: { mode: 'deprecier' } | { mode: 'rattacher'; vers: EnjId } })
retablir({ cible, motif?, empreinte? })
```

- Une seule écriture par objet touché, sous le verrou d'écriture, dans l'ordre : opérationnels (rattachés ou dépréciés), puis l'objet avec ses sous-objets embarqués. Rejouer termine le travail (idempotent : un opérationnel déjà rattaché ou déprécié est sauté).
- Note d'écriture `deprecierObjet` / `retablirObjet` (ou `deprecierSousObjet` / `retablirSousObjet` sur le parent), avec le motif ; les opérationnels emportés portent la même note avec le motif du stratégique. Ajoutées à `locales/fr` (libellés d'historique).
- Droits (contrôlés dans le use case, Q4) : recommandé = les mêmes que pour **modifier** l'objet (`autoriser(deps, 'modifierObjet', id)`), lecteur jamais.
- Empreinte : `conflit_modification` si l'objet a changé depuis la lecture de l'aperçu.

### 2.4 Lectures

- **`apercuDepreciation(cible)`** (`GET /objets/:id/depreciation/apercu`, et `?lot=` / `?resultat=`) : `{ geste, sousObjets: [{ id, titre }], operationnels: [{ id, code, titre }] | null, strategiquesCibles: [{ id, code, titre }], alertes: number, empreinte }` — ce que la fenêtre affiche, sans rien écrire.
- **Fiche** (`LireFiche`) : `depreciation` (date, nom de l'auteur résolu, motif), `gestes.deprecier` / `gestes.retablir` (`Geste` avec raison : `role`, `etat_incompatible`, `maximum_strategiques_atteint`, `parent_deprecie`, `strategique_deprecie`), `alertesLiens` (RG-DEP-07). Les résumés des liens (`ResumeObjet`) gagnent `deprecie: { le } | null`.
- **Listes** (`listerObjets`, `ListeObjets`, export) : critère `deprecies` = `masquer` (défaut) | `inclure` | `seulement` ; le serveur filtre et compte (`compteurs.deprecies` pour la case « Afficher les dépréciés (n) »). L'index gagne une colonne générée `deprecie` (`data ->> '$.depreciation' IS NOT NULL`), sans migration de données.
- **Recherche de cible** (`RechercheObjet`, `ReferenceRecherche`, assistant) : un déprécié n'est **jamais proposé** comme cible d'un nouveau lien ; il reste trouvable dans la recherche générale (badge « déprécié »).
- **Arbre des enjeux** (`lireArbreEnjeux`) : actifs par défaut ; `deprecies=inclure` les renvoie à part (`depreciesStrategiques`, `depreciesOperationnels`) ; chaque résultat clé porte `depreciation` et la progression de l'enjeu ignore les dépréciés. `bandeauPlafond` porte le code `maximum_atteint` et le conseil `deprecier_pour_creer` (texte côté front).
- **Flash** : nouveau bloc liste `liens_deprecies` (« À revoir : liens vers des objets dépréciés »), une ligne par objet du périmètre qui porte au moins une alerte RG-DEP-07, avec l'objet déprécié et sa date ; profils à confirmer (Q5).

### 2.5 Front (socle d'abord, puis Enjeux)

- Socle : `PastilleDepreciee` (pastille « déprécié » + date en infobulle), classe `.deprecie` (texte grisé, jetons `--deprecie-texte`, `--deprecie-fond` dans les quatre thèmes, contraste ≥ 4,5:1 vérifié), `DialogueDeprecier` (motif obligatoire, contenu de l'aperçu servi : sous-objets emportés, choix des opérationnels avec `ReferenceRecherche` limité aux `strategiquesCibles`, nombre d'objets qui recevront une alerte), « Déprécier » / « Rétablir » dans `ActionsFiche` (« Autres actions ») selon les gestes servis, `AlertesLiens` sur la fiche (une ligne par alerte : « Lien vers <type> <ID · titre>, déprécié le <date> : à remplacer ou retirer », l'ID en `IdLink`), case « Afficher les dépréciés (n) » dans `ListeObjets`, `IdLink` grisé quand la cible est dépréciée.
- **Enjeux** : clic sur une carte stratégique ou opérationnelle (ou sur son titre) → `/fiches/<ENJ-xx>` ; le code (`S1`, `O1.3`) devient un `IdLink`. Bandeau « maximum atteint » + « Dépréciez un enjeu stratégique pour en créer un autre. ». Résultats clés : « Déprécier » sur la carte (menu du résultat) et dans `FenetreEnjeu` / `DialogueResultatCle` ; un résultat déprécié est replié sous « Résultats clés dépréciés (n) », grisé, sans barre de progression. Case « Afficher les dépréciés » en tête de page.
- Maquette (`packages/maquette`) : le faux serveur exécute ces mêmes commandes ; scénario `scenario-enjeux` enrichi (un stratégique déprécié, un résultat clé déprécié, une initiative avec l'alerte). Test de concordance obligatoire (lectures, déprécier, refus `cible_depreciee`, rétablir au plafond refusé).

### 2.6 Assistant et MCP

Les deux commandes sont proposables par l'assistant (`proposer_commande`, carte puis clic) et le serveur MCP (lot d'écriture), avec les mêmes droits ; le modèle ne pose jamais `depreciation` lui-même (`decrireModele` l'expose en lecture : « déprécié le … »). Pas de dépréciation en masse en V1.

## 3. Écarts volontaires aux règles du porteur

- Règle 4 (« alerte sur chaque objet lié ») : l'alerte va à l'objet qui **porte** le lien (sa source), pas à celui qui le reçoit, parce que c'est sur cette fiche qu'on peut « remplacer ou retirer » le lien. Exemple : une application dépréciée met une alerte sur l'initiative qui la touche, le gap qui porte sur elle, la NC qui la concerne ; une capacité dépréciée met une alerte sur l'application qui la sert. Les actes clos n'en reçoivent pas.
- Codes d'enjeu : déprécier `S1` renumérote les suivants (comportement actuel avec l'abandon). Le déprécié s'affiche par son ID (`ENJ-04`). À regarder sur la maquette.

## 4. Sécurité

Contrôle des droits dans les deux use cases ; entrées validées par zod (cible, motif borné, choix des opérationnels) ; le motif est du texte brut, échappé au rendu ; l'alerte ne révèle un objet lié que si l'utilisateur peut le lire (sinon « objet non visible », sans titre) ; un refus est journalisé sans le motif.

## 5. Conversion des données (étape de migration `depreciation`)

- En fin d'`ETAPES_MIGRATION` (`adaptateurs/fichiers/src/migration.ts`), idempotente, à blanc possible, journal par codes et ID.
- **Enjeu `abandonne`** → `statut: valide`, `depreciation: { le: modifie_le, par: modifie_par, motif: 'Abandonné avant le 18 décembre 2026', cascade: null }` (`abandon_vers_depreciation`) ; ses résultats clés deviennent dépréciés par cascade. Un opérationnel actif rattaché à un stratégique abandonné garde son lien et reçoit l'alerte (aucun choix fait à sa place, `a_saisir` : `operationnel_a_rattacher`).
- **`retiree`** (règle, capacité, technologie, donnée maître) et **gap `abandonne`** : même conversion si Q2 le confirme (statut de repli : `active` ; gap : `ouvert`).
- **Lecture tolérante** (`format.ts`) : une version archivée ou un référentiel non migré se lit au modèle courant ; l'API doit tourner sur un référentiel migré. Les seeds (`seeds/jeux-demo/*`), `jeu.json` de la maquette et les fixtures sont régénérés.
- Corbeille des idées (`_corbeille/idees/`) : non relue (pas de restauration automatique) ; Q3.

## 6. Découpage en étapes

| Étape | Contenu | Branche / modèle | Tests ciblés |
|---|---|---|---|
| D1 | Domaine : `depreciation.ts`, champs sur enjeu et résultat clé (les autres types en D5), RG-DEP-01 à 10 pour l'enjeu, `estActif`, erreurs, `StatutEnjeu` sans `abandonne` + lecture tolérante | `lot/UX-E42-L1`, Sonnet | domaine enjeux, cycles de vie, liens |
| D2 | Application et API : `deprecier`, `retablir`, `apercuDepreciation`, fiche (gestes, alertes), arbre des enjeux, plafond, progression, refus `cible_depreciee` dans `gererLien` et `commun.ts`, Flash `liens_deprecies`, filtre `deprecies` des listes et de l'index, route `retirerResultatCle` gardée jusqu'à D5 | idem | use cases en mémoire, routes |
| D3 | Front socle + écran Enjeux (§ 2.5), maquette et concordance ; aperçu republié ; **validation du porteur** | idem, Sonnet | composants touchés, concordance enjeux |
| D4 | Étape de migration `depreciation` (enjeux), seeds et `jeu.json` régénérés | idem | migration, lecture tolérante |
| D5 | Autres types (selon Q1, Q2, Q3) : champ, gestes, listes, alertes, conversion `retiree` ; remplacement de `supprimerCapacite`, `supprimerLot`, `supprimerIdee` ; retrait de `retirerResultatCle` ; assistant et MCP | `lot/UX-E42-L2`, Sonnet | par type touché |
| D6 | Relecture Opus (droits, règles serveur, accessibilité, tests), versement dans la branche commune | Opus | suite complète au versement vers `develop-cadre` seulement |

Tests demandés par le porteur, répartis : déprécier puis rétablir (D2) ; alerte sur chaque objet lié (D2, D5 par type) ; nouveau lien refusé (D1, D2) ; cascade sur les sous-objets (D1, D2) ; progression sans le résultat clé déprécié (D1) ; plafond libéré, rétablissement refusé au plafond (D2) ; clic sur une carte → fiche (D3).

## 7. Questions au porteur (une à la fois)

- **Q1 — Quels types et quels statuts métier ?** Recommandé : le geste « Déprécier » vaut pour règle, enjeu (et résultat clé), capacité, gap, application, initiative (et lot), NC, technologie, idée, donnée maître. Les **issues métier restent des statuts** : initiative « abandonnée » (no-go, fusion), lot « abandonné », application « décommissionnée », NC « levée », ADR « dépréciée ». Décisions, séances et exercices n'ont pas le geste (actes datés).
- **Q2 — Les « retirées » et le gap « abandonné » deviennent-ils des dépréciés ?** Recommandé : oui pour règle, capacité, technologie, donnée maître (même sens) ; gap « abandonné » aussi (renoncer à un écart = il ne sert plus), avec conversion au § 5.
- **Q3 — Les trois suppressions existantes** : recommandé, toutes passent à « Déprécier » (capacité, lot, idée) ; la corbeille des idées n'est plus alimentée. Les retraits d'éléments de travail (release jamais inscrite, revue, version du catalogue, demande retirée) restent tels quels.
- **Q4 — Qui peut déprécier et rétablir ?** Recommandé : quiconque peut modifier l'objet (architecte pour le référentiel, porteur pour son initiative et ses lots), jamais le lecteur.
- **Q5 — Le bloc « À revoir » du Flash** : recommandé, l'architecte voit tout ; le porteur et le manager portfolio, les alertes de leurs initiatives ; les autres profils rien.

## 8. Réponses

_(à remplir au fil des réponses du porteur)_
