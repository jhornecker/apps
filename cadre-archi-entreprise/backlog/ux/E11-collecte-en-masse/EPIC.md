# UX-E11 · Collecte en masse (portefeuilles, applications, initiatives)

> **Demandé par le porteur le 7 décembre 2026**, pour un test sur un cas réel. Raffinage en L0 ; **développé en L1** (branche `lot/UX-E11-L1`) selon les **décisions du porteur du 7 décembre 2026** ci-dessous.

**Méthode** : pas d'ADR ; une idée nouvelle se note en une ligne ; noyau minimal, on arbitre plutôt qu'on ajoute.
**Exemple** : `exemple-collecte.xlsx` (format cible, données fictives), regénéré par `generer-exemple.py` quand le format bouge.

## Besoin du porteur (7 décembre 2026, mot pour mot)

> « je vais tester sur un cas réel, je vais donc avoir pas mal de choses à charger ... je vais préparer pas mal de choses ici mais je vais finir par les loader via l'assistant ... il faudrait que l'assistant puisse me créer 1/ les portefeuilles 2/ les initiatives 3/ les applications ==> me générer un exemple de xlsx avec ces 3 composantes ... pour la collecte en masse »

## Constat : ce que Cadre sait déjà faire

- **Import xlsx sans IA** (écran Import, `pages/import.vue`) : on dépose un classeur, chaque ligne devient un objet « à revoir » dans la **zone de préparation** (erreurs par cellule, doublons, liens vers des objets inconnus) ; rien n'entre dans le référentiel avant validation, ligne par ligne ou en masse, dans l'ordre des dépendances.
- **Feuilles connues** (`application/src/import/gabarits.ts`) : `regles`, `enjeux`, `gaps`, `applications`, `initiatives`, `lots`. Une feuille au nom inconnu (comme `lisez-moi`) est ignorée. Format : ligne 1 = clés, ligne 2 = libellés (ignorée), données dès la ligne 3. Les identifiants (`APP-101`, `INI-101`) sont **donnés par le fichier** et gardés ; les liens entre feuilles passent par eux.
- Vérifié sur l'exemple : sans les colonnes nouvelles, l'import actuel lit les 7 applications et les 7 initiatives **sans erreur**.
- **Extraction par l'IA** (même écran) : depuis des pptx, docx, pdf, md, l'assistant propose règles, enjeux, applications, gaps, initiatives ; mêmes colonnes que les feuilles, mêmes contrôles, même revue.
- **Chat** (avant L1) : crée au plus 10 objets par proposition et ne lit pas de xlsx ; il ne convient pas à une collecte en masse.

## Ce qui manque

1. **Les portefeuilles** ne sont pas des objets : ils vivent dans le paramétrage (`parametrage/portefeuilles.yaml`, schéma `Portefeuille` : code, libellé, propriétaire, instance, plafond de P1). Ils se créent un par un (`creerPortefeuille`). **Aucune feuille** ne les porte.
2. **Ordre** : à l'import, le code `portefeuille` d'une initiative est confronté au paramétrage **au dépôt** ; un portefeuille créé dans le même fichier serait signalé « code inconnu ». Il faut créer les portefeuilles d'abord, et reconnaître ceux du fichier.
3. **Lots** : un lot qui touche une application **du même fichier** est refusé aujourd'hui (`lien_cible_inconnue`), alors que l'initiative du même fichier est acceptée. Vérifié sur l'exemple (5 lots sur 6).
4. **Champs utiles à un cas réel absents des feuilles** :
   - initiatives : durée en trimestres, **coût** (build) et run annuel (extension Budget), les **quatre notes de valeur sur 5** et la taille WSJF (UX-E08), la nature et la description de la valeur, les applications **décommissionnées** (seul le lien « modifie » existe) ;
   - applications : le **nombre d'utilisateurs** et les **cinq critères de notation** (UX-E10) ; ils ne s'importent aujourd'hui qu'en mise à jour, par le classeur du parc (UX-E10-F14), après création.
5. Les cellules entières sont limitées à 4 chiffres : un montant en euros (850000) ou un nombre d'utilisateurs (45000) ne passe pas.

## Décisions du porteur du 7 décembre 2026

| N° | Question | Décision du porteur |
| --- | --- | --- |
| Q1 | Par « l'assistant », entendez-vous l'écran Import ? | **Non : l'assistant conversationnel (chat)**. « Je veux passer par l'assistant, c'est tout l'intérêt. » On dépose le classeur dans le chat ; le code le lit (lecteur xlsx, gabarits déterministes : l'IA ne réinterprète aucune cellule) ; l'assistant montre un aperçu (créés, mis à jour, inchangés, en erreur) ; l'architecte confirme, puis l'assistant applique. La limite de 10 objets par proposition ne vaut pas pour un classeur : sa borne est celle du fichier (2 000 lignes, 10 Mo) ; l'application se fait par paquets, avec un compte rendu par ligne. L'écran Import reste tel quel et accepte le même classeur. Pas de maquette : rendu existant du chat (carte de synthèse, Confirmer / Annuler). |
| Q2 | Un portefeuille du fichier existe déjà ? | Identique : rien n'est écrit. Différent : signalé, **jamais modifié**. |
| Q3 | Identifiants ? | **Donnés par le fichier** ; une ligne sans ID reçoit un ID généré par le code, rendu au compte rendu (à recopier dans le fichier pour recharger). |
| Q9 | Le classeur met-il à jour des objets existants ? | **Oui, l'import est réentrant** : un ID existant met l'objet à jour, une ligne sans ID ou d'ID inconnu le crée. Une mise à jour ne touche que les cellules remplies : **une cellule vide n'efface rien** (dit dans la feuille lisez-moi). Recharger un fichier sans modification ne change rien : aucune écriture, aucune version d'historique. Chaque écriture porte la note `importerCollecte`. Une application décommissionnée ou une initiative close ou abandonnée est refusée. |
| Q6 | Priorité ? | Tout entre en **P3** ; l'arbitrage est manuel, aucune décision de priorisation n'est tracée ; une mise à jour **ne touche jamais** la priorité. |
| Q4 | Coût ? | `coutBuild` (une enveloppe capex interne) et `runAnnuel` : validé. |
| Q5, Q7, Q8 | Budget inactif, notation, maquette | Propositions reprises sans objection : colonnes de coût ignorées avec un avertissement ; critères « importé » et notes retenues comme le classeur du parc ; pas de maquette. |

Hors lot : le choix du modèle de l'assistant (Haiku, Sonnet, Opus) sera un lot suivant.

## Réalisation (L1)

- **Chat** : un `.xlsx` déposé est lu par `lireClasseurCollecte` ; le modèle n'en reçoit qu'un résumé écrit par le code (lignes par feuille). L'outil `apercu_collecte` (action `importerCollecte`, architecte) crée une proposition sans objets (`collecte` : fichier et comptes ; synthèse ligne par ligne, lignes inchangées seulement comptées), non modifiable. `confirmerProposition` relit le classeur et appelle `appliquerCollecte` (chaque ligne revalidée sous le verrou d'écriture, compte rendu enregistré par paquets de 100).
- **Écran Import** : inchangé dans son principe ; il ignore la feuille `portefeuilles`, accepte un lot qui touche une application du même fichier, lit les nouvelles colonnes et signale les colonnes Budget ignorées. Lien de gabarit « Collecte en masse ».
- **Lots** : sans ID dans le fichier, un lot est reconnu dans son initiative par son titre (sans casse ni accents) : trouvé, il est mis à jour par `modifierLotsSousVerrou` ; sinon créé par `ajouterLotSousVerrou`.
- **Audit avant fusion** : chiffrage et durée importés par les règles Budget (`chiffrageImporte`, aussi pour l'écran Import) ; refus propagés dans l'aperçu ; `titre_existant`, `statut_final_hors_classeur`, `parametrage_non_modifiable` ; échec `collecte_interrompue` sur exception ; `Proposition` : 1 à 10 objets sans collecte, aucun avec (`PropositionBase` pour les schémas dérivés de l'API) ; gabarits sans colonnes Budget si l'extension est inactive.

## Features et lots

| Feature | Titre | Couche |
| --- | --- | --- |
| [UX-E11-F01](UX-E11-F01-feuille-portefeuilles-et-ordre-de-collecte.md) | Feuille `portefeuilles`, ordre de collecte, gabarit « Collecte en masse » | domaine (type préparé), application, adaptateur xlsx, API, front (lien et libellés) |
| [UX-E11-F02](UX-E11-F02-colonnes-cout-valeur-et-notation.md) | Colonnes du cas réel : coût, durée, valeur des initiatives ; utilisateurs et critères des applications | application, adaptateur xlsx (libellés), front (libellés) |

| Lot | Features | LLD | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | F01, F02 | tenu par cette spec d'epic (décisions du porteur, section Réalisation) : pas de LLD séparé | Même zone de code (gabarits, analyse, intégration) et même classeur : livrés ensemble, le classeur d'exemple s'importe en entier. Un seul agent, branche `lot/UX-E11-L1`. |

**Critère de sortie** : `exemple-collecte.xlsx`, déposé dans le chat sur un référentiel vide de ses portefeuilles, donne à l'aperçu 5 portefeuilles, 7 applications, 7 initiatives et 6 lots à créer sans erreur ; confirmé, tout est écrit ; rechargé, tout est inchangé (test `adaptateurs/xlsx/tests/exemple-collecte.test.ts`, vrai lecteur xlsx).

## Ce que l'epic ne prend pas

- Les exercices, enveloppes et campagnes (paramétrage budgétaire) : saisis dans Cadre.
- Les capacités, gaps, enjeux et règles : feuilles existantes, inchangées.
- L'extraction IA des nouvelles colonnes depuis des documents : idée notée, hors epic.

## Conventions à mettre à jour lors du dev

`typage.md` (genre `montant`, proposition de collecte), `stockage.md` (aucune migration ; note `importerCollecte` ; portefeuilles écrits par `creerPortefeuille`), `front-nuxt.md` (carte de synthèse d'une collecte, gabarit « Collecte en masse ») : faits en L1.
