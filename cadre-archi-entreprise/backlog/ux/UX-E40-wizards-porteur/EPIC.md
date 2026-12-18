# UX-E40 · Accompagner le porteur : un wizard à chaque étape

> **Demandé par le porteur le 17 décembre 2026**, après la 5e passe de tests Haiku : le porteur décroche quand il doit découvrir les onglets de la fiche (Qualification, Valeur, Planning et budget, Gouvernance) pour atteindre une porte. Orientation retenue : « ça guide et ça n'oblige pas à découvrir l'appli ». Maquettes (non encore validées formellement) : `docs/maquettes/wizard-opportunite/index.html` (création), `porte-a.html`, `porte-b.html`. Constats d'origine : `synthese-passe-haiku5-2026-12-17.md`, `porteur-entree-budget-2026-12-17.md` (racine du dépôt, non suivis).

**Principe** : un **moteur unique** de préparation, piloté par les **attendus servis par le serveur** pour la porte (Paramétrage, `PORTE_A.attendus`, `PORTE_B.attendus`, attendus dérivés). Il ne montre que ce qui manque, écrit **au fil de l'eau par les commandes existantes** (aucune donnée propre au wizard), se reprend là où on l'a quitté, et se termine par l'inscription (ou la demande d'inscription) au comité. La fiche reste l'outil libre. Le serveur calcule états, défauts proposés, écarts et gestes ; le front n'affiche que ce qui est servi. Données fictives seulement.

## Pourquoi

Le budget est la raison pour laquelle un projet entre dans Cadre ; l'architecture s'appuie sur les projets qui y sont. Le parcours du porteur est donc le chemin critique de l'adoption (profils : gouvernance, porteurs, architectes ; seuls les porteurs vivent dans la fiche initiative).

## Features (lotissement proposé)

| Lot | Feature | Objet |
| --- | --- | --- |
| L1 | F01 | **Moteur de préparation** : lecture servie `GET /objets/:id/preparation?porte=` (attendus, état, groupe, genre d'étape, défauts proposés, gestes) ; composant `PreparationPorte` (étapes, reprise, quitter, récapitulatif) ; un genre d'étape par code d'attendu, un attendu sans genre connu renvoie à la fiche |
| L1 | F02 | **Intégration dans les écrans existants** (décision porteur du 17 décembre : la préparation passe dans la Synthèse, la Gouvernance devient la mémoire du projet). **Synthèse = page du porteur** : sous la frise, le bandeau « Prochaine étape » avec un seul bouton (« Préparer la porte A », « Reprendre la préparation », « Inscrire au comité ») ouvre le parcours **sur place**, sans changer d'onglet ; il absorbe les deux « Compléter → » de la carte « À compléter » (qui ne garde que la qualification et l'assistant), l'alerte « Voir dans Gouvernance » (devenue « Reprendre la préparation → ») et le comité visé avec sa date ; les chiffres clés, la description et « Ce que touche l'initiative » restent dessous. **Gouvernance devient « Portes et décisions »** : recueil par porte en état lisible dont chaque ligne ouvre le parcours à son étape (jamais un autre onglet), bouton « Préparer la porte X » à côté du compteur, documents de gouvernance en liste de référence (on les fournit dans le parcours, on les retrouve ici), puis historique par porte (séance, issue, réserves, dossier présenté, date) ; l'onglet reste la vue de la gouvernance et des architectes et la trace des décisions. Le côté séance (inscription, dossier de décision) reste aligné sur les trois formats de comité de `lot/mobile-pwa`. Le losange de la frise et le Flash du porteur ouvrent le même parcours. **Mécanique** : l'URL est la seule source (`?preparer=a|b|prochaine&etape=<attendu>`), donc chaque bouton n'est qu'un lien. Profils : porteur = Synthèse et parcours ; gouvernance et architectes = « Portes et décisions » ; correction libre = les autres onglets |
| L2 | F03 | **Créer une opportunité** : wizard de création en 5 étapes (quoi, pourquoi, combien et quand, qualification, récapitulatif) ; entrées : bouton « + Initiative », « Incorporer » une idée (prérempli), dépôt d'un document (prérempli par l'assistant, chaque valeur citée) ; le formulaire « Modifier » ne sert plus qu'à corriger |
| L2 | F04 | **Taille T-shirt et ordre de grandeur** : taille XS à XL, barème par client au Paramétrage, ordre de grandeur placé sur coût × valeur (jamais dans le budget de l'exercice ni la campagne) |
| L3 | F05 | **Préparer la porte A** : valeur (axes restants), macro-chiffrage prérempli depuis la taille, complexité calculée sur trois réponses, architecture simple (ou « Demander l'aide d'un architecte »), origine ; inscription |
| L3 | F06 | **Préparer la porte B** : chiffrer (depuis la porte A, écart affiché, **répartition par trimestre case par case**, sous-enveloppes), charge transverse, lots proposés avec charge d'équipe, documents (lien ou dépôt, cadrage par l'assistant), **avis de la Design Authority demandé sans bloquer**, inscription ou demande d'inscription |
| L4 | F07 | Revue d'engagement, préparation d'une version (comité MEP), clôture du projet : mêmes moteur et bandeau (à spécifier après L3) |

## Décisions à prendre (une à la fois, avant le LLD)

- **Q1** — La taille T-shirt **remplace** la taille WSJF (1, 2, 3, 5, 8 ↔ XS à XL) ? Proposition : oui, une seule taille, que le WSJF relit.
- **Q2** — Barème des tailles au Paramétrage (`parametrage/…`), par client ; défauts de la maquette : XS < 50 k€, S 50–150, M 150–400, L 400–1 000, XL > 1 000.
- **Q3** — La **valeur** devient un attendu de la **porte A** (aujourd'hui `valeur_declaree` est requise à la porte B, RG-VPB-06 ; `valeur` figure déjà dans `PORTE_A.attendus`) : facultative à la création, rappelée à la porte B.
- **Q4** — Macro-chiffrage **prérempli** depuis la taille (milieu de fourchette) avec nature « investissement, interne » et répartition à parts égales, **à confirmer** par le porteur : acceptable, ou champ vide obligatoire ?
- **Q5** — **Complexité** calculée par Cadre sur trois réponses (applications touchées, données de santé, technologie nouvelle) au lieu d'une note saisie ?
- **Q6** — **Inscription** au comité : directe par le porteur, ou **demande** validée par la gouvernance ? Lien avec UX-E39 (demandes budgétaires, « Inscrire un sujet ») et la refonte des instances.
- **Q7** — **Charge transverse** : la garder comme attendu de la porte B (avec défaut du paramètre de l'exercice), ou la retirer du Paramétrage (champs Capacité sans écran depuis UX-E12-L3) ? Constat B-06.
- **Q8** — **Avis de la Design Authority** demandé depuis le wizard : le porteur choisit la séance DA, ou la demande part à l'architecte qui l'inscrit ?

## Choix retenus pour la maquette (sans changement serveur, 17 décembre)

- **Q1** — la taille T-shirt n'est qu'un **libellé** de l'échelle WSJF existante (XS=1, S=2, M=3, L=5, XL=8) : aucune nouvelle donnée. **Q2** — pas de barème au Paramétrage pour l'instant (rien n'est calculé à partir de la taille). **Q3** — la valeur reste servie par les attendus `valeur` / `valeur_declaree` de chaque porte : le parcours demande ce que le serveur déclare manquant. **Q4** — **aucun prérempli** : le montant de construction est un champ vide, saisi en k€ (le prérempli demanderait une règle serveur). **Q5** — la complexité reste « proposée par Cadre puis validée » (`proposerComplexite` / `validerComplexite`), sans calcul sur trois réponses. **Q6** — l'inscription passe par `modifierRevue` (séance) quand le geste `changerSeance` est permis ; sinon le parcours dit que la gouvernance inscrit. **Q7** — la charge transverse suit le coût saisi (attendu dérivé du chiffrage) : elle est dite dans l'étape de chiffrage, son pourcentage reste dans Planning et budget. **Q8** — le porteur choisit la séance DA parmi `avisPrealable.seancesPossibles` (`demanderAvisArchitecture`) ; sans séance proposée, la demande part à l'architecte. Le chiffrage par trimestre case par case, les sous-enveloppes multiples, les lots proposés et le dépôt de fichier restent dans la fiche (renvoi explicite) tant que le serveur n'offre pas de lecture dédiée.

## Hors périmètre

- Le code externe (GTA, CMDB) des initiatives et des applications : feature séparée (références externes `{ systeme, code }`).
- L'affichage du nom des personnes au lieu de l'identifiant : suivra le lien à l'annuaire (déjà visible sur la Synthèse : « Jean HORNECKER · annuaire »).
- Les droits par rôle (modèle de droits non posé) : le wizard suit les gestes servis.

## Critères de sortie

- Un porteur (test Haiku, profil porteur) crée une opportunité et la prépare jusqu'à l'inscription à la porte A **sans quitter le wizard**, en moins de 60 actions et avec moins de 10 champs saisis pour la porte A.
- Même chose pour la porte B, l'avis d'architecture pouvant rester en attente.
- Quitter puis rouvrir reprend au premier attendu manquant ; une saisie faite dans la fiche est reconnue par le wizard.
- Ajouter un attendu à une porte dans le Paramétrage l'ajoute au wizard sans développement (s'il a un genre d'étape connu), sinon renvoi vers la fiche.
- Tests de concordance maquette ↔ serveur pour la lecture `preparation` et chaque commande appelée.

## Règles de travail

Maquettes à valider par le porteur avant tout écran ; décisions Q1 à Q8 écrites ici puis dans `typage.md` (taille, barème) ; refinement → LLD (`docs/lld/wizards-porteur.md`) → dev-back puis dev-front → audit. Un seul travail serveur à la fois.

## Volet serveur (LLD `docs/lld/wizards-porteur-serveur.md`, 18 décembre 2026)

Les wizards transposés à l'identique des maquettes (versés dans `lot/mobile-pwa` le 18 décembre) simulent encore au front ce que le serveur doit calculer. Le volet serveur les remplace, sans refaire le serveur des portes (UX-E35) ni les demandes budgétaires (UX-E39). Principes : le front ne calcule plus rien ; une lecture de préparation par porte et une lecture d'aperçu de création servent les défauts proposés ; un chiffrage, des lots ou une création = une seule écriture sous une seule empreinte ; ce qui est aujourd'hui rangé en commentaire devient une donnée lue par les attendus ; la charge des équipes suit le budget, et leur écart est un signal servi.

| Étape | Feature | Objet |
| --- | --- | --- |
| W1 | F08 | Règles du domaine : barème des tailles, total transverse réparti, barème de complexité, date limite d'inscription, lots proposés, cohérence budget ↔ charge, applications proposées |
| W2 | F09 | Chiffrage atomique (`chiffrerInitiative`, empreinte obligatoire) et charge transverse (`definirChargeTransverse`) |
| W3 | F10 | Lots : ajout atomique, aperçu de la charge des équipes, cohérence budget ↔ charge, charge de la Roadmap tirée du budget |
| W4 | F11 | Porte A : lecture de préparation, complexité sur trois réponses, architecture simple |
| W5 | F12 | Note de cadrage saisie et « Remplir avec l'assistant » |
| W6 | F13 | Création : aperçu (titre voisin, applications proposées, place sur coût × valeur) et création en une écriture |
| W7 | F14 | Séances : date limite d'inscription ; inscription de la porte B sans avis rendu |
| W8 | F15 | Front branché, mentions « Simulé » retirées, relecture Opus |

Questions au porteur (une à la fois, § 8 de la LLD) : Q1 charge des équipes tirée du budget ; Q2 règle de complexité ; Q3 note de cadrage sans document ; Q4 inscription après la date limite ; Q5 porte B sans avis : inscrire ou demander ; Q6 chiffrage prérempli depuis la taille ; Q7 charge transverse en un seul pourcentage. Réponses : à noter ici.
