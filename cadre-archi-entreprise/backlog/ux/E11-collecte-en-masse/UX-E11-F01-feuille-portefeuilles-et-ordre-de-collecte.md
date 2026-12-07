# UX-E11-F01 · Feuille `portefeuilles`, ordre de collecte, gabarit « Collecte en masse »

**Epic** : UX-E11 · Collecte en masse
**Périmètre** : application (collecte par le chat, analyse), adaptateur `xlsx`, API ; front : rendu existant du chat, un lien de gabarit et des libellés, aucun écran nouveau
**Sources** : besoin du porteur du 7 décembre 2026 ; `exemple-collecte.xlsx`
**Dépend de** : import existant (`application/src/import/`, `commandes/import.ts`), `creerPortefeuille` (L4-E01-F01)
**LLD** : tenu par l'EPIC (décisions du porteur du 7 décembre 2026) · **État** : développée en L1

## Contexte

Les portefeuilles sont du paramétrage (`parametrage/portefeuilles.yaml`), pas des objets du référentiel : ils se créent un par un. Pour un cas réel, on veut les déclarer dans le même classeur que les applications et les initiatives, **le déposer dans l'assistant** (chat), voir l'aperçu, confirmer, et que tout s'applique dans le bon ordre. Recharger le fichier corrigé met à jour sans doublon.

## Story

En tant qu'architecte, je veux déposer dans l'assistant un seul classeur avec mes portefeuilles, mes applications, mes initiatives et leurs lots, voir l'aperçu puis confirmer, et le recharger après correction, pour charger un cas réel sans saisie une à une.

## Règles de gestion

| RG | Règle |
| --- | --- |
| RG-COL-01 | Nouvelle feuille `portefeuilles` : `code` (obligatoire, code neutre `snake_case`, 40 caractères au plus), `libelle` (obligatoire), `proprietaire`, `instance`, `plafondP1` (entier ≥ 0). Contrôles du schéma `Portefeuille`. Pas de colonne `id` : le code en tient lieu. |
| RG-COL-02 | Décision du porteur du 7 décembre 2026 (Q1) : la feuille `portefeuilles` est lue par la **collecte par le chat** ; un portefeuille n'est pas un objet du référentiel et s'écrit par `creerPortefeuille` (architecte). L'écran Import l'ignore (feuille inconnue de lui). L'extraction IA ne le propose jamais. |
| RG-COL-03 | Décision du porteur (Q2) : code déjà paramétré et identique : `inchange`, rien n'est écrit ; différent : ligne en erreur `portefeuille_different`, **jamais modifié**. Code en double dans le fichier : erreur `id_en_double`. |
| RG-COL-04 | Le code `portefeuille` d'une initiative est connu s'il est paramétré **ou** présent dans la feuille `portefeuilles` du même dépôt. Sinon : `code_inconnu`, comme aujourd'hui. |
| RG-COL-05 | **Ordre d'application** : portefeuilles, applications, initiatives, lots (quel que soit l'ordre des feuilles). Une ligne en erreur n'arrête pas les autres ; une ligne qui cite une ligne refusée est refusée à son tour (`lien_cible_inconnue`, `code_inconnu`). |
| RG-COL-06 | Un lot peut toucher une application **du même fichier** (aujourd'hui refusé : `lien_cible_inconnue`), comme il peut déjà viser une initiative du même fichier. |
| RG-COL-07 | Nouveau gabarit téléchargeable `collecte` : feuille d'aide, puis `portefeuilles`, `applications`, `initiatives`, `lots`, dans cet ordre ; listes déroulantes des codes ; la colonne `portefeuille` des initiatives propose les codes de la feuille `portefeuilles`. Les gabarits `initiatives` et `applications` reçoivent aussi les nouvelles colonnes (UX-E11-F02), c'est voulu : un seul modèle de colonnes. Extension Budget inactive : `coutBuild` et `runAnnuel` sont retirés des gabarits téléchargés. |
| RG-COL-09 | Décisions du porteur (Q3, Q9, Q6) : l'ID vient du fichier ; vide, il est généré par le code et rendu au compte rendu. Un ID existant met l'objet à jour, sur les seules cellules remplies (une cellule vide n'efface rien) ; un ID inconnu crée l'objet. Rien de changé : `inchange`, aucune écriture, aucune version d'historique. Chaque écriture porte la note `importerCollecte`. Application décommissionnée, initiative close ou abandonnée : `objet_archive`. Statut : transitions du domaine. Priorité : P3 à la création, jamais touchée ensuite. Un lot (sans ID) est reconnu par son titre dans son initiative ; deux lots de même titre dans la même initiative : `id_en_double`. Une ligne sans ID dont le titre existe déjà (même type) : avertissement `titre_existant` avec l'ID trouvé, non bloquant. Le classeur ne fait jamais passer une initiative à `cloturee` ou `abandonnee` (`statut_final_hors_classeur`) : ces statuts passent par leurs commandes. |
| RG-COL-19 | Audit avant fusion : l'aperçu propage les refus (une ligne en erreur n'est plus une cible pour les lignes suivantes) et refuse déjà un portefeuille si le paramétrage est en lecture seule (`parametrage_non_modifiable`). Une exception pendant l'application passe la proposition en `echec` (`collecte_interrompue`) avec les lignes déjà traitées ; l'import étant réentrant, relancer le même fichier est sans risque. La synthèse ne détaille les cellules que des lignes en erreur. |
| RG-COL-08 | Sécurité inchangée : lecture en données seules, 10 Mo et 2 000 lignes au plus, architecte seulement (`importerCollecte`, contrôlé à l'aperçu et à l'application), limitation de débit ; le modèle ne reçoit jamais les cellules, seulement un résumé écrit par le code. La validation des données d'une liste déroulante (référence à une plage de la même feuille de calcul) n'est pas une formule de cellule : elle est acceptée. |

## Critères d'acceptation

- [x] Feuille `portefeuilles` décrite une seule fois dans `gabarits.ts` (type de feuille `portefeuille`, hors `TYPES_PREPARES`).
- [x] Chat : dépôt d'un `.xlsx`, outil `apercu_collecte`, proposition de collecte (carte existante, sans « Modifier »), confirmation qui applique par paquets avec un compte rendu par ligne et les ID créés.
- [x] Réentrance : création, mise à jour des cellules remplies, inchangé sans écriture ni version d'historique (test), note `importerCollecte`, objet archivé refusé, portefeuille identique ou différent.
- [x] Écran Import : lot → application du même fichier accepté ; feuille `portefeuilles` ignorée ; lien « Collecte en masse ».
- [x] Gabarit `collecte` produit par l'adaptateur `xlsx` (aide propre, liste des portefeuilles tirée de la feuille `portefeuilles`).
- [x] Tests : classeur en mémoire et `exemple-collecte.xlsx` lu par le vrai lecteur ; refus hors rôle.

## Étant donné / Quand / Alors

- Étant donné un référentiel sans portefeuille `usagers`, quand je dépose l'exemple dans le chat, alors l'aperçu compte `INI-101` (portefeuille `usagers`) et `portefeuilles:3` « à créer », sans erreur.
- Étant donné `socle` déjà paramétré à l'identique, alors la ligne est « inchangée » et rien n'est écrit.
- Étant donné `socle` paramétré avec un autre libellé, alors la ligne est en erreur et le paramétrage ne change pas.
- Étant donné une confirmation, alors les 5 portefeuilles sont écrits avant les initiatives.
- Étant donné le même fichier rechargé sans modification, alors tout est « inchangé » et aucune version d'historique n'est écrite.
- Étant donné le lot « Copie des flux existants » qui touche `APP-105` du même fichier, alors il n'a aucune erreur.

## Impacts modèle et stockage

- Aucun champ ajouté aux objets ; **aucune migration**. `Proposition` (conversation) gagne `collecte` (nulle par défaut) ; `SyntheseObjet.type` accepte `portefeuille` et `lot`.
- Paramétrage écrit par l'écrivain existant (`EcrivainParametragePortefeuilles.ajouter`) : le reste du fichier n'est pas touché.

## Décisions du porteur du 7 décembre 2026

1. Q1 : l'import passe par l'assistant (chat) ; l'écran Import reste et accepte le même classeur.
2. Q2 : un portefeuille déjà paramétré n'est jamais modifié (identique : rien n'est écrit ; différent : signalé).
3. Plafond de P1 et instance : colonnes facultatives, gardées.
