# LLD — Déprécier un enjeu, jamais le supprimer (UX-E42)

**Décision du porteur, 18 décembre 2026** (tests H4, C8) : un enjeu ne se supprime pas. Une erreur de saisie se corrige en modifiant les champs ; un enjeu (ou un résultat clé) qui ne sert plus se **déprécie**, avec un motif, réversible par « Rétablir ». **Périmètre restreint par le porteur (18 décembre, 15h01) : « on ne fait ça que sur les enjeux »** : enjeux stratégiques et opérationnels, et leurs résultats clés. Les autres types et les suppressions existantes (`supprimerLot`, `supprimerCapacite`, `supprimerIdee`) ne changent pas. Epic et stories : `backlog/ux/UX-E42-deprecier-jamais-supprimer/`.

**Branche** : `claude/project-thread-n9turf`, partie de `lot/mobile-pwa` (3090d3c7). Aucun code avant le feu vert du coordinateur. Conception close (question du § 7 tranchée).

## 0. En bref

- **Un champ, pas un statut de plus.** L'enjeu et le résultat clé gagnent `depreciation` : nul, ou `{ le, par, motif, cascade }`. Le **statut de l'enjeu ne bouge pas** : rétablir le rend exactement dans l'état où il était. Date, auteur et motif sont aussi dans l'historique (note d'écriture `deprecierEnjeu` / `retablirEnjeu` avec le motif), sans second journal.
- **« Déprécié » remplace « abandonné »** : le statut `abandonne` de l'enjeu disparaît, les fichiers existants sont convertis (§ 5).
- **Tout est calculé par le serveur** : gestes `deprecier` et `retablir` (avec leur raison quand ils sont refusés), aperçu de la fenêtre, alertes « lien vers un enjeu déprécié » calculées **à la lecture**, filtre des listes, exclusion des recherches de cible. Le front affiche ce qu'il reçoit.
- **Un enjeu déprécié ne compte plus** : ni dans le plafond des stratégiques (déprécier libère une place), ni dans les codes `S1`, `O1.2`, ni dans le Flash ; un résultat clé déprécié sort de la progression de son enjeu et du plafond de 5. L'enjeu reste lisible partout, grisé, avec la pastille « déprécié ».
- **Plus aucun nouveau lien vers un enjeu déprécié** (`cible_depreciee`) ; les liens existants restent et produisent l'alerte sur l'objet qui les porte.
- **Cascade** : déprécier un opérationnel déprécie ses résultats clés actifs ; déprécier un stratégique demande, pour ses opérationnels actifs, « les déprécier aussi » ou « les rattacher à un autre stratégique ».
- **Exception (porteur, 15h01) : un enjeu rattaché à rien se supprime.** « Rattaché à rien » = aucun lien entrant (gap, initiative, opérationnel qui lui répond, décision) et aucun lien sortant autre que le `repond_a` d'un opérationnel vers son stratégique. **L'arbre est protégé** : un stratégique qui a des opérationnels (actifs ou dépréciés) ne se supprime pas ; une feuille opérationnelle sans gap ni initiative se supprime, ses résultats clés partent avec elle (§ 2.3 bis).

## 1. Inventaire de l'existant (`lot/mobile-pwa`, 3090d3c7)

### 1.1 Gestes sur un enjeu aujourd'hui

| Sujet | Aujourd'hui | Où |
|---|---|---|
| Abandonner | Transition de statut `propose → abandonne`, `valide → abandonne` par `changerStatut` (architecte, pastille cliquable sur la fiche) ; refus `strategique_avec_operationnels` si un opérationnel actif répond au stratégique | `domaine/src/cycles-de-vie.ts`, `application/src/commandes/changer-statut.ts` (`refusAbandonEnjeu`) |
| Retirer un résultat clé | `retirerResultatCle` (`DELETE stakes/{enjeu}/key-results/{resultat}`) le retire de la liste ; **aucun écran ne l'appelle** | `commandes/resultats-cles.ts` |
| Écran `/enjeux` | Une tuile opérationnelle ouvre `FenetreEnjeu` ; le stratégique n'a ni lien ni geste ; le code (`S1`, `O1.3`) est un `span` ; aucun geste pour abandonner ni supprimer | `pages/enjeux.vue`, `components/enjeux/ArbreEnjeux.vue`, `FenetreEnjeu.vue`, `DialogueResultatCle.vue` |

### 1.2 Lecteurs de `abandonne` pour l'enjeu

| Lecteur | Rôle | Devient |
|---|---|---|
| `commandes/referentiel.ts` `plafondStrategiques` | ne compte que les non abandonnés | ne compte que les non dépréciés |
| `domaine/src/enjeux-okr.ts` `codesEnjeux` | codes calculés sur les actifs | idem, actif = non déprécié |
| `commandes/changer-statut.ts` `refusAbandonEnjeu` | refus `strategique_avec_operationnels` | retiré (le statut n'existe plus) ; RG-DEP-10 le remplace |
| `commandes/gerer-lien.ts`, `commandes/commun.ts` | refus `enjeu_abandonne` sur un nouveau `sert` | refus `cible_depreciee` sur **tout** nouveau lien vers un enjeu |
| `commandes/resultats-cles.ts` `sur` | `etat_incompatible` sur un enjeu abandonné | idem sur un enjeu déprécié |
| `requetes` : arbre des enjeux, fiche initiative (enjeux servis), Flash (`okr_en_retard`, `enjeux_servis`), matrice des gaps, dossier de porte, chat (`decrireModele`) | filtrent ou affichent `abandonne` | filtrent sur `estActif` ; affichent la pastille « déprécié » |
| Front : `utils/statuts.ts`, `locales/fr` (`statut.enjeu.abandonne`), seeds, `jeu.json` de la maquette | libellé et couleur | libellé « déprécié » (pastille), statut retiré |

## 2. Modèle cible

### 2.1 Domaine

Dans `objets/enjeu.ts` (pas de nouveau fichier : un seul type concerné) :

```ts
export const Depreciation = z.strictObject({
  le: DateIso,
  par: Personne,
  motif: z.string().trim().min(1).max(500),
  /** Enjeu dont la dépréciation a emporté celui-ci (résultat clé, opérationnel) ; nul : déprécié seul. */
  cascade: EnjId.nullable().default(null),
})
export const StatutEnjeu = z.enum(['propose', 'valide'])   // `abandonne` retiré, lu par la lecture tolérante
// Enjeu et ResultatCle : depreciation: Depreciation.nullable().default(null)
export const estActif = (o: { readonly depreciation: Depreciation | null }): boolean => o.depreciation === null
```

- `depreciation` n'est **jamais modifiable** par `modifierObjet` ni par `modifierResultatCle` : seules les deux commandes l'écrivent.
- `MAX_RESULTATS_CLES` (5) compte les résultats **actifs** ; le tableau accepte 20 résultats au plus.
- Cycle de vie de l'enjeu : `propose → valide`, `valide` final.

### 2.2 Règles pures (`domaine/src/enjeux-okr.ts`)

| RG | Règle |
|---|---|
| RG-DEP-01 | Déprécier exige un motif (1 à 500 caractères) ; rétablir accepte un motif facultatif. Déprécier un déprécié ou rétablir un actif : `etat_incompatible`. |
| RG-DEP-02 | Rétablir efface `depreciation` ; le statut ne change pas. |
| RG-DEP-03 | Cascade : déprécier un opérationnel déprécie ses résultats clés actifs avec `cascade = <enjeu>`. Rétablir l'enjeu rétablit ceux-là, pas ceux dépréciés seuls avant. |
| RG-DEP-04 | Un résultat clé se déprécie seul ; il ne se rétablit pas tant que son enjeu est déprécié (`parent_deprecie`). |
| RG-DEP-05 | Un résultat clé déprécié sort de la progression de l'enjeu et du Flash « OKR sous leur trajectoire » ; ses valeurs restent lisibles. |
| RG-DEP-06 | Aucun nouveau lien vers un enjeu déprécié, quel que soit le chemin (lien géré `sert` d'un gap ou d'une initiative, `vise` d'un enjeu, `repond_a` d'un opérationnel créé ou rattaché, import, assistant) : `cible_depreciee`. Remplace `enjeu_abandonne`. Les liens existants restent. Un enjeu déprécié ne reçoit plus de résultat clé ni de gap rattaché. |
| RG-DEP-07 | Alerte non bloquante, **calculée à la lecture**, sur chaque objet **actif** qui porte un lien vers un enjeu déprécié : `{ code: 'lien_deprecie', lien, id, titre, le }`. Concerne : gap (`sert`), initiative (`sert`), opérationnel (`repond_a` vers son stratégique). Rien sur un objet clos (gap résorbé, initiative close ou abandonnée), ni sur un enjeu déprécié lui-même. |
| RG-DEP-08 | Un enjeu déprécié ne compte nulle part : plafond des stratégiques, codes d'affichage, enjeux servis, Flash, matrice des gaps (colonne masquée par défaut, visible avec « Afficher les dépréciés »). |
| RG-DEP-09 | Rétablir un stratégique est refusé si le plafond est atteint (`maximum_strategiques_atteint`, 409). Rétablir un opérationnel dont le stratégique est déprécié est refusé (`strategique_deprecie`) : on le rattache d'abord à un stratégique actif. |
| RG-DEP-10 | Déprécier un stratégique qui a des opérationnels actifs exige un choix : `{ mode: 'deprecier' }` (cascade, `cascade = <stratégique>`, résultats clés compris) ou `{ mode: 'rattacher', vers: EnjId }` (stratégique actif, autre que lui : le lien `repond_a` de chaque opérationnel est remplacé). Sans choix : `choix_operationnels_requis` avec la liste. Remplace `strategique_avec_operationnels`. Rétablir le stratégique rétablit les opérationnels emportés par cascade, dans la limite des règles ci-dessus. |

Codes neutres ajoutés à `erreur.ts` : `cible_depreciee`, `enjeu_rattache` (`{ id, liens }`), `choix_operationnels_requis` (`{ id, operationnels }`), `parent_deprecie`, `strategique_deprecie`. `enjeu_abandonne` et `strategique_avec_operationnels` sont retirés (textes gardés pour relire les anciens journaux).

### 2.3 Commandes (`application/src/commandes/depreciation-enjeux.ts`)

```ts
deprecierEnjeu({ id: EnjId, motif, empreinte?, operationnels?: { mode: 'deprecier' } | { mode: 'rattacher'; vers: EnjId } })
retablirEnjeu({ id: EnjId, motif?, empreinte? })
deprecierResultatCle({ enjeu: EnjId, resultat: string, motif, empreinte? })
retablirResultatCle({ enjeu: EnjId, resultat: string, motif?, empreinte? })
```

- Une écriture par enjeu touché, sous le verrou d'écriture, dans l'ordre : opérationnels (rattachés ou dépréciés), puis l'enjeu. Rejouer termine le travail (un opérationnel déjà rattaché ou déprécié est sauté).
- Notes d'écriture `deprecierEnjeu`, `retablirEnjeu`, `deprecierResultatCle`, `retablirResultatCle`, avec le motif ; un opérationnel emporté porte `deprecierEnjeu` avec le motif du stratégique. Libellés d'historique dans `locales/fr/historique.json`.
- Droits contrôlés dans le use case : **architecte (admin)**, comme `creerEnjeu`, `ajouterResultatCle` et `changerStatut`. Le lecteur jamais.
- Empreinte : `conflit_modification` si l'enjeu a changé depuis la lecture de l'aperçu.
- `retirerResultatCle` et sa route sont **retirés** (aucun écran ne les appelle ; règle « jamais supprimer »).

### 2.3 bis Supprimer un enjeu rattaché à rien (décision du porteur, 18 décembre 15h01)

```ts
supprimerEnjeu({ id: EnjId, motif, empreinte? })
```

| RG | Règle |
|---|---|
| RG-DEP-11 | Permis seulement si l'enjeu n'a **aucun lien entrant** (index : gap `sert`, initiative `sert`, opérationnel `repond_a`, décision, quel que soit l'état de la source, dépréciée ou close comprise) et **aucun lien sortant** sauf le `repond_a` d'un opérationnel vers son stratégique. Sinon : `enjeu_rattache` avec la liste des liens (type, ID, titre si lisible), et le geste servi dit « Dépréciez-le ». |
| RG-DEP-12 | Arbre : un stratégique qui a au moins un opérationnel, actif ou déprécié, n'est jamais supprimable (`enjeu_rattache`, lien `repond_a` entrant). Une feuille opérationnelle se supprime ; ses résultats clés partent avec elle (ils sont embarqués et ne sont liés à rien d'autre). Les codes `O1.n` des suivants se recalculent. |
| RG-DEP-13 | Supprimer un enjeu actif ou déprécié est permis aux mêmes conditions ; supprimer libère une place sous le plafond. Motif obligatoire (1 à 500 caractères). |

- Écriture : note d'écriture `supprimerEnjeu` avec le motif sur une dernière version, puis suppression du fichier par le dépôt (sa dernière version reste dans `_historique/`, comme pour une capacité), puis retrait de l'index ; sous le verrou d'écriture, empreinte vérifiée, rejouable.
- Droits : architecte (admin). Geste servi `gestes.supprimer` sur la fiche et l'arbre (raisons : `role`, `enjeu_rattache`). Le front n'affiche « Supprimer » que si le serveur le permet ; sinon « Déprécier » seul.
- Un résultat clé ne se supprime pas : il se déprécie (`retirerResultatCle` reste retiré).

### 2.4 Lectures

- **`apercuDepreciationEnjeu`** (`GET /stakes/{id}/deprecation/preview`, `?resultat=` pour un résultat clé) : `{ geste, resultatsCles: [{ id, libelle }], operationnels: [{ id, code, titre }] | null, strategiquesCibles: [{ id, code, titre }], alertes: number, empreinte }`, ce que la fenêtre affiche, sans rien écrire.
- **Fiche de l'enjeu** : `depreciation` (date, nom de l'auteur résolu, motif), `gestes.deprecier` / `gestes.retablir` / `gestes.supprimer` (`Geste` avec raison : `role`, `etat_incompatible`, `maximum_strategiques_atteint`, `strategique_deprecie`) ; chaque résultat clé porte les siens (`parent_deprecie`).
- **Fiches des objets liés** (gap, initiative, enjeu opérationnel) : `alertesLiens` (RG-DEP-07). Le résumé d'un enjeu cible (`ResumeObjet`) gagne `deprecie: { le } | null` pour griser l'`IdLink`.
- **Arbre des enjeux** (`lireArbreEnjeux`, `GET /enjeux/arbre`) : actifs par défaut ; `deprecies=inclure` renvoie aussi les dépréciés, à leur place, marqués, et `compteurs.deprecies` ; la progression ignore les résultats clés dépréciés ; `bandeauPlafond` porte `maximum_atteint` et le conseil `deprecier_pour_creer`.
- **Liste des enjeux** (`listerObjets` type `enjeu`, export) : critère `deprecies` = `masquer` (défaut) | `inclure` | `seulement`, compté par le serveur.
- **Recherche de cible** (`RechercheObjet`, `ReferenceRecherche`, assistant) : un enjeu déprécié n'est jamais proposé comme cible d'un nouveau lien ; il reste trouvable dans la recherche générale (badge « déprécié »).
- **Flash** : bloc liste `liens_deprecies` (« À revoir : liens vers des enjeux dépréciés »), une ligne par objet du périmètre qui porte au moins une alerte RG-DEP-07 : l'admin (architecte) voit tous les objets ; le porteur et le manager portfolio, les gaps et initiatives de leurs initiatives et portefeuilles ; les autres profils n'ont pas le bloc.

### 2.5 Front

- Composants communs (réutilisables plus tard, mais branchés sur les seuls enjeux) : `PastilleDepreciee` (pastille « déprécié » + date en infobulle), classe `.deprecie` (texte grisé, jetons `--deprecie-texte`, `--deprecie-fond` dans les quatre thèmes, contraste ≥ 4,5:1 vérifié), `DialogueDeprecier` (motif obligatoire, aperçu servi), `AlertesLiens` (« Lien vers l'enjeu <code · titre>, déprécié le <date> : à remplacer ou retirer », l'ID en `IdLink`).
- **Écran Enjeux** : clic sur une carte stratégique ou opérationnelle (ou sur son titre) → `/fiches/<ENJ-xx>` ; le code (`S1`, `O1.3`) devient un `IdLink`. Case « Afficher les dépréciés (n) » en tête de page. Bandeau « maximum atteint » + « Dépréciez un enjeu stratégique pour en créer un autre. ».
- **Fiche de l'enjeu** : « Déprécier » / « Rétablir », et « Supprimer » pour un enjeu rattaché à rien, dans « Autres actions » selon les gestes servis ; la fenêtre de suppression demande le motif et rappelle que les résultats clés partent avec l'enjeu. La fenêtre d'un stratégique propose, pour ses opérationnels actifs, « Les déprécier aussi » ou « Les rattacher à » (choix parmi `strategiquesCibles`).
- **Résultats clés** : « Déprécier » sur la carte (menu du résultat) et dans `FenetreEnjeu` / `DialogueResultatCle` ; un résultat déprécié est replié sous « Résultats clés dépréciés (n) », grisé, sans barre de progression, avec « Rétablir ».
- **Objets liés** : `AlertesLiens` sur les fiches gap, initiative et enjeu opérationnel ; `IdLink` grisé vers un enjeu déprécié dans les listes de liens.
- Maquette (`packages/maquette`) : le faux serveur exécute les mêmes commandes ; scénario Enjeux enrichi (un stratégique déprécié, un résultat clé déprécié, une initiative et un gap avec l'alerte). Test de concordance obligatoire (lectures, déprécier, refus `cible_depreciee`, rétablissement refusé au plafond).

### 2.6 Assistant

`decrireModele` expose la dépréciation en lecture (« déprécié le … ») ; les quatre commandes sont proposables par l'assistant (carte puis clic), avec les mêmes droits. Le modèle ne pose jamais `depreciation` lui-même.

## 3. Écarts volontaires à la demande

- Règle 4 (« alerte sur chaque objet lié ») : l'alerte va à l'objet qui **porte** le lien (gap, initiative, opérationnel), parce que c'est sur sa fiche qu'on peut « remplacer ou retirer » le lien. Un enjeu qui vise une capacité ne met pas d'alerte sur la capacité.
- Codes d'enjeu : déprécier `S1` renumérote les suivants (comportement actuel avec l'abandon). Le déprécié s'affiche par son ID (`ENJ-04`). À regarder sur la maquette.

## 4. Sécurité

Contrôle des droits dans les quatre use cases ; entrées validées par zod (ID, motif borné, choix des opérationnels) ; motif en texte brut, échappé au rendu ; une alerte ne nomme un objet que si l'utilisateur peut le lire ; un refus est journalisé sans le motif.

## 5. Conversion des données (étape de migration `depreciation_enjeux`)

- En fin d'`ETAPES_MIGRATION` (`adaptateurs/fichiers/src/migration.ts`), idempotente, à blanc possible, journal par codes et ID.
- Enjeu `abandonne` → `statut: valide`, `depreciation: { le: modifie_le, par: modifie_par, motif: 'Abandonné avant le 18 décembre 2026', cascade: null }` (`abandon_vers_depreciation`) ; ses résultats clés deviennent dépréciés par cascade. Un opérationnel actif rattaché à un stratégique abandonné garde son lien et reçoit l'alerte (aucun choix fait à sa place, `a_saisir` : `operationnel_a_rattacher`).
- **Lecture tolérante** (`format.ts`) : une version archivée ou un référentiel non migré se lit au modèle courant ; l'API doit tourner sur un référentiel migré. Les seeds (`seeds/jeux-demo/*`), `jeu.json` de la maquette et les fixtures sont régénérés.

## 6. Découpage en étapes

| Étape | Contenu | Modèle | Tests ciblés |
|---|---|---|---|
| D1 | Domaine : `Depreciation`, champs de l'enjeu et du résultat clé, `StatutEnjeu` sans `abandonne` + lecture tolérante, RG-DEP-01 à 10, erreurs | Sonnet | domaine enjeux, cycles de vie, liens |
| D2 | Application et API : quatre commandes et `supprimerEnjeu` (RG-DEP-11 à 13), aperçu, fiche (gestes, alertes), arbre, liste, plafond, progression, `cible_depreciee` dans `gererLien` et `commun.ts`, Flash `liens_deprecies`, retrait de `retirerResultatCle` | Sonnet | use cases en mémoire, routes |
| D3 | Front (§ 2.5), maquette et concordance ; aperçu republié ; **validation du porteur** | Sonnet | composants touchés, concordance enjeux |
| D4 | Étape de migration, seeds et `jeu.json` régénérés | Sonnet | migration, lecture tolérante |
| D5 | Relecture Opus (droits, règles serveur, accessibilité, tests), versement | Opus | suite complète seulement à la remontée vers `develop-cadre` |

Tests demandés par le porteur : déprécier puis rétablir (D2) ; suppression permise d'un enjeu rattaché à rien, refusée pour un gap, une initiative ou un opérationnel lié, refusée pour un stratégique qui a des opérationnels, feuille opérationnelle supprimée avec ses résultats clés (D2) ; alerte sur chaque objet lié (D2) ; nouveau lien refusé (D1, D2) ; cascade sur les sous-objets (D1, D2) ; progression sans le résultat clé déprécié (D1) ; plafond libéré, rétablissement refusé au plafond (D2) ; clic sur une carte → fiche (D3).

## 7. Question au porteur

- **Q1 — Le bloc « À revoir » du Flash** : qui le voit ? Recommandé : l'architecte voit tous les objets qui citent un enjeu déprécié ; le porteur et le manager portfolio, ceux de leurs initiatives ; les autres profils rien.

## 8. Réponses

- 18 décembre 15h01 : périmètre restreint aux enjeux et à leurs résultats clés (« on ne fait ça que sur les enjeux »). Les questions sur les autres types, les statuts « retirée », les suppressions existantes et les droits tombent (droits : architecte, comme les autres gestes sur les enjeux).
- 18 décembre 15h01 : « on autorise la suppression sur un enjeu rattaché à rien », « attention à l'arbre ! » → RG-DEP-11 à 13 (§ 2.3 bis) : aucun lien hors le `repond_a` de la feuille vers son stratégique ; un stratégique avec des opérationnels ne se supprime jamais.
- 18 décembre 15h03 : Q1 tranchée, bloc « À revoir » du Flash : admin tout, porteur et manager portfolio les leurs, autres profils rien.
