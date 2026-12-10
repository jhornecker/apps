# LLD — Enjeux à deux niveaux et résultats clés (OKR)

**Base** : `epic/UX-E05-refonte-adherences` (tête a20d08f3) · **Maquette validée** : branche `maquette/enjeux` (sauvegarde `claude/project-thread-az1o39`, commit 828fdb01), images `docs/maquettes/08_enjeux_hierarchie.png` et `08b_enjeux_creation_gap.png` · **Date** : 9 décembre 2026 · **Validation de la maquette par le porteur** : 9 décembre 2026.

**Mis en œuvre** par la PR 5 (`epic/UX-E05-refonte-adherences`, commit 125c12b6). En cas d'écart, le code, `docs/conventions/typage.md` et `docs/conventions/stockage.md` font foi.

Pas d'ADR projet (décision du porteur du 3 décembre 2026) : les décisions sont notées ici, puis dans `docs/conventions/typage.md` et `docs/conventions/stockage.md` (étape E6).

## 0. En bref

- **Un seul type `enjeu`**, avec un champ `niveau` (`strategique`, `operationnel`) et un nouveau lien `repond_a` (opérationnel → stratégique, un seul). Pas de nouveau type : un enjeu stratégique a les mêmes champs (titre, porteur, horizon, statut) et un nouveau type dupliquerait la plomberie de 64 fichiers source.
- **Les résultats clés vivent dans l'enjeu opérationnel** (`resultatsCles`, tableau embarqué), comme les commentaires. Pas d'objet à part : un résultat clé n'a pas de cycle de vie propre, n'est la cible d'aucun lien (la maquette validée a retiré le « + gap » par résultat clé) et son historique est celui de l'enjeu.
- **Plafond des enjeux stratégiques** dans un nouveau fichier de paramétrage par client `parametrage/enjeux.yaml` (`maxStrategiques`, 4 par défaut), contrôlé par le serveur.
- **La progression est calculée par le serveur**, jamais saisie (Q2 tranchée). Le mode « calculé par Cadre » lit le référentiel à la lecture, par un catalogue fermé de calculs (Q3).
- **Conversion** : les enjeux existants deviennent `operationnel`, sans parent (« non rattachés », comme dans la maquette), leurs liens gap → enjeu ne bougent pas ; l'ancien `indicateur` devient un résultat clé `saisi` à compléter.
- **Questions au porteur** (§ 6) : Q1 échéance du gap, Q2 valeurs chiffrées ou texte, Q3 calculs de Cadre en V1. Elles sont posées une à une. Q1 tranchée : (a), champ échéance sur le gap (§ 2.8). Q2 tranchée : (a), nombres avec unité et progression calculée par le serveur (§ 2.3). Q3 tranchée : (a), les trois calculs du § 2.7. Plus aucune question ouverte : le développement peut démarrer.

## 1. Inventaire de l'existant

### 1.1 Le modèle aujourd'hui

| Élément | Où | Contenu |
| --- | --- | --- |
| Objet `enjeu` | `domaine/src/objets/enjeu.ts` | ID `ENJ-NN`, `statut` (`propose`, `valide`, `abandonne`), `origine` (`sdsi` validé d'emblée, `initiative` proposé), `porteur`, `indicateur` (texte libre ; nul = badge « sans indicateur »), `horizon` (année), champs communs. À plat : ni niveau, ni parent, ni valeur mesurée. |
| Liens | `domaine/src/liens.ts`, `couples.ts`, `liens-gerables.ts` | `gap sert enjeu` (couverture nulle), `enjeu vise capacite`. Aucun lien enjeu → enjeu. |
| Gap | `domaine/src/objets/gap.ts` | `statut`, `priorite`, `etatActuel`, `etatCible` (textes). **Pas d'échéance.** |
| Cycle de vie | `cycles-de-vie.ts` | `propose → valide | abandonne`, `valide → abandonne`. |
| Champs modifiables | `modifiable.ts` | `titre`, `origine`, `porteur`, `indicateur`, `horizon`, `tags`, `corps`. |
| Paramétrage | — | Aucun réglage d'enjeux par client. Les paramétrages existants sont des YAML sous `parametrage/` (`portefeuilles.yaml`, notation, notifications), lus par `adaptateurs/fichiers`. |
| Droits | `securite/permissions.ts` | `creerEnjeu`, `creerGap` : architecte ; `modifierObjet` : architecte et porteur ; lectures ouvertes à tout rôle reconnu. |

### 1.2 Où l'enjeu est utilisé (64 fichiers source, 45 de test)

| Zone | Fichiers | Ce qui change |
| --- | --- | --- |
| Domaine | `objets/enjeu.ts`, `liens.ts`, `couples.ts`, `liens-gerables.ts`, `coherence.ts`, `modifiable.ts`, `catalogue-saisie.ts`, `import.ts`, `export.ts`, `masse.ts`, `source-tableau.ts` | schéma, lien, règles de cohérence, champs modifiables, catalogue de saisie |
| Application | `commandes/referentiel.ts` (`creerEnjeu`, `creerGap`), `requetes/lister.ts`, `requetes/matrice-gaps.ts`, `requetes/decisions-en-attente.ts`, `import/gabarits.ts`, `chat/creation.ts`, `chat/outils-creation.ts`, `dossier/*`, `securite/permissions.ts` | nouvelles commandes, nouvelle requête `arbreEnjeux`, import et chat adaptés |
| API | `routes.ts`, `sorties.ts`, `scripts/generer-seeds.ts`, `scripts/generer-metamodele.ts` | routes ajoutées, seeds |
| Front | `pages/enjeux.vue` et `components/enjeux/*` (maquette), `utils/listes.ts`, `utils/fiches/configuration.ts`, `utils/liens.ts`, `locales/fr/*.json` | branchement sur les vraies routes, formatage des valeurs |
| Adaptateurs | `fichiers` (migration, nouveau paramétrage), `xlsx/langues/fr.ts` | étape de migration, `enjeux.yaml`, colonnes d'import |
| Rendu Python | `rendu/modeles.py` (`enjeux: list[RefTitre]`) | inchangé |
| Données | `seeds/referentiel/enjeux` (10), `maquette/src/jeu.json` (10), scénarios `scenario-gaps.ts`, `scenario-enjeux.ts` | régénérés |

### 1.3 Ce que la maquette simule aujourd'hui (à remonter)

Tout est dans `packages/maquette/src/enjeux-okr.ts`, qui disparaît à la fin :

| Simulé | Route de la maquette | Devient |
| --- | --- | --- |
| Arbre stratégique > opérationnel, codes S1, O1.1, nombre de gaps, enjeux non rattachés | `GET /api/enjeux/arbre` | requête `arbreEnjeux`, même route |
| Enjeu stratégique (en mémoire, plafond 4 en dur) | `POST /api/enjeux/strategique` | `creerEnjeu` avec `niveau: strategique` |
| Enjeu opérationnel sous un stratégique (objet réel, rattachement en mémoire) | `POST /api/enjeux/operationnel` | `creerEnjeu` avec `niveau: operationnel` et `strategique` |
| Résultat clé : libellé, mode, actuel et cible en texte, progression saisie (0 à 100) | `POST /api/enjeux/resultat-cle`, `…/modifier` | `ajouterResultatCle`, `modifierResultatCle`, `retirerResultatCle` |
| Échéance du gap écrite dans la description | — | selon Q1 |
| Droits : architecte seul | — | identiques, appliqués par `permissions.ts` |

Ce qui est **déjà réel** dans la maquette : la création des enjeux opérationnels et des gaps (`creerEnjeu`, `creerGap`), le rattachement de gaps existants (`gererLien` `sert`), le nombre de gaps (matrice des gaps).

## 2. Modèle cible

### 2.1 Enjeu

```ts
export const NiveauEnjeu = z.enum(['strategique', 'operationnel'])

export const Enjeu = z.strictObject({
  id: EnjId,
  type: z.literal('enjeu'),
  statut: StatutEnjeu,                       // inchangé
  niveau: NiveauEnjeu.default('operationnel'), // lecture tolérante des anciens fichiers
  origine: OrigineEnjeu,                     // un stratégique est toujours `sdsi`
  porteur: …, horizon: …,                    // inchangés
  resultatsCles: z.array(ResultatCle).max(5).default([]), // vide pour un stratégique
  ...champsCommuns,
})
```

- `indicateur` est **retiré** (converti en résultat clé, § 3). La lecture tolérante l'accepte encore le temps de la migration.
- Un enjeu stratégique ne porte ni résultat clé, ni gap (`gap sert`), ni capacité visée : il se lit à travers ses opérationnels.
- Le maximum de 5 résultats clés par enjeu opérationnel suit la remarque du porteur (« trop d'OKR, c'est mauvais ») ; à ajuster si besoin, sans question.

### 2.2 Lien `repond_a`

`lien('repond_a', {})`, couple `['enjeu', 'repond_a', 'enjeu']`, géré dans `liens-gerables.ts` (l'architecte rattache ou change de stratégique depuis la fiche ou l'écran). Le nom reprend les mots du porteur : « un enjeu opé répond à un enjeu stratégique ».

Pourquoi un lien plutôt qu'un champ `parent` : l'index donne déjà les liens entrants (les opérationnels d'un stratégique se lisent sans parcours), l'historique, la fiche et `gererLien` existent ; c'est la façon de relier deux objets partout ailleurs dans Cadre.

### 2.3 Résultat clé

```ts
export const ModeMesure = z.enum(['calcule', 'saisi', 'jalon'])
export const UniteResultat = z.enum(['pourcentage', 'nombre', 'euros', 'heures', 'minutes'])

export const ResultatCle = z.strictObject({
  id: z.string().regex(/^KR-\d{1,2}$/), // local à l'enjeu, posé par le code
  libelle: texte(120),
  mode: ModeMesure,
  unite: UniteResultat,          // `jalon` : sans objet, posé à `nombre`
  depart: z.number().nullable(), // valeur au moment où l'OKR est fixé
  actuel: z.number().nullable(), // `calcule` : toujours null en stockage, calculé à la lecture
  cible: z.number().nullable(),  // `jalon` : nombre d'étapes ; nulle seulement pour un résultat « à fixer » (§ 3)
  echeance: DateIso.nullable(),  // nulle : horizon de l'enjeu
  calcul: CodeCalcul.nullable(), // requis si `calcule`, nul sinon (Q3)
  misAJourLe: DateIso.nullable(),// date de la dernière valeur saisie, posée par le code
})
```

Q2 tranchée (a) : nombres avec unité. Le curseur de progression de la maquette disparaît (la progression est rendue par le serveur, RG-ENJ-07) ; le dialogue gagne l'unité et des champs numériques ; le front formate les valeurs (`Intl.NumberFormat`, libellés d'unité dans `locales/fr/enjeux.json`).

### 2.4 Paramétrage par client

`parametrage/enjeux.yaml`, lu comme `portefeuilles.yaml` (adaptateur `ParametrageEnjeuxFichiers`, rechargé à chaud, dernier fichier valide gardé) :

```yaml
max_strategiques: 4   # entier de 1 à 6, 4 par défaut si le fichier est absent
```

Port `LecteurParametrageEnjeux` dans `application`. Pas d'écran de paramétrage dans ce lot (l'écran Paramétrage est encore à revoir) : le fichier s'édite à la main, comme aujourd'hui pour les portefeuilles.

### 2.5 Règles métier (toutes dans le serveur)

| Code | Règle | Où |
| --- | --- | --- |
| RG-ENJ-01 | Au plus `max_strategiques` enjeux stratégiques non abandonnés. Refus `maximum_strategiques_atteint` (409). | `creerEnjeu` (seule la création peut dépasser : un enjeu abandonné ne revient pas, cycle de vie) |
| RG-ENJ-02 | Un opérationnel porte au plus un lien `repond_a`, vers un enjeu `strategique`. Un stratégique n'en porte aucun. | `erreursCoherence` : `repond_a_multiple`, `repond_a_hors_strategique` |
| RG-ENJ-03 | `gap sert` et `enjeu vise capacite` : seulement sur un opérationnel. | `erreursCoherence` : `gap_sur_strategique`, `capacite_sur_strategique` |
| RG-ENJ-04 | Résultats clés : seulement sur un opérationnel, 5 au plus ; `calcul` requis si et seulement si mode `calcule` ; `actuel` non stocké en mode `calcule` ; en `jalon`, `cible` entier ≥ 1 et `actuel` entier de 0 à `cible`. | schéma zod + `erreursCoherence` |
| RG-ENJ-05 | Le niveau ne change pas après création (`niveau` absent de `modifiable.ts`). Un stratégique se crée `valide`, origine `sdsi`. | `creerEnjeu`, `modifiable.ts` |
| RG-ENJ-06 | Abandonner un stratégique qui a des opérationnels non abandonnés est refusé (`strategique_avec_operationnels`) : on les rattache ailleurs ou on les abandonne d'abord. | `changerStatut` |
| RG-ENJ-07 | Progression = `(actuel − depart) / (cible − depart)`, bornée à 0–100 %, arrondie ; `depart` nul : `actuel / cible` ; `cible = depart` ou `actuel` nul : progression nulle (affichée « à mesurer »). Sens descendant (cible < départ) géré par la même formule. `jalon` : `actuel / cible`. | domaine, fonction pure `progressionResultat` |
| RG-ENJ-08 | Codes d'affichage `S1`, `O1.2`, `KR-1` : calculés à la lecture (stratégiques non abandonnés triés par ID, opérationnels triés par ID sous leur stratégique), jamais stockés ni acceptés en entrée. | `arbreEnjeux` |
| RG-ENJ-09 | Alertes de l'écran : opérationnel non rattaché, opérationnel sans résultat clé, résultat clé sans valeur, opérationnel validé sans gap (« Sans gap » de la maquette). | `arbreEnjeux` |

### 2.6 Commandes et requêtes

| Nom | Entrée | Droits | Remarque |
| --- | --- | --- | --- |
| `creerEnjeu` (étendue) | + `niveau` (défaut `operationnel`), + `strategique?: EnjId` (opérationnel seulement) | architecte | pose le lien `repond_a` ; RG-ENJ-01, 05 |
| `ajouterResultatCle` | `enjeu`, champs du résultat clé sans `id` ni `misAJourLe` | architecte | id `KR-n` posé par le code |
| `modifierResultatCle` | `enjeu`, `resultat`, champs | architecte | `misAJourLe` posé si `actuel` change |
| `retirerResultatCle` | `enjeu`, `resultat` | architecte | geste prévu dans le dialogue de modification (non dessiné dans la maquette, bouton « Retirer » en bas du dialogue) |
| `gererLien` `repond_a` | existant | architecte | rattacher un non-rattaché, changer de stratégique |
| `creerGap` (étendue) | selon Q1 : + `echeance` | architecte | inchangé sinon |
| `arbreEnjeux` (requête) | aucune | lecture ouverte | forme de `ArbreEnjeuxApi`, valeurs en nombres + unité, progression calculée, résultats `calcule` évalués |

Routes : `POST /commandes/<nom>` comme partout ; `GET /enjeux/arbre` gardée. Les routes propres à la maquette (`/enjeux/operationnel`, `/enjeux/strategique`, `/enjeux/resultat-cle…`) disparaissent ; le front appelle les commandes. Le test de concordance de la maquette couvre alors toutes les routes Enjeux.

### 2.7 Mode « calculé par Cadre »

Un calcul est un **code d'un catalogue fermé** dans le domaine, avec ses paramètres validés, évalué par l'application à la lecture sur le référentiel visible. Jamais de formule libre, jamais d'écriture : la valeur n'est pas stockée. Catalogue de la V1 (Q3 tranchée), d'après les exemples de la maquette :

| Code | Paramètres | Valeur |
| --- | --- | --- |
| `part_applications_etiquette` | `etiquette` | % d'applications actuelles portant l'étiquette (ex. « socle groupe ») |
| `part_applications_hors_support` | `critiques: boolean` | % d'applications (critiques) dont une technologie est hors support (règles de l'écran Technologies) |
| `part_applications_conformes` | `regle: RegId` | % d'applications évaluées conformes à la règle (ex. SSO) |

### 2.8 Échéance du gap (Q1, option a)

- `Gap.echeance` : `DateIso` nullable, nulle par défaut, **omise du fichier tant qu'elle est nulle** (aucune migration). Ajoutée à `modifiable.ts` (`gap`), au catalogue de saisie, à l'import (colonne `echeance` de la feuille Gaps) et à l'export.
- `creerGap` accepte `echeance` ; le panneau de la maquette la pré-remplit avec le 31 décembre de l'horizon de l'enjeu (ou l'échéance du résultat clé d'origine), modifiable. Elle n'est plus écrite dans la description.
- Matrice des gaps : colonne « Échéance » ; alerte `gap_echu` (gap `ouvert` ou `couvert` dont l'échéance est passée), calculée à la lecture, jamais bloquante.

### 2.9 Sécurité

- Lectures : `arbreEnjeux` ouverte à tout rôle reconnu, comme la liste des enjeux aujourd'hui. Les calculs lisent l'index par les mêmes ports que les autres requêtes ; aucun objet hors du périmètre de lecture n'est compté.
- Écritures : architecte seul (comme la maquette validée). Idée notée, pas lancée : laisser le porteur d'un enjeu mettre à jour la valeur actuelle de ses résultats clés saisis.
- Entrées validées par zod strict (longueurs bornées, nombres finis, ID au motif) ; aucun code d'affichage accepté en entrée.
- Assistant : il peut proposer un enjeu (niveau, stratégique de rattachement) par la carte de création existante, que l'humain confirme ; il ne crée ni ne modifie de résultat clé en V1, et ne fournit jamais de valeur mesurée.

## 3. Conversion des données

Étape de migration `enjeux_okr` dans `adaptateurs/fichiers/src/migration.ts`, sur le modèle des étapes existantes : idempotente, exécutable à blanc, journal par objet, `_historique/` jamais réécrit.

| Avant | Après | Journal |
| --- | --- | --- |
| enjeu sans `niveau` | `niveau: operationnel`, aucun `repond_a` (non rattaché) | `modifie` |
| `indicateur` non nul | un résultat clé `KR-1` : `libelle` = indicateur, mode `saisi`, unité `pourcentage`, `depart`, `actuel` nuls, `cible` à saisir | `a_saisir` (`cible`) |
| `indicateur` nul | aucun résultat clé | — |
| lien `gap sert enjeu` | inchangé | — |
| enjeu déjà converti | inchangé | `ignore` (`deja_migre`) |

Problème : `cible` est obligatoire dans le schéma. Pour ne rien inventer, la migration pose `cible: null` et le schéma accepte `cible` nul **seulement** si `actuel` et `depart` sont nuls aussi (résultat clé « à fixer », alerte RG-ENJ-09). Aucun chiffre n'est fabriqué.

Les enjeux stratégiques n'existent nulle part : chaque client les crée (3 à 4) puis rattache ses opérationnels depuis l'écran (bloc « non rattachés » de la maquette). Seeds et `jeu.json` : régénérés avec le jeu fictif de la maquette (3 stratégiques, 9 opérationnels) ; les 10 enjeux d'origine restent non rattachés dans la maquette pour montrer l'après-migration.

Lecture tolérante : `niveau` par défaut `operationnel`, `indicateur` accepté et ignoré jusqu'à la migration (comme pour les dérogations).

## 4. Effets sur les autres écrans

| Écran | Effet |
| --- | --- |
| Matrice des gaps | groupes inchangés (par enjeu opérationnel) ; titre du groupe préfixé du code du stratégique (`S2 › O2.1`). Pas de regroupement par stratégique dans ce lot. |
| Décisions en attente (groupe enjeu) | inchangé (passe par les gaps, donc par les opérationnels). |
| Liste et fiche d'un enjeu | colonne `niveau`, lien « répond à » ; `indicateur` retiré des colonnes de `lister.ts`. |
| Import xlsx | feuille Enjeux : colonnes `niveau` et `enjeu_strategique` ; `indicateur` retiré. Résultats clés non importés en V1. |
| Export | suit le schéma (`resultatsCles` exporté). |
| Rendu Python | inchangé. |

## 5. Découpage en étapes

Chaque étape passe lint, types, tests du paquet touché ; la suite complète à la fin (E7).

| Étape | Contenu | Agent |
| --- | --- | --- |
| E1 Domaine | `NiveauEnjeu`, `ResultatCle`, `ModeMesure`, `UniteResultat`, `CodeCalcul` ; lien `repond_a` et couple ; cohérence RG-ENJ-02 à 04 ; `progressionResultat` ; `modifiable.ts` ; schéma du paramétrage ; échéance du gap (Q1) | dev-back |
| E2 Stockage | `ParametrageEnjeuxFichiers` ; étape `enjeux_okr` à blanc puis réelle ; lecture tolérante | dev-back |
| E3 Application | `creerEnjeu` étendue, commandes des résultats clés, `changerStatut` RG-ENJ-06, requête `arbreEnjeux` et calculs, droits, chat | dev-back |
| E4 API | routes, sorties, seeds, métamodèle | dev-back |
| E5 Maquette et front | suppression de `enjeux-okr.ts` et des routes manuelles ; scénario sur les vraies commandes ; `jeu.json` ; front sur les commandes, valeurs formatées par le front (`Intl.NumberFormat`, unités dans `locales/fr/enjeux.json`) ; dialogue du résultat clé selon Q2 ; panneau de gap selon Q1 ; test de concordance Enjeux (obligatoire, `docs/conventions/tests.md`) ; captures | dev-front |
| E6 Autres usages et docs | matrice (préfixe), liste, import xlsx, `typage.md`, `stockage.md`, `SYNTHESE.md` | dev-back + dev-front |
| E7 Relecture | sécurité, droits, règles calculées, accessibilité, tests ; suite complète ; versement dans la branche commune | audit (Opus) |

E1 → E2 → E3 → E4 en séquence (domaine et ports d'abord) ; E5 et E6 en parallèle ensuite.

## 6. Questions ouvertes au porteur

- **Q1 — Échéance du gap. Tranchée le 9 décembre 2026 : (a).** (a) Ajouter un champ `echeance` (date, facultatif) au gap, pré-rempli depuis l'enjeu dans le panneau, affiché dans la matrice ; (b) ne rien ajouter et afficher en lecture l'horizon de l'enjeu. Recommandation : (a), parce que deux gaps d'un même enjeu n'ont pas forcément la même échéance et que la maquette écrit aujourd'hui l'échéance dans la description, ce qu'on ne veut pas garder.
- **Q2 — Valeurs des résultats clés. Tranchée le 9 décembre 2026 : (a).** (a) Nombres avec une unité (départ, actuel, cible) et progression calculée par le serveur ; (b) textes libres et progression saisie à la main, comme la maquette. Recommandation : (a), seule façon d'avoir une progression juste et un mode « calculé par Cadre ». Le dialogue de la maquette change un peu (unité, champs numériques, plus de curseur de progression).
- **Q3 — Calculs de Cadre en V1. Tranchée le 9 décembre 2026 : (a).** (a) Les trois calculs du § 2.7 ; (b) aucun calcul en V1, le mode « calculé » est affiché mais la valeur se saisit en attendant. Recommandation : (a), les trois exemples de la maquette s'appuient sur des données déjà dans Cadre (étiquettes, technologies, évaluations sur règle).
