# UX-E11-F01 · Feuille `portefeuilles`, ordre de collecte, gabarit « Collecte en masse »

**Epic** : UX-E11 · Collecte en masse
**Périmètre** : domaine (type préparé), application (analyse, intégration), adaptateur `xlsx`, API ; front : un lien de gabarit et des libellés, aucun écran nouveau
**Sources** : besoin du porteur du 7 décembre 2026 ; `exemple-collecte.xlsx`
**Dépend de** : import existant (`application/src/import/`, `commandes/import.ts`), `creerPortefeuille` (L4-E01-F01)
**LLD** : court, `docs/lld/UX-E11-F01.md` (avec F02) · **État** : raffinée, non développée

## Contexte

Les portefeuilles sont du paramétrage (`parametrage/portefeuilles.yaml`), pas des objets du référentiel : ils se créent un par un. Pour un cas réel, on veut les déclarer dans le même classeur que les applications et les initiatives, et que tout se relise puis se valide dans l'écran Import, dans le bon ordre.

## Story

En tant qu'architecte, je veux déposer un seul classeur avec mes portefeuilles, mes applications, mes initiatives et leurs lots, le relire puis le valider en une fois, pour charger un cas réel sans saisie une à une.

## Règles de gestion

| RG | Règle |
| --- | --- |
| RG-COL-01 | Nouvelle feuille `portefeuilles` : `code` (obligatoire, code neutre `snake_case`, 40 caractères au plus), `libelle` (obligatoire), `proprietaire`, `instance`, `plafondP1` (entier ≥ 0). Contrôles du schéma `Portefeuille`. Pas de colonne `id` : le code en tient lieu. |
| RG-COL-02 | Un portefeuille est un **type préparé** (comme le lot) : il passe par la zone de préparation, n'est pas un objet du référentiel, et s'intègre par `creerPortefeuille` (architecte). L'assistant ne l'extrait jamais. |
| RG-COL-03 | Code déjà paramétré : signalé à la revue (doublon `deja_parametre`). Identique au fichier : la validation le marque intégré sans rien écrire. Différent : la validation est refusée ; l'import **ne modifie jamais** un portefeuille (Q2). Code en double dans le fichier : doublon signalé, comme un ID en double. |
| RG-COL-04 | Le code `portefeuille` d'une initiative est connu s'il est paramétré **ou** présent dans la feuille `portefeuilles` du même dépôt. Sinon : `code_inconnu`, comme aujourd'hui. |
| RG-COL-05 | **Ordre d'intégration** d'une validation en masse : portefeuilles, puis applications, puis initiatives, puis lots (quel que soit l'ordre des lignes ou des feuilles). Une initiative dont le portefeuille du fichier n'est pas encore intégré est refusée (`reference_non_integree`), les autres passent. |
| RG-COL-06 | Un lot peut toucher une application **du même fichier** (aujourd'hui refusé : `lien_cible_inconnue`), comme il peut déjà viser une initiative du même fichier. |
| RG-COL-07 | Nouveau gabarit téléchargeable `collecte` : feuille d'aide, puis `portefeuilles`, `applications`, `initiatives`, `lots`, dans cet ordre ; listes déroulantes des codes ; la colonne `portefeuille` des initiatives propose les codes de la feuille `portefeuilles`. Les gabarits existants ne changent pas. |
| RG-COL-08 | Sécurité inchangée : lecture en données seules, taille et nombre de lignes bornés, architecte seulement, limitation de débit. La validation des données d'une liste déroulante (référence à une plage de la même feuille de calcul) n'est pas une formule de cellule : elle est acceptée. |

## Critères d'acceptation

- [ ] `TYPES_PREPARES` gagne `portefeuille` ; la feuille `portefeuilles` est décrite une seule fois dans `gabarits.ts` (clés = champs de `Portefeuille`).
- [ ] Analyse : portefeuilles du fichier reconnus par les initiatives ; doublons `deja_parametre` et code en double ; lots → applications du fichier acceptés.
- [ ] Intégration par `creerPortefeuille` ; ordre portefeuilles → applications → initiatives → lots dans `validerObjetsImportes` ; reprise après panne sans doublon.
- [ ] Gabarit `collecte` produit par l'adaptateur `xlsx` (libellés dans `langues/fr.ts`) et proposé par l'écran Import.
- [ ] Revue : une ligne « portefeuille » s'affiche, se corrige et se valide avec les composants actuels.
- [ ] Tests : classeur fictif (dont `exemple-collecte.xlsx`), code déjà paramétré identique et différent, initiative sur un portefeuille du fichier, ordre des lignes inversé, refus hors rôle.

## Étant donné / Quand / Alors

- Étant donné un référentiel sans portefeuille `usagers`, quand je dépose l'exemple, alors `INI-101` (portefeuille `usagers`) n'a aucune erreur et la ligne `portefeuilles:3` est « à revoir ».
- Étant donné `socle` déjà paramétré avec le même libellé, alors la ligne est signalée « déjà paramétré » et sa validation n'écrit rien.
- Étant donné `socle` paramétré avec un autre libellé, alors la validation de la ligne est refusée et le paramétrage ne change pas.
- Étant donné une validation de toutes les lignes, alors les 5 portefeuilles sont écrits avant les initiatives.
- Étant donné le lot « Copie des flux existants » qui touche `APP-105` du même fichier, alors il n'a aucune erreur.

## Impacts modèle et stockage

- Aucun champ ajouté aux objets ; **aucune migration**. `TypePrepare` gagne `portefeuille` (zone de préparation seulement, jamais stockée dans le référentiel).
- Paramétrage écrit par l'écrivain existant (`EcrivainParametragePortefeuilles.ajouter`) : le reste du fichier n'est pas touché.

## Questions ouvertes

1. Q2 de l'EPIC (portefeuille déjà paramétré) : par défaut, jamais modifié par l'import.
2. Le plafond de P1 et l'instance sont-ils utiles dès la collecte ? Par défaut : colonnes facultatives, gardées (le schéma les porte déjà).
