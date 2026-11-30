# ADR projet · Capacités orphelines : suppression sans cascade

**Statut** : accepté (décision de l'utilisateur, 30 novembre 2026)  
**Contexte** : aucune commande ne supprime une capacité (seul le passage à `retiree` existe). L'utilisateur veut pouvoir supprimer un élément de la carte à tout niveau. Les `parent` sont figés à la création et ne se déplacent pas.

**Décision de l'utilisateur** : « Pas de cascade : la suppression d'un élément parent rend les autres orphelins, ce serait l'idéal, et on affiche un bloc des capacités orphelines. »

## Règle

- Une capacité de niveau `quartier`, `ilot` ou `capacite_metier` peut exister **sans parent** : c'est une **orpheline**. L'état est **dérivé** (`estOrpheline` : niveau ≠ `zone` et `parent` absent), jamais stocké.
- Le parent reste **obligatoire à la création** (`erreurParent`, règle inchangée). Dans le schéma stocké, `parent` était déjà `CapId` nullable, défaut `null` : le schéma zod unique ne change pas de forme, il porte désormais explicitement ce sens (commentaire). Une **zone n'est jamais orpheline** et n'a jamais de parent.
- Les **sous-arbres d'une orpheline restent attachés à elle** : ses enfants gardent leur `parent`, leur niveau, leurs liens et leur statut.

## Commandes

- `SupprimerCapacite { id }` (architecte, contrôle dans le use case) : supprime la capacité ; **aucune cascade**. Chaque enfant direct perd son `parent` (devient orphelin). L'ancienne version de la capacité reste dans `_historique/` (le port `DepotObjets.supprimer` historise avant de déplacer le fichier : vérifié par un test sur l'adaptateur fichiers).
  - **Refus** `capacite_referencee` (erreur métier) si la capacité est la cible d'un lien entrant (`enjeu vise`, `gap porte_sur`, `application sert`, ADR ou autre, quel que soit le statut de la source) : l'erreur liste chaque source (`id`, `type`, `lien`). L'utilisateur retire d'abord ces liens.
  - **Ordre d'écriture et reprise** : (1) les enfants sont détachés un par un (écriture + index), triés par ID ; (2) la capacité est supprimée du dépôt, puis retirée de l'index. On ne supprime la capacité qu'après avoir détaché tous les enfants : en cas d'erreur ou de panne entre deux écritures, la capacité existe encore et aucun enfant ne pointe vers un parent supprimé ; certains enfants peuvent être déjà orphelins (état valide). Rejouer la commande reprend et termine (idempotente sur les enfants déjà détachés). Tout se fait sous le verrou d'écriture unique. Si le détachement d'un enfant échoue, la commande s'arrête et retourne l'erreur de stockage.
  - Le journal et la trace ne contiennent que l'ID, le nombre d'enfants détachés et l'auteur, aucun contenu.
- `RattacherCapacite { id, parent }` (architecte) : rattache une **orpheline** à un parent **actif** du **niveau immédiatement supérieur** (quartier › zone, îlot › quartier, capacité métier › îlot). Refus : parent de mauvais niveau (`parent_niveau`), parent descendant de la capacité ou elle-même (`parent_cycle`), parent non actif (`etat_incompatible`), capacité déjà rattachée (`deja_rattachee`). **Le déplacement libre reste interdit** : seule une orpheline se rattache. `parent` reste absent de la liste blanche de `ModifierObjet`.

## Lecture

- `CarteCapacites` ajoute `orphelines` : les orphelines actives et leurs sous-arbres (titre, niveau, statut, couverture agrégée comme ailleurs, enfants), triées par niveau puis titre. Les totaux les comptent ; leurs applications et gaps **ne comptent pas** dans les agrégats d'une zone. Les alertes existantes (sans application, redondance, criticité) restent calculées sur la carte rattachée seulement.
- Nouvelle alerte `orphelines` : nombre et ID des orphelines (racines de sous-arbre).
- La hiérarchie d'une fiche (`ancetres`, `enfants`) s'adapte : une orpheline n'a pas de parent (fil d'Ariane réduit à elle).

## Hypothèses prises (en autonomie)

1. Seule une orpheline **active** est affichée dans le bloc ; une orpheline retirée n'apparaît pas (comme tout retiré). Un enfant retiré d'une capacité supprimée est tout de même détaché (pas d'enfant pointant vers un parent inexistant).
2. Une orpheline retirée ne se rattache pas (la modification des retirées est interdite) ; seule une orpheline active se rattache.
3. Le refus de suppression compte **tout** lien entrant, y compris depuis un objet retiré ou abandonné : on ne laisse jamais de lien vers un objet inexistant.
4. L'ID d'une capacité supprimée peut être réattribué par le calcul « plus grand numéro + 1 » si c'était le plus grand ; son historique reste sous le même dossier `_historique/<ID>/`. Aucun lien ne le référençait (refus ci-dessus). Accepté.
5. Pas d'outil d'écriture de suppression dans le chat ni le MCP : cette version ne supprime que depuis l'interface.
6. « Retirer » (statut `retiree`) reste une action distincte de « Supprimer » ; la suppression ne dépend pas du statut.

**Alternatives écartées** : cascade (refusée par l'utilisateur) ; rattachement libre / déplacement de n'importe quelle capacité (refusé : seule une orpheline se rattache) ; suppression qui détache aussi les liens entrants (refusée : on demande de retirer les liens d'abord).

**Conséquences** : `docs/spec.md` inchangée ; notes de révision dans `ADR-PROJET-niveaux-capacites-pos.md`, `docs/lld/L2-E01-F01.md` et `docs/conventions/typage.md` ; nouvelles permissions `supprimerCapacite` et `rattacherCapacite` (architecte) ; le registre d'outils du chat et le MCP n'exposent que la lecture (champ `orphelines` de `carte_capacites`).
