# Spec d'epic — MVP-E06 · Import par gabarits

**Branche d'epic** : `epic/MVP-E06-import-par-gabarits` (depuis `develop-cadre`)

**Objectif** : charger les référentiels existants (règles, enjeux et gaps, plan projets, applications) **sans IA**, par des gabarits xlsx : production des gabarits (F01), puis dépôt, zone de préparation, revue objet par objet et intégration des seuls objets validés (F02). Côté serveur uniquement : l'écran « Import et revue » est celui de l'epic Écrans.
**Chaîne** : F01 dev-back → audit ; F02 complète (la spec d'epic tient lieu de LLD : ports, sécurité de lecture du fichier, zone de préparation). Un seul lot (deux features, F02 dépend de F01) ; audit en fin de lot.

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E06-L1` | F01 Gabarits xlsx · F02 Import et revue | F02 relit exactement ce que F01 produit (même description de colonnes, même socle OOXML) ; en séquence |

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| Description des gabarits | Une seule source : `application/src/import/gabarits.ts` décrit, pour chaque feuille, ses colonnes (clé = nom du champ du schéma, genre, obligatoire, codes autorisés tirés des énumérations zod du domaine). Elle sert à produire le gabarit, à lire le fichier et à valider : aucune colonne décrite deux fois |
| Gabarits | `regles` (feuille `regles`), `gaps-enjeux` (feuilles `enjeux` et `gaps`), `initiatives` (feuille `initiatives`), `applications` (feuille `applications`). Chaque fichier : une feuille d'aide (instructions, liste des codes neutres et de leur libellé) puis les feuilles de données. Ligne 1 = clés techniques (indépendantes de la langue, lues à l'import), ligne 2 = libellés et aide traduits (ignorés à la lecture), données dès la ligne 3. Noms de feuilles de données techniques, jamais traduits |
| Langues | Libellés, aide et libellés de codes dans `adaptateurs/xlsx/src/langues/<langue>.ts` (`fr` livré) ; un test vérifie qu'aucune colonne ni aucun code n'a de libellé manquant ou orphelin. « Rangés par langue » : `obtenirGabarit({ gabarit, langue })` produit le fichier de la langue demandée ; la commande `pnpm gabarits` les écrit sous `gabarits/<langue>/` |
| Format xlsx | Adaptateur `packages/adaptateurs/xlsx` (`@cadre/adaptateur-xlsx`), dépendance unique `fflate` : écriture et lecture OOXML limitées au sous-ensemble utile (chaînes, nombres, booléens, dates). Pas de bibliothèque tableur : la surface d'attaque se réduit à ce que l'on lit, et « données seules » est vrai par construction |
| Lecture sûre | Port `LecteurClasseur.lire(octets)` → `Classeur` brut (feuilles de cellules texte/nombre/booléen/vide) ou erreur. Refusés : fichier qui n'est pas un zip xlsx (signature et `[Content_Types].xml`), macros (`vbaProject.bin`, type de contenu `macroEnabled`), **toute cellule à formule** (`<f>`), liens externes (`externalLinks`), DOCTYPE/entités XML (pas d'XXE), contenu décompressé > 50 Mo (lu dans l'en-tête du zip **avant** de décompresser), plus de 5 000 lignes ou 100 colonnes par feuille. Dates (format de cellule) lues en `AAAA-MM-JJ` |
| Taille | `CADRE_IMPORT_TAILLE_MAX` (10 Mo par défaut) ; dépôt en JSON base64 comme les pièces jointes ; `limiteStricte(5, 60 000)` sur la route de dépôt. Le BFF relaie le dépôt avec la même limite |
| Zone de préparation | Port `ZonePreparation` (`creer`, `lire`, `lister`, `ecrire`) ; adaptateurs mémoire et fichiers (un fichier `<lot>.json` dans `CADRE_PREPARATION`, dossier à part monté en volume, hors du référentiel : rien n'est ni indexé, ni historisé, ni vu par l'observateur). Un lot = `IMP-AAAA-NNN` (numéro d'ordre dans l'année), ses objets préparés, leurs erreurs et doublons. Le schéma `LotImport` est dans `domaine` (source unique du type) |
| Objet préparé | `cle` = `feuille:ligne` (la ligne du fichier, pour afficher « ligne 14 »), `type`, `id` lu, `brut` (cellules normalisées en texte : seule représentation relue, corrigée et réinterprétée), `erreurs` (par colonne, codes neutres), `doublons`, `statut` : `a_revoir` → `valide` / `rejete` / `fusionne` |
| Erreurs par ligne | Codes neutres retournés avec la colonne : `requis`, `code_inconnu`, `nombre_invalide`, `date_invalide`, `id_invalide`, `valeur_invalide`, `id_famille_incoherente`, `lien_cible_inconnue`. Une erreur n'empêche pas la préparation : l'objet reste `a_revoir` avec ses erreurs, et ne peut pas être validé tant qu'il en a |
| Doublons | Trois natures : `id_fichier` (même ID sur deux lignes), `id_referentiel` (l'ID existe déjà), `titre_proche` (même titre une fois normalisé, ID différent, dans le fichier ou le référentiel). Un `id_referentiel` bloque la validation (`objet_deja_existant`, rien n'est écrasé) ; un `id_fichier` bloque la seconde ligne dès que la première est intégrée ; `titre_proche` est un avertissement |
| Commandes | `ImporterDocuments` (lecture + préparation, **n'écrit rien dans le référentiel**), `CorrigerObjetImporte`, `ValiderObjetImporte` (= intégrer : écriture dans le référentiel, un objet à la fois), `ValiderObjetsImportes` (lot de clés, intégrées dans l'ordre des dépendances), `RejeterObjetImporte`, `FusionnerObjetImporte`. Requêtes : `ListerLotsImport`, `LireLotImport`, `ObtenirGabarit` |
| Intégration | Passe par les helpers d'écriture d'E05 (`creerAvecId`, schéma zod, cohérence du domaine, liens vers objets existants, index mis à jour), sous le verrou d'écriture unique. L'ID du fichier est conservé (jamais écrasé) ; `creePar` = l'architecte qui valide ; `origine` d'une règle = `architecte`, version 1 |
| Ordre des dépendances | règles, enjeux, applications, gaps, initiatives. Un lien vers un objet du lot pas encore intégré échoue en `objet_introuvable` (l'objet est à valider d'abord) ; `ValiderObjetsImportes` trie pour que cela n'arrive pas |
| Rôles | Architecte uniquement, pour toutes les commandes et requêtes d'import (spec : « Architecte : valider l'import »). Le décideur et le porteur n'y accèdent pas : une zone de préparation montre des objets non encore revus |
| Erreurs | Ajout au domaine : `import_refuse` (`raison` : `format`, `macros`, `formule`, `liens_externes`, `taille`, `structure`, `gabarit_inconnu`, `colonne_manquante`, `colonne_inconnue`) avec feuille, ligne et colonne quand il y en a. HTTP : 413 pour `taille`, 422 sinon |
| Routes | `GET /gabarits/:gabarit?langue=` (téléchargement `attachment`), `POST /commandes/importerDocuments` (base64), `POST /commandes/<commande>` pour les autres, `GET /import/lots` et `GET /import/lots/:lot` |

## Hypothèses à valider

1. **Plan projets = initiatives.** Le gabarit `initiatives` porte l'identité (ID, titre, catégorie, statut, classement, échéance, sponsor, porteur) et deux colonnes de liens : `gapsVises` (lien `vise`, niveau `contribue`) et `applicationsTouchees` (lien `touche`, nature `modifie`). Le niveau et la nature sont des défauts : le client les précisera dans l'écran Initiatives. Les réponses de qualification, la valeur et le ROI ne s'importent pas.
2. **L'ID vient du fichier.** Colonne obligatoire : un référentiel existant a déjà ses identifiants, et les liens entre feuilles (gap → enjeu) ne tiennent que par eux. Pas de numérotation automatique à l'import ; un ID absent est une erreur `requis`. Un ID qui ne suit pas le motif du type est `id_invalide` (à corriger dans la zone de préparation).
3. **Statut importé tel quel.** Un plan projets existant contient des projets en réalisation ou clos : le statut du fichier est accepté (défaut : `brouillon`, `active`, `ouvert`, `actuelle`, `propose` ou `valide` selon l'origine pour un enjeu). Les règles de cohérence du domaine s'appliquent à l'intégration ; un statut ou un classement qui les viole est une erreur de validation, pas un contournement.
4. **Fusion = mise à jour par les champs renseignés.** Fusionner un objet préparé dans un objet existant écrase les champs renseignés dans le fichier, laisse les autres, ajoute les liens manquants sans en retirer, et passe par les transitions de statut du domaine. Une règle fusionnée gagne une version (comme `ModifierRegle`). Fusion croisée de types : refusée.
5. **Format.** `.xlsx` seul ; `.xlsm`, `.xls` et `.csv` sont refusés. Les autres dépôts de la spec (pptx, docx, pdf, md) relèvent de l'epic IA.
6. **« Arbitrer par ADR »** (revue, spec écran 11) n'est pas dans cet epic : il demande l'epic Écrans. Les filtres « contradictions » et « liens supposés » se limitent ici aux doublons et aux liens vers des objets inconnus.
7. **Une zone de préparation sans durée de vie** : les lots restent jusqu'à ce que tous leurs objets soient traités ; pas de purge au MVP.
8. **Corriger** n'est pas dans la liste des commandes de la spec ; c'est l'une des actions de revue (« accepter, corriger, fusionner, rejeter ») et c'est elle qui rend les erreurs réparables sans redéposer le fichier.

## Critères de sortie de l'epic
- [x] `pnpm verifier` passe
- [x] Les quatre gabarits sont produits en français, relus par le lecteur sans perte (aller-retour testé), colonnes alignées sur les schémas (test de dérive)
- [x] Un fichier avec formule, macros, lien externe, bombe de décompression ou entité XML est refusé sans rien écrire
- [x] Après `ImporterDocuments`, le référentiel est inchangé ; seuls les objets validés y entrent
- [x] Erreurs par ligne et doublons d'ID signalés ; chaque commande refuse tout rôle autre qu'architecte (test de garde)
- [x] Aucune logique métier dans une route

## Bilan
- `pnpm verifier` : 950 tests (832 à la fin d'E05), 0 violation dependency-cruiser. 9 use cases d'import (3 requêtes, 6 commandes) composés par requête et exposés chacun par une route ; garde de rôle : tous réservés à l'architecte, vérifiés par le test de garde existant. Nouveau paquet `@cadre/adaptateur-xlsx` (dépendance unique : `fflate`), nouveau port `ZonePreparation` (mémoire et fichiers), `pnpm gabarits` écrit les gabarits sous `gabarits/<langue>/`.
- Audit L1 (indépendant, lecture seule) : « à reprendre ». Corrigés, avec un test chacun : bombe de décompression non plafonnée en mémoire (le zip est maintenant poussé par tranches de 4 Ko et arrêté au plafond, raison `taille` / 413), ReDoS quadratique sur les attributs XML (analyseur linéaire, balises bornées), amplification mémoire de l'arbre XML (600 000 éléments au plus), fusion qui contournait règles retirées, initiatives closes et cohérence ID↔famille, lot corrompu écrasé par la numérotation (ID lus depuis les noms de fichiers, création en `wx`, erreurs disque non avalées), intégration non idempotente après un échec d'écriture du lot, en-tête dupliqué, nom de feuille reflété sans limite, séquences `_xHHHH_`, code d'erreur du dépassement de corps. **Les corrections n'ont pas été ré-auditées.**
- **Dette / écarts assumés**
  1. `CorrigerObjetImporte` relit tout le référentiel et réévalue tout le lot à chaque cellule corrigée ; `ValiderObjetsImportes` réécrit le lot par paquets de 100, le tout sous le verrou d'écriture global. Acceptable aux volumes du MVP (5 000 lignes), à indexer au-delà.
  2. La ligne 2 d'une feuille est toujours prise pour la ligne de libellés (gabarit) : un fichier qui n'en vient pas perd sa première ligne de données. À signaler dans l'écran Import.
  3. Le BFF lit le corps entier avant de contrôler la taille quand `Content-Length` est absent (défaut préexistant des pièces jointes, aggravé ici par un plafond de 14 Mo) ; à traiter avec le BFF.
  4. Zone de préparation sans purge ; un lot illisible est ignoré par `lister` (et jamais réutilisé) sans être signalé à l'architecte : à journaliser avec l'observateur.
  5. Lecture sans index des cellules typées : les nombres de cellules au format texte et les dates saisies comme texte passent tels quels ; seules les dates de cellule (format date) sont converties.
  6. Les liens des initiatives importées ont un niveau et une nature par défaut (`contribue`, `modifie`), à valider avec le client.
  7. Hors de l'epic : « arbitrer par ADR », filtres « contradictions » et « liens supposés » complets, import par IA de pptx, docx, pdf et md.
- Prochain epic : E07 (socle du front), qui porte aussi l'écran Import et revue de l'epic Écrans.
