# Cadre — Spécification fonctionnelle : roadmap, dépendances et capacitaire

> **Numérotation du dépôt** : ce document est la spec 2 du 30 novembre 2026. Ses epics ont été renumérotés pour ne pas entrer en collision avec le dépôt : E12 à E21 → L4-E01 à L4-E10 (E12 → L4-E01, E13 → L4-E02… E21 → L4-E10), L2-E07 → L5-E01, L2-E08 → L5-E02, L3-E01 → L6-E01. Elle complète `docs/spec.md` et l'emporte en cas d'écart.

> **Note du 9 décembre 2026 : la notion de dérogation est supprimée.** Les mentions de « dérogation » ci-dessous (type de décision, lien, dépendance « classée ») sont historiques : un écart à une règle est une NC acceptée par un ADR, et un écart de dépendance assumé passe par l'arbitrage (option `assumer`) puis la requalification en `souhaitable`. Voir `docs/conventions/typage.md` et `docs/conventions/stockage.md`.

Nov 30, 2026 · @JEAN

## Objet et périmètre

Ce document fait passer Cadre d'un outil de décision à un outil de **pilotage de la roadmap, de l'idée à la réalisation** : une roadmap unique, composée d'un scénario par portefeuille, des dépendances et des adhérences gérées, des priorités qui veulent dire quelque chose, et une capacité à faire qui privilégie des squads stables. Il sert d'entrée à la génération des user stories ; il complète la spécification MVP sans la remplacer.

**Le problème traité** : chaque département, l'architecture, la technique et la modernisation tiennent leur propre liste de projets ; 50 projets sont classés P1 ; aucune adhérence n'est gérée ; les projets démarrent tous en même temps, ce qui crée un pic de charge, une multiplication des squads, puis une chute et une perte de savoir.

| Lot                   | Contenu                                                                                                                                                                                                          | Pourquoi à ce moment                                                                       |
|-----------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|
| Lot 4 « Roadmap » | Portefeuilles, origine des initiatives, lots, dépendances, adhérences détectées, registre des décisions, scénarios et clichés, écrans de planification et de roadmap, priorisation des P1, export du référentiel | Porte l'argumentaire « pilotage de roadmap » ; s'appuie sur les liens déjà présents au MVP |
| Lot 5 (Capacité)      | Capacitaire : équipes, charges, courbe de charge, lissage et scénarios ; observabilité                                                                                                                           | Demande des charges estimées que les clients n'ont pas toujours au démarrage               |
| Lot 6 (Licence)       | Comptage des contributeurs actifs pour les paliers de licence                                                                                                                                                    | Nécessaire avant le premier contrat de licence                                             |
| Hors code             | Pack de démarrage, jeu de calibrage de l'IA                                                                                                                                                                      | Contenu et méthode, pas fonctionnalité                                                     |

Ajouts du 30 novembre : les **portefeuilles** et le **capacitaire macro** (CAF en squads, test « ça rentre », bac à sable, besoin de recrutement, projection de coût) rejoignent le périmètre, le capacitaire au titre de l'extension Capacité. Mise à jour du 30 novembre au soir : registre des décisions, scénarios par portefeuille, roadmap unique typée par origine, écrans de planification et de roadmap, règles de dimensionnement des squads. Le capacitaire fin, équipe par équipe avec lissage automatique, reste en lot 5.

### Mise en œuvre : ce que le développement doit savoir

Ce document est la référence fonctionnelle pour tout ce qu'il couvre. Il s'applique avec le kit de développement (CLAUDE.md et docs/conventions/), qui reste la référence technique : architecture hexagonale, typage, sécurité OIDC et BFF, stockage en fichiers, IA. En cas d'écart avec la spécification de navigation du MVP, **ce document l'emporte**.

**Changements à appliquer au MVP existant** :

| Avant (MVP)                       | Après                                                                                                                | Effet                                                                                                                      |
|-----------------------------------|----------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------|
| Type adr                          | Type decision avec un champ type (priorisation, arbitrage, dérogation, planification, porte, avis_architecture, adr) | Renommage du dossier, des schémas zod, des routes et des libellés ; les ADR existants deviennent des décisions de type adr |
| Type revue                        | Type instance (comité de portefeuille, comité DSI, revue d'architecture)                                             | Renommage ; une revue existante devient une instance de type revue_architecture                                            |
| Champ roadmaps                    | Champs portefeuille et origine                                                                                       | Migration : la roadmap principale donne l'origine ; le portefeuille est saisi à la migration                               |
| Statut d'instruction              | Cycle de validation (porte A, avant-projet, porte B)                                                                 | Migration des statuts existants vers le nouveau cycle                                                                      |
| Périodes saisies sur l'initiative | Placements dans un scénario                                                                                          | Un scénario « référence » est créé par portefeuille à la migration, avec les périodes existantes, puis élu                 |
| Menu                              | Flash, Roadmap, Planification, Initiatives, Adhérences, Décisions, Instances, Applications ; extensions en bas       | Les écrans d'architecture n'apparaissent qu'avec l'extension active                                                        |

Une commande de migration, idempotente et journalisée, fait ces changements sur un référentiel existant ; elle est livrée avec L4-E01.

**Ordre de réalisation** : L4-E01 (portefeuilles, lots, migration) → L4-E07 (décisions et instances) → L4-E08 (scénarios) → L4-E10 (validation) → L4-E02 et L4-E03 (dépendances, adhérences) → L4-E04 (planification) → L4-E09 (roadmap) → L4-E05 et L4-E06 ; puis l'extension Capacité (L5-E01). Chaque epic reste utilisable seul.

**Principes non négociables pour toutes les stories** : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran. Les écrans sont **fidèles aux maquettes** de `docs/maquettes/roadmap/` (disposition, couleurs, densité, libellés), comme le veut `docs/conventions/front-nuxt.md` ; seules les données qui y figurent sont fictives.

**Questions ouvertes** : chacune a une valeur par défaut (dernière section). Le développement applique ce défaut et le rend paramétrable quand c'est indiqué ; il ne s'arrête pas sur une question ouverte.

### Périmètres produit

Cadre se découpe en un cœur et deux extensions. Le cœur pilote portefeuilles et initiatives, et reste un outil de décision ; les extensions s'y accrochent sans que le cœur dépende d'elles.

<img src="maquettes/roadmap/00_perimetres_produit.png" style="width:6in;height:4.00893in" alt="périmètres produit · cœur et deux extensions" />

périmètres produit · cœur et deux extensions

| Périmètre                              | Objets                                                                                                                                                                                          | Ce qu'il apporte                                                                                                                                  | Comment il se vend                                                                              |
|----------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------|
| **Cœur · Portefeuille et initiatives** | Portefeuille, initiative (avec son origine), lot, scénario, composition, cliché, registre des décisions (priorisation, arbitrage, dérogation), instance de décision, application (liste simple) | Roadmap unique composée des scénarios, planification, dépendances, adhérences « même application », priorisation des P1, décisions tracées, Flash | Produit, licence par paliers, point d'entrée auprès du DSI et du directeur de la transformation |
| **Extension 1 · Architecture**         | Enjeu, gap, règle, non-conformité, capacité métier ; type de décision ADR et instance « revue d'architecture » ; métadonnées d'architecture des applications (TIME, technique)                  | Matrice des gaps, conformité des initiatives, dette d'architecture, carte des capacités, adhérences « même gap, même règle »                      | Introduite en mission, ou quand le pilotage de l'architecture devient complexe                  |
| **Extension 2 · Capacité et budget**   | Gabarit de squad, squad, engagements de squads dans les scénarios ; taille, charge et % d'accompagnement                                                                                        | CAF en squads, verdict « ça rentre », bac à sable, besoin de recrutement, projection de coût, adhérence « même squad »                            | Extension au moment de la campagne budgétaire, ou mission de dimensionnement                    |

**Règles de découpage** :

- Le cœur ne dépend d'aucune extension ; chaque extension ne dépend que du cœur, jamais de l'autre.

- Une extension s'active par paramétrage : ses écrans, champs, liens et alertes n'apparaissent que si elle est active. Le modèle de données est le même pour tous.

- Les extensions enrichissent les adhérences du cœur par leurs signaux propres (gap et règle pour l'architecture, squad pour la capacité).

- Désactiver une extension ne supprime aucune donnée : elle redevient visible à la réactivation.

## Principes et arbitrages repris

Les ajouts respectent les arbitrages déjà pris pour le MVP ; une user story qui les contredit est à refuser.

- **Animation, pas cartographie** : on ajoute ce qui aide à décider et à séquencer, jamais ce qui sert seulement à décrire.

- **Seuls les liens sont modélisés** ; les données propres d'un objet sont dans son en-tête YAML (JSONB dans l'index). Un lien est déclaré dans le fichier de sa source ; l'index fournit le sens inverse.

- **Stockage en fichiers .md, sans Git**, historique en copies, index SQLite dérivé et jetable.

- **Codes neutres** pour toutes les valeurs, libellés traduits à l'affichage ; internationalisation dès le départ.

- **Ce que l'IA produit est un brouillon** ; un humain valide ; les calculs (consolidation, détection, lissage) sont faits par du code, jamais par le LLM.

- **Le score de complétude reste indicatif** ; les passages d'étape sont décidés par l'architecte, sans aucun verrou : l'outil alerte, il ne bloque jamais une saisie (des verrous optionnels pourront venir plus tard).

- **Les décisions structurantes passent par le registre des décisions** : classement des P1, élection d'un scénario, dérogation ; l'ADR n'est qu'un type de décision, apporté par l'extension Architecture.

- **Simple d'abord** : pilotage à deux niveaux (initiative et lot), pas de sous-lots, pas de jalons ; le glisser-déposer n'existe que dans l'écran de planification, la roadmap est en lecture seule.

- **Tout le monde accède à l'outil** selon son rôle ; les lecteurs ne sont pas des contributeurs.

### Frontière : l'avant-projet, pas la réalisation

Cadre pilote l'avant-projet et la trajectoire ; il s'arrête au feu vert, avec un simple retour d'état ensuite. Il reste un cran au-dessus du pilotage de projet : portefeuilles, capacité, besoins de recrutement, arbitrages, et le lien de chaque initiative avec l'architecture.

| Dans Cadre                                                                                                 | Hors de Cadre                                                                                    |
|------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|
| Qualifier, arbitrer, prioriser, séquencer les initiatives                                                  | Tâches, sprints, tickets (outil de delivery)                                                     |
| Relier les initiatives aux décisions, et avec l'extension Architecture aux gaps, règles et non-conformités | Saisie des temps, consommé, reste à faire                                                        |
| Capacité prévisionnelle par portefeuille, en squads                                                        | Affectation nominative des personnes ; le « faire faire » n'est qu'un % projeté d'accompagnement |
| Charges estimées, révisées à chaque arbitrage                                                              | Suivi budgétaire réel                                                                            |
| Projection de coût d'un scénario, pour la construction budgétaire                                          | Engagements, factures, refacturation                                                             |
| Statut des lots après le feu vert, déclaratif ou importé                                                   | Pilotage détaillé de la réalisation                                                              |

Cette frontière est aussi un argument : Cadre ne concurrence ni l'outil de delivery, ni l'outil de temps, ni le PPM financier. Il occupe le vide entre la stratégie et le delivery, là où se prennent les décisions et où naissent les besoins de recrutement.

## Modèle de données : ajouts

Le cœur gagne trois types d'objets (portefeuille en paramétrage, decision, scenario), deux objets de composition (composition, cliche), une entité adressable rangée dans l'initiative (lot) et trois liens (depend_de, adherence, priorise). Au MVP, adr devient decision (avec un champ type), revue devient instance, et le champ roadmaps est remplacé par origine.

### Synthèse

| Élément                                               | Nature                                                                                               | Où il vit                                                   | Périmètre                                     |
|-------------------------------------------------------|------------------------------------------------------------------------------------------------------|-------------------------------------------------------------|-----------------------------------------------|
| Portefeuille                                          | Liste paramétrable (code, libellé, propriétaire, instance, plafond de P1, enveloppe)                 | parametrage/portefeuilles.yaml                              | Cœur                                          |
| portefeuille, origine, priorite, rang, date_souhaitee | Champs de l'initiative                                                                               | Fichier de l'initiative                                     | Cœur                                          |
| Lot (INI-009-L1)                                      | Entité adressable, sans fichier propre                                                               | Liste lots de l'initiative ; indexé comme objet de type lot | Cœur                                          |
| Décision (DEC-014)                                    | Type d'objet, remplace l'ADR du MVP ; type : priorisation, arbitrage, dérogation, planification, adr | decisions/                                                  | Cœur (type adr : extension Architecture)      |
| Instance (INS-03)                                     | Type d'objet, remplace la revue du MVP : comité de portefeuille, revue d'architecture…               | instances/                                                  | Cœur (revue d'archi : extension Architecture) |
| Scénario (SCN-DIG-B)                                  | Type d'objet : un placement des initiatives d'un portefeuille                                        | scenarios/                                                  | Cœur                                          |
| Composition                                           | Un scénario choisi par portefeuille ; calculée à la volée, enregistrable                             | compositions/                                               | Cœur                                          |
| Cliché (CLI-2026-11)                                  | Image figée et complète de la roadmap à une date                                                     | cliches/ (fichier figé, jamais modifié)                     | Cœur                                          |
| depend_de                                             | Lien                                                                                                 | Fichier de la source (initiative ou entrée de lot)          | Cœur                                          |
| adherence                                             | Lien qualifié, créé après détection                                                                  | Fichier de l'initiative de plus petit ID                    | Cœur                                          |
| priorise                                              | Lien décision → initiative                                                                           | Fichier de la décision de priorisation                      | Cœur                                          |
| Gabarit de squad, squad                               | Paramétrage du portefeuille                                                                          | parametrage/portefeuilles.yaml                              | Extension Capacité                            |
| Taille, charge, % d'accompagnement                    | Champs de l'initiative et du lot                                                                     | Fichier de l'initiative                                     | Extension Capacité                            |

### Paramétrage des portefeuilles et des origines

\# parametrage/portefeuilles.yaml — valeurs illustratives  
origines: \[metier, architecture, technique, modernisation, reglementaire\]  
unite_planification: trimestre \# taille des blocs ; la timeline est mensuelle  
horizon_mois: 24  
parametres_caf: \# extension Capacité  
dev_nominal: 3 \# squad nominale  
dev_max: 5 \# extension sans nouvelle squad ; au-delà, nouvelle squad  
engagement_min_mois: 12 \# une squad engagée l'est au moins 12 mois  
seuil_occupation_nouvelle_squad: 0.7  
jours_productifs_trimestre: 55  
focalisation: 0.8  
tailles_jh: { XS: 20, S: 60, M: 150, L: 400, XL: 1000 }  
complexites: \[simple, moyenne, complexe\]  
portes: \# noms et attendus paramétrables  
A: { libelle: Opportunité, attendus: \[valeur, macro_chiffrage, complexite, archi_simple\] }  
B: { libelle: Lancement, attendus: \[cadrage, chiffrage_ferme, hld, analyse_secu, lots, charge_transverse\],  
prerequis: avis_architecture, trimestres_fermes: 2 }  
equipes_transverses: \# extension Capacité  
- { code: archi, capacite_j_trimestre: 110, mode: pourcentage, valeurs: { simple: 10, moyenne: 15, complexe: 20 } }  
- { code: secu, capacite_j_trimestre: 55, mode: forfait,  
avant_projet: { simple: 3, moyenne: 8, complexe: 15 }, construction: { simple: 2, moyenne: 5, complexe: 10 } }  
portefeuilles:  
- code: digital  
libelle: Digital  
proprietaire: Directeur digital  
instance: INS-01 \# comité de portefeuille Digital  
plafond_p1: 5  
enveloppe_squads: 3 \# extension Capacité  
gabarits:  
- code: squad_digital  
nominal: { lead: 1, dev: 3, qa: 1 }  
cout_annuel: 900000 \# coût global de la squad nominale  
cout_extension_personne_an: 110000  
- code: finance  
libelle: Finance  
proprietaire: Directeur financier  
instance: INS-02  
plafond_p1: 3

### Initiative : champs ajoutés et lots

id: INI-009  
type: initiative  
\# ... champs du MVP inchangés ...  
portefeuille: digital \# un seul  
origine: metier \# metier \| architecture \| technique \| modernisation \| reglementaire  
date_souhaitee: 2027-T3 \# date demandée, avant tout arbitrage  
priorite: p1 \# p1 \| p2 \| p3  
rang: 4 \# rang parmi les P1 du portefeuille, fixé par une décision de priorisation  
taille: L \# extension Capacité ; ou charge_jh  
confiance: moyenne  
complexite: complexe \# simple \| moyenne \| complexe (proposée par l'IA, validée)  
validation: avant_projet \# idee \| avant_projet \| en_realisation \| livree \| ajournee \| abandonnee  
portes: { A: DEC-031, B: { prevue: 2027-06, instance: INS-05, avis_archi: null } }  
accompagnement_pct: 30 \# extension Capacité : part projetée en « faire faire »  
lots:  
- id: INI-009-L1  
titre: Souscription épargne en ligne  
statut: planifie \# a_planifier \| planifie \| en_cours \| livre \| abandonne  
livrables: Parcours de souscription, intégration gestion Vie  
liens:  
- { type: touche, cible: APP-003, nature: modifie }  
- { type: depend_de, cible: INI-041, nature: fin_debut, criticite: bloquante,  
justification: Le portail lit les factures dans le nouvel ERP }  
- id: INI-009-L2  
titre: Souscription prévoyance  
statut: a_planifier  
liens:  
- { type: depend_de, cible: INI-009-L1, nature: fin_debut, criticite: bloquante }  
liens:  
- { type: adherence, cible: INI-017, qualification: conflit, signaux: \[meme_application\],  
score: 7, qualifie_par: a.durand, date: 2026-12-02 }

Les périodes des lots ne sont pas dans l'initiative : elles dépendent du scénario. Le fichier de l'initiative porte ce qui est vrai dans tous les scénarios (contenu, dépendances, taille) ; le scénario porte le placement.

### Scénario, composition, cliché

id: SCN-DIG-B  
type: scenario  
portefeuille: digital  
titre: Scénario B, portail décalé  
statut: brouillon \# brouillon \| soumis \| elu \| archive  
placements: \# début et durée en trimestres, par lot  
- { lot: INI-009-L1, debut: 2027-T3, duree: 2 }  
- { lot: INI-009-L2, debut: 2028-T1, duree: 1 }  
- { lot: INI-012-L1, debut: 2027-T1, duree: 4 }  
squads: \# extension Capacité : engagements du scénario  
- { code: D3, debut: 2027-07, fin: 2028-06 }  
elu_par: null \# DEC-xxx de type planification quand il est élu  
---  
id: CLI-2026-11  
type: cliche  
date: 2026-11-30  
auteur: j.dupont  
motif: Comité de portefeuille DSI de décembre  
composition: { digital: SCN-DIG-B, finance: SCN-FIN-REF, data: souhaite }  
etat: simulee \# officielle \| simulee \| non_arbitree  
contenu: { ... } \# copie complète des placements, priorités, dépendances et verdicts

Index : les lots sont indexés comme des objets de type lot (ID INI-009-L1, parent INI-009). Les adhérences non qualifiées ne sont pas stockées : elles sont recalculées à chaque reconstruction de l'index. Un cliché n'est jamais réindexé comme source de vérité : il se consulte et se compare.

## Portefeuilles

Un portefeuille est une **enveloppe de capacité et de gouvernance** : il regroupe des initiatives, les squads qui les réalisent et l'instance qui arbitre. On les crée selon les besoins (Digital, Finance, Data, Socle…). Les portefeuilles sont stables, sauf réorganisation. Une initiative appartient à **un seul** portefeuille.

|              | Origine                                                                              | Portefeuille                                                 |
|--------------|--------------------------------------------------------------------------------------|--------------------------------------------------------------|
| Nature       | Le type de l'initiative : d'où vient le besoin                                       | Une enveloppe, pour arbitrer et allouer                      |
| Valeurs      | métier, architecture, technique, modernisation, réglementaire                        | Digital, Finance, Data, Socle…                               |
| Appartenance | Une seule par initiative                                                             | Une seule par initiative                                     |
| Sert à       | Filtrer, colorer, mesurer l'équilibre (part de la dette technique, du réglementaire) | Capacité, squads, priorités, scénarios, instance de décision |

**Règles** :

- Les squads appartiennent à un portefeuille, et leur capacité n'est comptée que là : une ressource Digital ne va pas sur Finance.

- Les dépendances et les adhérences traversent librement les portefeuilles : un projet Digital peut dépendre d'un projet Finance. La matrice et la roadmap affichent tout ; la vue Dépendances de la roadmap montre ces correspondances entre portefeuilles.

- La priorisation se fait d'abord dans chaque portefeuille (rang et plafond de P1 par portefeuille, arbitrés par son instance). Seuls les conflits entre portefeuilles remontent au niveau DSI.

- **Emprunt inter-portefeuilles** : un lot qui mobilise une squad d'un autre portefeuille est compté dans l'enveloppe du prêteur, signalé, et soumis à l'accord de son instance (tracé par une décision d'arbitrage).

**Axe de découpage** : un seul axe, celui de la capacité de livraison et de la gouvernance (qui livre, qui décide). Pas la source de financement, pour ne pas mélanger pilotage et budget.

**Correspondance avec les référentiels du marché** :

| Cadre                                              | SAFe (gestion de portefeuille lean) | PMI (gestion de portefeuille) |
|----------------------------------------------------|-------------------------------------|-------------------------------|
| Portefeuille                                       | Portfolio                           | Portfolio                     |
| Initiative                                         | Epic                                | Projet                        |
| Lot                                                | Feature, capability                 | Phase, livrable               |
| Squad                                              | Agile team, train (ART)             | Ressource                     |
| Roadmap                                            | Roadmap                             | Roadmap                       |
| Cycle de vie de l'initiative                       | Kanban de portefeuille              | Cycle de vie du projet        |
| Décision de priorisation en comité de portefeuille | Portfolio sync, guardrails          | Comité de portefeuille        |

Un DSI qui connaît ces cadres retrouve ses repères, sans la lourdeur d'un framework complet.

## Origine des initiatives et roadmap unique

Il n'existe qu'**une seule roadmap**, calculée à partir des scénarios des portefeuilles. Parler de « roadmap métier » ou de « roadmap archi » était un abus de langage : ce sont des initiatives d'origines différentes, sur la même roadmap.

**Origine** : chaque initiative porte une origine et une seule (métier, architecture, technique, modernisation, réglementaire). La liste est paramétrable ; les codes sont neutres et les libellés traduits. L'origine colore les blocs dans la planification et sert de filtre partout.

**Date souhaitée** : le demandeur saisit une date souhaitée. Tant que le portefeuille n'a pas d'arbitrage, c'est elle que la roadmap affiche, en pointillé.

**Horizon** : la roadmap se lit par année (N, N+1… jusqu'à N+10) ; les écrans de travail affichent 24 mois glissants.

**Indicateurs** dans le Flash, par portefeuille et par origine : nombre d'initiatives par statut, nombre de P1, dépendances non tenues, adhérences non qualifiées.

**Import** : le gabarit xlsx gagne les colonnes portefeuille, origine et date_souhaitee ; un code inconnu est signalé à la revue d'import.

## Registre des décisions et instances

Le cœur trace toutes les décisions dans un **registre unique**. L'ADR du MVP devient un type de décision parmi d'autres, apporté par l'extension Architecture.

| Type                | Objet                                                                                | Effet à l'acceptation                               | Périmètre                                          |
|---------------------|--------------------------------------------------------------------------------------|-----------------------------------------------------|----------------------------------------------------|
| Priorisation        | Classer les P1 d'un portefeuille                                                     | Met à jour rang et priorite via les liens priorise  | Cœur                                               |
| Arbitrage           | Trancher un conflit, une dépendance non tenue, un emprunt de squad                   | Selon le contenu : décalage, découpage, abandon     | Cœur                                               |
| Dérogation          | Assumer un écart signalé (dépendance non tenue, décision en attente)                 | Classe l'alerte pour le lot cité                    | Cœur                                               |
| Planification       | Élire un scénario de portefeuille                                                    | Le scénario devient la référence du portefeuille    | Cœur                                               |
| ADR                 | Décision d'architecture                                                              | Comme au MVP                                        | Extension Architecture                             |
| Porte               | Franchir la porte A (opportunité) ou la porte B (lancement)                          | Fait avancer le cycle de validation de l'initiative | Cœur                                               |
| Avis d'architecture | Avis de la design authority avant la porte B : favorable, avec réserves, défavorable | Remplit le prérequis de la porte B                  | Cœur (relié aux ADR avec l'extension Architecture) |

**Instance** : chaque décision est prise par une instance (comité de portefeuille, comité DSI, revue d'architecture avec l'extension). Une instance a un agenda ; une décision soumise est inscrite à sa prochaine séance.

**Cycle de vie** : brouillon → soumise → acceptee ou rejetee ; remplacee quand une décision ultérieure la supplante. Une décision acceptée ne se modifie plus.

**Depuis les écrans** : « Proposer un arbitrage », sur une correspondance non tenue ou une adhérence en conflit, crée un brouillon de décision d'arbitrage déjà renseigné (les deux initiatives, l'écart, les options calculées). L'IA rédige le corps ; un humain soumet.

## Scénarios, compositions et clichés

Chaque portefeuille travaille ses propres scénarios ; la roadmap est la composition d'un scénario par portefeuille ; un cliché fige le tout.

**Scénario** : un placement des initiatives et des lots d'un portefeuille (début et durée), et, avec l'extension Capacité, ses engagements de squads. Plusieurs scénarios coexistent ; un seul est **élu**, par une décision de planification. On crée un scénario en partant de zéro, des dates souhaitées ou d'une copie d'un autre.

**Composition** : un scénario choisi par portefeuille. Par défaut, la roadmap compose les scénarios élus ; un portefeuille sans scénario élu montre ses dates souhaitées. Changer un sélecteur produit une composition simulée, qu'on peut enregistrer et partager.

**État de la roadmap**, toujours affiché :

| État         | Condition                                            |
|--------------|------------------------------------------------------|
| Officielle   | Tous les portefeuilles affichent leur scénario élu   |
| Simulée      | Au moins un portefeuille affiche un scénario non élu |
| Non arbitrée | Au moins un portefeuille n'a aucun scénario élu      |

**Cliché** : il fige l'**image complète** de la roadmap à une date (placements, priorités, dépendances, verdicts, état), pas seulement la liste des scénarios choisis. Il ne bouge plus, même si un scénario est modifié ensuite. On le crée avec un motif (« comité DSI de décembre »). « Comparer à un cliché » affiche ce qui a glissé, ce qui est apparu et ce qui a disparu.

## Validation des initiatives : portes A et B

La roadmap dit quand ; les portes disent si l'initiative est prête. Toute initiative passe deux portes avant son lancement. Leurs noms, leurs attendus et leurs issues sont paramétrables ; le principe des deux portes ne l'est pas.

|                     | Porte A · Opportunité                                                                                  | Porte B · Lancement                                                                                                                                              |
|---------------------|--------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Question            | Faut-il cadrer ?                                                                                       | Peut-on lancer ?                                                                                                                                                 |
| Attendus par défaut | Valeur et ROI, macro-chiffrage (taille), complexité, architecture simple (C1), portefeuille et origine | Cadrage détaillé, chiffrage fermé sur au moins 1 à 2 trimestres (le reste en macro), HLD complet, analyse sécurité, découpage en lots, charge transverse estimée |
| Prérequis           | —                                                                                                      | Un avis de la design authority                                                                                                                                   |
| Issues              | Go, ajourné, no-go                                                                                     | Go, go avec réserves, ajourné, no-go                                                                                                                             |

**Cycle de vie de l'initiative** : idee → porte A → avant_projet (cadrage) → porte B → en_realisation → livree ; ajournee et abandonnee possibles à chaque porte. L'**avant-projet** est la période entre la porte A et la porte B : c'est le cœur du périmètre de Cadre.

**Une porte est une décision** de type porte, prise par une instance (comité de portefeuille, comité DSI), avec sa date prévue et sa séance. Chaque porte affiche un score de complétude de ses attendus, indicatif.

**Avis de la design authority** : un type de décision du cœur, avis_architecture (favorable, avec réserves, défavorable), rendu par l'instance d'architecture. Une ETI sans l'extension Architecture trace ainsi son avis ; avec l'extension, l'avis se relie aux ADR et à la revue d'architecture.

**Confiance du chiffrage** : indicative avant la porte A, macro (± 30 % par défaut) entre A et B, fermée après B sur la période chiffrée. La roadmap peut filtrer sur la maturité et marquer les portes d'un losange (plein si franchie, vide si prévue).

**Rien n'est bloquant** ; l'outil alerte :

- porte B présentée ou prévue sans avis de la design authority accepté : alerte rouge ;

- chiffrage non fermé sur les 2 trimestres qui suivent la porte B : alerte orange ;

- lot planifié en construction avant la porte B : alerte orange ;

- attendus incomplets à moins d'un mois de la séance prévue : alerte orange.

**Écran** : un onglet Validation dans la fiche initiative, avec le parcours (idée, portes, phases), une carte par porte avec ses attendus et sa décision, les alertes et la charge transverse de l'avant-projet. « Demander un avis DA » inscrit la demande à la prochaine séance de l'instance d'architecture ; « Préparer le dossier de porte » fait rédiger par l'IA un dossier pptx à partir des attendus et des alertes.

<img src="maquettes/roadmap/10_validation.png" style="width:6in;height:3.75in" alt="Fiche initiative, onglet Validation : parcours, portes A et B, alertes, charge transverse" />

**Rôle de l'IA** : proposer la complexité à partir des questions de qualification, signaler les attendus faibles, rédiger le dossier de porte. Un humain valide.

## Lots d'initiative

Un lot est une **tranche livrable d'une initiative**, avec sa propre période et son propre statut. On dépend rarement d'une initiative entière ; le lot rend la dépendance précise sans multiplier les initiatives.

**Structure** : les lots vivent dans le fichier de l'initiative (liste lots), mais chacun a un ID adressable \<ID initiative\>-L\<n\> attribué par l'outil, jamais réutilisé après suppression. Un lot porte : titre, statut, livrables, liens (touche, depend_de), et avec l'extension Capacité sa taille ou sa charge. Ses **périodes ne sont pas dans le lot** : elles viennent du scénario affiché (le scénario élu par défaut).

**Cycle de vie du lot** : a_planifier → planifie (placé dans le scénario élu) → en_cours → livre ; abandonne possible depuis tout statut sauf livre.

**Initiative sans lot** : elle est traitée comme un lot implicite unique, dont la période est celle de l'initiative. Créer le premier lot transforme ce lot implicite en L1.

**Consolidation aux deux niveaux** (calculée, jamais saisie) :

| Indicateur de l'initiative | Règle de calcul                                                                                                   |
|----------------------------|-------------------------------------------------------------------------------------------------------------------|
| Période                    | Du début le plus tôt au fin le plus tard des lots non abandonnés                                                  |
| Avancement                 | Nombre de lots livrés sur nombre de lots non abandonnés                                                           |
| État d'exécution           | non_demarree si aucun lot en cours ou livré ; en_cours sinon ; livree si tous les lots non abandonnés sont livrés |
| Alerte                     | La pire alerte de ses lots (dépendance non tenue, conflit non tranché)                                            |

Le cycle de validation de l'initiative (idée, avant-projet, en réalisation…, voir les portes A et B) reste distinct de son état d'exécution. Une alerte signale un lot qui passe en_cours alors que son initiative n'a pas franchi la porte B.

**Écran** : un onglet « Lots » dans la fiche initiative, avec un tableau éditable (titre, périodes, statut, dépendances, charge) et une mini-frise des lots. Toutes les vues de pilotage proposent un interrupteur « initiatives / lots ».

## Dépendances déclarées

Une dépendance dit qu'un élément ne peut pas avancer sans un autre. Elle est déclarée par le porteur ou l'architecte, avec le lien depend_de.

**Sources et cibles** : la source est une initiative ou un lot ; la cible est une initiative, un lot ou une décision. Dépendre d'une initiative entière revient à dépendre de son dernier lot.

| Nature             | Signification                                          | Contrôle                                                                                 |
|--------------------|--------------------------------------------------------|------------------------------------------------------------------------------------------|
| fin_debut (défaut) | La source ne démarre qu'après la fin de la cible       | Début de la source \> fin de la cible                                                    |
| debut_debut        | La source ne démarre qu'après le démarrage de la cible | Début de la source ≥ début de la cible                                                   |
| livrable           | La source a besoin d'un livrable précis de la cible    | Le livrable est nommé dans livrable_attendu ; contrôle fin_debut sur le lot qui le porte |

Dépendre d'une **décision** signifie : la source ne devrait pas démarrer tant que la décision n'est pas acceptee. C'est la généralisation de l'ADR bloquant du MVP à tous les types de décision, au niveau du lot.

**Criticité** : bloquante (une violation est une alerte rouge, sans blocage ; une décision de dérogation peut la classer) ou souhaitable (une violation est une alerte orange, sans blocage).

**Règles** :

- Pas de cycle : à l'enregistrement, une dépendance qui ferme un cycle est enregistrée mais signalée en alerte, avec le chemin du cycle, et exclue des calculs de dates jusqu'à correction.

- Pas d'auto-dépendance, pas de dépendance d'un lot vers un lot de la même initiative en debut_debut sur lui-même.

- Une cible abandonne rend la dépendance orpheline : alerte jusqu'à ce que la source soit modifiée.

- Une dépendance vers une initiative d'un autre portefeuille est autorisée ; c'est même le cas principal.

**Alertes calculées** (rafraîchies à chaque modification de période ou de statut) :

- prérequis non tenu : la source est planifiée ou en cours alors que le contrôle de sa nature échoue ;

- prérequis en retard : la cible a glissé et rend la source intenable ;

- dépendance orpheline ;

- décision prérequise non tranchée à moins d'une période du début de la source.

**Affichage** : la fiche initiative et l'onglet Lots montrent « dépend de » et « requis par » ; un clic ouvre la cible. Le Flash gagne un bloc « dépendances non tenues », trié par criticité puis par date de début.

## Adhérences détectées

Une adhérence est un lien que personne n'a déclaré, mais que le modèle révèle : deux initiatives qui touchent les mêmes éléments du SI. C'est la fonction qui distingue Cadre des outils de portefeuille, et elle repose entièrement sur les liens déjà présents.

### Signaux et poids

| Signal                | Condition                                                                    | Poids                   |
|-----------------------|------------------------------------------------------------------------------|-------------------------|
| meme_application      | Les deux touchent la même application, avec un recouvrement de périodes      | 4 (2 sans recouvrement) |
| decommission_croisee  | L'une décommissionne une application que l'autre modifie ou crée             | 5                       |
| meme_gap              | Les deux visent le même gap (extension Architecture)                         | 2                       |
| meme_regle_en_ecart   | Les deux sont en écart sur la même règle (extension Architecture)            | 2                       |
| meme_capacite (lot 2) | Les deux portent sur la même capacité métier                                 | 1                       |
| meme_equipe (lot 5)   | Leurs lots mobilisent la même squad sur la même période (extension Capacité) | 3                       |

Le **score** d'une paire est la somme des poids de ses signaux. Une paire est proposée comme adhérence à partir d'un seuil paramétrable (défaut : 4). Les paires déjà reliées par depend_de ou par une adhérence qualifiée ne sont plus proposées, sauf si un nouveau signal apparaît.

### Calcul

Le calcul est fait par du code, sur l'index, à chaque reconstruction et après chaque modification d'une initiative ou d'un lot (recalcul limité aux paires de l'initiative modifiée). Il travaille au niveau des lots, puis remonte à l'initiative. Il est déterministe : mêmes données, mêmes adhérences.

### Qualification

Une adhérence proposée est qualifiée par un architecte, éventuellement aidé de l'IA :

| Qualification | Effet                                                                                   |
|---------------|-----------------------------------------------------------------------------------------|
| dependance    | Crée un lien depend_de (l'architecte choisit le sens et la nature)                      |
| conflit       | Crée un brouillon de décision d'arbitrage, inscrit à la prochaine séance de l'instance  |
| doublon       | Signale un recouvrement fonctionnel ; propose de fusionner ou d'abandonner une des deux |
| voisinage     | Pas d'action ; l'adhérence n'est plus proposée tant qu'aucun nouveau signal n'apparaît  |

La qualification est enregistrée comme lien adherence dans le fichier de l'initiative de plus petit ID, avec les signaux, le score, l'auteur et la date.

**Rôle de l'IA** : pour une paire, l'assistant lit les deux fiches (titres, lots, livrables, applications touchées) et propose une qualification avec une justification de deux ou trois phrases. Il ne crée rien : l'architecte accepte, modifie ou rejette. La proposition et son modèle sont tracés comme toute sortie IA.

## Écran : matrice des adhérences

Le pendant de la matrice des gaps : une vue carrée qui montre d'un coup d'œil ce qui se touche, ce qui dépend de quoi, et ce que personne n'a encore regardé.

**Disposition** : initiatives en lignes et en colonnes, dans le même ordre, groupées par portefeuille puis triées par priorité et rang. La diagonale est vide. L'interrupteur « initiatives / lots » déplie chaque initiative en ses lots.

**Contenu d'une cellule** (ligne = source, colonne = cible) :

| Symbole               | Signification                                                 |
|-----------------------|---------------------------------------------------------------|
| Flèche pleine         | Dépendance déclarée bloquante (la ligne dépend de la colonne) |
| Flèche pointillée     | Dépendance déclarée souhaitable                               |
| Point gris avec score | Adhérence détectée, non qualifiée                             |
| Point rouge           | Conflit qualifié, décision d'arbitrage ouverte                |
| Point violet          | Doublon qualifié                                              |
| Cercle vide           | Voisinage qualifié                                            |
| Fond rouge pâle       | La dépendance n'est pas tenue dans les périodes actuelles     |

**Filtres** : portefeuilles, origines, priorités, période, statut d'instruction, « seulement les adhérences non qualifiées », seuil de score.

**Panneau latéral d'une cellule** : les deux initiatives (ou lots), les signaux détaillés (quelle application, quel gap, quelle règle), le score, la proposition de qualification de l'assistant, et les actions : créer la dépendance, proposer un arbitrage, marquer doublon, marquer voisinage.

**Bandeau de lecture** (calculé) : nombre d'adhérences non qualifiées, dépendances non tenues, conflits ouverts, initiatives P1 les plus adhérentes (score cumulé). Une action génère une note d'arbitrage pptx pour la revue.

**Volumétrie** : pensée pour 50 à 150 initiatives ; au-delà, le filtre par portefeuille ou par priorité est obligatoire et la matrice propose de réduire aux P1.

## Écran : planification d'un portefeuille

L'écran où chaque portefeuille construit ses scénarios. On y déplace des blocs ; partout ailleurs, la roadmap se lit.

**Disposition** : une timeline mensuelle sur 24 mois ; chaque initiative est un bloc de type Lego, dimensionné en trimestres (sa taille macro), coloré par origine, avec sa priorité. En bas, un **bac** contient les initiatives à placer, triées par priorité et rang. On glisse un bloc du bac vers la timeline, on le déplace, on l'étire d'un trimestre. Les dépendances se recalculent en direct.

<img src="maquettes/roadmap/01_planification_bac.png" style="width:6in;height:3.45833in" alt="Planification : poser les initiatives depuis le bac" />

**En tête** : le portefeuille, le scénario en cours et son statut (brouillon, soumis, élu), et les actions Dupliquer, Comparer, Soumettre à l'instance.

**Trois vues**, par un interrupteur :

| Vue         | Une ligne =                              | Ce qu'elle montre                                                                              | Extension requise |
|-------------|------------------------------------------|------------------------------------------------------------------------------------------------|-------------------|
| Simplifiée  | Une initiative (rangées automatiquement) | Périodes, priorités, origines, insights                                                        | Aucune            |
| Dépendances | Une chaîne de lots                       | Les lots reliés par des tenons : ce qui attend quoi, chaînes critiques                         | Aucune            |
| Capacitaire | Une squad                                | Ce que porte chaque squad, son occupation, les relais entre squads, la ligne « hors capacité » | Capacité          |

**Insights** (bandeau calculé par du code, jamais par le LLM) : nombre de lots en parallèle par trimestre, livraisons par trimestre, chaînes critiques, points de passage obligés (lot dont dépendent plusieurs autres), adhérences sur la période. Sans l'extension Capacité, la vue n'affiche **aucune** notion de capacité.

<img src="maquettes/roadmap/02_planification_simplifiee.png" style="width:6in;height:3.45833in" alt="Planification, vue simplifiée avec insights" />

**Vue Dépendances** : la disposition des lignes est figée pendant le travail, pour que rien ne saute sous les yeux ; un bouton « Réorganiser » la recalcule. Une dépendance non tenue rougit le tenon ; une dépendance vers un autre portefeuille est une étiquette en bout de chaîne.

<img src="maquettes/roadmap/03_planification_dependances.png" style="width:6in;height:3.75in" alt="Planification, vue dépendances : chaînes de lots et tenons" />

**Vue Capacitaire** : une ligne par squad, avec son occupation dans l'étiquette. Une dépendance entre deux squads est une étiquette de relais (« relais ← 012-L1 ») plutôt qu'un trait qui traverserait les blocs. Une ligne « hors capacité » reçoit ce qui ne rentre pas. Bascule compacte ou détaillée.

<img src="maquettes/roadmap/04_planification_capacitaire.png" style="width:6in;height:3.75in" alt="Planification, vue capacitaire : une ligne par squad, relais et hors capacité" />

## Écran : roadmap

La roadmap agrège les portefeuilles en lecture seule : on la compose, on la lit, on la fige, on l'exporte. Pour changer une date, on retourne dans la planification du portefeuille concerné ; sinon, la roadmap deviendrait un second lieu de planification et les scénarios divergeraient.

**Barre de composition** : un sélecteur de scénario par portefeuille et l'état de la roadmap (officielle, simulée, non arbitrée), toujours visible. En tête : l'horizon, le regroupement (par portefeuille par défaut), les filtres origine et priorité, et les actions Comparer à un cliché, Figer un cliché, Exporter pptx.

**Vue simplifiée** : une bande par portefeuille, sur plusieurs lignes (les barres sont rangées automatiquement sur le moins de lignes possible). À gauche, le scénario affiché et son statut. Les dates souhaitées non arbitrées sont en pointillé. Un badge ⛓ marque une dépendance entre portefeuilles non tenue, un badge ⚠ une adhérence. Bandeau de verdict et lecture de la roadmap calculés.

<img src="maquettes/roadmap/07_roadmap_simplifiee.png" style="width:6in;height:3.75in" alt="Roadmap, vue simplifiée agrégée par portefeuille" />

**Vue dépendances, en plan de métro** :

- chaque initiative est un tronçon de ligne, du démarrage (petit rond) à la livraison (station) ; la couleur est celle du portefeuille ;

- une dépendance entre portefeuilles est une **correspondance** : un trait d'une livraison vers un démarrage, vert pointillé si elle est tenue (avec sa marge), rouge sinon ;

- une correspondance non tenue ne trace pas de flèche qui remonte le temps : un **ruban d'écart** sous la ligne mesure le retard (« −12 mois ») et un **cercle fantôme** marque la date tenable ;

- les initiatives sans dépendance sont masquées, avec leur nombre et un lien « afficher » ;

- un **nœud** (une initiative qui cumule correspondances et adhérences) est signalé ;

- sous le plan : la liste des correspondances (fournit, attend, nature, écart) avec « Proposer un arbitrage », et la matrice des flux entre portefeuilles (qui attend qui).

<img src="maquettes/roadmap/08_roadmap_dependances.png" style="width:6in;height:4.125in" alt="Roadmap, vue dépendances en plan de métro" />

**Vue capacitaire** (extension Capacité) : une bande par portefeuille, avec la courbe du besoin en dev, la capacité nominale utilisée, l'extension, la capacité engagée mais inoccupée, la part hors capacité et le plafond (squads × 5). Sous la courbe, une barre par squad montre son engagement minimum puis la période où elle est libérable. Les squads d'un portefeuille non arbitré sont « proposées ». Le bandeau de règles affiche les paramètres de dimensionnement.

<img src="maquettes/roadmap/09_roadmap_capacitaire.png" style="width:6in;height:4.72083in" alt="Roadmap, vue capacitaire : besoin, nominal, extension, engagements" />

**Export** : chaque vue part en pptx (une slide paysage, légende et état de la roadmap compris), aux couleurs du client.

## Priorisation des P1

Quand tout est P1, rien ne l'est. La priorisation transforme une étiquette en un **classement**, décidé en revue et tracé.

**Champs** : priorite (p1, p2, p3) sur chaque initiative ; rang (entier, unique parmi les P1) fixé uniquement par une décision de priorisation acceptée.

**Plafond** : un nombre maximal de P1 paramétrable (défaut : 10). Au-delà, une alerte permanente dans le Flash et sur l'écran d'arbitrage. Le plafond n'interdit rien : il rend l'inflation visible.

**Écran d'arbitrage** :

- la liste des P1, dans l'ordre du rang en vigueur, puis les P1 non classées ;

- pour chacune : portefeuille, origine, valeur (nature et valeur attendue), coût, période, nombre de dépendances (reçues et émises), score d'adhérence cumulé, décisions bloquantes en attente ;

- un classement proposé par glisser-déplacer dans un **brouillon de priorisation**, qui n'affecte pas le rang en vigueur ;

- des alertes pendant le classement : une initiative classée avant l'un de ses prérequis, deux P1 en conflit classées côte à côte sur la même période ;

- au lot 5, l'effet du classement sur la charge (quelles P1 peuvent démarrer avec la capacité disponible).

**Décision de priorisation** : valider le brouillon génère une décision de type priorisation, avec un lien priorise par initiative classée (rang, priorite), le classement précédent en contexte et les changements expliqués. Elle est inscrite à la prochaine séance du comité de portefeuille ; les rangs ne changent qu'à son acceptation. Un déclassement de P1 en P2 passe par la même décision.

**L'IA** propose un classement argumenté à partir de la valeur, des dépendances et des adhérences, et rédige le corps de la décision. Le classement proposé n'est qu'un point de départ.

**Par portefeuille** : rang et plafond de P1 s'appliquent dans chaque portefeuille, arbitrés par son instance. Un classement entre portefeuilles n'est produit que pour les conflits qui remontent au niveau DSI.

**Score WSJF proposé** (inspiré de SAFe) : pour aider le classement, chaque P1 peut recevoir un coût du retard (valeur métier, urgence, réduction de risque, chacun noté sur une échelle courte) rapporté à sa taille. Le score est calculé par l'outil et affiché dans l'écran d'arbitrage ; il propose un ordre, il ne décide pas.

## Capacitaire macro : la CAF en squads (extension Capacité)

Une projection grosse maille, pensée pour la construction budgétaire : des tailles macro, une capacité à faire (CAF) exprimée en squads, et un verdict immédiat « ça rentre ou pas ». Elle remplace les Excel qui circulent pendant la campagne par une seule source de vérité, et sert d'objet de travail en séance.

### Gabarits de squad

La squad est l'unité de CAF. Chaque portefeuille définit ses gabarits, avec une composition nominale, une composition étendue et un coût global :

| Gabarit       | Nominal                              | Étendu (sans nouvelle squad) | Coût                                                                           |
|---------------|--------------------------------------|------------------------------|--------------------------------------------------------------------------------|
| Squad Digital | 1 lead, 3 dev, 1 QA                  | jusqu'à 5 dev                | coût annuel global de la squad nominale, plus un coût par personne d'extension |
| Squad Data    | 1 lead, 2 data engineers, 1 analyste | jusqu'à 3 data engineers     | idem                                                                           |

Le nombre de dev nominal (3) et le plafond d'extension (5) sont paramétrables, globalement et par gabarit.

CAF d'une squad par trimestre = nombre de personnes × jours productifs × focalisation. Avec 55 jours et 80 % (valeurs illustratives), une squad nominale de 5 personnes donne environ 220 j/h par trimestre, et sa version étendue à 7 personnes environ 310 j/h.

### Règles de dimensionnement des squads

Trois règles, toutes paramétrables, décident quand on étend une squad et quand on en ajoute une :

1.  **Nominal** : une squad compte 3 dev. Tant que le besoin tient dans le nominal des squads engagées, rien ne change.

2.  **Extension** : un dépassement est d'abord absorbé en montant les squads existantes jusqu'à 5 dev, sans mobiliser de nouvelle squad.

3.  **Nouvelle squad** : au-delà de 5 dev par squad, une squad est ajoutée. Elle est engagée pour au moins **12 mois**, pour éviter les montées et descentes de staffing ; elle est coûtée sur toute cette durée. Elle n'est proposée que si le besoin excédentaire occupe au moins le seuil (70 %) de sa capacité nominale sur cette durée ; sinon l'outil propose d'abord d'allonger ou de décaler.

Une squad dont l'engagement minimum est passé devient **libérable** ; l'outil le signale quand elle est inoccupée. Une capacité engagée mais inoccupée est montrée telle quelle : c'est le coût d'un pic court, et l'argument pour lisser.

### Faire et faire faire

Cadre ne modélise pas les prestataires. Chaque initiative porte un **% projeté d'accompagnement** (part du « faire faire »), utilisé seulement dans la projection de coût et le besoin de recrutement. Rien de plus : pas de contrat, pas de forfait, pas de fournisseur.

### Complexité et ressources transverses

Les squads ne sont pas le seul goulot : l'architecture, la sécurité, la data ou la production sont souvent saturées avant elles. Cadre en donne un ordre de grandeur, sans prétendre à la précision.

**Complexité** : chaque initiative porte un niveau (simple, moyenne, complexe ; liste paramétrable), proposé par l'IA à partir des questions de qualification et validé par un humain.

**Équipes transverses** (paramétrage) : chacune a une capacité en jours par trimestre et une règle de besoin, par niveau de complexité :

| Équipe                   | Mode                   | Simple | Moyenne | Complexe | Période        |
|--------------------------|------------------------|--------|---------|----------|----------------|
| Architecture             | % de la charge         | 10 %   | 15 %    | 20 %     | Toute la durée |
| Sécurité                 | Forfait en jours       | 3 j    | 8 j     | 15 j     | Avant-projet   |
| Sécurité                 | Forfait en jours       | 2 j    | 5 j     | 10 j     | Construction   |
| Data, production, autres | % ou forfait, au choix | …      | …       | …        | Au choix       |

Valeurs illustratives, toutes paramétrables ; une initiative peut les surcharger avec une justification courte. Un forfait est réparti uniformément sur sa période (avant-projet = entre les portes A et B).

**Affichage** : un capacitaire au trimestre, besoin en jours face à la capacité de chaque équipe, avec son taux d'occupation (vert, orange au-delà de 85 %, rouge au-delà de 100 %). Pas de règle d'engagement minimum ni d'ajout d'équipe : on montre la tension, on ne dimensionne pas. Une bande « Ressources transverses » s'ajoute aux vues capacitaires de la planification et de la roadmap ; les insights nomment le trimestre et les initiatives en cause (« T1 2027 : architecture à 140 %, 4 initiatives complexes démarrent »).

### Estimation macro

Chaque initiative, ou chaque lot, reçoit une taille (XS à XL, convertie en jours-homme selon la table du portefeuille) ou une charge directe, et un niveau de confiance. La taille s'affine pendant l'instruction ; elle ne devient jamais du temps passé.

### Le verdict « ça rentre ? »

Par portefeuille et par trimestre, la charge macro est comparée à la CAF :

1.  **Ça rentre en nominal** : les squads existantes suffisent.

2.  **Ça rentre en étendu** : renforts temporaires sur telle squad et tels trimestres, dans la limite de l'élasticité du gabarit.

3.  **Ça ne rentre pas** : l'outil propose, dans cet ordre, d'allonger les initiatives en cours dans la tolérance de retard, puis d'ajouter une squad pour un an si la charge est soutenue, sinon de décaler les initiatives les moins prioritaires, en les nommant.

Le verdict se recalcule en direct, et affiche la confiance moyenne des tailles utilisées.

### Bac à sable

Un scénario de travail se modifie librement (tailles, dates de début, priorités, ajout ou retrait de squads, exclusion d'initiatives) **sans toucher au référentiel**. On peut l'utiliser en direct en comité : « si on décale INI-021 d'un trimestre et qu'on allonge INI-017, est-ce qu'on évite la troisième squad Digital ? ». Deux ou trois scénarios se comparent côte à côte ; celui qu'on retient est élu par une décision de planification.

### Sorties

- **Besoin de recrutement** : squads pérennes à créer (avec leur année de démarrage), renforts par profil et par trimestre, par portefeuille.

- **Projection de coût** par scénario : squads existantes, extensions, nouvelles squads sur un an. Prospectif uniquement.

- **Export et import xlsx** pour la campagne budgétaire : tailles, CAF et scénarios, pour que métiers et finance travaillent dans leur format sans créer de version parallèle.

- **Export pptx** du scénario retenu pour le comité : verdict par portefeuille, courbe charge et CAF, besoin de recrutement.

## Lissage automatique et dimensionnement stable (extension Capacité, après le reste)

L'objectif n'est pas de planifier finement, mais de **faire émerger une capacité stable** : montrer qu'un séquencement lissé sur des squads fixes livre presque autant qu'un démarrage simultané, sans le pic de recrutement ni la chute qui suit. Il travaille sur les squads, les tailles et les règles de dimensionnement définies plus haut ; il n'introduit aucun nouveau type d'objet.

**Algorithme**, calculé par du code (ordonnancement de liste sous contraintes de ressources), jamais par le LLM :

1.  Trier les lots du portefeuille : rang P1, puis priorité, puis date souhaitée, puis ID (résultat déterministe).

2.  Pour chaque lot, dans cet ordre, chercher le premier trimestre de début qui respecte ses dépendances et la capacité restante des squads (nominal, puis extension) sur toute sa durée.

3.  Ne jamais placer un lot avant sa date souhaitée ; ne jamais déplacer un lot en_cours ou livre.

4.  Au-delà de la tolérance de retard (paramètre du calcul), placer quand même et signaler « hors tolérance ».

5.  Calculer : besoin au pic, squads nécessaires, retard par initiative, occupation moyenne et minimale.

**Sortie** : le résultat est un **nouveau scénario** du portefeuille (« Lissé »), comparable aux autres et élu comme eux par une décision de planification. Le bouton « Proposer un placement » de l'écran de planification le déclenche.

**Dimensionnement stable** : pour une tolérance de retard donnée, l'outil calcule le plus petit nombre de squads fixes qui tient le portefeuille. C'est le chiffre à porter en comité : « avec 4 squads stables, on livre tout avec au plus un trimestre de décalage, au lieu de monter à 9 au pic ». L'IA rédige la décision de planification et explique les décalages.

## Fonctions transverses

| Fonction                   | Description                                                                                                                                                                                                                                    | Lot       |
|----------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|
| Export du référentiel      | Un clic produit une archive zip : tous les fichiers .md, l'historique, les pièces jointes, le paramétrage et un manifeste (date, version, nombre d'objets par type). L'archive se relit sans l'outil. Réservé aux administrateurs, tracé.      | 4         |
| Comptage des contributeurs | Un contributeur actif a créé ou modifié au moins un objet sur 90 jours glissants. Les commentaires et la lecture ne comptent pas. Le paramétrage affiche le nombre courant, le palier de licence et l'historique mensuel.                      | 6         |
| Observabilité              | Journaux structurés, erreurs, temps de réponse, appels LLM (jetons, durée, modèle), durée des générations pptx, durée de reconstruction de l'index ; page de santé pour l'administrateur.                                                      | 5         |
| Pack de démarrage          | Socle de règles génériques par famille, les 10 questions de qualification, gabarits pptx, jeu d'exemple fictif complet (enjeux, gaps, initiatives avec lots et dépendances). Livré en fichiers, importable en un clic.                         | Hors code |
| Calibrage de l'IA          | Deux ou trois initiatives anonymisées avec leurs sorties attendues (qualification, brouillon de décision, qualification d'adhérence). Une commande exécute le jeu et produit un rapport comparatif à chaque changement de prompt ou de modèle. | Hors code |

## Règles de gestion consolidées

Chaque règle porte un identifiant pour être citée dans les user stories et dans les tests.

| ID        | Règle                                                                                                                                                                      | Portée        |
|-----------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------|
| RG-PF-01  | Toute initiative appartient à exactement un portefeuille et porte exactement une origine.                                                                                  | Portefeuilles |
| RG-PF-02  | Les squads d'un portefeuille ne comptent que dans son enveloppe ; un emprunt est compté chez le prêteur et tracé par une décision d'arbitrage.                             | Portefeuilles |
| RG-LOT-01 | L'ID d'un lot est \<ID initiative\>-L\<n\>, attribué par l'outil et jamais réutilisé.                                                                                      | Lots          |
| RG-LOT-02 | Une initiative sans lot est traitée comme un lot implicite unique.                                                                                                         | Lots          |
| RG-LOT-03 | Une alerte signale un lot qui passe en_cours alors que son initiative n'a pas franchi la porte B.                                                                          | Lots          |
| RG-LOT-04 | Période, avancement et état d'exécution de l'initiative sont calculés à partir des lots non abandonnés, dans le scénario affiché.                                          | Lots          |
| RG-DEP-01 | Une dépendance qui fermerait un cycle est signalée en alerte, avec le chemin du cycle, et exclue des calculs de dates.                                                     | Dépendances   |
| RG-DEP-02 | Dépendre d'une initiative équivaut à dépendre de son dernier lot.                                                                                                          | Dépendances   |
| RG-DEP-03 | Dépendre d'une décision lève une alerte si la source démarre alors qu'elle n'est pas acceptee.                                                                             | Dépendances   |
| RG-DEP-04 | Une dépendance bloquante non tenue lève une alerte rouge quand le lot passe en_cours ; une décision de dérogation peut la classer.                                         | Dépendances   |
| RG-DEP-05 | Une dépendance vers un élément abandonné est signalée orpheline jusqu'à correction.                                                                                        | Dépendances   |
| RG-DEP-06 | Une dépendance entre portefeuilles est contrôlée sur la composition affichée ; son écart et sa date tenable sont calculés.                                                 | Dépendances   |
| RG-ADH-01 | Une paire est proposée comme adhérence si son score atteint le seuil paramétré.                                                                                            | Adhérences    |
| RG-ADH-02 | Une paire déjà reliée n'est reproposée que si un nouveau signal apparaît.                                                                                                  | Adhérences    |
| RG-ADH-03 | Le calcul des adhérences est déterministe et fait par du code.                                                                                                             | Adhérences    |
| RG-ADH-04 | Qualifier en conflit crée un brouillon de décision d'arbitrage inscrit à la prochaine séance de l'instance.                                                                | Adhérences    |
| RG-DEC-01 | Une décision acceptée ne se modifie plus ; elle peut seulement être remplacée.                                                                                             | Décisions     |
| RG-DEC-02 | Le type ADR et l'instance « revue d'architecture » n'existent qu'avec l'extension Architecture.                                                                            | Décisions     |
| RG-SCN-01 | Un portefeuille a au plus un scénario élu ; l'élection passe par une décision de planification acceptée.                                                                   | Scénarios     |
| RG-SCN-02 | La roadmap est en lecture seule ; les placements ne se modifient que dans un scénario.                                                                                     | Scénarios     |
| RG-SCN-03 | L'état de la roadmap (officielle, simulée, non arbitrée) est toujours affiché et figure dans tout export.                                                                  | Scénarios     |
| RG-SCN-04 | Un cliché fige l'image complète de la roadmap et n'est jamais modifié.                                                                                                     | Scénarios     |
| RG-PRI-01 | Le rang n'existe que pour les P1 d'un portefeuille ; il est unique et modifié uniquement par une décision de priorisation acceptée.                                        | Priorisation  |
| RG-PRI-02 | Au-delà du plafond de P1 du portefeuille, une alerte permanente est affichée ; rien n'est bloqué.                                                                          | Priorisation  |
| RG-PRI-03 | Un brouillon de priorisation n'affecte pas les rangs en vigueur.                                                                                                           | Priorisation  |
| RG-CAP-01 | Un besoin est absorbé d'abord par le nominal des squads engagées (3 dev), puis par leur extension (jusqu'à 5 dev) ; au-delà, une nouvelle squad est proposée.              | Capacité      |
| RG-CAP-02 | Une squad est engagée au moins 12 mois et coûtée sur toute cette durée ; elle n'est libérable qu'ensuite.                                                                  | Capacité      |
| RG-CAP-03 | Une nouvelle squad n'est proposée que si le besoin excédentaire occupe au moins 70 % de sa capacité nominale sur la durée d'engagement.                                    | Capacité      |
| RG-CAP-04 | Les squads d'un portefeuille non arbitré sont « proposées » et ne deviennent un engagement qu'avec une décision de planification.                                          | Capacité      |
| RG-CAP-05 | Sans l'extension Capacité, aucune notion de capacité n'est affichée (estimations en jours, tailles, CAF). Exception : le référentiel des équipes (personnes, capacité déclarative en ETP) appartient au cœur, hors extension Capacité, et nourrit la Roadmap capacitaire sans Budget ; sans l'extension, `chargeJh` est masqué et ne pèse pas sur la charge (tout lot actif vaut 1 ETP). | Capacité      |
| RG-CAP-06 | Un lot sans taille ni charge est exclu des calculs et compté comme non chiffré.                                                                                            | Capacité      |
| RG-CAP-07 | Lissage et dimensionnement sont déterministes et faits par du code.                                                                                                        | Capacité      |
| RG-TRV-01 | Un contributeur actif a créé ou modifié au moins un objet sur 90 jours glissants.                                                                                          | Licence       |
| RG-TRV-02 | L'export complet est réservé aux administrateurs et journalisé.                                                                                                            | Export        |
| RG-GAT-01 | Toute initiative passe deux portes, A puis B, chacune tracée par une décision de type porte ; rien n'est bloqué si l'ordre n'est pas respecté, une alerte le signale.      | Validation    |
| RG-GAT-02 | Une porte B présentée ou prévue sans avis d'architecture accepté lève une alerte rouge.                                                                                    | Validation    |
| RG-GAT-03 | Un chiffrage non fermé sur les 2 trimestres qui suivent la porte B, ou un lot planifié en construction avant elle, lève une alerte orange.                                 | Validation    |
| RG-GAT-04 | Le score de complétude d'une porte est indicatif ; la décision reste celle de l'instance.                                                                                  | Validation    |
| RG-TRV-03 | Le besoin d'une équipe transverse est calculé par trimestre à partir de la complexité (% de charge ou forfait en jours) ; aucune règle d'engagement minimum ne s'applique. | Capacité      |
| RG-TRV-04 | La complexité proposée par l'IA n'est prise en compte qu'après validation humaine ; une surcharge des valeurs transverses demande une justification.                       | Capacité      |

## Découpage proposé

La numérotation suit celle du dépôt : MVP (E01 à E12), lots 2 et 3 réalisés ; les epics de ce document forment les lots 4 (roadmap), 5 (capacité, observabilité) et 6 (licence). L'ordre de réalisation est donné dans la section Mise en œuvre ; la colonne Périmètre dit si la feature relève du cœur ou d'une extension.

| Epic                      | Feature                                                                                                     | Règles             | Dépend de           | Périmètre |
|---------------------------|-------------------------------------------------------------------------------------------------------------|--------------------|---------------------|-----------|
| L4-E01 Portefeuilles et lots | F01 Paramétrage des portefeuilles et des origines ; rattachement des initiatives                            | RG-PF-01           | MVP                 | Cœur      |
| L4-E01                       | F02 Lots dans l'initiative, index des lots, cycle de vie                                                    | RG-LOT-01, 02, 03  | L4-E01-F01             | Cœur      |
| L4-E01                       | F03 Consolidation aux deux niveaux, onglet Lots                                                             | RG-LOT-04          | L4-E01-F02             | Cœur      |
| L4-E01                       | F04 Gabarit d'import enrichi (portefeuille, origine, date souhaitée, lots)                                  | RG-PF-01           | L4-E01-F02             | Cœur      |
| L4-E02 Dépendances           | F01 Lien depend_de, natures, contrôle des cycles                                                            | RG-DEP-01, 02, 03  | L4-E01-F02             | Cœur      |
| L4-E02                       | F02 Alertes calculées (aucun blocage), contrôle entre portefeuilles                                         | RG-DEP-04, 05, 06  | L4-E02-F01             | Cœur      |
| L4-E02                       | F03 Affichage « dépend de / requis par » et bloc du Flash                                                   | —                  | L4-E02-F02             | Cœur      |
| L4-E03 Adhérences            | F01 Moteur de détection et score                                                                            | RG-ADH-01, 02, 03  | L4-E02-F01             | Cœur      |
| L4-E03                       | F02 Qualification (humaine et proposée par l'IA)                                                            | RG-ADH-04          | L4-E03-F01, L4-E07-F01    | Cœur      |
| L4-E03                       | F03 Écran matrice des adhérences                                                                            | —                  | L4-E03-F02             | Cœur      |
| L4-E07 Décisions             | F01 Registre des décisions typées et instances (renommage adr → decision, revue → instance)                 | RG-DEC-01, 02      | MVP                 | Cœur      |
| L4-E07                       | F02 « Proposer un arbitrage » depuis une alerte, rédaction par l'IA                                         | —                  | L4-E07-F01, L4-E02-F02    | Cœur      |
| L4-E08 Scénarios             | F01 Scénarios par portefeuille, duplication, élection                                                       | RG-SCN-01          | L4-E01-F02, L4-E07-F01    | Cœur      |
| L4-E08                       | F02 Compositions et état de la roadmap                                                                      | RG-SCN-03          | L4-E08-F01             | Cœur      |
| L4-E08                       | F03 Clichés et comparaison                                                                                  | RG-SCN-04          | L4-E08-F02             | Cœur      |
| L4-E04 Planification         | F01 Écran de planification : blocs, bac, glisser-déposer, vue simplifiée et insights                        | RG-SCN-02          | L4-E08-F01             | Cœur      |
| L4-E04                       | F02 Vue dépendances (chaînes de lots, tenons, réorganiser)                                                  | —                  | L4-E04-F01, L4-E02-F02    | Cœur      |
| L4-E04                       | F03 Vue capacitaire par squad                                                                               | RG-CAP-05          | L4-E04-F01, L5-E01-F02 | Capacité  |
| L4-E09 Roadmap               | F01 Vue simplifiée agrégée par portefeuille                                                                 | RG-SCN-02, 03      | L4-E08-F02             | Cœur      |
| L4-E09                       | F02 Vue dépendances en plan de métro, correspondances, matrice des flux                                     | RG-DEP-06          | L4-E09-F01, L4-E02-F02    | Cœur      |
| L4-E09                       | F03 Vue capacitaire agrégée                                                                                 | RG-CAP-01 à 04     | L4-E09-F01, L5-E01-F02 | Capacité  |
| L4-E09                       | F04 Export pptx des vues                                                                                    | RG-SCN-03          | L4-E09-F01             | Cœur      |
| L4-E05 Priorisation          | F01 Priorité, rang et plafond par portefeuille                                                              | RG-PRI-01, 02      | L4-E01-F01             | Cœur      |
| L4-E05                       | F02 Écran d'arbitrage, brouillon de priorisation, WSJF                                                      | RG-PRI-03          | L4-E05-F01, L4-E03-F01    | Cœur      |
| L4-E05                       | F03 Décision de priorisation et lien priorise                                                               | RG-PRI-01          | L4-E05-F02, L4-E07-F01    | Cœur      |
| L4-E06 Réversibilité         | F01 Export complet du référentiel                                                                           | RG-TRV-02          | MVP                 | Cœur      |
| L5-E01 Capacité           | F01 Gabarits de squad, paramètres de dimensionnement, % d'accompagnement                                    | —                  | L4-E01-F01             | Capacité  |
| L5-E01                    | F02 Tailles et charges, besoin en dev, moteur nominal → extension → nouvelle squad                          | RG-CAP-01 à 04, 06 | L5-E01-F01          | Capacité  |
| L5-E01                    | F03 Verdict « ça rentre ? », besoin de recrutement, projection de coût                                      | —                  | L5-E01-F02          | Capacité  |
| L5-E01                    | F04 Lissage automatique et dimensionnement stable                                                           | RG-CAP-07          | L5-E01-F02, L4-E02-F01 | Capacité  |
| L5-E01                    | F05 Export et import xlsx pour la campagne budgétaire                                                       | —                  | L5-E01-F03          | Capacité  |
| L5-E02 Observabilité      | F01 Journaux, métriques, page de santé                                                                      | —                  | MVP                 | Cœur      |
| L6-E01 Licence            | F01 Comptage des contributeurs et palier                                                                    | RG-TRV-01          | MVP                 | Cœur      |
| L4-E10 Validation            | F01 Complexité, cycle de validation, portes A et B paramétrables, décisions de porte et avis d'architecture | RG-GAT-01, 04      | L4-E07-F01             | Cœur      |
| L4-E10                       | F02 Onglet Validation, attendus, score, alertes                                                             | RG-GAT-02, 03      | L4-E10-F01, L4-E02-F02    | Cœur      |
| L4-E10                       | F03 Dossier de porte pptx rédigé par l'IA, losanges de porte sur la roadmap                                 | —                  | L4-E10-F02, L4-E09-F01    | Cœur      |
| L5-E01                    | F06 Équipes transverses, règles par complexité, bande « Ressources transverses » au trimestre               | RG-TRV-03, 04      | L5-E01-F02, L4-E10-F01 | Capacité  |

Hors code : pack de démarrage, jeu de calibrage de l'IA.

## Questions ouvertes

Chaque question a une valeur par défaut, que le développement applique ; « paramétrable » veut dire qu'elle se change sans code.

| Question                           | Défaut retenu pour le développement                                                                                     |
|------------------------------------|-------------------------------------------------------------------------------------------------------------------------|
| Unité de charge                    | Jours-homme pour les tailles et charges ; les écrans de capacité convertissent en dev (jours productifs × focalisation) |
| Vue capacitaire de la roadmap      | Courbe de besoin par portefeuille (maquette 09) ; la vue par projet est reportée                                        |
| Qui élit un scénario               | Le comité du portefeuille ; instance paramétrable par portefeuille                                                      |
| Qui franchit les portes            | Porte A : comité du portefeuille ; porte B : comité DSI ; paramétrable                                                  |
| Scénario brouillon                 | Visible par tous les contributeurs du portefeuille dès sa création                                                      |
| Clichés                            | Création manuelle seulement                                                                                             |
| Horizon                            | 24 mois glissants ; pas de vue pluriannuelle au premier jet                                                             |
| Squad partagée entre portefeuilles | Non ; l'emprunt reste l'exception tracée par une décision d'arbitrage                                                   |
| Qualification d'une adhérence      | Architectes et porteurs des deux initiatives                                                                            |
| Poids des signaux d'adhérence      | Valeurs de la table, paramétrables par l'administrateur                                                                 |
| Classement des P2 et P3            | Libre pour le propriétaire du portefeuille, sans décision                                                               |
| % d'accompagnement                 | Par initiative, avec une valeur par défaut par portefeuille                                                             |
| Niveaux de complexité              | Trois (simple, moyenne, complexe), liste paramétrable                                                                   |
| Capacité des équipes transverses   | En jours par trimestre                                                                                                  |
| Verrous optionnels                 | Reportés : le cœur ne bloque rien                                                                                       |
