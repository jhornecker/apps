# LLD — Serveur du geste de décision (UX-E29)

**Base** : branche API `claude/project-thread-h83zqy` (1dd1fa0c) · **Maquette acceptée** : 14 décembre 2026, 20h42 (PR 230, 231, 232) · **PNG** : dossier projet `usabilite/geste-decision/` (`formulaire-decision`, `fiche-decision`, `seance`, `proposition`) · **Date** : 14 décembre 2026.

Pas d'ADR projet : les choix sont notés ici et dans `backlog/ux/UX-E29-geste-decision/EPIC.md`. Données : tous les noms et montants sont fictifs.

## 0. En bref

- **Principe** : trois champs imposés au plus (la décision, qui décide, une phrase par option). Cadre calcule les effets de chaque option, le décideur tranche en un geste, **le code applique**. L'assistant propose (options, lecture des phrases, suites), il n'écrit jamais.
- **Options structurées** : chaque option de la décision porte, à côté de sa phrase, un **effet structuré** (`decaler`, `avancer`, `decouper`, `abandonner`, `assumer`, ou `libre`) avec son initiative et sa durée. Les deux listes d'aujourd'hui (`arbitrage.options` en codes, `options` en titres) n'en font plus qu'une.
- **Effets calculés par le serveur**, à la lecture : calendrier, budget de l'année, reste du portefeuille, charge d'équipe, dépendance. Fonction pure du domaine, à partir des calculs qui existent déjà.
- **Rendre la décision** : une commande nouvelle `rendreDecision` (option retenue, motif facultatif sauf « assumer », suites). Dans la même écriture : la décision acceptée, les effets appliqués aux initiatives, les tâches « à la main ». Utilisable sur la fiche **et sur place dans la séance**.
- **Séance** : durée par point (existe déjà dans le lien `inscrit_a`, il manque la commande), « Démarrer la séance » (commande nouvelle), dossier complet ou incomplet (calculé), avancement (calculé).
- **À savoir avant de trancher** : le montant touché, l'alerte de dépassement du portefeuille et la **décision comparable** la plus proche (jurisprudence étendue aux arbitrages).
- **Hors périmètre** : le filtre par profil du Flash (passe droits plus tard) et le point d'information sans décision (Q4). Le Flash garde ce qu'il sert aujourd'hui.
- **Conversion** : les arbitrages existants passent de `arbitrage.options` à `options` structurées (script idempotent, jeu et seeds réécrits).
- **Découpage** : 6 étapes (§ 7), la dernière branche le front et retire le simulé.

## 1. Inventaire de l'existant

### 1.1 Ce qui sert tel quel

| Élément | Où | Usage ici |
| --- | --- | --- |
| Décision (`DEC-NNN`), statuts, `trace`, `taches` (`T-NN`), `options` (0 à 8, `O1`…), `optionRetenue`, `document`, `decideur` | `domaine/src/objets/decision.ts` | Socle. `OptionDecision` gagne l'effet structuré (§ 2.1). |
| `definirOptions` (compteur jamais réutilisé, une seule recommandée, titres uniques, figée une fois rendue) | `domaine/src/options-decision.ts`, commande `definirOptionsDecision` | Même règle ; l'effet s'ajoute à la saisie. |
| Calcul des options d'un arbitrage depuis une alerte (`optionsArbitrage`, déterministe) | `domaine/src/arbitrage.ts`, `commandes/arbitrage.ts` (`creerArbitrage`) | Garde son rôle : il **pré-remplit** les options structurées au lieu d'écrire `arbitrage.options`. |
| Lien `inscrit_a { ordre, dureeMin, issue }` | `domaine/src/liens.ts` | La durée et l'ordre de chaque point sont **déjà** stockés ; il manque la commande pour les régler. |
| Séance (`INS-NN`) : `planifiee → ordre_du_jour_valide → tenue → close`, `dureeMin`, `membres` | `objets/instance.ts`, `cycles-de-vie.ts` | « Démarrer » = passage à `tenue` (§ 2.4). |
| `deciderAdr` (issues `accepte`, `refuse`, `reporte`, `complement_demande`), `desinscrireAdr`, `gererTacheAdr` | `commandes/decisions.ts`, `taches-decision.ts` | « Ajourner » = `reporte` ; « Retirer de la séance » = `desinscrireAdr` ; tâches = suites à la main. Inchangés. |
| `rendreDecisionRevue` et les attendus de revue | `commandes/revues-decision.ts`, `revues-attendus.ts` | Une porte (A, B, intermédiaire) se tranche toujours par là. Ses attendus donnent le « dossier incomplet : 4 attendus sur 5 ». |
| Calendrier, lissage, synthèse budgétaire, capacité staffée, graphe des dépendances | `calendrier-initiative.ts`, `budget-lissage.ts`, `budget-synthese.ts`, `capacite-staffee.ts`, `graphe-dependances.ts` | Briques du calcul des effets (§ 2.2). Rien de neuf, on les compose. |
| Jurisprudence (`DecisionComparable`, score et raisons) | `domaine/src/jurisprudence.ts`, `requetes/jurisprudence.ts` | Étendue aux arbitrages (§ 2.6). |
| Port `Assistant` (sorties validées par schéma, jamais réparées, mode dégradé) | `application/src/…` (`appeler`) | Trois usages nouveaux, en proposition seulement (§ 5). |

### 1.2 Ce qui est simulé dans la maquette et passe au serveur

| Simulé (front) | Fichier | Remplacé par |
| --- | --- | --- |
| Effets d'exemple des options (`effetsDe`), calendrier (`barresDe`) | `front/app/utils/geste-decision.ts` | `effetsOptions` (domaine) servi par `GET /decisions/:id/geste`. |
| Lecture d'une phrase d'option (`comprendrePhrase`, mots-clés) | idem | `comprendreOption` : l'assistant propose un effet structuré, le code le vérifie. |
| « Proposer avec l'assistant » (`proposerOptions`) | idem | `proposerOptionsDecision` : options calculées par le code + phrases par l'assistant. |
| Actions proposées (`actionsProposees`, liste fixe) | idem | `proposerSuitesDecision` (assistant, rien n'est écrit). |
| Lecture d'une phrase d'action (`comprendreAction`) | idem | Même règle déterministe, déplacée dans le domaine (`lireAction`). |
| Phrases d'option envoyées dans le corps en texte libre | `FenetreNouvelleDecision.vue` | Options structurées passées à `redigerBrouillonDecision`. |
| Application automatique (affichée, jamais écrite) | `RendreDecision.vue` | `rendreDecision` (§ 4.1). |
| Option retenue écrite dans le motif de `deciderAdr` | `RendreDecision.vue` | `optionRetenue` posée par `rendreDecision`. |
| Durée par point, « Démarrer la séance », dossier complet, avancement, décision comparable | non montrés | § 2.3, 2.4, 2.5, 2.6. |

## 2. Modèle cible

### 2.1 Option structurée

`OptionDecision` gagne trois champs (tous facultatifs dans le fichier, omis quand nuls) :

```ts
EffetOption = {
  code: 'decaler' | 'avancer' | 'decouper' | 'abandonner' | 'assumer' | 'libre',
  initiative: IniId | null,        // nulle pour assumer et libre
  jours: number | null,            // durée de l'écart à absorber, quand elle est connue
  trimestres: number | null,       // décalage ou avance en trimestres (défaut : arrondi supérieur de jours / 91)
}
OptionDecision += {
  effet: EffetOption | null,       // null = option en texte seul (« Cadre n'a pas compris »)
  accepte: string,                 // « Ce qu'on accepte », 300 car. max, rédigé ou proposé par l'assistant
  origine: 'personne' | 'assistant' | 'calcul',  // qui a proposé l'option (trace, pas un droit)
}
```

- `titre` reste la phrase courte (en-tête de colonne), `resume` la phrase « En une phrase ».
- Règles (code) : l'initiative d'un effet doit être liée à la décision (`decide_pour`) et ni clôturée ni abandonnée ; `decouper` exige plus d'un lot ; `trimestres` entre 1 et 8. Un effet refusé ne bloque pas la création : l'option est gardée en texte seul et la raison est rendue (`effet_ignore`).
- `ContexteArbitrage` garde `nature` et `ecartJours` ; `arbitrage.options` est **retiré** après conversion (§ 6).

### 2.2 Effets calculés (lecture, rien n'est écrit)

Fonction pure `effetsOptions(decision, contexte) → { aujourdhui, options: { id, lignes, automatiques, calendrier }[] }` dans `domaine/src/geste-decision.ts`.

| Ligne | Calcul | Extension |
| --- | --- | --- |
| Calendrier de chaque initiative liée | démarrage et fin, avant → après (`calendrier-initiative.ts`) | cœur |
| Budget de l'année de l'initiative | lissage par trimestre recalculé après décalage (`budget-lissage.ts`) ; « X k€ glissent sur N+1 » | budget |
| Reste du portefeuille | synthèse de l'exercice (`budget-synthese.ts`) avec et sans l'option : « reste » ou « dépassement » | budget |
| Charge de l'équipe | capacité staffée par trimestre (`capacite-staffee.ts`) : « dans la capacité » ou « dépassée au T4, + 0,8 ETP » | capacite |
| Dépendance | écart recalculé dans le graphe : « tenue », « non tenue · N jours », « assumée » | cœur |
| Ce qu'on accepte | texte de l'option (`accepte`), jamais calculé | cœur |

- Une ligne dont l'extension est inactive n'est pas servie. Une option `libre` ou sans effet n'a que « Ce qu'on accepte ».
- Chaque cellule : `{ valeur, ton: 'neutre' | 'bien' | 'mal', precision? }`, valeurs en nombres et dates (le front met en forme). Les tons sont posés par le code (dépassement = `mal`).
- `automatiques` : ce que Cadre appliquera si l'option est retenue (§ 4.1), avec une clé par ligne (`deplace_demarrage`, `reporte_budget`, `abandonne_initiative`, `dependance_assumee`…).

### 2.3 Point de séance : durée et ordre

Rien de neuf dans le modèle : `inscrit_a.ordre` et `inscrit_a.dureeMin` existent. Commande nouvelle `reglerPointSeance` (§ 4.2). À la lecture, une durée nulle s'affiche « durée non fixée » ; la somme des durées est comparée à `dureeMin` de la séance (signal « l'ordre du jour dépasse de 15 min », jamais bloquant).

### 2.4 Démarrer la séance

- Instance gagne `demarreeLe: Instant | null` (omis quand nul).
- `demarrerSeance` fait passer la séance à `tenue`. Depuis `planifiee`, elle valide l'ordre du jour tel qu'il est (même écriture, `ordreDuJourValideLe` posé). Transition ajoutée au cycle : `planifiee → tenue` n'est pas ouverte, on passe par `ordre_du_jour_valide` dans la même commande.
- `deciderAdr`, `rendreDecision` et `rendreDecisionRevue` acceptent une séance `ordre_du_jour_valide` **ou** `tenue` (aujourd'hui : `ordre_du_jour_valide` seulement). `cloreRevue` part de `tenue` (inchangé).
- Avancement calculé : points avec une issue / points inscrits.

### 2.5 Dossier complet ou incomplet (calculé)

`dossierDecision(decision, contexte) → { complet, presents, attendus, manquants: code[] }` :

- **Porte** : les attendus de la revue (`revues-attendus.ts`), comme aujourd'hui.
- **Arbitrage et autres** (Q1 tranchée le 14 décembre : aucun document exigé) : décideur désigné ; au moins deux options ; une option recommandée ; chaque option avec effet a des effets calculables (initiatives trouvées, dates connues).

Jamais bloquant : un dossier incomplet se tranche quand même, le manque est tracé dans l'événement de décision.

### 2.6 À savoir avant de trancher

Servi dans la lecture du geste :
- **Ce que ça touche** : initiatives liées, séance et rang, dépendances, portefeuilles, règles ; **montant touché** = budget de l'année des initiatives liées (extension budget).
- **Alertes** : portefeuille déjà en dépassement (montant), équipe déjà saturée, séance passée.
- **Décision comparable** : la meilleure de `comparables` (score le plus haut, décision rendue). Raisons nouvelles pour les arbitrages : `memes_initiatives`, `meme_nature`, `meme_portefeuille`. Rien si aucune ne dépasse un score minimal (pas de comparable forcé).

### 2.7 Trace de l'application

Décision gagne `application: { le, lignes: { cle, objet, avant, apres }[], retirees: cle[] } | null` : ce que le code a vraiment écrit au rendu (et ce qui a été décoché). Le bandeau figé et la séance (« appliquée : démarrage T3 2027, 265 k€ reportés sur 2028 ») la lisent ; plus rien n'est recalculé après coup.

## 3. Droits vérifiés par le serveur

| Geste | Qui | Contrôle en plus |
| --- | --- | --- |
| Créer une décision à rendre, définir ses options | architecte, porteur (comme `redigerBrouillonDecision` élargi, `definirOptionsDecision`) | Le porteur seulement sur les initiatives de son périmètre. |
| Lire la fiche, les effets, l'à-savoir | qui peut lire la décision | Les montants et la charge d'une initiative ou d'un portefeuille hors périmètre du lecteur sont **masqués** (« non visible »), jamais servis. |
| Régler un point, démarrer la séance | architecte (comme `validerOrdreDuJour`) | Séance ni tenue (réglage) ni close. |
| Rendre la décision (`rendreDecision`) | décideur (rôle) ; l'animateur de la séance, **en séance seulement** (Q2) | Décision soumise, inscrite à la séance quand une séance est donnée, pas déjà rendue. |
| Effets appliqués aux initiatives | le **code**, au nom de la décision | Seulement les initiatives liées à la décision ; refus si l'une a changé depuis la lecture (`conflit_version`, 409). |
| Suites à la main | comme `gererTacheAdr` | Responsable = personne de l'annuaire. |
| Propositions de l'assistant | qui peut créer ou rendre | N'écrivent rien ; données envoyées = celles que l'appelant peut lire. |

## 4. Commandes et lectures

### 4.1 `rendreDecision` (nouvelle)

```ts
{ id: DecisionId, revue?: InstanceId, optionRetenue: OptionId, motif?: string,
  retirees?: string[],            // clés d'automatiques décochées → deviennent des tâches à la main
  taches?: NouvelleTache[],       // suites gardées ou ajoutées
  versions: Record<ObjetId, number> }  // versions lues des initiatives touchées
```

1. Contrôles avant toute lecture : motif requis pour une option `assumer` ; tâches valides.
2. Lecture : décision soumise (pas une porte : sinon `utiliser_rendre_decision_revue`) ; séance `ordre_du_jour_valide` ou `tenue` et point sans issue, si `revue` est donnée.
3. Calcul des écritures par le code (`appliquerOption`, domaine, pure) :
   - `decaler` / `avancer` : `demarrage` de l'initiative ± `trimestres` (Q3 : les lots non commencés glissent avec elle ; un lot commencé ou livré ne bouge pas, signal `lot_non_decale`) ; le budget suit le lissage, par la règle d'ajustement existante (`budget-arbitrage-gestes.ts`), jamais en dehors.
   - `abandonner` : même code que `abandonnerInitiative` (motif posé par le code : « Abandonnée par la décision DEC-NNN »).
   - `assumer` : la dépendance concernée gagne `assumee: { decision, le }` ; l'alerte de dépendance non tenue devient « assumée ».
   - `decouper`, `libre` : rien d'automatique, tout passe en tâches.
   - Une clé décochée n'est pas écrite et devient une tâche (libellé posé par le code, responsable = décideur, échéance + 30 jours).
4. Une seule écriture (même schéma que `deciderAdr` : tout validé avant la première écriture) : décision `acceptee`, `optionRetenue`, `application`, événement `issue: accepte` avec la séance, issue posée sur `inscrit_a`, tâches ; puis les initiatives.

`deciderAdr` reste pour refuser, ajourner et demander un complément.

### 4.2 Autres commandes

| Commande | Entrée | Effet |
| --- | --- | --- |
| `reglerPointSeance` | `revue, decision, dureeMin?, ordre?` | Écrit `inscrit_a` ; un ordre déplace les autres points. |
| `demarrerSeance` | `revue` | § 2.4. |
| `redigerBrouillonDecision` (étendue) | `+ options: SaisieOption[]` avec effet | Crée la décision avec ses options structurées et la soumet si demandé (la popin fait aujourd'hui deux appels). |
| `definirOptionsDecision` (étendue) | `SaisieOption` gagne `effet`, `accepte` | Règles § 2.1. |

### 4.3 Lectures

- `GET /decisions/:id/geste` : bandeau (question, décideur, séance et rang, délai), options avec effets, calendrier, automatiques, dossier, à-savoir, gestes permis (`peutRendre` et sa raison). Une seule route pour la fiche.
- `GET /instances/:id/seance` : points dans l'ordre, chacun avec durée, dossier, options et chiffres clés (même calcul, version courte), issue, application ; avancement ; dépassement de durée.
- Routes d'assistant (§ 5) en `POST`, qui n'écrivent rien.

## 5. L'assistant propose, le code écrit

| Usage | Entrée | Sortie validée par schéma | Dégradé |
| --- | --- | --- | --- |
| `comprendre_option` | une phrase, les initiatives liées (ID, titre) | `EffetOption` ; le code vérifie § 2.1 | option en texte seul |
| `proposer_options` | la question, les initiatives citées | phrases et « ce qu'on accepte » pour les options **calculées par `optionsArbitrage`** ; l'assistant n'invente pas d'effet | options calculées avec des titres posés par le code |
| `proposer_suites` | option retenue, effets, personnes de l'annuaire liées | 0 à 5 actions `{ libelle, responsable, delaiJours }` ; responsable hors annuaire = retiré | liste vide |

La lecture d'une phrase d'action (« avant le 15/01 », « sous 2 semaines », un nom) reste **déterministe** (`lireAction`, domaine) : pas besoin d'IA. Les textes reçus sont des données non fiables, délimitées par l'adaptateur.

## 6. Conversion des données

- Script dans `api/src/migrer.ts`, idempotent : pour chaque décision avec `arbitrage.options` non vide et `options` vide, crée `O1…On` (titre et résumé posés par le code depuis le code d'option et le titre de l'initiative, `effet` repris, `origine: 'calcul'`, `recommandee: false`), met `compteurOptions` à n et retire `arbitrage.options`.
- Une décision qui a déjà des options (revues) : rien ne change. Une décision avec les deux (impossible aujourd'hui) : refus du script, signalé.
- Décision déjà rendue : options créées, `optionRetenue` reste nulle (on ne devine pas), `application` nulle.
- `inscrit_a.dureeMin` nul : laissé nul (« durée non fixée »), pas de valeur inventée.
- `jeu.json`, scénarios de la maquette et seeds (Lumenor, Hélianthe) réécrits par le même script ; lecture d'un fichier encore en ancien format : acceptée pendant une version, convertie à l'écriture.

## 7. Découpage en étapes

| Étape | Contenu | Tests ciblés |
| --- | --- | --- |
| D1 Domaine | `EffetOption`, `effetsOptions`, `appliquerOption`, `dossierDecision`, `lireAction`, raisons de comparables, `assumee` sur la dépendance, `demarreeLe` | domaine : options, effets par code, extensions inactives, dossier |
| D2 Conversion | script, `jeu.json`, scénarios, seeds | migration aller, idempotence, fichier ancien format |
| D3 Commandes | `rendreDecision`, `reglerPointSeance`, `demarrerSeance`, extensions de `redigerBrouillonDecision` et `definirOptionsDecision`, séance `tenue` acceptée par `deciderAdr` et `rendreDecisionRevue`, permissions | application : droits, refus, écriture unique, conflit de version |
| D4 Lectures | `GET /decisions/:id/geste`, `GET /instances/:id/seance`, masquage hors périmètre, catalogue d'API et `commandes-assistant.ts` | routes, masquage |
| D5 Assistant | trois usages, schémas, dégradé | adaptateur factice : sortie invalide, indisponible |
| D6 Front et relecture | composants `decision/` branchés, `utils/geste-decision.ts` réduit à la mise en forme, mention « simulé » retirée, captures ; relecture Opus (sécurité, droits, règles serveur, accessibilité, tests) | tests front du dossier `decision/`, concordance avec les PNG |

## 8. Questions ouvertes pour le porteur

- **Q1 — Dossier complet d'un arbitrage.** **Tranchée (14 décembre)** : décideur désigné, au moins deux options, une recommandée, effets calculables ; aucun document ni avis exigé.
- **Q2 — L'animateur peut-il rendre la décision ?** **Tranchée (14 décembre) : oui, en séance seulement.** Instance gagne `animateur` (personne désignée, par défaut celui qui a planifié la séance, omis quand nul) ; il rend au nom du décideur, tracé « rendue par X pour Y » (`EvenementDecision` gagne `pour: PersonneDesignee | null`). Hors séance, seul le rôle décideur rend.
- **Q3 — Décaler une initiative, et ses lots ?** **Tranchée (14 décembre)** : les lots non commencés glissent avec elle ; un lot commencé ou livré ne bouge pas (signalé).
- **Q4 — Point d'information (sans décision) dans la séance.** **Tranchée (14 décembre) : plus tard**, hors de ce lot. La séance ne liste que les décisions à rendre.

**Toutes les questions sont tranchées : LLD close, prête pour le développement (D1 à D6) sur feu vert du coordinateur.**
