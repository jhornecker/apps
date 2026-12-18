# Revue après déploiement : ergonomie globale et parcours opportunité → porte A → porte B (18 décembre 2026)

Pour correction et avis. Revue faite dans Chrome, en compte admin, après le déploiement du 18/12 (commits wizards jusqu'à `e34b772d`). Le parcours a été vu sur **INI-022** (TEST-HAIKU-1) ; le wizard de création a été déroulé sans être enregistré. **Rien n'a été enregistré dans Cadre.** Les constats « code » sont lus dans `components/preparation/` et `packages/domaine/src/`.

## 1. Ergonomie globale : le palier est franchi

Contrôle automatique de 10 pages (Initiatives, Roadmap, Budget, Applications, Décisions, Instances, Enjeux, Technologies, Paramétrage › Équipes, Flash) : **aucun code brut, aucun geste grisé sans raison, aucun débordement de texte, aucune erreur de chargement.** Les corrections d'hier (liens depuis l'objet courant, gestes muets expliqués, saisies bornées, horizon d'un enjeu) sont visibles.

Restent, sur les pages générales :
- **Le Flash d'un admin dit « vue de l'architecte »** : le profil affiché ne suit pas encore la bascule admin / architecte restreint.
- **« Signal des équipes » affiche des k€** (enveloppe moins coût des équipes), pas une charge : le titre promet des personnes.
- **Initiatives s'ouvre sur Coût × valeur** : étiquettes qui se chevauchent en haut du graphe (« Plan de reprise… » / « Authentification… ») ; « Mises de côté : 13 » (7 placées sur 20) ; une phrase « Maquette : les coûts viennent… » est encore affichée ; « Nouvelle initiative » n'est qu'un « + » rond sans texte.
- Pastille « 2 warnings » en bas à droite (outil de développement visible).
- Jeu de données : les objets de test de la nuit sont toujours là (INI-020 à INI-026…).

## 2. Le parcours opportunité → porte A → porte B

### 2.1 Création d'opportunité (panneau latéral, 5 étapes)

Bien : un panneau qui guide, rien n'est créé avant « Créer l'initiative », un récapitulatif clair qui dit ce qui restera pour la porte A.

À corriger :
1. **Les étapes se cochent ✓ dès qu'on les visite**, même vides : le porteur croit avoir fini.
2. **« 4 sur 10 répondues » sans aucune saisie** : sponsor, nature et applications sont comptés « déjà répondus à l'étape Quoi » même vides.
3. **Durée : 1 à 4 trimestres seulement.** Un projet de 6 trimestres ne se décrit pas.
4. **Démarrage : T4 2026 proposé** (trimestre qui se termine).
5. **Directions simulées** (liste en dur dans l'écran, « le Paramétrage n'en a pas »), titre voisin et applications proposées **simulés côté écran**.
6. **La création n'est pas atomique** : `creerInitiative`, puis un lien par enjeu, par application, puis la valeur, puis une commande par réponse de qualification. Une panne au milieu laisse une initiative à moitié remplie.

### 2.2 Reprise (« Compléter la demande d'opportunité »)

Bien : rouvre le parcours à la première étape incomplète.

À corriger :
1. Le titre reste **« Nouvelle opportunité »** (l'ID n'apparaît qu'au code, `titre_reprise` n'est pas affiché dans l'en-tête du panneau).
2. **Trois chiffres de qualification qui se contredisent** sur la même initiative : « 2 / 10 réponses » (tuile), « 10 questions sans réponse » (bandeau), « 8 manquantes sur 10 » (à compléter), et le wizard dit « 4 sur 10 ». Le bandeau liste « Sponsor » manquant alors que la fiche affiche « Direction des usagers ».
3. **Une demande d'opportunité « à compléter » sur une initiative qui prépare déjà sa porte B** : l'ordre du parcours n'est pas tenu (voir 2.4).

### 2.3 La fiche : quatre portes d'entrée pour la même chose

En haut de la Synthèse d'INI-022 : bouton d'en-tête « Préparer la porte B », bandeau « Compléter la demande d'opportunité », ligne d'alertes « Reprendre la préparation → », carte « À compléter » avec « Proposer avec l'assistant » et « Compléter → ». Le principe de la maquette (**un** bandeau « Prochaine étape », **un** bouton) n'est pas tenu. Le porteur s'affiche par son identifiant technique (`59c14adf-…`), le statut dit « Brouillon » quand la frise dit « Idée ».

### 2.4 Porte A

Toujours contournable : INI-022 prépare la porte B avec « Porte A · à préparer », sans alerte. Et le wizard de la porte B écrit « **Porte A** : 450 k€ de build… » alors que la porte A n'a jamais été passée : il présente comme référence A des valeurs qui n'en sont pas. **À trancher** : porte A obligatoire, ou porte B qui vaut A + B (dans ce cas la dire « A et B » et lui faire porter les attendus de A).

### 2.5 Porte B (7 étapes : planning et dispositif, chiffrage, charge transverse, note de cadrage, documents, avis d'architecture, inscription)

Bien : les quatre temps de la maquette sont là, les lots se modifient en place, les sous-enveloppes sont éditables, l'avis d'architecture se demande sans bloquer avec la séance et ses pièces jointes.

À corriger, par ordre d'importance :
1. **La charge des équipes est calculée par l'écran, avec d'autres règles que Cadre** (`PreparationPorte.vue`, `JOURS_TRIMESTRE = 60`) :
   - 60 jours par personne et par trimestre dans le wizard, **50** dans le domaine (`JOURS_PRODUCTIFS_TRIMESTRE`), et un troisième paramètre côté exercice (`joursProductifsEtpAn`) ;
   - sur INI-022 : le wizard dit « Accueil et admissions à 89 %, pas de surcharge » ; avec la règle de Cadre, c'est **≈ 107 % : surcharge** ;
   - il ne compte **que ce projet** : une équipe déjà prise ailleurs paraît libre ;
   - il calcule la charge par build ÷ TJM, quand l'en-tête de la même fiche affiche 563 j/h (≈ 640 j/h dans le wizard).
   → La charge doit venir du serveur (`chargeDesEquipes`, le même calcul que la Roadmap capacitaire), toutes initiatives comprises.
2. **Les lots n'ont pas de budget** : le build est réparti sur les lots au prorata de leur durée. Un lot court et cher (licences, matériel) est faux ; impossible de dire « le lot 1 coûte 300, le lot 2 150 ».
3. **Deux saisies du calendrier** : démarrage et durée dans « Planning et dispositif », puis de nouveau dans « Chiffrage », avec la répartition du build par trimestre à la main.
4. **« Chiffrage : À faire » à l'étape Inscription** alors que build, run, phasage et sous-enveloppe sont affichés et remplis (non enregistrés tant qu'on ne clique pas : rien ne le dit).
5. **Encore simulés** : charge transverse (notée sur la fiche au lieu des fonctions transverses de l'exercice), note de cadrage par l'assistant, complexité de la porte A, date limite d'inscription (7 jours avant la séance), directions.
6. **Formulaire conformité** : « déposez le fichier dans l'onglet Échanges » : on sort du wizard pour le seul document qui ne se donne pas par lien.
7. La frise numérote « 6 sur 6 » à l'avis d'architecture alors qu'il y a 7 étapes (l'inscription n'est pas comptée).

## 3. Équipes, trimestres, budgets : la maille

### Ce que fait Cadre aujourd'hui
Tout est au **trimestre** : démarrage et durée de l'initiative et des lots (`Trimestre` `AAAA-Tn`, `DureeTrimestres`), phasage du build (`modulation`), consommé (`consomme`), campagnes (T1 à T4, S1, S2), charge des équipes (jours ÷ 50 par trimestre). Le run est annuel. Seules les mises en production et les séances ont de vraies dates.

### Est-ce suffisant ?
- **Pour décider, oui.** Porte B, campagne, arbitrage et roadmap se raisonnent au trimestre ; plus fin serait de la fausse précision à la porte B.
- **Pour piloter l'exécution, non :**
  - un lot qui glisse de 3 semaines change de trimestre ou ne bouge pas : un retard se voit avec jusqu'à un trimestre de décalage ;
  - une date de livraison ou de mise en production est une vraie date, que le porteur connaît ;
  - le consommé arrive au mois (comptabilité, GTA) ;
  - la charge d'une équipe se juge au mois (été, fins d'année, pics de mise en production) ; au trimestre, un lot de 4 semaines à 100 % se lit comme 33 %.
- **Les lots sans budget** et **la charge calculée deux fois** sont plus gênants que la maille elle-même.

### Décision (18/12/2026)
**Le trimestre est la bonne maille** pour caler la roadmap et la gouvernance : être carré, c'est le mois ; être rapide, c'est le trimestre, et Cadre n'est pas un outil de gestion de projet. Une équipe est un réservoir de jours par trimestre (ex. 5 personnes × 52,5 j ≈ 262 j) ; un lot de 20 j y prend sa part, le reste sert à autre chose. Voir Q-B2 à Q-B4.

Ce qui reste à corriger, sans toucher à la maille : **un seul calcul de charge** (serveur, 210 j/an ÷ 4, toutes initiatives) et **une seule saisie du calendrier** à la porte B.

### Processus porte B souhaité (simple, au trimestre)
1. **Calendrier** (porteur) : trimestre de début et durée de l'initiative, une seule saisie.
2. **Découper en lots ? Facultatif.** Avec des lots (trimestre, durée, équipe, jours, budget), l'initiative est la **somme des lots** ; sans lot, l'initiative est traitée comme un lot unique, avec son équipe.
3. **Chiffrer** (porteur) : **le budget reste maître** ; avec des lots, le budget de l'initiative est le **cumul des budgets des lots** ; sans lot, un budget global ; run annuel, prévisions budgétaires par trimestre.
4. **Cadre revalide la charge cumulée de chaque équipe** au trimestre, toutes initiatives comprises (210 j/an ÷ 4 par personne). Affecter une équipe dit **qui fait quoi**, sans immobiliser toute sa capacité : un lot de 20 j n'en prend que 20. Alerte en cas de surcharge, jamais de blocage.
5. **Documenter, avis d'architecture** (porteur, architecte) : note de cadrage, puis documents de gouvernance (HLD, sécurité et conformité réunis en une étape) ; et les attendus de la porte A si elle n'a pas été passée.
6. **Le comité décide** au trimestre.
7. **Exécution** : reste à faire et consommé au trimestre ; « Je dépasse » pour une rallonge ou un glissement.

## 4. Décisions du porteur (toutes tranchées le 18/12/2026)

- **Q-B1 — tranchée le 18/12/2026** : **la porte A n'est pas obligatoire ; il faut accepter les trous dans le processus.** Conséquences : aucune alerte ni blocage quand la porte B est préparée sans porte A ; le wizard ne présente plus comme « Porte A » des valeurs qui n'y ont pas été décidées (dire « estimation initiale ») ; la frise montre la porte A « non passée », sans rouge ; **en revanche, la porte B doit couvrir tous les points** : quand la porte A n'a pas été passée, ses attendus (qualification, valeur, objectifs servis, complexité, estimation) deviennent des attendus de la porte B, au même titre que les siens. Le trou est accepté sur le passage, jamais sur le contenu.
- **Q-B2 — tranchée le 18/12/2026** : **on reste au trimestre partout** (opportunité, portes A et B, roadmap, campagnes). Pas de dates au mois sur les lots. Un glissement d'un mois sur le trimestre suivant ne change pas les masses : le reste à faire et le consommé ne laissent sur le trimestre suivant que le reliquat (en % d'occupation), le lot est livré au trimestre suivant, au plus une rallonge (ex. 20 k€). Cadre signale seulement deux cas : le glissement **change d'exercice** (le budget change d'année) ou passe **après une échéance de gouvernance** (séance, porte, mise en production).
- **Q-B3 — tranchée le 18/12/2026 (précisée)** : **budget par lot quand il y a des lots** ; le budget de l'initiative est alors le cumul des budgets des lots : **BUILD = somme des lots**, calculé, non saisi à l'étape Chiffrer, et c'est lui qui passe au comité. Sans lot, budget global. Cadre propose les prévisions par trimestre à partir du budget et des trimestres de chaque lot, le porteur les ajuste (`modulation`). Le calendrier se saisit une seule fois, dans le wizard de la porte B.
- **Q-B4 — tranchée le 18/12/2026** : **grosse maille, un seul paramètre : 210 jours productifs par personne et par an, vacances comprises, soit 52,5 jours par trimestre**. C'est le paramètre de l'exercice (`joursProductifsEtpAn`, déjà divisé par 4 par `joursProductifsTrimestre`) qui fait foi partout : la constante `JOURS_PRODUCTIFS_TRIMESTRE = 50` du domaine et le `JOURS_TRIMESTRE = 60` du wizard disparaissent. Les creux (août) se rattrapent par le consommé : la provision du trimestre reste juste. La charge est **calculée par Cadre** (serveur), au trimestre, en jours, sur toutes les initiatives de l'équipe ; le wizard affiche ce résultat.
- **Q-B5 — tranchée le 18/12/2026** : **liste des directions au Paramétrage**, tenue par l'admin ; le champ sponsor de la création la propose (recherche libre), la liste simulée de l'écran disparaît. Les noms sont identiques partout : le Flash par direction est fiable.
- **Q-B6 — tranchée le 18/12/2026** : **durée pressentie de 1 à 8 trimestres** à la création ; au-delà, découper en plusieurs initiatives.
