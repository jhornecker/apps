# LLD — Serveur du parcours des portes A et B (UX-E35)

**Base** : branche maquette `claude/project-thread-rmjozt` (4760de79), elle-même partie de la branche API `claude/project-thread-h83zqy` (6113c0e3) · **PNG validés** : dossier projet `usabilite/porte-b-etapes/` (`fiche-porte-b-1/2/3`, `dossier-decision-initialisation`, `seance-portes-b`, `porte-b-cloturee`) · **Date** : 15 décembre 2026.

Pas d'ADR projet : les choix sont notés ici et dans `backlog/ux/UX-E35-parcours-portes-serveur/EPIC.md`. Données : tous les noms et montants sont fictifs.

**Suite de** `docs/lld/geste-decision-serveur.md` (UX-E29, étapes D1 à D6, **déjà développées** dans la branche API : `rendreDecision`, `reglerPointSeance`, `demarrerSeance`, `GET /decisions/:id/geste`, `GET /instances/:id/seance`, assistant du geste). Rien de cette LLD n'est refait ici : on ne décrit que ce qui manque derrière le parcours des portes.

## 0. En bref

- **Règle du porteur (15 déc.)** : tout ce qui vaut pour la porte B vaut pour la porte A ; seul le « budget validé » de la clôture est propre à la porte B.
- **Déjà réel, rien à écrire** : durée par point et capacité de séance (`reglerPointSeance`, `dureePoints`, `depassement`), options modifiables avec stylo et durée en trimestres (`definirOptionsDecision`, `O1` lue sur la revue), budget validé à la clôture (écrit par `rendreDecisionRevue` dans l'instantané de la revue, déjà servi par la lecture des revues).
- **À écrire** : le type de chaque point de séance servi par le serveur ; « Inscrire une décision » en une commande à part ; « Replanifier » pour toute décision ; « Rendre la décision » en séance démarrée ; l'avancement propre à une porte ; « Proposer » ; le dossier présenté (PPTX déposé ou généré) et son téléchargement après la clôture ; la lecture d'un PPTX et l'assistant d'initialisation (proposition seulement) ; « Rouvrir » une porte tranchée.
- **Le code écrit, l'assistant propose** : les scénarios tirés d'un PPTX ou d'un échange ne sont jamais écrits sans un clic de la personne.
- **Conversion** : aucun champ existant ne change ; deux champs nouveaux, vides par défaut. Rien à convertir.
- **Découpage** : 6 étapes (§ 7). Trois questions au porteur (§ 8), posées une à la fois.

## 1. Inventaire de ce que la maquette simule

| # | Simulé (front, maquette) | Fichier | Ce qui manque au serveur | Remplacé par |
| --- | --- | --- | --- | --- |
| S1 | Lecture d'un PPTX déposé (« Fichier reçu, Cadre n'en tire pas encore les scénarios ») | `fiches/InitialiserDossierDecision.vue` (`depot`) | Dépôt rattaché à la décision, lecture du texte, proposition de scénarios et montants | `deposerDossierPresente` + `proposerScenariosDossier` (§ 4.4, 4.5) |
| S2 | Assistant d'initialisation (chat + fichier, réponse fixe, `fichiers-simules`) | idem (`echanger`) | Proposition de scénarios par l'assistant à partir d'un texte ou d'un fichier | `proposerScenariosDossier` (source `echange`) |
| S3 | « Rouvrir sur demande » (texte « Simulé : rouvrir créerait… ») | `validation/CarteRevue.vue` | Nouvelle décision qui remplace l'ancienne, porte rouverte | `rouvrirPorte` (§ 4.7, Q2) |
| S4 | Type d'une décision lu sur son titre (`/porte\s*b/i`…) | `fiches/BlocsDecisionsSeance.vue` (`typeDe`) | Type du point servi par la lecture de la séance | champ `categorie` de `PointSeanceVue` (§ 2.1) |
| S5 | « Replanifier » limité aux portes (passe par `modifierRevue`) | `BlocsDecisionsSeance.vue`, `InitialiserDossierDecision.vue` | Déplacer le point d'une décision quelconque vers une autre séance | `replanifierPoint` (§ 4.2) |
| S6 | « Télécharger le dossier de choix » affiché sur une porte tranchée, alors que `preparerDossierRevue` refuse (`revue_tranchee`) | `CarteRevue.vue`, `DossierDecisionPorte.vue` | Télécharger le dossier présenté après la clôture, sans le regénérer | geste `telechargerDossier` + `GET /decisions/:id/dossier-presente` (§ 4.6) |
| S7 | « Enregistrer le dossier » : ne fait que relire l'avancement | `InitialiserDossierDecision.vue` (`enregistrerDossier`) | Rien à enregistrer (tout l'est au fil de l'eau) ; il manque le passage en proposé | bouton « Proposer » → `soumettreDecision` existante (§ 4.3, Q3) |
| S8 | Avancement du dossier d'une porte : la règle générique des arbitrages (décideur, **deux options**, une recommandée) ; une porte sans scénario (Go / No-go) n'atteint jamais 100 % | lu dans `lireGesteDecision` (`domaine/src/geste-decision.ts` › `dossierDecision`, `attendusPorte` jamais fourni) | Une règle propre aux portes | `dossierPorte` (§ 2.2, Q1) |
| S9 | « Inscrire une décision » appelle `validerOrdreDuJour` avec toute la liste : refusé dès que l'ordre du jour est validé, et valide l'ordre du jour au passage | `fiches/OngletSeance.vue` (`inscrire`) | Ajouter un point sans toucher aux autres ni au statut de la séance | `inscrireDecision` (§ 4.1) |
| S10 | Rendre une porte « sur place » une fois la séance démarrée : `rendreDecisionRevue` n'accepte qu'une séance `ordre_du_jour_valide` (la LLD UX-E29 § 2.4 prévoyait aussi `tenue`, seul `rendreDecision` l'a reçu) | `application/src/commandes/revues-decision.ts` (`lireSeance`) | Accepter `tenue` | correctif (§ 4.8) |
| S11 | Durée par point et capacité de séance | `BlocsDecisionsSeance.vue` | **Rien** : déjà servi par `GET /instances/:id/seance` | — |
| S12 | Options modifiables (stylo, résumé multiligne, durée en trimestres) | `fiches/OptionsDecision.vue` | **Rien** : `definirOptionsDecision` remplace la liste ; `O1` garde la demande lue sur la revue (RG-REV-33) | — |
| S13 | Budget validé à la clôture (porte B) | `CarteRevue.vue` | **Rien à écrire** : `rendreDecisionRevue` applique l'issue et fige le volet dans `revue.instantane` ; le front lit `instantane.volet` (déjà masqué hors périmètre) au lieu d'un texte fixe | lecture existante |

## 2. Modèle cible

### 2.1 Catégorie d'un point de séance (calculée, rien de stocké)

`PointSeanceVue` gagne `categorie: 'design_authority' | 'porte_a' | 'porte_b' | 'autres'`, calculée par une fonction pure du domaine `categoriePoint(decision, revue?)` :

| Décision | Catégorie |
| --- | --- |
| `typeDecision` `avis_architecture` ou `adr` | `design_authority` |
| `porte` dont le lien `franchit` vise une revue de type `a` | `porte_a` |
| `porte` dont la revue est de type `b` | `porte_b` |
| tout le reste (arbitrage, arbitrage budgétaire, revue intermédiaire) | `autres` |

Le titre n'est plus lu. Les points restent triés par `ordre` ; le front les range par bloc.

### 2.2 Dossier d'une porte (calculé) — Q1 tranchée

`dossierDecision` reçoit enfin `attendusPorte` pour une décision `porte` (la branche existe dans le domaine, l'application ne la fournit pas). **Règle tranchée par le porteur (15 décembre, porte B)** : le dossier est à 100 % quand

1. les **pièces attendues** du recueil de la revue sont déposées (mêmes codes que `scoreRevue`) ;
2. la **séance est planifiée** (`revue.seance` non nulle) ;
3. le dossier porte **au moins un scénario** (l'option `O1`, demande du projet, compte) ;
4. l'**architecture** et la **sécurité** sont traitées (attendus `hld` et `analyse_secu` fournis) ;
5. la **Design Authority est passée** (avis d'architecture rendu, `avisPrealable.etat` rendu).

Le décideur et le dossier présenté ne comptent pas. Avancement = critères remplis / critères attendus, chaque pièce du recueil comptant pour une ; **finalisé** = 100 % ; jamais bloquant (un dossier incomplet se rend quand même, le manque est tracé). Porte A : même règle avec ses propres attendus ; les points 4 et 5 ne comptent que s'ils sont exigés par le paramétrage de la porte A.

C'est la même valeur sur la porte, dans le dossier et dans la séance (une seule source, `lireGesteDecision` et `lireSeanceGeste`).

### 2.3 Dossier présenté

Rien de neuf dans le modèle : `Decision.document` (`lien` ou `fichier`) existe. Règles nouvelles :
- Le fichier déposé (S1) est joint **à la décision** (`piecesJointes`, bornes du lecteur de documents : 30 Mo, archive bornée, sans macros) et devient `document { nature: 'fichier' }`.
- Le dossier généré (« Finaliser le dossier de choix », `preparerDossierRevue`) reste joint à l'initiative comme aujourd'hui (versions jamais remplacées) **et** devient `document` de la décision ouverte de la revue, sauf si une personne a déjà déposé un dossier (le déposé reste le dossier présenté ; le généré est gardé comme version).
- Une fois la décision rendue, `document` est figé (`decision_figee`) : c'est lui qu'on télécharge après la clôture.

### 2.4 Réouverture d'une porte — Q2 tranchée

Champs nouveaux, vides par défaut (omis du fichier quand vides) :
- `RevueEngagement.reouvertures: { le, par, motif, ancienne: DecisionId, issue: IssueRevue, instantane: InstantaneRevue | null }[]` (historique, jamais retiré) ;
- la nouvelle décision porte le lien existant `remplace` vers l'ancienne.

Comportement **tranché par le porteur (15 décembre)** : **l'ancienne décision reste en vigueur jusqu'au rendu de la nouvelle**. La porte affiche « rouverte, nouvelle décision en cours » ; le budget et le cycle de validation ne bougent pas. Au rendu de la nouvelle décision : l'issue de la revue est remplacée ; le budget **remplace** celui de l'ancienne décision (il ne s'y ajoute pas) : référence = budget d'avant la décision remplacée (`instantane.volet.avant`), plus l'écart accordé par la nouvelle, ou ce budget d'avant si la nouvelle n'accorde rien (refus, ajournement) ; l'écriture passe par la règle d'ajustement existante (RG-AJU-01, jamais en dehors) ; l'instantané précédent est versé dans `reouvertures`, l'ancienne décision passe `remplacee` (trace « Remplacée par DEC-NNN »).

## 3. Droits vérifiés par le serveur

| Geste | Qui | Contrôle en plus |
| --- | --- | --- |
| Inscrire une décision, replanifier un point | architecte (comme `validerOrdreDuJour`) | Séance ni tenue ni close ; décision non rendue ; type d'instance compatible (§ 4.1). |
| Proposer, déposer le dossier présenté | architecte, porteur de l'initiative (comme `preparerDossierRevue`) | Décision non rendue ; périmètre du porteur. |
| Proposer des scénarios (PPTX, échange) | idem | N'écrit rien ; l'assistant ne reçoit que ce que l'appelant peut lire ; texte du fichier = donnée non fiable, délimitée par l'adaptateur. |
| Télécharger le dossier présenté | qui peut lire la décision | Le fichier est servi en pièce jointe (`Content-Disposition: attachment`), jamais rendu en ligne. |
| Rendre une porte en séance démarrée | décideur ; l'animateur en séance (UX-E29 Q2) | Inchangé, sauf statut `tenue` accepté. |
| Rouvrir une porte | architecte et décideur (proposé) | Revue tranchée ; aucune décision déjà ouverte pour la revue ; motif obligatoire. |

## 4. Commandes et lectures

### 4.1 `inscrireDecision` (nouvelle)

`{ revue: InstanceId, decision: DecisionId, dureeMin?: 1..1440 }`
- Séance `planifiee` ou `ordre_du_jour_valide` ; **le statut ne change pas** (inscrire ne valide pas l'ordre du jour).
- Décision non rendue (`brouillon` ou `soumise`), pas déjà inscrite à une séance sans issue (sinon `deja_inscrite` : on replanifie).
- Point ajouté en dernier (`ordre` = max + 1).
- Porte : la séance doit convenir à la revue (`verifierSeance`, existant) et `revue.seance` suit, dans la même écriture.
- `validerOrdreDuJour` reste pour valider la liste entière.

### 4.2 `replanifierPoint` (nouvelle)

`{ decision: DecisionId, de: InstanceId, vers: InstanceId }`
- Point sans issue dans `de` ; `vers` `planifiee` ou `ordre_du_jour_valide`, à venir, du même type d'instance que la décision (`typeInstance`, sinon l'instance par défaut du type de décision) ; pour une porte, la règle de `verifierSeance`.
- Le lien `inscrit_a` change de cible, garde sa durée, prend le dernier rang de `vers` ; trace « Replanifiée de INS-x vers INS-y ».
- Porte : `revue.seance` suit (même code que `modifierRevue`, factorisé). La fiche de la porte garde `modifierRevue` ; la séance et le dossier utilisent `replanifierPoint`.
- `seancesPossibles` est servie pour toute décision dans `GET /decisions/:id/geste` (aujourd'hui seulement pour une revue).

### 4.3 « Proposer » (pas de bouton « Enregistrer ») — Q3 tranchée

**Tranché par le porteur (15 décembre, 14h04)** : tout s'enregistre déjà au fil de l'eau (options par `definirOptionsDecision`, document au dépôt, décideur par `modifierObjet`). Il n'y a donc **pas** de bouton « Enregistrer le dossier » ni de commande `enregistrerDossierDecision`. Un seul bouton **« Proposer »**, avec la mention « Les modifications s'enregistrent au fil de l'eau ».
- « Proposer » appelle la commande **existante** `soumettreDecision` (brouillon → soumise, texte exigé, inscription à la prochaine séance seulement si la décision n'est inscrite nulle part). Geste servi dans `GET /decisions/:id/geste` (`proposer`, raisons `etat`, `role`, `decision_sans_texte`). Retour au brouillon : `changerStatut` existant (motif requis).
- Rendre exige toujours une décision proposée (`soumise`) ; la séance l'affiche « en cours » tant qu'elle est en brouillon.
- Écart à la maquette figée (4760de79), voulu par le porteur : « Enregistrer le dossier » devient « Proposer » + mention.

### 4.4 `deposerDossierPresente` (nouvelle)

`POST /decisions/:id/dossier-presente` (multipart, un `.pptx`) : contrôle du format par les octets (`import-fichier.ts`), lecture bornée existante (`adaptateurs/documents/src/pptx.ts`, sans macros ni DOCTYPE), pièce jointe à la décision, `document` posé (§ 2.3). Refus si la décision est rendue.

### 4.5 `proposerScenariosDossier` (nouvelle, n'écrit rien)

`{ decision, source: 'pptx' | 'echange', message?: string (2000 car.), piece?: nom de la pièce déposée }`
- Entrée de l'assistant : les passages du PPTX (`lirePptx`, une diapositive par passage, plafonnés) ou le message, plus les faits de la revue (demande `O1`, budget déjà accordé, lots). Usage `dossier_scenarios`.
- Sortie validée par schéma, jamais réparée : 0 à 7 scénarios `{ titre (120), resume (300), montant: number | null, dureeTrimestres: 1..40 | null, lots: LotId[] }`. Le code vérifie chaque scénario (lots de l'initiative, règle d'ajustement sur le montant) ; un scénario refusé est rendu avec sa raison, pas corrigé.
- Retour : la proposition. La personne garde, modifie ou retire, puis **le code écrit** par `definirOptionsDecision` (origine `assistant`).
- Dégradé (assistant inactif ou en échec) : aucune proposition, message « saisissez les scénarios à la main » ; le fichier reste déposé.

### 4.6 Télécharger le dossier de choix

- Geste `telechargerDossier` ajouté à la lecture de la revue : permis quand la décision a un `document` (tranchée ou non) ; raison `aucun_dossier` sinon. `preparerDossier` (générer) reste refusé sur une porte tranchée.
- `GET /decisions/:id/dossier-presente` sert le fichier (ou renvoie le lien https d'un document `lien`).

### 4.7 `rouvrirPorte` (nouvelle) — Q2

`{ decision: DecisionId, motif: string (1..4000) }` : décision `porte` rendue, revue tranchée, aucune décision ouverte pour la revue. Crée une décision `porte` en brouillon (titre, décideur, options et lien `franchit` repris de l'ancienne ; `optionRetenue` vide ; lien `remplace`), ajoute la ligne de `reouvertures` au rendu (§ 2.4). `rendreDecisionRevue` accepte alors une revue tranchée **si** la décision remplace la décision qui l'a tranchée.

### 4.8 Correctif : rendre une porte en séance démarrée

`lireSeance` de `rendreDecisionRevue` accepte `ordre_du_jour_valide` **ou** `tenue` (comme `rendreDecision` et `deciderAdr`).

### 4.9 Lectures modifiées

| Lecture | Ajout |
| --- | --- |
| `GET /instances/:id/seance` | `categorie` par point (§ 2.1) |
| `GET /decisions/:id/geste` | dossier de porte (§ 2.2), `seancesPossibles`, `document` |
| lecture des revues (`revues-vue.ts`) | geste `telechargerDossier`, `reouvertures`, geste `rouvrir` |

Catalogue d'API (OpenAPI depuis zod) et `commandes-assistant.ts` : les six commandes y sont ajoutées ; `proposerScenariosDossier` en lecture seule pour l'assistant.

## 5. L'assistant propose, le code écrit

Un seul usage nouveau, `dossier_scenarios` (§ 4.5). Le PPTX n'est jamais « compris » par le code : le code lit le texte, l'assistant propose, le code contrôle, la personne valide, le code écrit. Le fichier reste attaché tel quel, consultable même après la clôture.

## 6. Conversion des données

- Aucun champ existant ne change de forme. `RevueEngagement.reouvertures` : tableau vide par défaut, omis du fichier quand vide. Rien à convertir.
- `jeu.json` et scénarios de la maquette : la porte B de INI-007 garde son parcours ; un PPTX fictif (`maquette/fixtures/dossier-porte-b-fictif.pptx`, généré par le code de test, données fictives) sert à jouer le dépôt ; une porte A tranchée puis rouverte est ajoutée au scénario pour la capture. Seeds Lumenor et Hélianthe : rien.

## 7. Découpage en étapes

| Étape | Contenu | Tests ciblés |
| --- | --- | --- |
| P1 Domaine | `categoriePoint`, règle du dossier de porte (après Q1), `reouvertures`, règle de re-tranchage (après Q2) | domaine : catégories, dossier de porte, re-tranchage |
| P2 Séance | `inscrireDecision`, `replanifierPoint`, `categorie` servie, `rendreDecisionRevue` en séance `tenue`, droits | application : inscription sans changer le statut, porte qui suit, refus |
| P3 Dossier | geste « Proposer » (`soumettreDecision`), `deposerDossierPresente`, dossier généré → `document`, `telechargerDossier`, route de téléchargement | application + api : dépôt, figé après rendu, téléchargement sur porte tranchée |
| P4 Initialisation | `proposerScenariosDossier` (PPTX et échange), schéma, contrôles, dégradé | adaptateur factice : sortie invalide, indisponible, scénario refusé |
| P5 Réouverture | `rouvrirPorte`, `rendreDecisionRevue` sur revue rouverte, ancienne `remplacee` | application : rouvrir, rendre la nouvelle, budget par la règle d'ajustement |
| P6 Front et relecture | composants branchés, mentions « Simulé » retirées, `typeDe` retiré, budget validé lu dans l'instantané, captures ; relecture Opus (sécurité, droits, règles serveur, accessibilité, tests) | tests front des fichiers touchés, concordance avec les PNG |

Un seul travail serveur à la fois, étapes dans l'ordre ; branche poussée après chaque étape, sans PR (le coordinateur réunit).

## 8. Questions ouvertes pour le porteur

- **Q1 — Quand le dossier d'une porte est-il « finalisé » ?** **Tranchée (15 décembre)** : pièces attendues déposées, séance planifiée, au moins un scénario, architecture et sécurité traitées, Design Authority passée (§ 2.2).
- **Q2 — Rouvrir une porte : que devient le budget accordé ?** **Tranchée (15 décembre)** : l'ancienne décision reste en vigueur jusqu'au rendu de la nouvelle ; ensuite seulement l'écart de budget est appliqué et l'ancienne passe « remplacée » (§ 2.4).
- **Q3 — « Enregistrer le dossier » : que fait-il ?** **Tranchée (15 décembre)** : tout s'enregistre au fil de l'eau, donc pas de bouton « Enregistrer » ; un seul bouton « Proposer » (`soumettreDecision`, brouillon → soumise) avec la mention « Les modifications s'enregistrent au fil de l'eau » (§ 4.3).

**Toutes les questions sont tranchées : LLD close, prête pour le développement (P1 à P6). Maquette validée et figée à 4760de79.**
