# Cadre — Spécification de la navigation et des écrans

Nov 28, 2026 · @JEAN

## Objet et principes

Cadre est un outil d'animation de la démarche d'architecture : il fait passer les initiatives, fait trancher les décisions et trace la trajectoire vers la cible. Ce document fixe la navigation et le contenu de chaque écran du MVP.

- **La décision d'abord, la carto ensuite** : chaque écran sert à instruire, arbitrer ou suivre. L'outil n'est pas un référentiel de cartographie : il liste les applications, sans flux.
- **Tout objet a un ID stable** (`INI-009`, `ADR-034`, `REG-DON-01`, `G-03`, `ENJ-02`, `NC-014`, `APP-012, CAP-04`) et chaque ID cité est un lien.
- **L'IA est dans le geste** : un panneau assistant contextualisé sur l'objet ouvert, jamais un chat séparé.
- **Ce que l'IA produit est un brouillon** : statut « proposé », validé par un humain, conservé dans l'historique.
- **Le mode dégradé est complet** : sans LLM, tout fonctionne sauf la génération narrative.

## Navigation générale

L'écran se compose de trois zones fixes : un menu latéral, une barre haute et une zone de contenu. Le panneau assistant s'ouvre à droite sur les fiches.

### Menu latéral

| Rubrique | Rôle | Badge | Phase ADM |
| --- | --- | --- | --- |
| Flash | Vue d'accueil : ce qui attend une action | — | G |
| Revues d'architecture | Agenda des séances, ordre du jour, comptes rendus | jours avant la prochaine séance | G |
| Initiatives | Instruire les demandes | nombre en instruction | E, F |
| Matrice des gaps | Relier enjeux, gaps et initiatives | gaps sans initiative | E |
| Décisions / ADR | Arbitrer et tracer | ADR en attente (rouge si > 30 j) | G, H |
| Non-conformités | Suivre la dette | NC ouvertes | G |
| Règles | Le cadre opposable | nombre de règles actives | B, C, D |
| Enjeux | Le pourquoi | enjeux sans indicateur | A |
| Capacités métier | Carte des capacités, reprise du pptx existant | capacités sans application | B |
| Applications | Liste simple des applications | — | C, D |
| *Configuration* : Import et revue | Verser et valider les documents | objets à revoir | Préliminaire |
| *Configuration* : Paramétrage | Catégories, seuils, gabarits, LLM, connecteurs | — | Préliminaire |

En pied de menu : le fournisseur LLM actif et l'état de l'index (nombre d'objets, dernière reconstruction).

### Barre haute

- Fil d'Ariane et titre de l'écran ou de l'objet
- Recherche globale sur tous les objets (ID, titre, plein texte)
- Utilisateur et rôle

### Schéma type des rubriques

Chaque rubrique d'objets suit le même modèle, pour que l'outil s'apprenne une fois :

1. **Liste** filtrable et triable, avec statut, dates et liens
2. **Fiche** avec un bandeau (ID, statut, pastilles), des onglets et le panneau assistant
3. **Actions** en haut de fiche : modifier, changer de statut, générer un livrable

**Commentaires** : toute fiche porte un fil de commentaires. Ils sont ajoutés à la main, ou importés depuis la synthèse d'une transcription de réunion ; un commentaire importé garde le lien vers la séance et le passage d'origine.

### Liens et conventions

- Tout ID cité, dans un champ ou dans un texte markdown, devient un lien vers la fiche.
- Chaque fiche affiche ses liens entrants (« cité par ») : un ADR montre ses initiatives, une règle sa jurisprudence.
- Les statuts ont une couleur fixe partout : vert conforme ou accepté, orange en attente, rouge écart ou échu, violet dérogation, gris brouillon.

### Rôles

| Rôle | Peut |
| --- | --- |
| Architecte | Tout créer et modifier, valider l'import, proposer des ADR |
| Décideur (design authority) | Accepter ou refuser un ADR, accorder une dérogation |
| Porteur d'initiative | Créer une initiative, répondre à la qualification, joindre des documents |
| Lecteur | Consulter |

### Screenflow

&#91;embedded content: screenflow · Flash, 5 rubriques, fiches, livrables\]

Le Flash ouvre les cinq rubriques de pilotage. Chaque fiche mène à la suivante : un gap est visé par une initiative, un écart devient une NC, une dérogation passe par un ADR, l'ADR est inscrit en revue et en revient décidé.

## Écrans

### 1. Flash

L'accueil répond à une question : qu'est-ce qui attend une action avant la prochaine design authority ?

- **Indicateurs** : initiatives en instruction, décisions à arbitrer (dont > 30 j), revues de dérogation échues, NC ouvertes (dont majeures), couverture des gaps.
- **À arbitrer** : ADR en statut proposé, triés par ancienneté, avec l'initiative liée.
- **Initiatives incomplètes** : score de complétude et questions manquantes.
- **Dette d'architecture** : assumée (dérogations), subie (NC ouvertes), en résorption (rattachée à un gap couvert).
- **Actions** : préparer l'ordre du jour de la design authority, générer le flash en pptx.

### 2. Revues d'architecture

L'agenda des séances pilote ce qui passe en arbitrage : chaque sujet arrive inscrit, avec son dossier, et repart avec une décision tracée.

**Calendrier** : séances passées et à venir, par instance (design authority, comité d'architecture, revue technique), avec leur périodicité et leurs membres.

**Fiche séance** :

| Bloc | Contenu |
| --- | --- |
| Ordre du jour | Sujets inscrits, dans l'ordre, avec durée, type (décision, information, revue de dérogation) et porteur |
| Dossiers | Pour chaque sujet : initiative ou ADR, complétude, livrable généré |
| Décisions | Statut de chaque ADR à la sortie : accepté, refusé, reporté, complément demandé |
| Actions | Qui fait quoi pour quand, reportées sur les fiches concernées |
| Compte rendu | Généré à partir des décisions et actions, en md puis pptx ou Word |

**Alimentation de l'ordre du jour** :

- Proposée automatiquement : ADR proposés les plus anciens, revues de dérogation échues, NC majeures, trous de trajectoire signalés par la matrice.
- L'architecte décide des sujets inscrits ; la complétude de chaque dossier est affichée à titre indicatif, avec ce qui manque.
- L'architecte valide l'ordre du jour, qui part en pptx avec les dossiers une semaine avant la séance.

**ADR attendus** : la fiche séance liste les ADR dont l'échéance de validation tombe sur cette revue, avec leur état de préparation (brouillon, proposé, dossier complet). Ceux qui ne sont pas prêts sont signalés à l'architecte dix jours avant la séance.

**Suivi** : un sujet reporté deux fois remonte en rouge dans le Flash, avec le nombre de séances passées sans décision.

**Assistant** : proposer l'ordre du jour, générer le pack de séance, rédiger le compte rendu à partir des notes prises pendant la séance, mettre à jour les statuts des ADR.

**Transcription** (phase 2) : la transcription de la séance arrive dans la fiche, par défaut depuis Teams. L'assistant la croise avec l'ordre du jour et propose, pour chaque ADR inscrit, une issue avec le passage qui la justifie, ainsi que les actions avec responsable et échéance. L'architecte valide ; les statuts et le compte rendu suivent. L'invitation à la revue mentionne l'enregistrement, pour informer les participants.

**Plus tard** : lien avec le calendrier Outlook pour créer la séance et envoyer l'invitation avec le pack.

### 3. Initiatives

**Liste** : ID, titre, sponsor, catégorie, complétude, classement SDSI, gaps visés, statut, échéance. Filtres par statut, catégorie, enjeu, domaine.

**Cycle de vie** : brouillon → en qualification → en instruction → en arbitrage → décidée → en réalisation → clôturée (ou abandonnée).

**Fiche**, bandeau : catégorie, classement (cible, transitoire, tactique, hors trajectoire), complétude, ADR en attente, sponsor, échéance. Onglets :

| Onglet | Contenu |
| --- | --- |
| Synthèse | Enjeux et gaps visés, indicateur de succès, C1, règles avec leur évaluation |
| Qualification | Les 10 questions, réponse, source (document ou saisie), validation |
| Règles et écarts | Règles applicables déduites de la catégorie, évaluation, NC créées |
| Schémas | C1 et C2 générés à la demande (LLM + Python), stockés avec l'initiative, source conservée |
| Décisions | ADR liés et jurisprudence (décisions comparables) |
| Documents | EDB, étude d'opportunité et pièces jointes, livrables générés |

**Règle de passage** : le score de complétude est indicatif, l'architecte décide manuellement du passage en instruction. Une initiative peut viser n'importe quel gap, quel que soit l'enjeu de son sponsor, ou être classée « hors trajectoire ».

**Valeur** : toute initiative montre un retour sur investissement, quelle qu'en soit la forme : gain financier, coût évité, risque réduit, obligation réglementaire, ou bénéfice qualitatif argumenté. Champs : coût estimé, nature de la valeur, valeur attendue, horizon. Ils figurent dans la scorecard et dans le dossier présenté en revue.

**Assistant** : lire les documents, compléter la qualification, proposer les gaps, évaluer les règles, rédiger un ADR, générer le dossier pptx ou Word.

### 4. Matrice des gaps

La vue centrale de la trajectoire : gaps en lignes, groupés par enjeu, initiatives en colonnes.

- **Cellules** : réduit le gap, y contribue, ou vide.
- **Colonne couverture** : couvert, partiel, aucune initiative.
- **Alertes** : gaps sans initiative, initiatives sans gap, gaps touchés par plus de 3 initiatives (risque de recouvrement).
- **Actions** : cliquer une cellule pour créer ou retirer un lien, générer une note d'arbitrage sur les trous de trajectoire.
- **Fiche gap** : état actuel, état cible, capacités et applications concernées, enjeu, initiatives, NC rattachées.

### 5. Décisions / ADR

**Liste** : ID, titre, statut, décideur, date, initiative, attente en jours, date de revue.

**Cycle de vie** : brouillon IA → proposé → accepté ou refusé → remplacé ou déprécié. Une dérogation est un ADR accepté avec une date de revue obligatoire.

**Fiche** : en-tête YAML affiché en bandeau, corps markdown (contexte, options, décision, conséquences), liens vers initiatives, règles, applications, NC et revues, historique des versions (qui, quand).

**Actions** : soumettre en design authority, accepter, refuser, remplacer, générer la slide de décision, publier vers Confluence.

**Échéance de validation** : chaque ADR est rattaché à une initiative et porte un jalon avant lequel il doit être accepté.

| Champ | Valeurs |
| --- | --- |
| `initiative` | ID de l'initiative qui l'a déclenché (ou « Cadre » pour un ADR transverse) |
| `revue` | ID de la séance où il est inscrit pour décision |
| `requis_avant` | une revue (`REV-2026-12`), la fin de l'instruction de l'initiative, ou une date |
| `bloquant` | oui ou non : si oui, l'initiative ne peut pas changer d'étape tant que l'ADR n'est pas accepté |

Règles de gestion :

- Une initiative ne sort de l'instruction que lorsque tous ses ADR bloquants sont acceptés ou refusés.
- Un ADR requis avant une revue est inscrit automatiquement à son ordre du jour ; s'il n'est pas prêt, il apparaît en alerte dans la fiche séance.
- Si la revue est dépassée sans décision, l'ADR passe en rouge dans le Flash et sur la fiche de l'initiative, avec le nombre de séances manquées.
- La fiche initiative affiche une liste « ADR à valider » : ID, objet, requis avant, statut, bloquant.

### 6. Non-conformités

**Liste** : ID, règle violée, objet concerné, source (instruction ou audit), gravité, statut, responsable, échéance.

**Statuts** : ouverte → acceptée (via ADR de dérogation) ou en remédiation (via gap) → levée.

**Actions** : demander une dérogation (crée un ADR proposé), transformer en gap, lever.

**Saisie** : au démarrage, les NC et leur gravité sont saisies manuellement par les architectes. La détection proposée par l'assistant viendra plus tard.

### 7. Règles

**Liste** par famille (données, intégration, build, SaaS, code, sécurité) : ID, énoncé, niveau, force, mode de vérification, nombre d'initiatives évaluées, NC ouvertes.

**Fiche** : énoncé, justification, source, tags d'applicabilité, critère d'évaluation, jurisprudence (ADR qui l'appliquent ou y dérogent), historique des versions.

**Règle de gestion** : une règle est créée ou modifiée soit par un ADR accepté, soit directement par un architecte. L'historique des versions trace l'auteur et l'origine.

### 8. Enjeux

**Liste** : ID, libellé, porteur, indicateur, source (SDSI ou initiative), gaps et initiatives liés.

**Alertes** : enjeu sans indicateur, enjeu sans gap, enjeu remonté par une initiative et pas encore validé.

### 9. Capacités métier

Les capacités métier relient les enjeux aux applications. Elles sont reprises du pptx existant, pas remodélisées.

**Liste** : arborescence sur deux ou trois niveaux (domaine, capacité, sous-capacité), avec ID, libellé, description et responsable métier.

**Métadonnées** : maturité actuelle et cible, criticité, applications qui la servent, enjeux qui la visent.

**Vue carte** : la carte des capacités telle que dans le pptx, colorée au choix par couverture applicative, par classement TIME des applications, ou par nombre de gaps ouverts.

**Alertes** : capacité sans application, capacité servie par plusieurs applications (redondance), capacité critique servie uniquement par des applications à éliminer.

**Liens** : un enjeu vise des capacités, un gap porte sur une capacité, une application sert des capacités.

**Import** : l'agent extrait l'arborescence du pptx existant, puis elle passe par l'écran Import et revue, comme les autres objets.

### 10. Applications

**Liste** des applications, filtrable par domaine, classement TIME, état et fin de support. Une liste enrichie de métadonnées, sans flux : les flux ne sont pas des objets de l'outil.

| Groupe | Métadonnées |
| --- | --- |
| Identité | ID, nom, description, domaine métier, responsable métier, responsable IT |
| Trajectoire | État (actuelle, cible, à décommissionner), classement TIME (Tolerate, Invest, Migrate, Eliminate) et sa justification, date cible |
| Valeur et risque | Criticité métier, adéquation fonctionnelle, santé technique, score de conformité si auditée |
| Technique | Type (développement, progiciel, SaaS), éditeur et version, langage ou stack, base de données, hébergement (on-premise, cloud, SaaS), fin de support |
| Liens | Capacités servies, initiatives, gaps, NC et ADR qui la concernent |

Le classement TIME se lit dans une vue dédiée : un 2x2 adéquation fonctionnelle × santé technique, chaque application placée dans son quadrant. Un changement de classement passe par un ADR.

**Fiche** : description, initiatives, gaps et NC qui la concernent. Les schémas C1 et C2 sont produits au cas par cas, par une demande de génération (LLM + Python), et stockés avec l'initiative.

**Source** : la liste est derrière un port « applications » substituable. Par défaut, des fichiers locaux ; chez un client équipé, une lecture via MCP (LeanIX, Ardoq, ou la CMDB ServiceNow). Dans ce cas, l'outil lit les métadonnées dans la source du client et ne garde localement que ses propres liens (initiatives, gaps, NC, ADR).

### 11. Import et revue

1. **Dépôt** : pptx, docx, xlsx, pdf, md, ou gabarits xlsx à import direct.
2. **Extraction** : l'agent propose des objets dans une zone de préparation.
3. **Revue** : pour chaque objet, accepter, corriger, fusionner, rejeter ou arbitrer par ADR. Filtres : contradictions, doublons, liens supposés.
4. **Intégration** : seuls les objets validés sont commités.

### 12. Paramétrage

- Catégories d'initiatives et règles déclenchées par catégorie
- Les 10 questions de qualification et le seuil indicatif de complétude
- Niveaux de gravité et délais de revue par défaut
- Gabarits pptx et docx (charte)
- Fournisseur LLM et clé, suivi de consommation
- Connecteurs : LeanIX, Confluence, OneDrive ou SharePoint, transcriptions Teams ou Plaud, envoi de mails
- Utilisateurs et rôles

**Thèmes** : le thème par défaut est un blanc simple (fond blanc, accent bleu). Une gestion des thèmes permet d'en ajouter :

- **Thèmes fournis** : clair (par défaut), ardoise, sombre, chaud
- **Thème client** : couleurs principales et d'accent, logo, police des titres, pour s'aligner sur la charte du client
- **Stockage** : un thème est un petit fichier de variables (couleurs, police, arrondis) dans le répertoire, comme le reste du référentiel ; en ajouter un ne demande aucun code
- **Choix** : thème de l'instance fixé par l'administrateur, chaque utilisateur pouvant basculer en sombre
- **Cohérence** : les couleurs de statut (conforme, en attente, écart, dérogation) restent les mêmes dans tous les thèmes, pour que leur sens ne change pas

**Notifications** par mail, entièrement configurables :

- règles d'alerte paramétrables, par exemple « ADR à valider dans 1 semaine », « revue dans X jours », « dossier toujours incomplet à J-X », « dérogation à échéance », « action en retard »
- délais et seuils réglables règle par règle
- destinataires par rôle : porteur, architecte, décideur
- un résumé hebdomadaire optionnel, plutôt qu'un mail par événement
- chaque utilisateur peut couper les alertes qui ne le concernent pas

## Modèle de données

Le modèle ne représente que les liens. Chaque objet est une ligne (id, type) dont les données propres sont un document JSONB ; chaque relation est une ligne de la table `liens`, avec ses propres attributs en JSONB.

### Tables

```sql
CREATE TABLE objets (
  id    TEXT PRIMARY KEY,   -- INI-009, ADR-034...
  type  TEXT NOT NULL,      -- initiative, adr, regle...
  data  BLOB NOT NULL,      -- JSONB : en-tête YAML complet
  path  TEXT NOT NULL,      -- fichier source dans le répertoire
  maj   TEXT NOT NULL       -- dernière modification
);

CREATE TABLE liens (
  source TEXT NOT NULL REFERENCES objets(id),
  cible  TEXT NOT NULL REFERENCES objets(id),
  type   TEXT NOT NULL,     -- vise, viole, inscrit_a...
  data   BLOB,              -- JSONB : attributs du lien
  PRIMARY KEY (source, cible, type)
);
CREATE INDEX liens_cible ON liens(cible, type);

-- un champ filtré souvent devient une colonne générée, sans migration des données
ALTER TABLE objets ADD COLUMN statut TEXT
  GENERATED ALWAYS AS (data ->> '$.statut') VIRTUAL;
CREATE INDEX objets_type_statut ON objets(type, statut);

CREATE VIRTUAL TABLE recherche USING fts5(id, titre, corps);
```

### Types d'objets

Neuf types : `enjeu` (ENJ), `capacite` (CAP), `application` (APP), `gap` (G), `initiative` (INI), `regle` (REG), `adr` (ADR), `nc` (NC), `revue` (REV).

### Types de liens

| Source | Lien | Cible | Attributs du lien | Déclaré dans |
| --- | --- | --- | --- | --- |
| Enjeu | `vise` | Capacité | — | enjeu |
| Gap | `sert` | Enjeu | — | gap |
| Gap | `porte_sur` | Capacité, Application | — | gap |
| Application | `sert` | Capacité | couverture : totale, partielle | application |
| Initiative | `vise` | Gap | niveau : réduit, contribue | initiative |
| Initiative | `touche` | Application | nature : crée, modifie, décommissionne | initiative |
| Initiative | `evaluee_sur` | Règle | évaluation : conforme, écart, à confirmer | initiative |
| ADR | `decide_pour` | Initiative | bloquant, requis\_avant | adr |
| ADR | `inscrit_a` | Revue | ordre, durée, issue : accepté, refusé, reporté | adr |
| ADR | `agit_sur` | Règle | action : crée, modifie, déroge | adr |
| ADR | `modifie` | Application | champ modifié (classement TIME, état) et valeur fixée (`docs/adr/ADR-PROJET-lien-modifie-valeur.md`) | adr |
| ADR | `accepte` | NC | date de revue | adr |
| ADR | `remplace` | ADR | — | adr |
| NC | `viole` | Règle | — | nc |
| NC | `concerne` | Initiative, Application | — | nc |
| NC | `remediee_par` | Gap | — | nc |
| Revue | `traite` | Initiative | sujet d'information, hors ADR | revue |

### Règles du modèle

- Un lien est déclaré dans un seul fichier, celui de sa source. L'index fournit le sens inverse, affiché en « cité par » sur les fiches.
- Les attributs d'un lien vivent dans le lien, jamais dans l'un des deux objets.
- Les couples (source, lien, cible) autorisés sont une liste du paramétrage. Ajouter un type de lien ne demande ni code ni migration.
- À chaque commit, un contrôle vérifie que chaque cible existe et que le couple est autorisé.
- Les données propres d'un objet sont libres dans son JSONB. Un schéma JSON par type, dans le paramétrage, définit les champs attendus et sert au formulaire de saisie.

### Navigation dans le modèle

On commence simple, et on normalisera si le besoin apparaît.

- **Fiches** : un objet et ses voisins directs, liens sortants et entrants, regroupés par type. C'est le même code pour tous les types.
- **Configuration d'affichage par type** : quels liens apparaissent sur la fiche, dans quelle section, sous quel libellé, avec quels attributs visibles.
- **Parcours longs** : uniquement dans quelques vues nommées (matrice des gaps, Flash, carte des capacités, ADR en attente par enjeu), chacune écrite une fois. Pas d'exploration libre du graphe au MVP.

### Commentaires et pièces jointes

Ni les commentaires ni les pièces jointes ne sont des objets : ils vivent avec l'objet qui les porte.

- **Commentaires** : dans le fichier de l'objet, sous `commentaires` dans l'en-tête (auteur, date, texte, source : manuel ou transcription avec l'ID de la revue). Ils partent donc dans `objets.data` et dans la recherche plein texte.
- **Pièces jointes** : les fichiers restent sur le système de fichiers, dans `documents/<ID>/`. L'objet les référence sous `pieces_jointes` (nom, chemin, type, ajouté par, date).

```yaml
commentaires:
  - { auteur: a.durand, date: 2026-11-28, source: manuel, texte: "Clause d'export à vérifier avec les achats" }
  - { auteur: assistant, date: 2026-12-03, source: REV-2026-12, texte: "Le DSI demande un chiffrage du build" }
pieces_jointes:
  - { nom: EDB portail distributeur.docx, chemin: documents/INI-009/edb.docx, ajoute_par: a.durand, date: 2026-11-20 }
```

### Exemple : en-tête d'une initiative

```yaml
id: INI-009
type: initiative
titre: Portail distributeur – souscription en ligne
statut: en_instruction
classement: cible
sponsor: Direction commerciale
liens:
  - { type: vise, cible: G-03, niveau: reduit }
  - { type: vise, cible: G-01, niveau: contribue }
  - { type: touche, cible: APP-021, nature: cree }
  - { type: evaluee_sur, cible: REG-SAAS-02, evaluation: ecart }
```

À l'indexation, tout sauf `liens` part dans `objets.data` ; chaque entrée de `liens` devient une ligne de la table `liens`, ses champs autres que `type` et `cible` dans `liens.data`.

## Schémas YAML du MVP

Huit types d'objets pour le MVP, chacun décrit par l'en-tête YAML de son fichier .md ; le corps markdown porte le texte libre. Les valeurs énumérées sont des codes neutres, traduits à l'affichage.

### Champs communs

```yaml
id: INI-009                 # attribué par l'outil, préfixe par type
type: initiative
titre: Portail distributeur – souscription en ligne
statut: en_instruction      # liste propre à chaque type
tags: []
cree_le: 2026-11-20         # cree_le, cree_par, modifie_le, modifie_par :
cree_par: a.durand          # gérés par l'outil, identifiants issus de l'IdP
modifie_le: 2026-11-28
modifie_par: a.durand
liens: []                   # { type, cible, ...attributs du lien }
commentaires: []            # { auteur, date, source, texte }
pieces_jointes: []          # { nom, chemin, ajoute_par, date }
```

### Règle

```yaml
id: REG-DON-01
type: regle
titre: Toute donnée client est maîtrisée par le référentiel client
statut: active              # brouillon | active | retiree
famille: donnees            # donnees | integration | build | saas | code | securite
niveau: principe            # principe | urbanisme | standard_technique
force: obligatoire          # obligatoire | recommandee
verification: flux          # code | flux | entretien
critere: L'initiative crée-t-elle ou copie-t-elle des données client hors référentiel ?
applicabilite: [donnees_client, build, saas]   # déclenche la règle selon la catégorie
source: SDSI cible, slide 14
origine: architecte         # architecte | adr
version: 3
# corps : justification
```

### Enjeu

```yaml
id: ENJ-02
type: enjeu
titre: Distribution et partenaires
statut: valide              # propose | valide | abandonne
origine: sdsi               # sdsi | initiative
porteur: Direction distribution
indicateur: 70 % des souscriptions distributeur en ligne
horizon: 2028
```

### Gap

```yaml
id: G-03
type: gap
titre: Souscription distributeur manuelle
statut: ouvert              # ouvert | couvert | resorbe | abandonne
priorite: haute             # basse | moyenne | haute
etat_actuel: Formulaires PDF ressaisis en gestion
etat_cible: Souscription en ligne, intégrée à la gestion Vie
liens:
  - { type: sert, cible: ENJ-02 }
  - { type: porte_sur, cible: APP-030 }
```

### Application

```yaml
id: APP-007
type: application
titre: Rentes
statut: actuelle            # actuelle | cible | a_decommissionner | decommissionnee
domaine: contrats
responsable_metier: Direction Rentes
responsable_it: p.martin
nature: developpement       # developpement | progiciel | saas
editeur: null
version: null
stack: [cobol, db2]
hebergement: on_premise     # on_premise | cloud | saas
fin_support: 2027
time: migrate               # tolerate | invest | migrate | eliminate
time_justification: Fonctionnellement juste, dépendante de deux sachants
criticite: haute            # basse | moyenne | haute
adequation_fonctionnelle: 4 # 1 à 5
sante_technique: 2          # 1 à 5
```

### Initiative

```yaml
id: INI-009
type: initiative
titre: Portail distributeur – souscription en ligne
statut: en_instruction      # brouillon | en_qualification | en_instruction | en_arbitrage
                            # | decidee | en_realisation | cloturee | abandonnee
categorie: nouveau_produit  # nouveau_produit | evolution | remplacement | tactique
classement: cible           # cible | transitoire | tactique | hors_trajectoire
classement_echeance: null   # obligatoire si transitoire
sponsor: Direction commerciale
porteur: c.leroy
echeance: 2027-T3
qualification:              # les 10 questions ; chaque réponse garde sa source
  enjeu:        { reponse: "...", source: edb, valide: true }
  sponsor:      { reponse: "...", source: edb, valide: true }
  nature:       { reponse: "...", source: saisie, valide: true }
  perimetre:    { reponse: "...", source: edb, valide: true }
  donnees:      { reponse: "...", source: edb, valide: true }
  utilisateurs: { reponse: "...", source: edb, valide: true }
  realisation:  { reponse: "...", source: etude_opportunite, valide: true }
  integrations: { reponse: "...", source: saisie, valide: false }
  contraintes:  { reponse: "...", source: edb, valide: true }
  duree_de_vie: { reponse: null }
completude: 8               # calculé : réponses validées sur 10, indicatif
valeur:
  cout: { build: 420000, run_annuel: 60000, devise: EUR }
  nature: [productivite, croissance]   # gain_financier | cout_evite | risque_reduit
                                       # | reglementaire | productivite | croissance | qualitatif
  valeur_attendue: −35 % de temps de souscription, +8 % de volume distributeurs
  horizon_mois: 18
liens:
  - { type: vise, cible: G-03, niveau: reduit }        # reduit | contribue
  - { type: vise, cible: G-01, niveau: contribue }
  - { type: touche, cible: APP-030, nature: decommissionne }   # cree | modifie | decommissionne
  - { type: evaluee_sur, cible: REG-SAAS-02, evaluation: ecart }   # conforme | ecart | a_confirmer
```

### ADR

```yaml
id: ADR-034
type: adr
titre: Portail distributeur – SaaS ou développement
statut: propose             # brouillon | propose | accepte | refuse | remplace | deprecie
decideur: DSI
date_decision: null
genere_par: assistant       # assistant | null ; trace du modèle et du prompt dans l'historique
valide_par: a.durand        # posé à l'acceptation ou au refus : l'utilisateur qui a décidé
trace:                      # chaque issue et transition (ADR projet « traçabilité et tâches »)
  - { date: 2026-12-03, auteur: c.bernard, nature: issue, issue: accepte, de: propose, vers: accepte, revue: REV-2026-12, motif: "…" }
                            # revue : ID | null (= hors séance) ; nature : issue | transition
taches:                     # instruction complémentaire (report, complément demandé, ou hors séance)
  - { id: T-01, libelle: "…", responsable: k.leroy, echeance: 2026-12-10, statut: todo, revue: null, issue: null }
                            # statut : todo | done | abandonnee ; abandon : motif obligatoire
liens:
  - { type: decide_pour, cible: INI-009, bloquant: true, requis_avant: REV-2026-12 }
                            # requis_avant : ID de revue | fin_instruction | date
  - { type: inscrit_a, cible: REV-2026-12, ordre: 1, duree_min: 20, issue: null }
                            # issue : accepte | refuse | reporte | complement_demande
  - { type: agit_sur, cible: REG-SAAS-02, action: deroge }   # cree | modifie | deroge
  - { type: accepte, cible: NC-014, date_revue: 2027-06-01 }
# corps : ## Contexte, ## Options, ## Décision, ## Conséquences
```

### Revue d'architecture

```yaml
id: REV-2026-12
type: revue
titre: Design authority de décembre
statut: tenue               # planifiee | ordre_du_jour_valide | tenue | close
instance: design_authority  # design_authority | comite_architecture | revue_technique
date: 2026-12-03
duree_min: 90
membres: [DSI, RSSI, architectes, directrice_transfo_metier]
ordre_du_jour_valide_le: 2026-11-26
pack_envoye_le: 2026-11-26
actions:
  - { libelle: Chiffrer la reprise des données client, responsable: chef_projet_data,
      echeance: 2026-12-15, statut: a_faire }   # a_faire | fait | abandonne
liens:
  - { type: traite, cible: INI-019, sujet: information }
# corps : compte rendu
```

L'ordre du jour décisionnel se lit sur les liens `inscrit_a` des ADR : l'issue de chaque décision vit dans ce lien, pas dans la revue.

### Non-conformité

```yaml
id: NC-014
type: nc
titre: Pas de plan de réversibilité pour le SaaS du portail
statut: acceptee            # ouverte | acceptee | en_remediation | levee
gravite: majeure            # mineure | moyenne | majeure
source: instruction         # instruction | audit
responsable: a.durand
echeance: 2027-06-01
liens:
  - { type: viole, cible: REG-SAAS-02 }
  - { type: concerne, cible: INI-009 }
```

Cohérences contrôlées à l'enregistrement : une NC `acceptee` doit être ciblée par un lien `accepte` d'un ADR accepté, une NC `en_remediation` doit porter un lien `remediee_par`, et une initiative ne passe pas `decidee` tant qu'un ADR bloquant reste au statut `propose`.

## Architecture applicative

Hexagonale et clean : un domaine en TypeScript pur, des use cases écrits comme commandes et requêtes, des ports, et des adaptateurs à la périphérie. Toutes les dépendances pointent vers le domaine.

### Couches

| Couche | Contient | Dépend de |
| --- | --- | --- |
| Domaine | Les 9 entités, les objets valeur (ID, statut, niveau de lien), les règles de gestion (cycles de vie, verrou des ADR bloquants, couples de liens autorisés), les événements de domaine | Rien |
| Application | Use cases (commandes et requêtes), ports entrants et sortants | Domaine |
| Adaptateurs entrants | API HTTP (Fastify ou Hono), serveur MCP, ligne de commande (reindex, import) | Application |
| Adaptateurs sortants | Répertoire de fichiers .md, index SQLite, LLM, service de rendu Python, source d'applications (fichiers ou MCP), transcriptions, notifications, publication | Ports |
| Composition | Assemblage des adaptateurs, configuration | Tout |

### Ports sortants

| Port | Rôle | Adaptateurs |
| --- | --- | --- |
| `DepotObjets` | Lire et écrire un objet, avec son historique | Répertoire de fichiers .md monté en volume |
| `Index` | Liens entrants et sortants, listes filtrées, vues nommées, recherche, reconstruction | SQLite |
| `Assistant` | Extraire, qualifier, rédiger, structurer un schéma | Azure OpenAI, Anthropic, Bedrock, aucun (mode dégradé) |
| `RenduDocuments` | Générer pptx, docx, C1 et C2 | Service Python |
| `SourceApplications` | Lister et lire les applications | Fichiers, LeanIX MCP, Ardoq, ServiceNow |
| `SourceTranscriptions` | Récupérer la transcription d'une réunion, avec les intervenants | Teams via Microsoft Graph (par défaut), Plaud MCP, dépôt manuel d'un fichier |
| `Notification` | Envoyer les alertes et le résumé hebdomadaire | Mail via Microsoft Graph (par défaut), SMTP |
| `Publication` | Publier un ADR, déposer un livrable | Confluence, OneDrive ou SharePoint |
| `Identite` | Utilisateur courant et rôle | Entra ID, local |
| `Horloge` | Date du jour, pour les échéances et les retards | Système, fixe en test |

### Commandes (écriture)

- **Initiatives** : `CreerInitiative`, `JoindreDocument`, `RepondreQualification`, `LierInitiative`, `EvaluerRegle`, `ClasserInitiative`, `ChangerEtapeInitiative` (refusée si un ADR bloquant n'est pas tranché)
- **ADR** : `RedigerBrouillonADR`, `ProposerADR`, `InscrireADRARevue`, `DeciderADR` (accepté, refusé, reporté), `RemplacerADR`
- **Non-conformités** : `OuvrirNC`, `AccepterNCParDerogation`, `RattacherNCAGap`, `LeverNC`
- **Revues** : `PlanifierRevue`, `ProposerOrdreDuJour`, `ValiderOrdreDuJour`, `CloreRevue` (décisions, actions, compte rendu), ImporterTranscription, ProposerIssuesDepuisTranscription
- **Référentiel** : `CreerRegle`, `ModifierRegle`, `CreerGap`, `CreerEnjeu`, `CreerCapacite`, `MettreAJourApplication`
- **Import** : `ImporterDocuments`, `ValiderObjetImporte`, `RejeterObjetImporte`, `FusionnerObjetImporte`
- **Livrables** : `GenererDossier`, `GenererSchema`, `GenererPackRevue`, `PublierADR`
- **Administration** : `Reindexer`, `ConfigurerTheme`, `ConfigurerConnecteur`

### Requêtes (lecture)

`LireFiche` (objet et voisins selon la configuration d'affichage), `ListerObjets` (type et filtres), `Flash`, `MatriceGaps`, `CarteCapacites`, `AdrEnAttente` (par enjeu ou par revue), `Jurisprudence` (par règle ou initiative), `Rechercher`.

### Règles de conception

- Le domaine ne connaît ni Nuxt, ni SQLite, ni le LLM, ni le système de fichiers.
- Un use case = une commande ou une requête, avec une entrée et une sortie typées. La validation des entrées se fait dans l'adaptateur entrant.
- CQRS léger : les commandes écrivent dans le dépôt puis mettent à jour l'index ; les requêtes ne lisent que l'index.
- L'IA n'est appelée que par le port `Assistant`, et ce qu'elle produit repasse par une commande, en statut brouillon.
- Les use cases sont exactement ce que l'API HTTP et le serveur MCP exposent : ajouter le MCP ne demande aucun code métier.
- Le domaine et les use cases se testent avec des adaptateurs en mémoire.

### Stockage : un répertoire de fichiers .md

Le référentiel est un simple répertoire monté en volume : un fichier .md par objet, avec son en-tête YAML et son corps. Pas de Git, pas de base à administrer.

- **Arborescence** : un dossier par type (`initiatives/INI-009.md`, `adr/`, `regles/`, `gaps/`, `enjeux/`, `capacites/`, `applications/`, `nc/`, `revues/`), plus `documents/` pour les pièces jointes et `parametrage/` pour les schémas, thèmes, notifications et prompts.
- **Historique** : à chaque enregistrement, la version précédente est copiée dans `_historique/<ID>/<date>-<utilisateur>.md`. L'onglet « Historique » de chaque fiche compare deux versions et restaure.
- **Éditions hors application** : si quelqu'un modifie un .md directement, un observateur de fichiers met l'index à jour, et la modification apparaît dans l'historique comme « hors application ». En cas d'écritures simultanées, la dernière gagne et l'autre version reste dans l'historique.
- **Écriture atomique** : fichier temporaire puis renommage, pour ne jamais laisser un fichier à moitié écrit.
- **Sauvegarde et réversibilité** : copier le répertoire suffit, et il se lit sans l'outil.
- **Évolution** : si un versionnement plus riche devient nécessaire, un adaptateur Git se branche sur `DepotObjets` sans toucher au domaine.

### Arborescence

```
cadre/
  packages/
    domaine/          entités, objets valeur, règles de gestion
    application/      commandes, requêtes, ports
    adaptateurs/
      fichiers/
      sqlite/
      assistant/      un sous-dossier par fournisseur LLM
      rendu/          client du service Python
      applications/   fichiers, leanix-mcp
      publication/    confluence, onedrive
    api/              Fastify ou Hono : une route par use case
    mcp/              serveur MCP (étape 4)
    front/            Nuxt, client de l'API
  services/
    rendu-python/     python-pptx, python-docx
  docker-compose.yml
```

### Sécurité

Le navigateur ne voit jamais de jeton : il ne porte qu'un cookie de session. Le serveur Nuxt joue le rôle de BFF (backend for frontend) devant l'API.

- **Connexion** : OIDC, flux Authorization Code avec PKCE, sur l'IdP du client (Entra ID le plus souvent, Keycloak ou autre). Côté Node : `openid-client`.
- **Session** : cookie `HttpOnly`, `Secure`, `SameSite=Lax`, chiffré. Les jetons OIDC restent côté serveur.
- **Front vers API** : le BFF appelle l'API avec le jeton d'accès de l'utilisateur ; l'API n'est pas exposée directement au navigateur.
- **Clients MCP** : appellent l'API avec un jeton OAuth (bearer) délivré par le même IdP, avec les droits de l'utilisateur.
- **CSRF** : `SameSite` plus un jeton anti-CSRF sur les écritures.
- **Rôles** : récupérés des groupes de l'IdP et contrôlés dans les use cases, pas seulement dans le front.
- **Secrets** (clé LLM, connecteurs) : dans un vault, jamais dans le dépôt. Le choix du vault dépend de la cible de déploiement, traitée à part.

### Accès aux LLM

Pas besoin d'une API Python pour faire la colle : les adaptateurs du port `Assistant` sont en TypeScript.

| Adaptateur | Couvre |
| --- | --- |
| Compatible OpenAI | OpenAI, Azure OpenAI, Ollama (qui expose une API compatible), vLLM, LiteLLM |
| Anthropic | API Anthropic |
| Bedrock | Modèles hébergés sur AWS |
| Aucun | Mode dégradé |

Si un client veut une passerelle centrale (quotas, journalisation, plusieurs fournisseurs), un conteneur LiteLLM se branche sur l'adaptateur compatible OpenAI, sans code. Point d'attention : les sorties structurées (JSON conforme à un schéma) et la qualité sur les longs documents varient beaucoup d'un modèle local à l'autre ; à tester avant de promettre l'extraction automatique sur Ollama.

## Écarts avec TOGAF

Cadre garde le cœur décisionnel de l'ADM (phases E, G, H), allège la vision et la migration (A, F), et écarte la modélisation par domaine (B, C, D). On passe d'un cadre de description à un cadre d'animation.

### Phases de l'ADM

| Phase TOGAF | Ce que dit TOGAF | Dans Cadre | Écart |
| --- | --- | --- | --- |
| Préliminaire | Cadre, principes, gouvernance, outillage | Paramétrage, rôles, principes portés comme règles de niveau « principe » | Allégé |
| A. Vision | Vision, parties prenantes, Statement of Architecture Work | Enjeux (SDSI par le haut, initiatives par le bas) avec indicateur ; l'initiative qualifiée tient lieu de cadrage | Allégé |
| B, C, D. Architectures métier, données, applications, technologie | Modèles existant et cible par domaine | Pas de modèles : carte des capacités métier, règles par famille, liste d'applications avec TIME, C1 et C2 à la demande | Écarté |
| E. Opportunités et solutions | Consolidation des gaps, lots de travail | Matrice des gaps × initiatives, couverture, trous de trajectoire | Conservé, cœur de l'outil |
| F. Plan de migration | Architectures de transition, feuille de route | Classement cible, transitoire (avec échéance), tactique ; le planning reste au portefeuille projets | Allégé |
| G. Gouvernance de mise en œuvre | Revues de conformité, contrats d'architecture | Revues d'archi, ADR bloquants, NC, audit des applications | Conservé et outillé |
| H. Gestion du changement | Demandes de changement d'architecture | ADR qui modifient règles ou cible, dérogations avec date de revue | Conservé, via les ADR |
| Gestion des exigences (centre) | Référentiel d'exigences continu | 10 questions de qualification, EDB et étude d'opportunité joints | Allégé |

### Autres composants

| Composant TOGAF | Dans Cadre | Écart |
| --- | --- | --- |
| Architecture Board | Design authority et revues d'architecture | Conservé |
| Principes d'architecture | Règles de niveau « principe », opposables | Conservé |
| Contrats d'architecture | ADR bloquants et passage d'étape décidé par l'architecte | Plus léger |
| Revue de conformité | Évaluation des règles par initiative et par application | Conservé, assisté par l'IA |
| Architecture Repository, Enterprise Continuum | Répertoire de fichiers .md : règles, ADR, initiatives ; pas de continuum | Allégé |
| Métamodèle du Content Framework (catalogues, matrices, diagrammes) | Neuf objets reliés par ID | Écarté |
| Building blocks (ABB, SBB) | Remplacés par la liste d'applications | Écarté |
| Capability-based planning | Carte des capacités reprise du pptx existant, reliée aux enjeux, gaps et applications | Allégé |
| ArchiMate | Absent, C4 à la place | Écarté |

### Ajouts hors TOGAF

- **ADR au format léger** (markdown, cycle de vie, jurisprudence) plutôt qu'un simple journal des décisions
- **Dette d'architecture explicite** : assumée, subie, en résorption
- **Classement TIME** des applications (modèle Gartner)
- **Animation** : Flash, ordre du jour proposé, alertes sur les décisions qui traînent
- **IA intégrée** : ingestion, qualification, brouillons d'ADR, génération des livrables

Les capacités métier, déjà modélisées dans un pptx, sont reprises telles quelles : elles relient les enjeux aux applications sans réintroduire de cartographie détaillée.

## Périmètre par phase

Le MVP couvre la boucle de décision : instruire une initiative, la faire trancher en revue, tracer. Il est soigné visuellement dès le départ : c'est ce qui le fera adopter.

### MVP : instruire et faire décider

- **Objets** : règles, enjeux, gaps, initiatives, applications, ADR, revues d'architecture, non-conformités (saisie manuelle).
- **Socle** : répertoire .md avec historique, index SQLite, connexion OIDC, thème clair, internationalisation en place dès le départ même si seul le français est livré : tous les textes de l'interface dans des fichiers de langue (vue-i18n), dates et nombres formatés selon la langue, valeurs stockées en codes neutres (\`en\_instruction\`, \`accepte\`) et libellés traduits à l'affichage, gabarits pptx et prompts rangés par langue.
- **Import** des référentiels existants par gabarits xlsx, sans IA : règles, matrice des gaps et enjeux, plan projets, liste des applications.
- **Écrans** : Flash, Revues d'archi, Initiatives, Matrice des gaps, Décisions / ADR, Non-conformités, Règles, Enjeux, Applications (TIME en simple champ), Import, Paramétrage.
- **Sorties** : pack de revue et slide de décision en pptx, à partir de gabarits, sans IA.
- **IA**, deux fonctions tracées : pré-remplir la qualification à partir de l'EDB, rédiger un brouillon d'ADR.
- **Notifications** : ADR requis avant une revue, revue à J-X, dossier toujours incomplet.
- **Qualité visuelle** : rendu fidèle aux maquettes, soigné jusqu'aux états vides, aux chargements et aux messages d'erreur.

### Lot 2 : enrichir

- Capacités métier (import du pptx) et carte des capacités
- Vue TIME en 2x2
- Import de documents par IA, avec revue
- C1 et C2 générés à la demande, dossier d'architecture complet
- Transcription Teams, issues proposées, commentaires importés
- Jurisprudence

### Lot 3 : connecter

- Serveur MCP (Copilot, Claude)
- Adaptateurs LeanIX et autres sources d'applications
- Publication vers Confluence, dépôt dans OneDrive ou SharePoint
- Thèmes client
- Traduction anglaise (fichiers de langue, gabarits et prompts)

## Points ouverts

Tranché le 28 novembre :

- Seuil de complétude indicatif, passage en instruction décidé manuellement.
- Une initiative peut combler n'importe quel gap.
- Les règles sont créées par un ADR ou directement par les architectes.
- Non-conformités saisies manuellement au départ, gravité comprise.
- Tout le monde accède à l'outil, selon son rôle.

* Applications : une simple liste, sans flux ni cartographie ; C1 et C2 générés à la demande et stockés avec l'initiative.
