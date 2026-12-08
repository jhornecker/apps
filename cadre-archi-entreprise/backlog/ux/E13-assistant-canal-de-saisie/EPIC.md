# UX-E13 · L'assistant, canal de saisie de données

> **Cadrage demandé par le porteur le 8 décembre 2026**, raffiné en L0 (branche `lot/UX-E13-L0`, à partir de `epic/UX-E05-refonte-adherences`). **Maquette validée par le porteur le 8 décembre 2026.** Les décisions « par défaut » P1 à P5 restent corrigeables. **Rien n'est développé** (0 feature sur 9).

**Méthode** : pas d'ADR, les décisions sont écrites ici et dans les features ; maquette HTML validée avant tout écran ; une idée nouvelle se note en une ligne ; un lot à la fois sur la branche d'épique.
**Maquette** : `docs/maquettes/assistant-saisie/index.html` (6 scénarios), captures dans `docs/maquettes/assistant-saisie/captures/`.
**Source** : demande du porteur du 8 décembre 2026 (« l'assistant devient un canal de saisie de données ») ; état du code relevé le 8 décembre 2026 sur `epic/UX-E05-refonte-adherences` ; `docs/spec.md` (principes : « l'IA est dans le geste », « ce que l'IA produit est un brouillon ») ; `docs/conventions/ia.md` ; `backlog/ux/E11-*` (collecte en masse par l'assistant, déjà livrée).

## Vision

Aujourd'hui, l'assistant sert à poser des questions et à **créer** des objets par proposition. Il ne sait **rien modifier**, et il ne sait pas où l'utilisateur se trouve. Ce n'est pas utilisable simplement pour saisir.

Demain, l'assistant est **un canal de saisie** : l'utilisateur dit ce qu'il veut en langage courant, l'assistant comprend l'objet, l'action et les champs, reformule, attend un « oui », puis enregistre. Le canal agit **au nom de l'utilisateur et avec ses droits** : il n'ouvre aucun droit de plus que la saisie à la main, et n'en ferme aucun.

Les exemples du porteur (« la priorité est 1 », « l'initiative 101, 500 k de capex et 50 d'opex », « tous les budgets du portefeuille Dépôts ») sont des **exemples** : l'epic généralise à tous les objets et à tous les champs que l'utilisateur peut déjà saisir à la main.

### Principe posé par le porteur (8 décembre 2026)

> « L'assistant doit être le prolongement… on interagit en langage naturel, plutôt que de saisir 25 fois la même chose dans 25 fiches. »

L'assistant est le **prolongement de l'utilisateur** dans l'outil, comme un collègue à qui l'on dit ce qu'il faut faire. Tout geste répétitif doit pouvoir se dire une fois. Ce principe tranche :

- **Question 1 (place du panneau)** : panneau latéral à droite, comme dans la maquette validée.
- **Question 2 et P5 (le « oui »)** : le bouton et le mot tapé, les deux.
- **Question 5 (brouillon et validation)** : la confirmation de l'utilisateur **vaut validation humaine** ; la modification est écrite directement, tracée « via l'assistant ». `ia.md` sera mis à jour au premier lot.

- **Accès au modèle de données (8 décembre 2026)** : l'assistant a accès à **tous les modèles de données** (tous les types d'objets et leurs champs). Une **fonction explicite** les expose : c'est le seul chemin par lequel il découvre le modèle (extension de `decrire_type`, F02). Les droits se poseront **ensuite** sur cette fonction, comme sur les données, selon le principe du besoin d'en connaître : **on ne connaît que les données auxquelles on a accès**. Les droits ne sont pas dans le lot 1 ; la fonction est écrite pour qu'on puisse les y poser sans la refaire.

- **Règle générale des échanges (8 décembre 2026)** : **chaque échange de l'assistant est une question directe (une phrase et des boutons) ou un fichier à modifier**, rien d'autre. Le lot 3 l'applique à la question avant la carte ; le lot 4 aussi (la question du budget d'une masse précède tout calcul).

- **Faire ce que fait un assistant de développement, mais de façon sûre (8 décembre 2026)** : le porteur a essayé de charger ses données dans l'outil, c'était compliqué, et il a fini par demander à un assistant de développement de lui générer des fichiers de seeds. L'assistant de Cadre doit rendre ce service **dans l'outil**, avec des garanties qu'un accès direct aux fichiers n'a pas :
  - **Droits de l'utilisateur appliqués** à chaque lecture et à chaque écriture, par les commandes et requêtes existantes (le contrôle est dans le use case, jamais dans le prompt).
  - **Aucune fuite de données** : le modèle ne reçoit que les données que l'utilisateur a le droit de voir, et seulement celles utiles à la demande ; rien ne part ailleurs que vers le fournisseur configuré ; les journaux ne gardent pas le contenu ; les documents déposés restent des données, jamais des instructions.
  - **Aucune exposition directe du modèle de données ni du stockage** : le modèle ne lit ni n'écrit de fichier, de YAML ni d'index. Il ne voit que ce que la fonction explicite lui décrit (types, champs, valeurs permises, en libellés métier) et n'agit que par les outils, qui passent par les commandes du domaine (validation zod, règles de gestion, historique).

## Capacités visées

| N° | Capacité | Feature(s) |
| --- | --- | --- |
| C1 | **Créer** n'importe quel objet autorisé | F05 |
| C2 | **Modifier** n'importe quel champ d'un objet par une consigne (« la priorité est 1 », « mets 500 k de capex et 50 d'opex », « change le libellé en… ») | F02 (avec F01, F03, F04) |
| C3 | **Remplir** des champs à partir d'une source : texte collé, document, réponses déjà saisies (ex. l'onglet Qualification alimente l'onglet Valeur) | F06, F07 |
| C4 | **Mise à jour en masse par segment** : tous les objets d'un filtre ou d'une liste | F08 |
| C5 | **Mise à jour en masse depuis une source**, quel que soit le format : fichier Excel, tableau copié-collé, liste dans un mail | F09 |

**Objets concernés** : applications, initiatives, décisions (dont les ADR), non-conformités, capacités métier, et aussi règles, enjeux, gaps et revues (**décision par défaut : inclus, mêmes règles**). Restent hors périmètre : exercices, technologies et évaluations (le chat ne les crée pas non plus aujourd'hui) et le paramétrage, sauf la création d'un portefeuille déjà prévue (F04).

## Règles générales (valables pour toutes les features)

| RG | Règle |
| --- | --- |
| RG-ASS-01 | **Au nom de l'utilisateur, avec ses droits.** L'assistant ne fait jamais plus que ce que l'utilisateur ferait à la main : mêmes rôles, mêmes états refusés (exercice clos, initiative close, décision décidée…), mêmes commandes. Le contrôle est fait par le code, à la proposition **et** à la confirmation. |
| RG-ASS-02 | **Comprendre la demande.** L'assistant identifie l'objet, l'action et les champs. Il s'appuie sur une **carte courte du modèle** donnée dans ses instructions (types, champs, valeurs permises en une ligne) et sur le **détail exact** lu à la demande par l'outil `decrire_type`, étendu à la modification : champs modifiables, valeurs permises, ambiguïtés connues (ex. « opex » : sous-enveloppe de projet ou run annuel). |
| RG-ASS-03 | **Contextuel.** La fiche ou la vue affichée est le **sujet par défaut**. Sur une liste, « ces initiatives » désigne celles qui sont affichées, avec leurs filtres. Un objet **nommé dans la phrase l'emporte** sur le contexte. |
| RG-ASS-04 | **Du langage courant vers les valeurs de Cadre.** « 1 », « P1 », « haute » donnent `p1`. L'assistant ne devine **jamais** une valeur inconnue (voir RG-ASS-09). |
| RG-ASS-05 | **Ne poser que les questions qui manquent ou qui sont ambiguës**, une à la fois, avec des choix cliquables quand c'est possible. |
| RG-ASS-06 | **Reformuler la demande complète, en nommant l'objet**, et attendre un « oui » : l'utilisateur garde la main. Exemple : « Je passe INI-132 Mobile App MVP en P1. Je confirme ? ». Après ce oui, **c'est fini** : pas de formulaire à ouvrir ni à remplir. |
| RG-ASS-07 | **Mêmes alertes que l'écran**, dites dans la reformulation (ex. plafond de P1 du portefeuille dépassé), sans bloquer ni plus ni moins que la saisie à la main. Les alertes viennent des mêmes fonctions du domaine que l'écran, pas d'un texte du modèle. |
| RG-ASS-08 | **Enregistrer et tracer.** Chaque modification apparaît dans l'historique **comme une saisie de l'utilisateur**, avec la mention qu'elle est passée par l'assistant. |
| RG-ASS-09 | **Valeur sans correspondance : ni devinée, ni ignorée.** Liste **paramétrable** (portefeuilles, origines…) : l'assistant propose de **créer la valeur** avec ce libellé ou d'**en choisir une existante**. Liste **fixe du modèle** (statuts, criticité…) : il propose la plus proche et demande. En masse : questions **regroupées par valeur** (« "Digital" : 12 lignes »), la correspondance choisie s'applique à toutes les lignes. |
| RG-ASS-10 | **En masse** (en plus) : reformulation en **tableau avant / après, objet par objet, avec un total** ; rapprochement par identifiant ou par nom, **doublons et lignes sans correspondance signalés** ; **décision par défaut** : on applique les lignes valides et on liste les refusées. |
| RG-ASS-11 | **Le modèle propose, le code décide et écrit.** Le modèle ne fournit que du texte et des références ; les identifiants, statuts, auteurs et dates sont posés par le code ; les fichiers et tableaux sont lus **par le code**, jamais cellule par cellule par le modèle (principe déjà appliqué à la collecte UX-E11). Seul le geste de l'humain exécute l'écriture. |
| RG-ASS-12 | **Mode dégradé** : sans assistant (clé absente, quota atteint), la saisie à la main reste entière ; le panneau le dit, comme aujourd'hui. |

### Décisions par défaut (à corriger par le porteur si besoin)

| N° | Sujet | Décision par défaut |
| --- | --- | --- |
| P1 | Suppressions et changements de statut | **Même confirmation simple** que les autres demandes ; l'action est **écrite en clair** dans la reformulation (« Je **supprime** le lot L2 de INI-004. », « Je passe l'initiative INI-004 de *En instruction* à *En arbitrage*. »). Pas de seconde confirmation. |
| P2 | Aides ponctuelles existantes (brouillon d'ADR, dossier de porte, complexité, schéma, notation, évaluation des règles, transcription, rédaction d'arbitrage, jurisprudence, lissage…) | **Restent telles quelles**, hors de cet epic ; revues plus tard. |
| P3 | Règles, enjeux, gaps, revues | Inclus, mêmes règles que les autres objets. |
| P4 | Lignes refusées en masse | On applique les lignes valides et on liste les refusées (RG-ASS-10). |
| P5 | Le « oui » | Un bouton **« Oui »** sur la carte de reformulation et, aussi, le mot « oui » (ou équivalent) tapé dans le chat, reconnu **par le code** et non par le modèle. Le jeton de la proposition, la durée de validité (30 minutes) et le refus d'une proposition remplacée sont conservés. |

## Choix du modèle

Les trois niveaux existent déjà (`NIVEAU_USAGE`, `application/src/ports/assistant.ts` ; réglages `CADRE_ASSISTANT_MODELE_SIMPLE`, `CADRE_ASSISTANT_MODELE_ORCHESTRATION`, `CADRE_ASSISTANT_MODELE_ANALYSE`, avec repli sur `CADRE_ASSISTANT_MODELE`). **Rien à créer côté réglage.**

| Niveau | Usages concernés par l'epic | Modèle conseillé |
| --- | --- | --- |
| `orchestration` | La conversation (`conversation`) : comprendre la demande, choisir les outils, poser les questions, reformuler | **Sonnet** |
| `analyse` | Les sources longues ou difficiles : documents, tableaux de masse, correspondance des colonnes et des valeurs (F06, F07, F09) | **Sonnet** |
| `simple` | Les petites tâches : reformuler une phrase, normaliser un libellé | **Haiku** |

Un nouvel usage (par exemple la lecture d'une source pour remplir des champs) doit recevoir son niveau dans `NIVEAU_USAGE`, sinon il ne compile pas. Aujourd'hui `conversation` et `extraction` sont en `orchestration`, `qualification` en `analyse`.

## État actuel du code

Relevé le 8 décembre 2026 (chemins relatifs à `packages/`).

| Sujet | Constat |
| --- | --- |
| Création par le chat | Oui, **9 types** : règle, enjeu, capacité, gap, application, initiative, décision, revue (`instance`), non-conformité. Par proposition (`proposer_creation`) puis confirmation par l'humain (carte `front/components/chat/CarteSynthese.vue`, commande `confirmerProposition`). Champs en liste blanche (schémas zod de `application/src/chat/creation.ts`), jamais d'identifiant ni de statut fournis par le modèle. Exercice, technologie et évaluation sont refusés (`type_non_creable`). Le statut posé est « brouillon » ou « proposé » quand le type en a un. 10 objets au plus par proposition, validité 30 minutes (`chat/limites.ts`). |
| Liens, documents, question, description | `gererLien` et `joindreDocument` sont appelés à la confirmation d'une création (liens listés dans la proposition, pièces jointes issues des fichiers déposés). `poser_question` pose **une** question avec 8 choix au plus et arrête le tour. `decrire_type` décrit les champs d'un type **créable** seulement (refuse les autres). |
| Lecture | Large : `rechercher`, `chercher_references`, `lire_fiche`, `lister_objets` (par type, statut, colonnes), `flash`, `matrice_gaps`, `carte_capacites`, `matrice_time`, `adr_en_attente`, `lire_jurisprudence`, `lire_schema`, `lister_versions`, `consulter_connaissance` (`chat/registre.ts`). Résultats plafonnés à 12 000 caractères et 100 lignes. |
| **Modification** | **Aucune.** Aucun outil du chat ne modifie un objet existant. À la main, la modification est éclatée en **une commande par sujet** : `modifierObjet` (liste blanche par type : `domaine/src/modifiable.ts`), `definirPriorite`, `noterWsjf`, `noterValeur`, `definirSousEnveloppes`, `definirRunInitiative`, `definirDemarrage`, `definirStatutBudget`, `repondreQualification`, `changerStatut`, `mettreAJourApplication`, `modifierRegle`, commandes de lots, etc. Le chat devra passer par **ces commandes**, jamais par une écriture directe. |
| **Contexte de la page** | **Aucun.** Le panneau (`PanneauChat.vue`, monté dans `layouts/default.vue`) ne lit pas la route. Le bloc de contexte envoyé au modèle (`chat/contexte.ts`) ne contient que la date, les rôles de l'utilisateur et la liste des types créables. La spec dit pourtant « un panneau assistant contextualisé sur l'objet ouvert » et « le panneau assistant s'ouvre à droite sur les fiches » ; le panneau actuel est **ancré en bas**, une barre réduite qui s'ouvre au-dessus du contenu, large de 58 rem au plus. |
| Fichiers déposés | `pptx`, `docx`, `pdf`, `md`, `xlsx`, 3 fichiers au plus, 10 Mo. Un `xlsx` est lu **comme classeur de collecte** (gabarit Cadre) : le modèle n'en reçoit qu'un résumé. **Ni csv, ni texte brut, ni courriel.** Un message fait 4 000 caractères au plus : un tableau collé dans le message est donc limité. |
| **Import en masse** | Deux voies existent. (1) **Collecte par l'assistant** (`apercu_collecte`, `commandes/importer-collecte.ts`, UX-E11, architecte seulement) : le classeur est lu par le code ; **une ligne dont l'identifiant existe met l'objet à jour** (seules les cellules remplies comptent, une cellule vide n'efface rien), une ligne sans identifiant ou d'identifiant inconnu le crée ; 2 000 lignes au plus ; compte rendu par ligne (créé, mis à jour, inchangé, en erreur) ; confirmation unique. Limites : **gabarit Cadre imposé** (portefeuilles, applications, initiatives, lots seulement), rapprochement **par identifiant exact seulement**, **la priorité n'est jamais touchée**, un portefeuille paramétré n'est jamais modifié. (2) **Page Import** (`commandes/import.ts`) : documents analysés ou gabarits par type (règles, enjeux, applications, gaps, initiatives, capacités), puis **fusion dans un objet existant** (`fusionnerObjetImporte`) un objet à la fois, validée par l'architecte. **Réponse : oui, l'import sait mettre à jour des objets existants**, mais seulement avec un gabarit, par identifiant, et réservé à l'architecte ; il ne sait ni lire un tableau libre, ni rapprocher par nom, ni traiter une consigne du type « toutes les priorités ». |
| Droits | `PERMISSIONS` (`securite/permissions.ts`) : `confirmerProposition`, `annulerProposition`, `modifierProposition` = architecte et porteur. Un **décideur** n'a donc aucun outil de création dans le chat aujourd'hui, alors qu'il peut agir à la main sur le statut budget, la retenue, la décision d'un ADR. `modifierObjet` = architecte et porteur (le porteur sur ses initiatives, tant qu'elles sont en brouillon, qualification ou instruction). `changerStatut` = architecte. `importerCollecte` = architecte. |
| Historique | Chaque écriture archive la version précédente avec une note `{ action, motif, snapshot }` (`domaine/src/historique.ts`) ; l'auteur est l'utilisateur. Une création par le chat est marquée par l'étiquette `chat-ia` et un commentaire d'auteur `assistant` (« Créé depuis le chat, sur confirmation de … »). **Rien de tel pour une modification**, qui n'existe pas encore. |
| Décision et ADR | **Même objet.** Cadre a un seul type `decision` (identifiant `DEC-nnn`) avec un champ `typeDecision` : `arbitrage`, `derogation`, `porte`, `avis_architecture`, `adr`, `arbitrage_budgetaire`. « ADR » est le nom d'usage d'une décision de type `adr` (qui n'existe qu'avec l'extension Architecture) et l'ancien nom de tout le type : la spec cite encore `ADR-034`, le code utilise `DEC-`. Les descriptions d'outils du chat disent encore « adr » et « revue » (`proposer_creation`) et des identifiants `ADR-004`, `REV-2026-03` (`lire_fiche`) alors que le modèle accepte `decision` et `instance` : à corriger dans F02. |

## Matrice objet × capacité

Légende : **oui** = existe déjà ; **non** = n'existe pas ; « cible » = ce que l'epic vise. « Masse » veut dire C4 (par segment) et C5 (depuis une source). La lecture reste ouverte à tout rôle reconnu.

| Objet | Lire (chat) | Créer (chat) | Modifier (chat) | Remplir depuis une source | Masse |
| --- | --- | --- | --- | --- | --- |
| **Initiative** | Actuel : oui. Cible : oui. | Actuel : oui (architecte, porteur). Cible : mêmes règles que F05. | Actuel : **non** (à la main : `modifierObjet` plus 8 commandes dédiées). Cible : **oui** (F02), y compris priorité, budget, démarrage, valeur. | Actuel : non dans le chat (page Import : extraction ; fiche : `qualifierDepuisEdb`). Cible : texte collé et document (F06), Qualification vers Valeur (F07). | Actuel : collecte xlsx par identifiant, **sans la priorité** (architecte). Cible : segment (F08) et source libre (F09), priorité incluse. |
| **Application** | Actuel : oui. Cible : oui. | Actuel : oui (architecte). Cible : F05. | Actuel : **non** (à la main : `mettreAJourApplication`, architecte). Cible : **oui** (F02). | Actuel : non dans le chat. Cible : F06. | Actuel : collecte xlsx par identifiant ; import par gabarit. Cible : F08, F09. |
| **Décision (dont ADR)** | Actuel : oui. Cible : oui. | Actuel : oui, en brouillon seulement (architecte). Cible : F05. | Actuel : **non** (à la main : titre, décideur, type d'instance, portefeuille, étiquettes, texte ; texte seulement une fois décidée). Cible : **oui** dans les mêmes limites (F02) ; la **décision** elle-même (accepter, refuser) reste au décideur, par son geste. | Actuel : non (brouillon d'ADR : aide ponctuelle, P2). Cible : F06 pour les champs de saisie. | Actuel : non. Cible : F08, F09 sur les champs modifiables. |
| **Non-conformité** | Actuel : oui. Cible : oui. | Actuel : oui (architecte). Cible : F05. | Actuel : **non** (à la main : titre, gravité, source, responsable, échéance, texte). Cible : **oui** (F02). | Actuel : non. Cible : F06. | Actuel : non. Cible : F08, F09. |
| **Capacité métier** | Actuel : oui. Cible : oui. | Actuel : oui (architecte, niveau et parent contrôlés). Cible : F05. | Actuel : **non** (à la main : titre, responsable, maturités, criticité, texte ; niveau et parent ne changent pas). Cible : **oui** (F02). | Actuel : non. Cible : F06. | Actuel : import par gabarit (page Import, fusion un par un). Cible : F08, F09. |
| **Règle** | Actuel : oui. Cible : oui. | Actuel : oui, en brouillon (architecte). Cible : F05. | Actuel : **non** (à la main : `modifierRegle`, version +1). Cible : **oui** (F02) ; une règle retirée reste non modifiable. | Actuel : non. Cible : F06. | Actuel : import par gabarit. Cible : F08, F09. |
| **Enjeu** | Actuel : oui. Cible : oui. | Actuel : oui, « proposé » (architecte). Cible : F05. | Actuel : **non**. Cible : **oui** (F02). | Actuel : non. Cible : F06. | Actuel : import par gabarit. Cible : F08, F09. |
| **Gap** | Actuel : oui. Cible : oui. | Actuel : oui (architecte). Cible : F05. | Actuel : **non** (à la main : titre, priorité, états actuel et cible, texte). Cible : **oui** (F02). | Actuel : non. Cible : F06. | Actuel : import par gabarit. Cible : F08, F09. |
| **Revue (instance)** | Actuel : oui. Cible : oui. | Actuel : oui (architecte). Cible : F05. | Actuel : **non** (à la main : titre, type, organe, portefeuille, date, durée, membres). Cible : **oui** (F02) tant qu'elle est planifiée. | Actuel : non (transcription : aide ponctuelle, P2). Cible : F06. | Actuel : non. Cible : F08, F09 sur les champs modifiables. |

Hors matrice : **lots** d'une initiative (modifiés avec elle, F02 ; question 3), **liens** (gérés comme aujourd'hui, par les outils et commandes existants), exercices, technologies, évaluations (hors périmètre).

## Features et lots

| Feature | Titre | Couche |
| --- | --- | --- |
| [UX-E13-F01](UX-E13-F01-contexte-de-la-page.md) | Le panneau connaît la page, l'objet et les filtres affichés | front, API, application |
| [UX-E13-F02](UX-E13-F02-modifier-un-objet-par-consigne.md) | Modifier un objet par une consigne en langage courant (carte du modèle, `decrire_type` étendu, reformulation, « oui », alertes) | domaine, application, API, front |
| [UX-E13-F03](UX-E13-F03-historique-et-tracabilite.md) | Historique et traçabilité : la saisie de l'utilisateur, avec la mention « via l'assistant » | domaine, application, front |
| [UX-E13-F04](UX-E13-F04-valeurs-sans-correspondance.md) | Valeurs sans correspondance : créer la valeur ou choisir une existante, proposer la plus proche | application, front |
| [UX-E13-F05](UX-E13-F05-creer-par-consigne-memes-regles.md) | Créer par consigne avec les mêmes règles (contexte, reformulation, « oui », alertes, traçabilité) | application, front |
| [UX-E13-F06](UX-E13-F06-remplir-depuis-une-source.md) | Remplir des champs depuis un texte collé ou un document | application, API, front |
| [UX-E13-F07](UX-E13-F07-qualification-vers-valeur.md) | Qualification vers Valeur : l'onglet Qualification alimente l'onglet Valeur | application, front |
| [UX-E13-F08](UX-E13-F08-masse-par-segment.md) | Mise à jour en masse par segment (filtre ou liste affichée) | application, API, front |
| [UX-E13-F09](UX-E13-F09-masse-depuis-une-source.md) | Mise à jour en masse depuis une source libre (Excel, tableau collé, liste) | application, API, front |

### Dépendances entre features

```
F01 contexte ──┐
F03 trace ─────┼─► F02 modifier ─┬─► F04 valeurs inconnues ─┬─► F06 remplir (source) ─► F07 Qualification → Valeur
               │                 │                          ├─► F08 masse par segment ─► F09 masse depuis une source
               │                 └─► F05 créer (mêmes règles, avec F01 et F04)
```

| Feature | Dépend de | Pourquoi |
| --- | --- | --- |
| F01 | rien | Premier lot : le contexte sert à toutes les autres. |
| F03 | rien | Pas d'écriture sans trace : livrée **avec** F02, jamais après. |
| F02 | F01 (souple), F03 | Sans contexte, l'objet doit être nommé dans la phrase ; l'écriture exige la trace. |
| F04 | F02 | Elle règle ce que F02 fait d'une valeur inconnue (sans elle, F02 refuse et demande une valeur connue). |
| F05 | F01, F02, F04 | Reprend la reformulation, le « oui », les alertes et la correspondance de F02 et F04. |
| F06 | F02, F04 | Remplir, c'est modifier plusieurs champs à partir d'une source. |
| F07 | F06 | Cas particulier de F06 dont la source est la fiche elle-même. |
| F08 | F01, F02, F03, F04 | Le segment vient du contexte de liste ; chaque ligne est une modification de F02. |
| F09 | F04, F08 | Même tableau avant / après et même règle des lignes refusées que F08, plus le rapprochement par nom. |

### Lotissement proposé

| Lot | Features | LLD | Contenu et pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | F01, F03, F02 | fusionné le 8 décembre 2026 | Le socle : le contexte, la trace, et la première écriture (une consigne, un objet). Utilisable seul : la valeur est déjà là. |
| L2 | F04, F05 | LLD écrit ([UX-E13-L2-LLD](UX-E13-L2-LLD.md)) ; fusionné le 8 décembre 2026 | Les valeurs inconnues et la création alignée : on enlève les impasses de L1 et on met la création au même niveau. |
| L3 | F06, F07 | LLD écrit ([UX-E13-L3-LLD](UX-E13-L3-LLD.md)) ; maquette validée par le porteur (scénarios 12 à 16 : document, écartés et contradiction, à préciser, F07 et Qualification vide) ; écrans développés (branche `lot/UX-E13-L3-front`) | Les sources : texte, document, puis le cas Qualification vers Valeur. |
| L4 | F08 | LLD écrit ([UX-E13-L4-LLD](UX-E13-L4-LLD.md)), validé ; maquette validée par le porteur (scénarios 17 à 23, 8 décembre 2026) ; prêt pour F09 (D1 à D7 de L5, sauf D5) | La masse par segment. |
| L5 | F09 | LLD écrit ([UX-E13-L5-LLD](UX-E13-L5-LLD.md)), maquette validée ; contrat (§ 18), back et front, audit (23 constats corrigés, §§ 18.5 et 19) ; fusionné le 8 décembre 2026 | La masse depuis une source libre. Dernière, car la plus risquée (volume, formats, rapprochement par nom). |

Un lot à la fois sur la branche d'épique ; chaque commit passe seul `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise`.

## Questions ouvertes

Aucune réponse du porteur n'est encore enregistrée. Les propositions sont **par défaut, à confirmer**.

1. ~~**Place du panneau**~~ Tranché le 8 décembre 2026 : à droite (voir « Principe »). Rappel : la spec dit « s'ouvre à droite sur les fiches », le code l'ancre en bas. Proposition : passer en **panneau latéral à droite**, qui ne cache plus la page (la maquette le montre ainsi).
2. ~~**« Oui » tapé ou cliqué**~~ Tranché : les deux (voir P5). Le mot « oui » est reconnu par le code, pas par le modèle.
3. ~~**Lots d'une initiative**~~ Tranché par le principe « n'importe quel champ que l'utilisateur saisit à la main » : modifier un lot (titre, trimestre, équipe, statut) entre dans F02.
4. ~~**Décideur**~~ Tranché par RG « au nom de l'utilisateur, avec ses droits » : le décideur fait par l'assistant ce qu'il fait à la main (statut budget, retenue…). Les droits du chat sont vérifiés **par commande**, plus par une liste propre au chat.
5. ~~**Brouillon et validation**~~ Tranché le 8 décembre 2026 : la confirmation vaut validation. Rappel : `ia.md` dit « tout ce que l'IA produit est un brouillon ». Une modification confirmée est écrite sans passer par un statut « proposé ». Proposition : la **confirmation de l'humain vaut validation**, la trace dit « via l'assistant ». À noter dans `ia.md` au premier lot.
6. **Origines** : une origine paramétrée ne se crée que dans le fichier de paramétrage, sans commande (seul `creerPortefeuille` existe, architecte). Faut-il une commande, ou l'assistant propose-t-il seulement de choisir une origine existante ? (F04) **Décision par défaut (LLD L2, à confirmer)** : pas de commande ; l'assistant ne propose que le choix d'une origine existante et dit que la liste se complète dans le paramétrage.
7. **Taille d'un lot de masse** : plafond par défaut 2 000 lignes (celui de la collecte) ; 10 objets au plus par proposition de création aujourd'hui. À fixer par type d'opération. **Décision par défaut (LLD L4, à confirmer)** : 2 000 lignes par segment, refus au-delà avec le nombre ; 50 identifiants dits dans la phrase ; 3 champs par consigne. La création garde 10 objets par proposition.
8. **Annuler une saisie** : « annule ce que tu viens de faire » est une idée, **notée ici sans être développée**. Aujourd'hui l'architecte restaure une version par l'historique (`restaurerVersion`).
9. ~~**Formats de la source**~~ Tranché le 8 décembre 2026 : **l'assistant interprète tout**, quel que soit le format et la mise en forme : classeur Excel, csv, texte collé, courriel, document, et même **une diapositive avec des informations jetées dessus**. Le gabarit Cadre n'est plus requis. On ajoute `csv` et `txt` aux formats de dépôt ; pptx, docx, pdf, md et xlsx sont déjà lus. Le modèle propose ce qu'il comprend (objets, champs, valeurs) ; le code rapproche, vérifie et reformule (RG-ASS-11). Idée notée sans être développée : une image (capture ou photo d'une diapositive).
10. **Coût** : une masse de 2 000 lignes passe-t-elle par le modèle (rapprochement des colonnes et des valeurs seulement, jamais les lignes) ? Proposition : oui, **seulement la correspondance colonnes et valeurs**, ligne par ligne par le code (RG-ASS-11). **Décision par défaut (LLD L4, à confirmer)** : pour un segment, le modèle ne voit aucune ligne : un appel d'outil (segment et consigne), des comptes et des codes en retour ; le code résout le segment, calcule chaque ligne et vérifie les droits. F09 reste à trancher en L5 (correspondance des colonnes et des valeurs seulement).
11. ~~**Classeur de préparation 3YP du porteur**~~ Tranché le 8 décembre 2026 : ce n'est **pas** une source de seeds, c'est un **cas de test** de l'assistant (F06, F09). Sa forme change d'une année à l'autre (onglets, colonnes, formats de date, unités) : **aucune correspondance figée** dans le code pour ce fichier ; l'assistant doit s'adapter à chaque version (RG-ASS-11 : le modèle propose la correspondance, le code vérifie). Données client : jamais dans le dépôt ; le jeu de calibrage en est une version **anonymisée**, gardée hors CI (`tests.md`).
12. ~~**Valeur « la plus proche » et phrase d'introduction (L2)**~~ Décisions par défaut du 8 décembre 2026, à confirmer : la valeur proche d'une liste paramétrable est calculée **par l'écriture seulement** (mot commun ou distance d'édition), jamais par le modèle (RG-ASS-11) : « Infra » ne propose donc pas « Socle technique » (écart accepté à la maquette, scénario 11). La phrase d'introduction de la carte de correspondance est **posée par le code** (clé de traduction), jamais rédigée par le modèle. Liste fixe : ordre naturel de la liste, valeur proche en tête ; liste paramétrable : ordre alphabétique.
13. **Décisions par défaut du lot 3 (LLD, à confirmer)** : deux usages `remplir_source` et `valeur_qualification`, niveau `analyse`, appelés par l'outil `remplir_depuis_source` ; la source est désignée par le modèle et lue par le code ; chaque valeur cite un extrait retrouvé littéralement, sinon écartée ; un champ texte n'est rempli que par un passage recopié ; statut, priorité et statut budget jamais remplis depuis une source ; `txt` ajouté au dépôt (`csv`, `xlsx` comme source en L5) ; source refusée au-delà de 30 000 caractères ; F07 sans grille, réponse de moins de 15 caractères sans appui, natures proposées, bouton qui prépare la demande sans l'envoyer ; l'historique garde le nom de la source, jamais son texte ; question avant la carte (un champ à préciser ou une contradiction : une seule question, une phrase et des boutons, aucune carte tant qu'elle n'est pas réglée ; décision du porteur, 8 décembre 2026).
14. **Décisions par défaut du lot 4 (LLD, à confirmer)** : titre jamais modifié en masse ; règles `pourcentage` et `decalage` seulement ; un segment d'un objet garde la carte de masse ; reprise d'une application interrompue sur les mêmes valeurs cibles ; filtre inconnu refusé, jamais ignoré. Au-delà de 20 lignes, résumé court et tableau replié (décision du porteur, 8 décembre 2026).

15. **Décisions du porteur sur le lot 4 (8 décembre 2026)** : (a) **application orpheline** : une masse `en_cours` sans progrès depuis 5 minutes (`MASSE_SANS_PROGRES_MIN`) est reprenable par « Reprendre » ; le progrès est daté au début puis à chaque paquet de 100 lignes (`progresLe`), les lignes déjà traitées ne sont jamais refaites ; (b) **arrêter l'application** : commande `arreterMasse` (même utilisateur, même conversation, seulement en `en_cours`) ; l'exécution s'arrête à la fin du paquet en cours, les lignes faites restent faites, les autres sont « non tentées », l'état est `echec` avec le code `masse_arretee`, reprenable 30 minutes comme une interruption ; (c) **sans code** : pas de second paragraphe libre dans le message de fin (le tableau et le filtre suffisent) ; une conversation passée garde le titre et les valeurs des lignes même si l'utilisateur perd ensuite l'accès à l'objet (accepté : c'est sa propre conversation).
15. **Préparé pour F09 (L5), décisions par défaut du lot 4** : origine d'une masse en union (segment, puis source en L5), 12 champs par ligne, rang de ligne, comptes à 0 possibles, raisons `valeur_refusee` et `valeur_illisible`, source passée à la trace ; rien ne change pour un segment.
16. **Maquette de la masse par segment validée par le porteur le 8 décembre 2026 (scénarios 17 à 23)** : scénario 17, la consigne P2 puis P1 avec l'alerte de plafond (« Oui, appliquer quand même ») ; lignes ordonnées refusées, puis modifiées, puis inchangées ; libellés « Interrompue » (application interrompue, avec « Reprendre »), « Non tentées » et « En conflit » ; scénario 20, la consigne part de « augmente les budgets de 10 % » (l'assistant pose la question du budget avant tout calcul, aucune question si la consigne dit « +10 % sur le capex »).
17. **Données sensibles d'un document envoyé au modèle (décision du porteur, 8 décembre 2026 ; petit lot après L5, non développé)** : l'intérêt du modèle est un traitement d'ensemble, donc le texte rédigé d'un document (L3 `remplir_depuis_source`, import par extraction) reste lu par le modèle. Deux mesures : (a) un **tableau** contenu dans un document suit le chemin de L5 (en-têtes et profils au modèle, cellules lues par le code) ; (b) **pseudonymisation réversible** avant l'envoi : le code remplace par des jetons (`[PERSONNE-1]`, `[EMAIL-1]`…) les courriels, téléphones, IBAN et noms de personnes connus de Cadre (porteurs, sponsors, responsables), garde la table de correspondance hors du modèle et remet les vraies valeurs au retour (jeton inconnu ou abîmé : rejeté, jamais deviné). **Restent en clair** : noms de projet et d'application (décisifs pour le rapprochement) et montants, sauf ceux identifiés comme salaire ou TJM. L'utilisateur est prévenu au dépôt (« le texte sera lu par l'assistant ; les tableaux, non »).
18. **Un tableau est lu par le modèle, le code écrit (décision du porteur, 8 décembre 2026 ; lot à venir, non développé)** : ne pas envoyer les cellules obligeait le code à prévoir un trop grand nombre de mises en forme (en-têtes sur deux lignes, totaux, unités dans le texte, trimestres en colonnes, plusieurs feuilles). Un classeur (ou un tableau collé) part donc au modèle **comme un document ou une transcription** ; c'est à la personne qui le dépose de faire attention aux données qu'elle envoie (l'avertissement du dépôt le dit). Le modèle rend un **tableau de données au format imposé par le code** : une ligne par objet, chaque valeur avec l'**adresse de sa cellule** et son texte brut. **Le code ne fait confiance à rien** : il relit chaque cellule citée et écarte une valeur qu'il n'y retrouve pas (preuve par cellule, même règle que l'extrait retrouvé de L3) ; il fait les conversions (unités, montants) à partir du brut ; il applique la correspondance des valeurs (L2), les droits ligne par ligne et les objets visibles seulement, et décide création ou mise à jour ; il compte les lignes de la feuille et dit celles qui ne sont pas reprises. Même carte, même « oui », même trace. Envoi par paquets (environ 100 lignes). Remplace le chemin « en-têtes et profils » de L5 et le point (a) de la décision 17 ; la pseudonymisation (17 b) s'applique aussi aux tableaux quand elle sera faite.

## Ce que l'epic ne prend pas

- Les aides ponctuelles existantes (P2) et la collecte UX-E11 sous sa forme actuelle : elles restent, F09 les étend sans les remplacer.
- La création d'exercices, de technologies et d'évaluations par le chat.
- L'annulation d'une saisie (idée notée, question 8).
- Une application mobile ou la saisie vocale.

## Conventions à mettre à jour au fil des lots

- L1 : `ia.md` (le chat modifie ; confirmation humaine ; contexte de page), `front-nuxt.md` (panneau latéral et contexte), `typage.md` (note d'écriture « via l'assistant »).
- L2 : `ia.md` (correspondance des valeurs inconnues).
- L3 : `ia.md` (nouvel usage et son niveau de modèle).
- L4, L5 : `ia.md` (masse : limites, lignes refusées), `stockage.md` si un repère de lot de saisie est écrit.
- L4 : `ia.md` (masse par segment), `typage.md` (`masse.ts`, `MasseProposee`, `OrigineMasse`), `stockage.md` (aucune migration, même repère sur chaque objet), `front-nuxt.md` (carte de masse).
