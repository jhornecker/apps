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
| L3 | F06 | **Préparer la porte B**, dans cet ordre : planifier (calendrier saisi une seule fois ; lots facultatifs, chacun avec trimestre, durée, équipe, jours et **budget** ; charge cumulée des équipes calculée par le serveur), chiffrer (**BUILD = somme des budgets des lots** s'il y a des lots, sinon budget global ; écart à l'estimation affiché ; prévisions par trimestre proposées et ajustables ; sous-enveloppes ; run), charge transverse, note de cadrage, **documents de gouvernance** (HLD, sécurité, conformité en une étape : lien ou dépôt), **avis de la Design Authority demandé sans bloquer**, inscription ou demande d'inscription |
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

## Décisions du porteur du 18 décembre 2026 (porte B, maille)

Détail : `revue-opportunite-porte-b-2026-12-18.md` § 3 et § 4.

- **RG-PB-01 — Maille trimestre partout.** Pas de dates au mois. Un glissement d'un mois est absorbé par le reste à faire et le consommé ; Cadre ne signale qu'un glissement qui change d'exercice ou dépasse une échéance de gouvernance.
- **RG-PB-02 — Porte A facultative, porte B complète.** Sans porte A, ses attendus (qualification, valeur, objectifs servis, complexité, estimation) deviennent des attendus de la porte B. Le wizard parle d'« estimation initiale », jamais de « porte A » pour une porte non passée.
- **RG-PB-03 — Lots facultatifs.** Avec des lots, l'initiative en est la somme (calendrier, charge, budget) ; sans lot, l'initiative est traitée comme un lot unique avec son équipe.
- **RG-PB-04 — BUILD = somme des budgets des lots.** Quand l'initiative a des lots, chaque lot porte son budget (un **montant simple**, sans nature ni source ; les sous-enveloppes restent à l'initiative) et le build de l'initiative **est calculé** comme leur somme : il n'est pas saisi à l'étape Chiffrer (affiché, avec renvoi vers les lots pour le modifier). Ajouter, retirer ou modifier un lot met le build à jour. Sans lot, ou tant qu'un lot n'a pas de budget, le build est saisi globalement et Cadre affiche « n lots sans budget ». C'est ce build qui passe au comité de la porte B (dossier, écart à l'estimation, volet budget).
- **RG-PB-05 — Prévisions par trimestre** proposées par Cadre à partir du budget et des trimestres de chaque lot (sinon à parts égales sur la durée), ajustables par le porteur (`modulation`) ; leur total égale le build. Le phasage des lots est affiché sous chaque trimestre : quels lots y tombent et leur part (exemple : T4 2027 = Déploiement site Sud 110 k€), et l'écart quand le porteur s'éloigne du phasage proposé.
- **RG-PB-05 bis — Sous-enveloppes = build + run.** Les sous-enveloppes couvrent build et run : leur total peut dépasser le build seul, mais il doit être égal à build + **une année de run** (le run annuel, pas le run sur toute la durée). Cadre affiche le total, le rapproche de build + run et signale l'écart.
- **RG-PB-06 — Équipes : qui fait quoi.** Affecter une équipe ne réserve pas toute sa capacité. Le serveur calcule la charge cumulée de chaque équipe par trimestre, toutes initiatives comprises, sur **210 jours par personne et par an ÷ 4** (paramètre unique `joursProductifsEtpAn` de l'exercice ; retirer `JOURS_PRODUCTIFS_TRIMESTRE = 50` et le `JOURS_TRIMESTRE = 60` du wizard). Surcharge : alerte, jamais blocage.
- **RG-PB-07 — Documents de gouvernance** : HLD, sécurité et conformité forment une seule étape.
- **RG-PB-08 — Listes et bornes** : directions (sponsor) tenues au Paramétrage ; durée pressentie de 1 à 8 trimestres à la création.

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

## Arbitrages du porteur en cycle court (18 décembre 2026)

- **C1 (10h57)** : la création garde l'ordre revu le matin : Quoi, Que fait-on ? (l'ancienne Qualification), Pourquoi, Combien et quand, Récapitulatif (remplace le § 3.1 de la spec).
- **C2 (10h59)** : pas de saisie de charge en jours ; la charge vient du budget (UX-E20). 11h01 : sans lot, la « charge » de l'étape Planning est le budget en k€ (le build) ; Cadre en déduit les jours.
- C3 (11h01, porteur) : **garder le run à part** : les sous-enveloppes couvrent le build seul, contrôle Σ = build, run annuel affiché à côté. RG-PB-05 bis est lue ainsi.
- C4 (11h04, porteur) : la note de cadrage garde les **Enjeux visés** (liens sert vers les enjeux opérationnels), pas d'« Objectif mesurable ».
- O1-Q6 (11h07, porteur) : **gardée** : le porteur inscrit lui-même quand le geste lui est permis, sinon la gouvernance inscrit.
- O1-Q7 (11h07, porteur) : **gardée** : étape charge transverse, un seul pourcentage prérempli par le défaut de l'exercice.
- C5 (11h05, porteur) : la complexité reste **proposée par Cadre puis validée** (Q5) ; les trois réponses de porte-a.html ne sont pas transposées.

## Volet serveur et développement (LLD `docs/lld/wizards-porteur-serveur.md`, version 2 du 18 décembre 2026)

Spec de référence : `spec-2026-12-18.md` (ce dossier). Maquettes : `docs/maquettes/wizard-opportunite/` (index, porte-a, porte-b, fiche, je-depasse). Revue : `revue-opportunite-porte-b-2026-12-18.md`.

| Étape | Feature | Contenu |
| --- | --- | --- |
| W1 | F08 | Domaine : un seul paramètre de jours productifs (`joursProductifsEtpAn`, défaut 210), budget du lot, build = Σ lots, charge des équipes unique, prévisions proposées, qualification unique, attendus de A sur B, date limite d'inscription, directions |
| W2 | F09 | Lectures : préparation d'une porte, aperçu de charge des équipes (toutes initiatives), prochaine étape, aperçu de création, Roadmap branchée sur le budget |
| W3 | F10 | Commandes atomiques : `enregistrerLots`, `chiffrerInitiative`, `creerInitiative` étendue et `completerOpportunite`, `definirDirections`, dépôt des documents de gouvernance |
| W4 | F11 | Note de cadrage (et assistant), charge transverse (selon Q7) |
| W5 | F12 | Front : création, reprise, bandeau unique de la Synthèse |
| W6 | F13 | Front : portes A et B transposées des maquettes |
| W7 | F14 | Relecture Opus et tests de concordance |
| W8 | F17 | « Je dépasse » (après validation du parcours ; seuil réglable au Paramétrage, 10 % par défaut, même exercice) |

Décisions structurantes reportées dans `docs/conventions/typage.md` (budget du lot, build servi, jours productifs, charge des équipes, attendus `qualification` et `objectifs`) et `docs/conventions/stockage.md` (clé `budget` du lot omise tant que nulle, `parametrage/directions.yaml`).

Questions : toutes tranchées le 18 déc. (C1-C5, O1 Q6 et Q7 gardées, O2 = seuil réglable au Paramétrage, 10 % par défaut, et même exercice). Reste à valider : le parcours « Je dépasse » (spec § 3.6) avant W8.
