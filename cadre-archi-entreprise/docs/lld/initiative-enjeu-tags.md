# LLD — Lien direct initiative → enjeu, tags « famille : valeur », export de la liste

**Base** : `epic/UX-E05-refonte-adherences` (tête e0b09d98) · **Maquette validée** : PR 18 (commit a7f70eb8), validée par le porteur le 10 décembre 2026 · **Date** : 10 décembre 2026.

**Mis en œuvre** par la branche `claude/project-thread-wfwlo3` (vers `epic/UX-E05-refonte-adherences`).

Écarts à la présente LLD, tels que réalisés :
- port `EcrivainCsv` (écriture csv) à côté de `EcrivainClasseur` ;
- l'export est rendu en base64, comme les autres exports ;
- Paramétrage › Tags calcule sur la liste : la route `tags/parc` existe, mais le front ne l'utilise pas ;
- les gaps abandonnés sont ignorés pour « via un gap » (enjeux servis, filtre `enjeu` de la liste, RG-IEJ-04), comme l'arbre ;
- les bornes des tags (RG-TAG-03) ne sont contrôlées que quand les tags changent (`modifierObjet`, `transformerTags`, import), pas à toute écriture ; RG-IEJ-03 et RG-IEJ-04 s'appliquent aussi à l'import ;
- la trace d'export porte une nature (`referentiel` ou `liste`) : `export_liste` au journal pour la liste.

Pas d'ADR projet : les décisions sont notées ici, puis dans `docs/conventions/typage.md` (étape L6).

Données : les exemples de ce document sont fictifs. Le jeu réel qui a motivé ce chantier reste hors du dépôt ; seuls des noms de colonnes génériques (« axe », « pilier ») sont cités.

## 0. En bref

- **Lien direct `initiative sert enjeu`** : on réutilise le lien `sert` (déjà `gap sert enjeu`, `application sert capacite`), sans attribut (`couverture` toujours nulle). Facultatif, plusieurs enjeux par initiative, stratégique ou opérationnel. Le gap reste possible en plus. Aucun effet sur les résultats clés.
- **Enjeux servis** d'une initiative : une requête serveur rend la liste « direct » et « via un gap », chaque enjeu une seule fois. Elle remplace la simulation de la maquette (`/api/enjeux-servis`).
- **Tags** : aucun changement de modèle (le champ `tags` reste une liste de textes). La convention « Famille : valeur » passe du front au domaine. La liste des initiatives reçoit les tags du serveur (fin des N appels de fiche). Renommer une famille ou fusionner des valeurs devient **une commande serveur, tout ou rien**, réservée à l'architecte.
- **Export de la liste** : une requête serveur produit le fichier (xlsx ou CSV) à partir des mêmes filtres et des colonnes affichées, sur les seules initiatives visibles. Le CSV construit par le navigateur disparaît.
- **Import** : feuille `initiatives`, deux colonnes de plus, `enjeux` (lien `sert`) et `tags`.
- **Conversion des données** : aucune (lien nouveau, tags inchangés).
- **Questions au porteur** (§ 7) : Q1 lien du pilier à l'import (tranchée : axe seulement, pilier pour un projet sans axe), Q2 tags des autres types (tranchée : initiatives seulement). Plus aucune question ouverte : le développement peut démarrer.

## 1. Inventaire de l'existant

### 1.1 Le modèle aujourd'hui

| Élément | Où | Contenu |
| --- | --- | --- |
| Lien `sert` | `domaine/src/liens.ts` | attribut `couverture` (`totale`, `partielle`, nul). Couples `gap → enjeu`, `application → capacite`. |
| Initiative → enjeu | `couples.ts` | **aucun couple direct**. Chemin unique : `initiative vise gap`, puis `gap sert enjeu`. |
| Liens gérables | `liens-gerables.ts` | initiative : `vise gap`, `touche application`, `evaluee_sur regle`. |
| Droits | `securite/permissions.ts` | `gererLien` et `modifierObjet` : architecte partout, porteur sur ses initiatives (contrôlé dans le use case). Lectures : tout rôle reconnu, filtrées par `tousVisibles`. |
| Filtre « par enjeu » | `requetes/lister.ts` | `enjeu=ENJ-NN` : gaps qui le servent, initiatives qui visent un de ces gaps. Ignore donc tout lien direct. |
| Tags | `domaine/src/objets/commun.ts` | `tags: string[]` sur tous les objets, texte libre, modifiable par `modifierObjet`. Absent de la liste (`extrait` ne garde que les textes et nombres de `COLONNES_LISTE`). |
| Export xlsx | `adaptateurs/xlsx` (`EcrivainXlsx`, port `EcrivainClasseur`) | valeurs seules, jamais de formule, texte « injectable » neutralisé. Sert aux exports de lecture et au fichier d'arbitrage. |
| Import | `application/src/import/gabarits.ts`, feuille `initiatives` | colonnes `gapsVises`, `applicationsTouchees`… ; ni enjeu, ni tags. |

### 1.2 Ce que la maquette simule (à remonter)

| Simulé | Où | Devient |
| --- | --- | --- |
| Liens directs dans une table en mémoire du navigateur, écrits par architecte et porteur | `maquette/src/simulation-enjeux-servis.ts`, routes manuelles `GET/POST /api/enjeux-servis` dans `serveur.ts` | couple `initiative sert enjeu`, `gererLien`, requête `enjeuxServis` |
| « Via un gap » recalculé par N appels `objets?type=initiative&enjeu=…` | idem | calcul en une passe dans `enjeuxServis` |
| Tags du parc : liste, puis une lecture de fiche par initiative | `front/composables/useTagsParc.ts` | colonne `tags` de la liste, requête `parcTags` |
| Renommer, fusionner : une `modifierObjet` par initiative, depuis le navigateur ; un échec laisse le parc à moitié converti | `front/components/parametrage/OngletTags.vue` | commande `transformerTags`, tout ou rien |
| Export CSV construit dans le navigateur ; xlsx annoncé, non fait | `front/utils/export-tableau.ts`, `ListeInitiatives.vue` | requête `exporterListe` |

Déjà réel dans la maquette : la saisie des tags sur la fiche (`modifierObjet`), le filtre `enjeu` « via un gap », l'arbre des enjeux.

## 2. Modèle cible

### 2.1 Lien direct

- Couple ajouté : `['initiative', 'sert', 'enjeu']`.
- `LIENS_GERABLES.initiative` : `{ lien: 'sert', cibles: ['enjeu'] }`.
- Pourquoi `sert` et pas un nouveau lien : l'écran dit déjà « Enjeux servis », le verbe est celui du gap vers l'enjeu, et un lien existant garde l'index des liens entrants, l'historique, la fiche, `gererLien`, l'export du référentiel et la cohérence sans rien ajouter.
- L'attribut `couverture` n'a pas de sens ici : la cohérence le veut nul sur ce couple.

### 2.2 Règles métier (toutes dans le serveur)

| Code | Règle | Où |
| --- | --- | --- |
| RG-IEJ-01 | `initiative sert enjeu` : `couverture` nulle. Refus `couverture_sur_initiative`. | `erreursCoherence` |
| RG-IEJ-02 | Pas deux fois le même enjeu sur une initiative (déjà vrai pour tout lien). Au plus **10** enjeux directs par initiative (garde-fou, `trop_d_enjeux`) ; à ajuster sans question. | `erreursCoherence` |
| RG-IEJ-03 | Ajout refusé vers un enjeu `abandonne` (`enjeu_abandonne`). Un lien existant reste quand l'enjeu est abandonné ensuite ; la lecture l'affiche, barré. | `gererLien` (ajout seulement) |
| RG-IEJ-04 | Ajout direct refusé si l'initiative sert déjà cet enjeu via un de ses gaps (`deja_servi_via_gap`), comme la case grisée de la maquette. L'inverse (gap posé après un lien direct) reste permis : les deux coexistent et l'enjeu n'est compté qu'une fois. | `gererLien` (ajout seulement) |
| RG-IEJ-05 | Aucun effet sur les résultats clés, la progression, les alertes de l'arbre (« sans gap » reste une alerte sur les gaps) ni sur l'arbitrage. | — |
| RG-IEJ-06 | Comptage : une initiative compte **une fois par enjeu**, qu'elle le serve en direct, via un gap ou les deux. Un enjeu stratégique ne compte que ses liens directs (pas de remontée depuis ses opérationnels). | `enjeuxServis`, filtre `enjeu` de `listerObjets` |
| RG-TAG-01 | Analyse d'un tag : `Famille : valeur`, espaces réduits, comparaison sans casse ni accents (`cleTag`). Sans « : », pas de famille. Fonctions pures dans le domaine (`domaine/src/tags.ts`), reprises du front tel quel. | domaine |
| RG-TAG-02 | Les tags n'entrent dans aucun calcul : ni arbitrage, ni budget, ni roadmap, ni assistant. | — |
| RG-TAG-03 | Un tag fait au plus 80 caractères, une famille 40 ; au plus 30 tags par objet. Refus `validation` sinon. Les fichiers existants hors bornes restent lisibles (lecture tolérante), seule une écriture est contrôlée. | schéma `commun.ts` (écriture) |

### 2.3 Commandes et requêtes

| Nom | Entrée | Droits | Remarque |
| --- | --- | --- | --- |
| `gererLien` (existante) | `lien: { type: 'sert', cible: EnjId }`, `action` | architecte, porteur sur ses initiatives | RG-IEJ-01 à 04 ; une écriture par enjeu ajouté ou retiré, comme aujourd'hui depuis la fiche |
| `enjeuxServis` (requête) | `initiative: IniId` | tout rôle qui voit l'initiative | `{ lignes: { id, code, titre, niveau, statut, lien: 'direct' \| 'via_gap' }[] }`, codes `S1`, `O1.2` repris de l'arbre (RG-ENJ-08), un enjeu une fois (direct l'emporte) |
| `listerObjets` (étendue) | filtre `enjeu` | inchangés | initiatives : liens directs **ou** via gap (RG-IEJ-06) ; gaps : inchangé |
| `listerObjets` (étendue) | — | inchangés | chaque ligne porte `tags: string[]` (tous types, déjà lisibles dans la fiche) |
| `parcTags` (requête) | `type: 'initiative'` | tout rôle | familles, valeurs et comptes calculés par le serveur sur les objets **visibles** (`famillesDuParc`) ; remplace `useTagsParc` |
| `transformerTags` (commande) | `type: 'initiative'`, `transformation` : `renommer_famille {de, vers}`, `fusionner_valeurs {famille, de[], vers}`, `supprimer_valeur {famille, valeur}` | **architecte** | tout ou rien (§ 2.4) ; renvoie `{ modifies: n }` |
| `exporterListe` (requête) | `type: 'initiative'`, `format: 'xlsx' \| 'csv'`, filtres de la liste (`statut`, `filtres`, `enjeu`, `tags: { famille, valeurs[] }[]`, `recherche`), `colonnes: string[]` | tout rôle | § 2.5 |

Routes : `POST /commandes/transformerTags` ; `GET /enjeux-servis?initiative=…`, `GET /tags/parc?type=initiative`, `POST /exports/liste` (POST parce que l'entrée est un objet ; rien n'est écrit). Les routes manuelles de la maquette disparaissent et le test de concordance les couvre.

### 2.4 Renommer, fusionner : tout ou rien

Le dépôt n'a pas d'écriture groupée. On reprend le schéma de `passage-exercice.ts` :

1. Verrou global d'écriture.
2. Lecture de toutes les initiatives concernées, calcul des nouvelles listes (`transformerTags`), validation de chacune par le schéma. Aucune écriture si une seule est refusée (`validation`, avec les ID).
3. Écritures une à une, avec une note de modification commune (`tags : renommer « Impact » en « Impacts »`). Si une écriture échoue, les objets déjà écrits sont réécrits dans leur état d'avant (index compris), puis erreur `transformation_interrompue`.
4. Journal : une entrée par objet, plus une entrée de synthèse.

Portée : **toutes** les initiatives, y compris celles qu'un filtre de portefeuille cacherait à l'écran, car l'architecte voit tout. Une initiative dont l'état interdit la modification (`estModifiable` faux, par exemple close) est quand même convertie : les tags sont un classement, pas un contenu figé. Ce choix est noté ici pour la relecture.

### 2.5 Export de la liste

- Le serveur **refait la liste** avec les filtres reçus (mêmes fonctions que `listerObjets`, donc mêmes droits et même visibilité), puis garde les colonnes demandées, dans l'ordre reçu. Il n'accepte aucune ligne venant du navigateur.
- Colonnes admises : `id`, `titre`, `statut`, les `COLONNES_LISTE.initiative`, `enjeux_servis` (codes, séparés par « , »), et une colonne par famille de tags (`tag:<Famille>`, valeurs séparées par « , »). Toute autre clé : `validation` `colonne_inconnue`.
- xlsx : `EcrivainClasseur` (une feuille `initiatives`, ligne d'en-tête avec les libellés français, valeurs seules, texte injectable neutralisé). CSV : séparateur « ; », UTF-8 avec BOM, même neutralisation (fonction déplacée du front vers l'adaptateur xlsx/csv).
- Nom : `initiatives-<date>.xlsx`. Rien n'est stocké. Journal d'accès : une ligne (`exporterListe`, nombre de lignes), comme les autres exports.
- Plafond : 5 000 lignes (au-delà, `trop_de_lignes`).

### 2.6 Sécurité

- Lectures : `enjeuxServis`, `parcTags` et `exporterListe` partent de `tousVisibles` : aucun objet hors du périmètre de lecture n'est lu, compté ni exporté. Un enjeu non visible n'apparaît pas dans « Enjeux servis ».
- Écritures : le lien direct suit `gererLien` (porteur limité à ses initiatives, contrôlé dans le use case) ; `transformerTags` est réservé à l'architecte ; la saisie des tags sur la fiche reste `modifierObjet`.
- Entrées en zod strict : ID au motif, longueurs bornées, listes bornées (colonnes ≤ 60, valeurs de filtre ≤ 50).
- Assistant : rien en V1. Il ne pose ni lien direct ni tag.

## 3. Conversion des données

Aucune étape de migration :

- Le lien direct est nouveau : aucune initiative n'en porte. Les liens `gap sert enjeu` ne bougent pas.
- Les tags existants restent tels quels. Ceux qui n'ont pas de « : » s'affichent sans famille, comme dans la maquette.
- Seeds et `jeu.json` : le scénario `scenario-tags.ts` pose ses liens directs par `gererLien` (et plus dans la table en mémoire). `simulation-enjeux-servis.ts` est supprimé.

## 4. Import

Feuille `initiatives` du gabarit, deux colonnes facultatives :

| Colonne | Genre | Effet |
| --- | --- | --- |
| `enjeux` | `ids` | lien `sert` vers chaque enjeu (`ENJ-NN`, stratégique ou opérationnel) ; RG-IEJ-01 à 04 appliquées à la revue |
| `tags` | `textes` | champ `tags`, une valeur par élément (« Impact : finance; Data : produit ») ; RG-TAG-03 à la revue |

La correspondance d'un fichier client vers ces colonnes (axe → enjeu opérationnel, pilier → stratégique, colonnes annexes → tags) se fait **avant** l'import, dans la conversion vers le gabarit, comme pour les portefeuilles. Cadre ne connaît ni axe ni pilier. Les enjeux doivent exister avant l'import des initiatives (même classeur, feuille `enjeux` lue d'abord, ou déjà dans Cadre). Q1 tranchée (a) : un projet qui a un axe reçoit le seul lien vers l'enjeu opérationnel ; un projet sans axe reçoit un lien direct vers le stratégique de son pilier.

Export du référentiel : le lien `sert` est exporté par la feuille `initiatives` (colonne `enjeux`), les tags aussi.

## 5. Effets sur les autres écrans

| Écran | Effet |
| --- | --- |
| Fiche initiative | « Enjeux servis » branché sur `enjeuxServis` et `gererLien` ; carte Tags inchangée |
| Liste des initiatives | tags reçus du serveur ; export via `exporterListe` ; filtres de tags restent calculés dans le navigateur sur les lignes reçues, et sont envoyés tels quels à l'export |
| Paramétrage › Tags | `parcTags` et `transformerTags` (un seul appel, bilan rendu par le serveur) |
| Enjeux | inchangé dans ce lot (le lien « voir les initiatives » utilise le filtre `enjeu`, qui compte maintenant les liens directs) |
| Matrice des gaps, Budget, Arbitrage, Roadmap, rendu Python | inchangés |

## 6. Découpage en étapes

Chaque étape passe style, types et les tests de ce qu'elle touche ; la suite complète une seule fois, à la remontée vers `develop-cadre`.

| Étape | Contenu | Agent |
| --- | --- | --- |
| L1 Domaine | couple et lien gérable ; cohérence RG-IEJ-01, 02 ; `tags.ts` (analyse, `famillesDuParc`, `transformerTags`, bornes RG-TAG-03) | dev-back |
| L2 Application | `gererLien` RG-IEJ-03, 04 ; `enjeuxServis` ; filtre `enjeu` et `tags` de `listerObjets` ; `parcTags` ; `transformerTags` tout ou rien ; `exporterListe` ; droits | dev-back |
| L3 Adaptateurs et API | écriture CSV déplacée dans `adaptateurs/xlsx` ; routes ; sorties ; import (`enjeux`, `tags`) | dev-back |
| L4 Maquette et front | suppression de `simulation-enjeux-servis.ts` et des routes manuelles ; scénario sur `gererLien` ; `useTagsParc` sur `parcTags` ; `OngletTags` sur `transformerTags` ; export sur `exporterListe` ; test de concordance ; captures | dev-front |
| L5 Relecture | sécurité, droits, règles calculées, accessibilité, tests ; versement dans la branche commune | audit (Opus) |
| L6 Docs | `typage.md` (couple, tags), `SYNTHESE.md` | dev-back |

L1 → L2 → L3 en séquence, puis L4, L5. Fichiers partagés avec d'autres chantiers : `securite/permissions.ts`, `api/src/routes.ts`, `api/src/sorties.ts` (ajouts en fin de bloc seulement, pour limiter les conflits).

## 7. Questions ouvertes au porteur

- **Q1 — Pilier à l'import. Tranchée le 10 décembre 2026 : (a).** Le fichier source donne un axe (enjeu opérationnel) et un pilier (stratégique) par projet. (a) L'import ne pose que le lien vers l'enjeu opérationnel ; le stratégique se lit par l'opérationnel, et le pilier ne sert que pour un projet **sans axe** (lien direct vers le stratégique). (b) L'import pose les deux liens à chaque fois. Recommandation : (a), parce que (b) double chaque lien sans rien apprendre de plus et gonfle le compte du stratégique.
- **Q2 — Tags des autres types. Tranchée le 10 décembre 2026 : (a).** (a) Facettes (colonnes, filtres, export, Paramétrage › Tags) sur les **initiatives seulement** dans ce lot ; les autres types gardent leurs tags simples. (b) Même traitement pour les applications dès ce lot. Recommandation : (a), la maquette validée ne couvre que les initiatives, et le reste se branche plus tard sans changer le modèle (`type` est déjà un paramètre des requêtes).
