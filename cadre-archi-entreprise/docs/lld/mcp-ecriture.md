# LLD — Écriture par le serveur MCP et assouplissement du chat

**Base** : `develop-cadre` · **PR** : vers `epic/UX-E05-refonte-adherences` · **Date** : 10 décembre 2026 · **Statut : LLD close (11 décembre 2026), les trois questions sont tranchées (§ 11). Développement après le feu vert du coordinateur.**

Données : tous les exemples sont fictifs (systèmes « CMDB », « carto », « GTA » génériques). Aucun nom de client.

## 0. En bref

- Le serveur MCP, aujourd'hui en **lecture seule** (L3-E01-F04), peut **créer et modifier** des applications et des initiatives, mettre à jour les **équipes** (effectifs, coûts, période), la **charge** des lots, enregistrer le **consommé réel** d'une équipe par trimestre, et **créer** des enjeux et des gaps. Il ne supprime jamais rien.
- Les outils d'écriture **ne touchent jamais la base** : ils appellent le même moteur de saisie que le chat (UX-E13), donc les mêmes commandes, les mêmes droits, les mêmes schémas, les mêmes règles et la même trace.
- Toute écriture se fait **par lot** : `preparer_lot` (simulation, n'écrit rien) → **validation par un humain** → `appliquer_lot` → bilan ; un lot appliqué s'**annule en un geste** pendant 30 jours.
- La **validation** se fait dans le client qui a lancé la demande (décision Q1) : formulaire « Appliquer / Refuser » ouvert par Claude ou Copilot (élicitation MCP), ou carte du chat de Cadre. Seuls les clients enregistrés comptent ; un agent scripté ou un client sans formulaire fait valider son lot dans Cadre.
- **Correspondances par client** : l'agent propose « code de la source → valeur Cadre » ; elles sont validées avec le lot, rangées dans `parametrage/correspondances/<systeme>.yaml` et réutilisées sans question au lot suivant.
- **Identifiants externes** : une application, une initiative ou une équipe peut porter l'identifiant qu'elle a dans la source (`references: { cmdb: "A-123" }`) : rejouer un import met à jour au lieu de dupliquer.
- **Chat** : la règle « le code écrit, jamais le modèle » est gardée pour l'**écriture** (une commande écrit, un humain confirme) mais **levée pour la lecture et la transformation** : le modèle peut lire les cellules d'un tableau déposé (borné) et décrire une transformation (recette) que le code exécute. Les plafonds qui coupent les tours sont relevés. Le chat utilise le même moteur de lot pour les gros volumes.
- **Hébergement** : dès que l'écriture est activée, le point `/mcp` est servi **par le processus de l'API** (un seul écrivain, mêmes verrous, index à jour). Le conteneur MCP séparé reste possible en lecture seule.

## 1. Inventaire de l'existant

### 1.1 Serveur MCP (`packages/mcp`, L3-E01-F04)

| Élément | Où | État |
| --- | --- | --- |
| Protocole | `src/protocole.ts` | JSON-RPC écrit à la main : `initialize` (2025-06-18, 2025-03-26, 2024-11-05), `ping`, `tools/list`, `tools/call`. Réponse JSON, pas de flux. |
| Outils | `src/outils.ts`, `src/perimetre.ts` | 8 outils du registre du chat (`chat/registre.ts`), marqués `mcp: true`, bornés à `PERIMETRE_V1` : périmètres `initiatives` et `decisions`, types `initiative` et `decision`. Annotation `readOnlyHint: true` partout. |
| Dépôt | `src/depot-lecture-seule.ts` | `DepotLectureSeule` : toute écriture lève une exception. Volume monté en lecture seule. |
| Authentification | `src/serveur.ts`, `adaptateur-identite` | Jeton OIDC, **audience `CADRE_MCP_AUDIENCE` distincte** de l'API (démarrage refusé si égale). Rôle tiré des groupes de l'IdP. Scopes annoncés mais sans effet sur les droits. |
| Identité | `src/composition.ts` | Chaque `tools/call` compose les use cases avec l'identité du porteur du jeton : le contrôle d'accès est celui des use cases. |
| Limites | `src/limites.ts`, configuration | Corps 64 Ko, lot JSON-RPC 10, résultat 12 000 caractères, débit 60 requêtes / 60 s par porteur, `Origin` contrôlée. |
| Données non fiables | `resultatDelimite` | Résultats rendus entre balises `<donnee>` ; chaque description d'outil le rappelle. |
| Fraîcheur | `src/main.ts` | Processus séparé, index propre reconstruit toutes les 60 s. |
| Exclusions voulues | LLD F04 § « À valider » 3 | `proposer_creation` exclu faute de confirmation côté client ; écriture « sous confirmation » renvoyée à plus tard. |
| Doc | `docs/mcp.md` | Parle encore d'« ADR » : à renommer « décision » (étape M7). |

### 1.2 Saisie par le chat (UX-E13, `application/src/chat`)

Le chat sait déjà presque tout ce que le MCP doit faire, mais **dans une conversation** :

| Capacité | Outil | Ce que fait le code |
| --- | --- | --- |
| Modifier un objet | `proposer_modification` | Normalise les valeurs dites (codes, euros, trimestres), vérifie les droits par les prédicats des commandes, calcule « avant → après » et les alertes. |
| Créer (10 objets au plus) | `proposer_creation` | Schéma par type, statut posé par le code (`STATUT_POSE`), ordre de création, références entre objets du lot. |
| Masse par segment (2 000 lignes) | `proposer_masse` | Résout le segment, calcule chaque ligne, vérifie les droits ligne par ligne. Application par paquets de 100, réentrante, reprenable, arrêtable. |
| Masse depuis un tableau | `preparer_masse_source` | Le modèle ne voit que les en-têtes et des profils de colonnes, jamais une cellule ; 5 décisions au plus dans le chat, au-delà un fichier d'arbitrage. |
| Remplir depuis un texte | `remplir_depuis_source` | Chaque valeur doit citer un extrait retrouvé littéralement. |
| Lire un tableau | `lire_tableau` | Écrit le 18 décembre 2026 : grille libre (adresses A1), synthèse calculée par le code, données personnelles masquées, 2 000 cellules par appel, 10 lectures par conversation (`chat/tableau/lire-grille.ts`). |
| Correspondance de valeurs | `correspondance.ts` | Valeur inconnue → question ; choix retenu **dans la conversation** seulement. |
| Trace | `modification/trace.ts` | `tracerSaisie` pose `canal: assistant`, `saisie: CNV-….PRO-n` et le nom de la source sur la note de chaque écriture. |
| Validation | `acquiescement.ts` | Le « oui » est un bouton ou un mot reconnu par le code ; le jeton de la proposition n'est jamais rendu au modèle ; 30 minutes de validité. |

Plafonds du chat (`chat/limites.ts`) qui expliquent probablement les arrêts dont parle le porteur (hypothèse, non vérifiée sur un cas réel) : 6 tours de modèle et 8 appels d'outils par message, 10 objets par création, 3 champs par masse, 5 décisions par tableau, `lire_tableau` non écrit, et l'interdiction de voir les cellules, qui oblige le modèle à travailler à l'aveugle sur un Excel.

### 1.3 Ce qui manque pour le cas d'usage

| Besoin | Existant | Manque |
| --- | --- | --- |
| Créer en nombre (32 applications) | Création limitée à 10 objets, dans une conversation | Création en lot hors conversation |
| Rejouer un import sans doublon | Rapprochement par titre seulement | **Identifiant externe** sur l'objet |
| Correspondance par client | Retenue dans la conversation, perdue après | **Correspondances enregistrées** par système source |
| Consommé réel (GTA) | « Le passé est le plan » (UX-E04-F13 V13-2) : aucun réalisé | **Relevé de consommé** par équipe et trimestre |
| Charges d'équipe | `creerEquipe` / `modifierEquipe` (effectifs, coûts, période) ; `chargeJh` des lots | Exposition au moteur de saisie (les équipes ne sont pas un `TypeSaisie`) |
| Annuler | Restauration de clichés retirée (RV33) ; historique de chaque objet dans `_historique/` | **Annulation d'un lot** |
| Écrire depuis le MCP | Processus séparé, dépôt en lecture seule, verrous propres à un processus (`commandes/verrou.ts`) | Un écrivain unique |

## 2. Principes

1. **Une écriture = une commande métier**, appelée avec l'identité du porteur du jeton. Aucun accès direct aux fichiers, aucun « mode administrateur », aucun compte de service.
2. **Le modèle propose, le code vérifie et écrit, un humain valide.** Ce qui change par rapport à avant : le modèle peut voir et transformer les données (lecture), et une validation peut porter sur 2 000 lignes d'un coup.
3. **Rien n'est deviné** : une valeur inconnue, un objet ambigu, un droit manquant deviennent un refus de ligne avec un code, visible dans la simulation, jamais une écriture approximative.
4. **Tout lot est rejouable et annulable** : identifiants externes, empreintes, trace par lot.
5. **Un seul moteur** pour le chat et le MCP (§ 4) : un outil MCP et un outil du chat qui font la même chose appellent la même fonction.

## 3. Outils MCP cibles

### 3.1 Lecture (étendue)

Le périmètre passe de `PERIMETRE_V1` à `PERIMETRE_V2` : types `initiative`, `decision`, `application`, `enjeu`, `gap`, `capacite`, plus les équipes et portefeuilles du paramétrage. Mêmes outils qu'aujourd'hui, plus :

| Outil | Rôle | Note |
| --- | --- | --- |
| `decrire_type` | Champs saisissables d'un type, valeurs permises, ambiguïtés connues | Celui du chat (`decrireModele`), filtré par les droits du porteur. L'agent ne voit jamais un fichier, une clé YAML ou l'index. |
| `lister_equipes` | Équipes visibles : code, libellé, portefeuille, effectifs, période | Nouveau use case de lecture (le paramétrage existe). |
| `lire_correspondances` | Correspondances validées d'un système source | Lecture seule ; tout rôle sauf lecteur. |
| `chercher_par_reference` | Objet portant `references.<systeme> = <id>` | Pour que l'agent sache s'il crée ou met à jour. |
| `etat_lot` | Statut, comptes et bilan d'un lot de l'utilisateur | Jamais le lot d'un autre (même un architecte passe par Cadre). |

`lire_schema` reste exclu ; `flash`, `matrice_gaps`, `carte_capacites`, `matrice_time` deviennent exposables (agrégés, déjà filtrés par le use case).

### 3.2 Écriture

Trois outils seulement. Aucun outil « créer une application » isolé : tout passe par un lot, même d'une ligne.

| Outil | Entrée | Effet | Annotations MCP |
| --- | --- | --- | --- |
| `preparer_lot` | `source` (`systeme`, `libelle`), `operations[]` (≤ 200 par appel), `lot` facultatif (ajouter à un lot ouvert), `fermer` (booléen) | Simule ; range le lot `LOT-n` ; **n'écrit rien dans le référentiel** | `readOnlyHint: false`, `destructiveHint: false`, `idempotentHint: false` |
| `appliquer_lot` | `lot` | Si le lot n'est pas validé : demande la validation (§ 5). Validé : applique et rend le bilan | `destructiveHint: true` |
| `annuler_lot` | `lot`, `lignes` facultatif | Simule l'annulation, demande la validation, puis annule | `destructiveHint: true` |

Une **opération** est l'une de :

| `op` | Types | Commande appelée | Droit (matrice `permissions.ts`) |
| --- | --- | --- | --- |
| `creer` | `application` | `creerApplication` | architecte |
| `creer` | `initiative` (avec ses lots) | `creerInitiative`, puis `ajouterLot` | architecte, porteur |
| `creer` | `enjeu` (opérationnel ou stratégique, plafond de `enjeux.yaml`) | `creerEnjeu` | architecte |
| `creer` | `gap` | `creerGap` | architecte |
| `modifier` | `application`, `initiative`, `lot` | les commandes du catalogue de saisie (`planifierSaisie`) | celui de chaque champ ; porteur sur ses initiatives seulement |
| `equipe` | équipe du paramétrage (créer ou modifier : libellé, portefeuille, internes, externes, coûts annuels, début, fin) | `creerEquipe`, `modifierEquipe` | architecte |
| `consomme` | équipe × trimestre (§ 6.3) | `enregistrerConsomme` (nouvelle) | architecte, décideur |
| `correspondance` | système × liste (§ 6.2) | `enregistrerCorrespondance` (nouvelle) | architecte |
| `lier` | liens gérables (`touche`, `vise`, `sert`) entre objets existants ou du lot | `gererLien` | celui de `gererLien` |

Désigner un objet existant : `id` Cadre, **ou** `reference` (`{ systeme, id }`), **ou** une `cle` d'opération du même lot (`"cle": "app-12"` puis `"cible": "@app-12"`). Le titre seul ne désigne jamais un objet à modifier (trop fragile) ; il sert seulement à signaler un doublon probable à la création.

Hors périmètre, refusé par construction : supprimer, changer un statut final (abandon, clôture), toucher aux droits, au paramétrage autre que les équipes et les correspondances, aux budgets arbitrés (enveloppes, arbitrage, clôture), aux décisions et aux instances de gouvernance. Les enjeux et gaps existants se **modifient dans l'application** (décision du porteur : ils y restent gérés).

### 3.3 Ce que rend `preparer_lot`

Toujours **des comptes, des codes et des identifiants**, jamais le texte des fiches :

```json
{ "lot": "LOT-14", "statut": "simule", "expireLe": "…",
  "comptes": { "operations": 36, "creees": 32, "modifiees": 4, "inchangees": 0, "refusees": 2 },
  "refus": [ { "cle": "app-31", "code": "valeur_inconnue", "champ": "hebergement", "valeur": "OnPrem2" },
             { "cle": "app-33", "code": "non_autorise", "champ": "criticite" } ],
  "correspondances_a_valider": 3,
  "alertes": [ "doublon_probable:2" ],
  "suite": "Corrige les refus avec preparer_lot { lot: \"LOT-14\" } ou appelle appliquer_lot : l'utilisateur validera." }
```

L'agent peut corriger et rappeler `preparer_lot` sur le même lot autant de fois que nécessaire (la simulation est recalculée). Un lot est **figé** à la validation : ce que l'humain voit est exactement ce qui sera écrit.

## 4. Le moteur de lot (partagé chat / MCP)

Nouveau module `application/src/saisie-lot/`, qui **réutilise** sans les dupliquer : `normaliser.ts`, `construireModification` (mode tolérant), `verifierProposition` et `ordreExecution` (création), `planifierSaisie` et `executerEtapes`, `executerMasse` (paquets de 100, réentrance par empreinte, reprise, arrêt), `tracerSaisie`.

| Étape | Fonction | Règle |
| --- | --- | --- |
| Simuler | `simulerLot(deps, identite, operations)` | Par opération : schéma, correspondances (validées puis proposées dans le lot), résolution de la cible, droits par champ, empreinte de l'objet lu, lignes « avant → après », alertes de l'écran (titre déjà pris parmi les objets visibles, plafond P1, plafond d'enjeux stratégiques). Un objet invisible pour l'utilisateur est « introuvable », jamais « refusé ». |
| Valider | `validerLot(deps, identite, lot, jeton)` | Même `sub` que l'auteur ; lot `simule` et non expiré ; jeton à usage unique ; fige le lot. |
| Appliquer | `appliquerLot(deps, identite, lot)` | Dans l'ordre : correspondances, équipes, créations (ordre de `ordreExecution`), modifications, liens, consommés. Chaque écriture passe sous `enEcriture` par la commande, avec `canal: mcp` (ou `assistant`), `saisie: LOT-n`, `source: { genre: 'mcp', nom: <systeme> }`. Une ligne dont l'objet a changé depuis la simulation est en **conflit** et n'est pas écrite ; une ligne qui porte déjà ses valeurs cibles est **inchangée**. Une ligne en échec n'arrête pas les autres. |
| Annuler | `annulerLot(deps, identite, lot, lignes?)` | § 5.3. |

Le chat garde ses outils (`proposer_modification`, `proposer_masse`…) ; leur exécution est rebranchée sur ce moteur à l'étape M6, et `proposer_creation` perd sa limite de 10 objets (il devient un lot).

## 5. Cycle d'un lot : simulation, validation, application, annulation

```
preparer_lot ──► simule ──(agent corrige)──► simule
                   │ appliquer_lot
                   ▼
           en_attente_validation ──(refus humain / 2 h)──► refuse / expire
                   │ validation humaine (formulaire MCP ou page Cadre)
                   ▼
                valide ──► en_cours ──► applique | applique_partiel | interrompu (reprise)
                                              │ annuler_lot + validation (30 jours)
                                              ▼
                                       annule | annule_partiel
```

### 5.1 La validation (Q1)

Le protocole MCP a désormais un moyen standard de demander quelque chose à l'humain : l'**élicitation** (spécification 2025-06-18, mode URL depuis 2025-11-25, requêtes en plusieurs allers-retours sans flux depuis 2026-07-28). Le client (Claude, Copilot) affiche lui-même la demande à l'utilisateur ; l'agent ne peut pas y répondre à sa place dans un client conforme.

**Décision du porteur (Q1, 10 décembre 2026)** : la validation se fait **dans le client qui a lancé la demande** : Claude, Copilot, ou l'assistant de Cadre. Pas de seuil de volume.

- **Client MCP qui déclare l'élicitation** (Claude, Copilot) : `appliquer_lot` rend une demande d'élicitation en mode formulaire « Appliquer le lot LOT-14 : 32 applications créées, 4 modifiées, 2 lignes refusées ? » avec un seul champ `decision` (`appliquer` / `refuser`) ; le message résume les comptes et les refus. La réponse `accept` + `appliquer` valide le lot. La demande porte un état signé (`requestState`) lié au `sub`, au lot et à l'empreinte du lot.
- **Assistant de Cadre** : la carte du lot dans le chat, avec son bouton « Oui » (le geste existant de UX-E13), est la validation.
- **Client qui ne déclare pas l'élicitation** : le lot reste `en_attente_validation` ; le résultat de l'outil donne le lien de la page du lot dans Cadre, où son auteur le valide (session Cadre du même `sub`).

**Agent scripté sans humain** (le risque relevé) : un programme peut se présenter comme client MCP, déclarer l'élicitation et répondre « appliquer » tout seul. Le protocole ne permet pas au serveur de savoir si un humain a cliqué. Parade retenue :

1. **Clients de confiance** : seule l'élicitation d'un client enregistré compte comme validation. Le client est reconnu par l'identifiant OAuth du jeton (`azp` ou `client_id`, émis par l'IdP, non falsifiable par l'agent), jamais par le `clientInfo` déclaré à l'`initialize`. L'exploitant liste ces clients (`CADRE_MCP_CLIENTS_VALIDATION`, par exemple les applications Claude et Copilot déclarées chez l'IdP). Un client absent de la liste peut préparer et lire, mais son lot se valide dans Cadre.
2. **Agent de nuit** (import programmé d'une CMDB ou d'une GTA) : il a son propre client OAuth, hors de la liste. Il prépare le lot, qui attend ; l'auteur le valide le matin dans Cadre (liste « Lots à valider »). Pas d'application automatique en V1.
3. **Trace** : chaque lot garde le moyen de validation (`elicitation` avec l'identifiant du client, `carte_chat` ou `page_cadre`), visible sur la page du lot et dans l'historique.

Ce qui n'est **pas** une validation : un appel d'outil, un argument `confirme: true`, un texte de l'agent, une réponse d'élicitation d'un client qui n'a pas déclaré la capacité.

### 5.2 Application

Côté MCP, `appliquer_lot` sur un lot validé lance l'application et rend tout de suite `en_cours` si le lot dépasse 100 lignes (l'agent suit avec `etat_lot`), sinon le bilan. Le bilan : appliquées, inchangées, conflits, échecs, avec la `cle` et le code de chaque ligne non appliquée.

### 5.3 Annulation

- Ouverte 30 jours à l'auteur du lot et à un architecte, depuis l'agent (`annuler_lot`) ou depuis la page du lot.
- Pour chaque ligne appliquée, **dans l'ordre inverse** : une modification est annulée en réécrivant les valeurs « avant » des seuls champs touchés, **si** l'objet porte encore l'empreinte laissée par le lot ; une création est annulée en mettant l'objet à la corbeille (`_corbeille/`), **si** personne ne l'a modifié ni lié depuis ; un consommé ou une équipe reprend sa valeur d'avant ; une correspondance est retirée.
- Une ligne modifiée depuis par quelqu'un d'autre est **laissée telle quelle** et listée en conflit : on n'écrase jamais le travail d'un humain.
- L'annulation est elle-même un lot (`LOT-15`, `annule: LOT-14`) : simulée, validée, tracée, et elle n'est pas annulable.
- Ce n'est pas la restauration de clichés retirée par RV33 : on ne revient pas à un état global, on défait des écritures précises.

## 6. Modèle de données

### 6.1 Le lot

Fichier JSON par lot, **hors référentiel** (comme les conversations) : `CADRE_LOTS/<LOT-n>.json`, écrit par l'API seule, exclu de l'export du référentiel, rétention 90 jours après application ou expiration (paramétrable). Contenu : auteur (`sub`, rôle), canal (`mcp` ou `chat`), client MCP déclaré, source (`systeme`, `libelle`), dates, statut, opérations, lignes simulées (cible, empreinte, avant, après, issue), validation (qui, quand, par quel moyen), bilan, lot d'annulation. Jamais de jeton.

### 6.2 Correspondances par client

`parametrage/correspondances/<systeme>.yaml` (dans le référentiel, donc exporté et historisé) :

```yaml
systeme: cmdb
listes:
  hebergement:            # liste Cadre visée
    - source: "DC-PARIS"
      cadre: on_premise
      validePar: … ; valideLe: …
  portefeuille:
    - source: "BU Retail"
      cadre: COMMERCE
```

L'agent (ou le chat) propose une correspondance comme une opération du lot ; elle n'est utilisée qu'une fois validée avec le lot. Une valeur source sans correspondance validée ni proposée est un refus de ligne `valeur_inconnue`. Les listes concernées : celles du catalogue de saisie (énumérations et listes paramétrables), plus `equipe` et `initiative` pour les codes d'une GTA.

### 6.3 Consommé réel (Q2, tranchée le 11 décembre 2026 : équipe × trimestre)

Nouveau champ de l'exercice budgétaire (`EXE-AAAA.md`), omis tant qu'il est vide, aucune migration :

```yaml
consomme_reel:
  - equipe: DATA        # équipe du paramétrage
    trimestre: 2026-T3
    jours: 412.5        # jours·homme consommés
    euros: 238000       # facultatif ; sinon calculé par le coût annuel de l'équipe
    source: gta
    releveLe: 2026-10-05
```

- Une ligne par équipe et par trimestre : un nouveau relevé **remplace** l'ancien (rejouer un import ne double pas).
- Le portefeuille est la somme de ses équipes ; une équipe transverse reste à part.
- Commande `enregistrerConsomme` (architecte, décideur) ; exercice clos : refus.
- **Affichage hors de cette LLD** : Budget et Exercice montreront « réel / plan » plus tard, après une maquette. Cette LLD ne fait que permettre de l'écrire et de le lire.

### 6.4 Identifiants externes

Champ `references` sur `application`, `initiative` et équipe : `{ <systeme>: <identifiant> }`, au plus 5 systèmes, identifiant ≤ 120 caractères, unique par système et par type (contrôlé par la commande). Omis du fichier tant qu'il est vide : aucune migration. Visible en lecture sur la fiche (petite ligne « Références »), modifiable par l'architecte.

### 6.5 Trace

- Note d'écriture de chaque version : `canal: mcp` (nouvelle valeur, à côté de `assistant`), `saisie: LOT-n`, `source: { genre: mcp, nom: <systeme> }`. L'historique de chaque objet dit donc « modifié par Jean, via MCP, lot LOT-14, source CMDB ».
- Journal d'exploitation, **sans contenu** : `mcp_lot { lot, etape, comptes, dureeMs }` à chaque étape, `mcp_validation { lot, moyen }`, refus comme aujourd'hui.

## 7. Limites de volume

| Limite | Valeur | Raison |
| --- | --- | --- |
| Opérations par appel de `preparer_lot` | 200 | Tient dans un corps de 512 Ko |
| Opérations par lot | 2 000 | Celle de la masse du chat |
| Corps d'une requête `/mcp` | 512 Ko pour `preparer_lot`, 64 Ko sinon | |
| Lots ouverts (non appliqués) par utilisateur | 3 | |
| Lots appliqués par utilisateur et par heure | 10 | |
| Validité d'un lot simulé | 2 heures | Au-delà, re-simuler |
| Annulation | 30 jours | |
| Champs texte venant d'une source | 4 000 caractères (corps), 200 (titre) | Bornes des schémas actuels |
| Application | paquets de 100, reprise après interruption | Celle de `executerMasse` |

## 8. Sécurité

- **Jeton et audience** : inchangés (audience MCP distincte). En plus, les outils d'écriture exigent le **scope `cadre.ecriture`** dans le jeton : un jeton émis pour un agent de lecture ne peut rien écrire, même porté par un architecte. Le rôle reste l'autorité pour les droits fins.
- **Identité** : toujours celle du porteur du jeton ; le lot est lié à son `sub` ; seul lui (ou un architecte pour l'annulation) agit dessus.
- **Injection depuis les données lues** : un agent qui lit une CMDB ou un référentiel tiers peut recevoir des instructions cachées dans les données. Parades : rien ne s'écrit sans validation humaine sur l'écran qui montre la vraie différence ; aucune suppression, aucun droit, aucun paramétrage hors équipes et correspondances ; les liens ne visent que des objets existants et visibles ou des clés du lot ; les champs texte sont bornés ; les résultats de Cadre restent rendus comme données délimitées. La page de validation affiche les textes **comme du texte**, jamais interprétés.
- **Fuite** : la simulation ne rend jamais un objet invisible pour l'utilisateur (« introuvable », pas « refusé ») ; un lot ne se lit que par son auteur.
- **Validation non falsifiable** : élicitation comptée seulement pour un client de confiance (identifiant OAuth du jeton) ; état d'élicitation signé (HMAC, clé serveur, `sub` + lot + empreinte du lot + expiration), à usage unique ; page Cadre sous session du même `sub`, protégée contre la falsification de requête (jeton anti-CSRF) ; un lot modifié après la demande invalide la demande.
- **Débit** : limites du § 7 en plus du débit actuel.
- **Un seul écrivain** : écriture servie par le processus de l'API (§ 9), jamais par un second processus avec ses propres verrous.

## 9. Hébergement

Aujourd'hui le MCP est un processus séparé, en lecture seule, avec son propre index rafraîchi toutes les 60 s ; les verrous d'écriture (`avecVerrou`, `enEcriture`) ne valent que dans un processus. Deux écrivains sur les mêmes fichiers casseraient la règle « les commandes concurrentes du même objet s'enchaînent ».

Choix : quand `CADRE_MCP_ECRITURE=actif`, le point `/mcp` (et `/.well-known/oauth-protected-resource`) est monté **dans le serveur de l'API** comme un module Fastify séparé, avec son propre vérificateur de jeton (audience MCP), ses limites et son `Origin`. Il partage le dépôt, l'index et les verrous de l'API. Le conteneur `mcp` actuel reste disponible en **lecture seule** pour qui ne veut pas d'écriture. `packages/mcp` reste un adaptateur entrant ; seule la composition change. La page de validation et la liste des lots sont des écrans du front Vue, servis par des routes `/api/lots` (fichier de routes séparé, `routes-lots.ts`, pour ne pas toucher `routes.ts`).

## 10. Impact sur le chat

1. **`lire_tableau` est écrit** (il est aujourd'hui un bouchon) : le modèle peut lire les cellules d'une plage (2 000 cellules par appel, 10 lectures par conversation), comme données délimitées. Les colonnes sensibles (courriel, téléphone, IBAN, numéro de personne) restent masquées.
2. **Nouvel outil `transformer_tableau`** (Q3, tranchée : recette fermée) : le modèle décrit une **recette** dans un langage fermé (choisir des colonnes, renommer, filtrer, dépivoter des colonnes de trimestres en lignes, fusionner deux feuilles par une clé, appliquer une correspondance, colonne calculée par une expression simple sur les colonnes), le **code** l'exécute et produit un nouveau tableau que l'utilisateur voit en aperçu, puis qui part dans `preparer_masse_source` ou dans un lot. Aucun code produit par le modèle n'est exécuté.
3. **Plafonds relevés** : 12 tours de modèle et 20 appels d'outils par message ; création jusqu'à 2 000 objets par le moteur de lot ; 12 champs par masse ; plus de bascule obligatoire vers le fichier d'arbitrage au-delà de 5 décisions (les questions restantes vont dans la carte du lot, cochables).
4. **Correspondances** : une correspondance choisie dans le chat peut être enregistrée « pour ce système » (même fichier que le MCP).
5. **Ce qui ne change pas** : le modèle n'écrit jamais lui-même ; une écriture passe par une commande ; l'utilisateur confirme sur la carte ; trace `canal: assistant`.
6. `docs/conventions/ia.md` : nouvelle section « Lots, transformations et lecture des cellules » qui remplace « le modèle ne voit aucune cellule ».

## 11. Questions au porteur (toutes tranchées)

- **Q1 — La validation. Tranchée (10 décembre 2026)** : dans le client qui a lancé la demande (Claude, Copilot, assistant de Cadre) ; clients de confiance seulement, sinon page du lot dans Cadre (§ 5.1).
- **Q2 — Le consommé réel. Tranchée (11 décembre 2026)** : par équipe et par trimestre, en jours et en euros ; le portefeuille est la somme de ses équipes (§ 6.3).
- **Q3 — La transformation d'un Excel dans le chat. Tranchée (11 décembre 2026)** : recette fermée décrite par le modèle, exécutée par le code, aperçu puis « oui » (§ 10). Aucun code écrit par le modèle n'est exécuté.

## 12. Découpage

Règles : au plus un travail maquette et un travail serveur à la fois ; fichiers disjoints des fils en cours (`permissions.ts`, `routes.ts`, `services/rendu-python` sont touchés ailleurs : les ajouts à `permissions.ts` sont regroupés dans une seule étape, M2, faite quand le fil concerné est versé).

| Étape | Contenu | Fichiers principaux | Modèle |
| --- | --- | --- | --- |
| M0 | **Maquette** : page « Lot à valider » (simulation, refus, correspondances, boutons), liste « Mes lots », bouton « Annuler le lot », ligne « Références » sur la fiche. Validée par le porteur avant tout serveur. | `packages/maquette`, `packages/front` (écrans nouveaux) | Sonnet |
| M1 | Domaine : `Lot`, `references`, `consomme_reel`, correspondances, canal `mcp` | `domaine/src/lot.ts`, `objets/application.ts`, `objets/initiative.ts`, `objets/exercice.ts`, `equipes.ts` | Sonnet |
| M2 | Commandes `enregistrerConsomme`, `enregistrerCorrespondance`, contrôle d'unicité des références ; actions `preparerLot`, `validerLot`, `annulerLot` dans la matrice | `commandes/consomme.ts`, `commandes/correspondances.ts`, `securite/permissions.ts` | Sonnet |
| M3 | Moteur de lot : simuler, valider, appliquer, annuler ; port `DepotLots` et adaptateur fichiers | `application/src/saisie-lot/*`, `adaptateurs/lots` | Sonnet |
| M4 | Routes `/api/lots` et écrans réels (depuis la maquette M0) | `api/src/routes-lots.ts`, `front` | Sonnet |
| M5 | MCP : outils de lecture V2, `preparer_lot`, `appliquer_lot`, `annuler_lot`, `etat_lot`, élicitation (formulaire, URL), scope `cadre.ecriture`, montage dans l'API | `packages/mcp/src/*`, `api/src/serveur.ts` (montage seulement) | Sonnet |
| M6 | Chat : `lire_tableau`, `transformer_tableau`, plafonds, rebranchement sur le moteur de lot, correspondances enregistrées | `application/src/chat/*`, prompt `conversation` v8 | Sonnet |
| M7 | Documentation (`docs/mcp.md` à jour, « décision » au lieu d'« ADR »), `ia.md`, `securite.md` ; relecture Opus | docs | Opus (relecture) |

Tests ciblés à chaque étape : refus par droit et par visibilité, rejouer un lot (inchangé), conflit après simulation, validation falsifiée (autre `sub`, jeton réutilisé, lot modifié), annulation partielle avec conflit, injection (une fiche source qui ordonne de supprimer reste une donnée), aucune suppression possible par le MCP (liste des opérations).
