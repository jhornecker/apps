# UX-E11 · Collecte en masse (portefeuilles, applications, initiatives)

> **Demandé par le porteur le 7 décembre 2026**, pour un test sur un cas réel. Raffinage seulement (lot L0, branche `lot/UX-E11-L0`) : **rien n'est développé**. Les features attendent la réponse du porteur aux questions ci-dessous.

**Méthode** : pas d'ADR ; une idée nouvelle se note en une ligne ; noyau minimal, on arbitre plutôt qu'on ajoute.
**Exemple** : `exemple-collecte.xlsx` (format cible, données fictives), regénéré par `generer-exemple.py` quand le format bouge.

## Besoin du porteur (7 décembre 2026, mot pour mot)

> « je vais tester sur un cas réel, je vais donc avoir pas mal de choses à charger ... je vais préparer pas mal de choses ici mais je vais finir par les loader via l'assistant ... il faudrait que l'assistant puisse me créer 1/ les portefeuilles 2/ les initiatives 3/ les applications ==> me générer un exemple de xlsx avec ces 3 composantes ... pour la collecte en masse »

## Constat : ce que Cadre sait déjà faire

- **Import xlsx sans IA** (écran Import, `pages/import.vue`) : on dépose un classeur, chaque ligne devient un objet « à revoir » dans la **zone de préparation** (erreurs par cellule, doublons, liens vers des objets inconnus) ; rien n'entre dans le référentiel avant validation, ligne par ligne ou en masse, dans l'ordre des dépendances.
- **Feuilles connues** (`application/src/import/gabarits.ts`) : `regles`, `enjeux`, `gaps`, `applications`, `initiatives`, `lots`. Une feuille au nom inconnu (comme `lisez-moi`) est ignorée. Format : ligne 1 = clés, ligne 2 = libellés (ignorée), données dès la ligne 3. Les identifiants (`APP-101`, `INI-101`) sont **donnés par le fichier** et gardés ; les liens entre feuilles passent par eux.
- Vérifié sur l'exemple : sans les colonnes nouvelles, l'import actuel lit les 7 applications et les 7 initiatives **sans erreur**.
- **Extraction par l'IA** (même écran) : depuis des pptx, docx, pdf, md, l'assistant propose règles, enjeux, applications, gaps, initiatives ; mêmes colonnes que les feuilles, mêmes contrôles, même revue.
- **Chat** : crée au plus 10 objets par proposition et ne lit pas de xlsx ; il ne convient pas à une collecte en masse.

## Ce qui manque

1. **Les portefeuilles** ne sont pas des objets : ils vivent dans le paramétrage (`parametrage/portefeuilles.yaml`, schéma `Portefeuille` : code, libellé, propriétaire, instance, plafond de P1). Ils se créent un par un (`creerPortefeuille`). **Aucune feuille** ne les porte.
2. **Ordre** : à l'import, le code `portefeuille` d'une initiative est confronté au paramétrage **au dépôt** ; un portefeuille créé dans le même fichier serait signalé « code inconnu ». Il faut créer les portefeuilles d'abord, et reconnaître ceux du fichier.
3. **Lots** : un lot qui touche une application **du même fichier** est refusé aujourd'hui (`lien_cible_inconnue`), alors que l'initiative du même fichier est acceptée. Vérifié sur l'exemple (5 lots sur 6).
4. **Champs utiles à un cas réel absents des feuilles** :
   - initiatives : durée en trimestres, **coût** (build) et run annuel (extension Budget), les **quatre notes de valeur sur 5** et la taille WSJF (UX-E08), la nature et la description de la valeur, les applications **décommissionnées** (seul le lien « modifie » existe) ;
   - applications : le **nombre d'utilisateurs** et les **cinq critères de notation** (UX-E10) ; ils ne s'importent aujourd'hui qu'en mise à jour, par le classeur du parc (UX-E10-F14), après création.
5. Les cellules entières sont limitées à 4 chiffres : un montant en euros (850000) ou un nombre d'utilisateurs (45000) ne passe pas.

## « L'assistant » : la forme la plus simple

Le classeur se dépose dans **l'écran Import existant**, sans IA : lecture déterministe, revue, validation. C'est le chemin le plus sûr pour des centaines de lignes préparées à la main. L'extraction par l'IA reste pour des documents non structurés ; elle ne gagne ni les portefeuilles ni les colonnes nouvelles dans cet epic.

## Écran

**L'écran Import existant suffit** : un lien de gabarit de plus (« Collecte en masse ») et des lignes de type « portefeuille » dans la revue, avec les composants actuels. **Pas de maquette** proposée (Q8).

## Questions au porteur (proposition par défaut pour chacune)

| N° | Question | Proposition par défaut |
| --- | --- | --- |
| Q1 | Par « l'assistant », entendez-vous l'écran Import (dépôt d'un xlsx) ? | **Oui** : dépôt du classeur dans l'écran Import, sans IA. Ni le chat ni l'extraction IA ne changent. |
| Q2 | Un portefeuille du fichier existe déjà (même code) ? | Identique : marqué « déjà paramétré », rien n'est écrit. Différent : signalé à la revue ; **l'import ne modifie jamais** un portefeuille existant. |
| Q3 | Identifiants : donnés par le fichier ou attribués par l'outil ? | **Donnés par le fichier** (comme aujourd'hui), dans une plage libre (`APP-101`…) : les liens entre feuilles restent simples. Un identifiant déjà pris est signalé. |
| Q4 | Coût : une seule colonne ou un découpage capex / opex, interne / externe ? | **Une colonne** `coutBuild` = une enveloppe capex interne ; le découpage se fait ensuite dans la fiche. Plus une colonne `runAnnuel`. |
| Q5 | Extension Budget inactive : que faire des colonnes de coût ? | Lues mais **ignorées**, avec un avertissement à la revue ; jamais une erreur bloquante. |
| Q6 | Priorité (P1, P2, P3) dans le classeur ? | **Non** : une P1 passe par une décision de priorisation (RG-PRI-01). Les initiatives entrent en P3. |
| Q7 | Notation des applications importée à la création ? | Critères écrits avec la provenance « importé » ; une note de santé ou d'adéquation saisie est **retenue** (mode manuel ou forcé), comme le classeur du parc (RG-XLS-04). |
| Q8 | Faut-il une maquette ? | **Non** : aucun écran nouveau. Si le porteur veut voir la revue avec des portefeuilles, une capture de l'écran actuel annotée suffit. |
| Q9 | Le classeur met-il à jour des objets existants ? | **Non**, création seulement. La mise à jour de la notation reste au classeur du parc (UX-E10-F14). |

## Features et lots

| Feature | Titre | Couche |
| --- | --- | --- |
| [UX-E11-F01](UX-E11-F01-feuille-portefeuilles-et-ordre-de-collecte.md) | Feuille `portefeuilles`, ordre de collecte, gabarit « Collecte en masse » | domaine (type préparé), application, adaptateur xlsx, API, front (lien et libellés) |
| [UX-E11-F02](UX-E11-F02-colonnes-cout-valeur-et-notation.md) | Colonnes du cas réel : coût, durée, valeur des initiatives ; utilisateurs et critères des applications | application, adaptateur xlsx (libellés), front (libellés) |

| Lot | Features | LLD | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | F01, F02 | **court** : `docs/lld/UX-E11-F01.md` (type préparé `portefeuille`, intégration par `creerPortefeuille`, genre `montant`, colonnes nouvelles et champs cibles) | Même zone de code (gabarits, analyse, intégration) et même classeur : livrés ensemble, le classeur d'exemple s'importe en entier. Un seul agent, branche `lot/UX-E11-L1`. |

**Critère de sortie** : `exemple-collecte.xlsx`, déposé sur un référentiel vide de ses portefeuilles, donne 5 portefeuilles, 7 applications, 7 initiatives et 6 lots sans erreur ; validés en une fois, ils apparaissent dans le paramétrage, le parc (notés) et la fiche initiative (onglets Budget et Valeur).

## Ce que l'epic ne prend pas

- Les exercices, enveloppes et campagnes (paramétrage budgétaire) : saisis dans Cadre.
- Les capacités, gaps, enjeux et règles : feuilles existantes, inchangées.
- L'extraction IA des nouvelles colonnes depuis des documents : idée notée, hors epic.

## Conventions à mettre à jour lors du dev

`typage.md` (type préparé `portefeuille`, genre `montant`), `stockage.md` (aucune migration ; portefeuilles écrits par `creerPortefeuille`), `front-nuxt.md` (gabarit « Collecte en masse »).
