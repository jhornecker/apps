# LLD — Lot « assistant d'abord » (UX-E32)

Demande du porteur (14 décembre 2026, revue d'usabilité et relecture du guide de rationalisation). Décisions qui fondent ce lot :

- **15 h 36** : l'avis général **reste obligatoire** (le point d'audit qui le rendait facultatif est rejeté).
- **15 h 58** : deux libellés seulement, « Proposer avec l'assistant » (tout ce qui remplit) et « Demander à l'assistant » (question libre). **Trois états de
  champ partout** : calculé, proposé, saisi. Avis général et montant de la porte B : **préremplis** par l'assistant ou par le chiffrage, **validés par la
  personne** (l'obligation reste).
- **16 h 42** : « faut que ça soit simple et boosté à l'IA » : saisie minimale, l'assistant propose le reste.
- **17 h 50** (relecture du guide) : lot « assistant d'abord » = avis général prérempli, adéquation proposée en premier, montant de la porte B repris du
  chiffrage, compte rendu de séance tiré de la transcription mis en avant, trois états de champ généralisés.

Branche de départ : branche API `claude/project-thread-h83zqy` (commit `05581162`). Méthode : pas d'ADR de projet, les choix sont écrits ici. Données
fictives uniquement. Règles fixes : **l'IA propose, l'humain valide, c'est le code qui écrit** ; droits appliqués par le serveur ; tests ciblés à chaque
étape, suite complète au versement.

## 0. En bref

- **Une seule notion, trois états** : chaque champ suivi est **calculé** (Cadre le déduit, personne ne le saisit), **proposé** (l'assistant ou le chiffrage
  l'a prérempli, rien ne compte tant que personne ne l'a validé) ou **saisi** (une personne l'a écrit ou validé : **qui et quand** sont connus). L'état est
  **calculé par le serveur** et rendu par les lectures ; le front ne le devine plus.
- **Le « saisi » porte enfin son auteur et sa date** : une trace commune `TraceSaisie { par, le, origine }`, posée par le code à chaque écriture d'un champ
  suivi. `origine` dit d'où venait le texte validé (personne, assistant, import, chiffrage), sans changer l'état.
- **Avis général** : l'assistant le **propose** avec les critères de l'onglet, dans le même appel ; la personne le valide ou le corrige ; il reste
  **obligatoire** pour enregistrer l'onglet. La règle « jamais rédigé par l'assistant » (UX-E19, D6) est remplacée.
- **Adéquation proposée en premier** : sur un onglet d'adéquation non noté, « Proposer avec l'assistant » est le **premier geste** (bouton plein en haut) ;
  la saisie à la main reste possible, en second.
- **Montant de la porte B** : la demande est **préremplie par le serveur depuis le chiffrage** (coût demandé, durée de l'initiative ou des lots du périmètre).
  La personne la valide en enregistrant la revue ; RG-REV-26 (pas de go sans montant ni durée) est inchangée.
- **Compte rendu de séance** : après l'import de la transcription, un seul geste « Proposer avec l'assistant » propose **le compte rendu, les issues et les
  actions** ensemble. La rédaction à la main passe en second.

## 1. Inventaire de l'existant (branche API, `05581162`)

### 1.1 Les états de champ aujourd'hui

| Où | Modèle | Ce qui manque |
| --- | --- | --- |
| Qualification de l'initiative (`domaine/src/objets/initiative.ts`) | `Reponse { reponse, source?: edb \| etude_opportunite \| saisie, valide }`. Une réponse non validée = proposée ; validée = saisie. Sponsor et nature **déduits** de la fiche (`reponsesDeduites`, `completude.ts`), jamais stockés | **Ni auteur ni date** d'une réponse. Pas de citation (la page citée par l'assistant n'est pas gardée : `qualifierDepuisEdb` rend `extrait` puis l'oublie) |
| Front de la Qualification (`front/app/components/fiches/OngletQualification.vue`, `PastilleEtatChamp.vue`, UX-E26) | L'état est **déduit par le front** (réponse = déduite ? non validée et source ≠ saisie ? validée ?) | « Saisi » affiché sans nom ni date (simulé, signalé dans `backlog/ux/UX-E26-carte-a-completer/EPIC.md`) |
| Notation des applications (`domaine/src/notation-champs.ts`) | Critères : `{ valeur, provenance: saisi \| importe \| assistant \| calcul, par, le }`. Note retenue : `mode: proposee \| forcee \| manuelle`, `provenance`, `par`, `le`. Propositions de l'assistant dans `propositionsNotation` (citations vérifiées par le code) | C'est **le seul endroit complet**. Quatre provenances, pas trois états ; pastille à part (`PastilleProvenance.vue`) |
| Avis général (`AvisGeneral { texte, par, le }`, UX-E19 D6) | Obligatoire à l'enregistrement de l'onglet (`noterAdequationFonctionnelle`, `noterAdequationTechnique`, refus `avis_requis`) | « Jamais rédigé par l'assistant » : aucune proposition. Pas d'origine (importé ou non) |
| Complexité (`domaine/src/validation.ts`) | `complexite`, `complexiteProposee`, `complexiteValidePar` | Pas de date de validation |
| Valeur de l'initiative (`Wsjf`, `Valeur`) | Notes et valeur attendue nues | Ni auteur, ni date, ni origine (le chat peut les remplir : `valeur_qualification`) |
| Revue d'engagement (`revues-engagement.ts`) | `budgetPropose { avantVu, ecart }`, `creePar`, `creeLe` ; attendus `auto` / `force` (avec `par`, `le`) | Montant **saisi à vide** : aucun préremplissage côté serveur (seule la décision a un `prerempli` pour le montant accordé, `requetes/decision-revue.ts`) |
| Séance (`objets/instance.ts`) | Compte rendu = `corps` markdown, écrit par `redigerCompteRendu` (ou `cloreRevue`) | Ni auteur ni date du compte rendu (seulement `modifiePar` de l'objet entier) ; aucune proposition de l'assistant |

L'historique des versions (`domaine/src/historique.ts`) garde, pour chaque écriture, l'auteur, la date, l'action et le canal (`assistant`, `mcp`) ; le
« champ, avant → après » s'obtient par différence de versions. Il sert à la **conversion** (§ 6), pas à la lecture courante (trop coûteux à chaque fiche).

### 1.2 Ce que fait l'assistant aujourd'hui

| Usage (`application/src/ports/assistant.ts`) | Commande | Écrit quoi |
| --- | --- | --- |
| `qualification` | `qualifierDepuisEdb` (documents collés, 5 au plus) | Réponses **non validées** dans l'initiative ; une réponse validée n'est jamais écrasée |
| `noter_application` | `demanderPropositionsNotation`, puis `retenirPropositionsNotation` / `ecarterPropositionNotation` | Bloc `propositionsNotation` (5 critères, citations vérifiées) ; retenir écrit le critère en provenance `assistant` |
| `transcription` | `importerTranscription` puis `proposerIssuesDepuisTranscription` | Pièce `propositions-<REV>.md` : issues par décision inscrite et actions, citations vérifiées par segment. **Pas de compte rendu** |
| aucun | `redigerCompteRendu` | Compte rendu tapé à la main |
| aucun | `preparerRevue`, `modifierRevue` | Budget demandé tapé à la main |

### 1.3 Un défaut trouvé en lisant le budget de la revue

`syntheseCourante` (`domaine/src/revues-effets.ts`) prend comme « déjà validé » `coutTotalAlloue(i)`, qui **retombe sur le coût demandé** quand rien n'a
encore été alloué (`budget-montants.ts`). Avant une première porte B sans budget d'études ni arbitrage, « déjà validé » vaut donc le chiffrage, et une
demande reprise du chiffrage s'affiche « budget inchangé ». Ce lot a besoin que « déjà validé » ne compte **que ce qui a été validé** (Q2, § 9).

### 1.4 Droits d'aujourd'hui (`application/src/securite/permissions.ts`)

`repondreQualification`, `qualifierDepuisEdb`, `noterValeur`, `preparerRevue`, `modifierRevue` : architecte, ou porteur de ses initiatives.
`noterAdequation*`, `demanderPropositionsNotation`, `retenirPropositionsNotation`, `importerTranscription`, `proposerIssuesDepuisTranscription`,
`redigerCompteRendu`, `cloreRevue` : architecte. Ce lot **n'ouvre aucun droit** : demander une proposition exige le droit d'écrire le champ qu'elle remplit.

## 2. Principes communs

### 2.1 Les trois états

| État | Sens | Compte ? | Qui le pose |
| --- | --- | --- | --- |
| `calcule` | Cadre le déduit d'autres données (sponsor de la fiche, fin de support, maturité du chiffrage, attendu automatique, budget avant) | oui | le code, à la lecture ; **jamais stocké** |
| `propose` | prérempli par l'assistant ou par le chiffrage, en attente d'un geste | **non** (ni complétude, ni attendu, ni note) | le code, à la demande d'une personne |
| `saisi` | écrit ou validé par une personne | oui | le code, au geste de la personne ; trace `par`, `le`, `origine` |
| `vide` | rien | non | — |

Une valeur proposée puis **corrigée** avant validation devient `saisi` par la personne qui valide ; l'origine garde `assistant` tant que le texte n'a pas été
réécrit en entier (Q1 tranchée, D1). « Importé » n'est plus un état : c'est un `saisi` d'origine `import` (la personne qui importe en est l'auteur).

### 2.2 La trace commune

Dans `domaine/src/objets/commun.ts` :

```ts
export const OrigineSaisie = z.enum(['personne', 'assistant', 'import', 'chiffrage'])
export const TraceSaisie = z.strictObject({ par: Personne, le: DateIso, origine: OrigineSaisie.default('personne') })
```

- Posée **par le code** de la commande qui écrit, jamais lue dans l'entrée du client ni dans la sortie du modèle.
- `origine` : `personne` par défaut ; `assistant` quand la commande retient une proposition de l'assistant (ou rejoue une saisie confirmée du chat :
  provenance `assistant` de l'API, UX-E18-F05) ; `import` pour l'import xlsx ; `chiffrage` pour une demande de revue égale au préremplissage.
- Une écriture **sans changement réel** ne touche pas la trace.

### 2.3 Où vit la trace

Pas de second journal. Deux formes, une seule définition de type :

1. **En ligne** quand le champ est déjà un objet : `Reponse` (qualification), `AvisGeneral`, `BudgetProposeRevue`, critères de notation (déjà là, la
   `provenance` y devient l'`origine`).
2. **Dans une table `saisies`** de l'objet pour les champs simples suivis : `saisies: Record<ChampSuivi, TraceSaisie>`, omise du fichier tant qu'elle est
   vide (même règle que les autres champs vides). `ChampSuivi` est une **liste fermée par type** (§ 3.6), pas une chaîne libre.

### 2.4 L'état est servi par le serveur

Une fonction pure par type, dans `domaine/src/etats-champs.ts` : `etatsInitiative(i, contexte)`, `etatsApplication(a)`, `etatsSeance(s, propositions)`.
Elle rend, pour chaque champ suivi :

```ts
type EtatChamp = { etat: 'calcule' | 'propose' | 'saisi' | 'vide'; par: Personne | null; le: DateIso | null; origine: OrigineSaisie | null; source: SourceProposition | null }
```

Les lectures de fiche ajoutent `etats` à leur sortie. Le front affiche `PastilleEtatChamp` à partir de `etats` seulement ; `PastilleProvenance` est
remplacée par elle (même composant partout, mêmes teintes : gris = calculé, violet = proposé ; « saisi » sans couleur forte, nom et date en infobulle).

### 2.5 Ce que l'assistant reçoit

Rien de neuf : données délimitées, faits injectés par le code, sortie validée par schéma, rejetée entière au moindre écart, citations vérifiées par le
code (l'extrait doit se retrouver dans la source). L'assistant ne lit que ce que l'utilisateur peut lire (périmètre appliqué avant la construction des
données). Mode dégradé : aucun appel, le geste « Proposer avec l'assistant » est masqué et la saisie à la main reste.

## 3. Modèle cible

### 3.1 Qualification (initiative)

```ts
export const Reponse = z.strictObject({
  reponse: z.string().trim().min(1).nullable().default(null),
  source: SourceReponse.optional(),          // gardé : nature du document (edb, etude_opportunite, saisie)
  valide: z.boolean().default(false),
  trace: TraceSaisie.nullable().default(null),       // nouveau : posé à la validation (saisi)
  citation: CitationNotation.nullable().default(null), // nouveau : proposé par l'assistant (source, repère/page, extrait)
})
```

- `repondreQualification` pose `trace` quand `valide` passe à vrai, ou quand la réponse validée change ; `origine: assistant` si le texte validé est celui
  de la proposition (comparaison après normalisation), `personne` sinon.
- Une réponse proposée garde sa `citation` jusqu'à validation ; la citation reste après validation (« d'après le document X, page 4 »).
- **`proposerQualification`** remplace `qualifierDepuisEdb` (même usage `qualification`, version de prompt suivante) : soit des **documents** (pièces
  jointes de l'initiative désignées par leur chemin, ou textes collés, 5 au plus), soit **« ce que Cadre sait déjà »** : fiche, liens (enjeux, applications
  touchées), idée d'origine, commentaires. Mêmes règles : une réponse validée n'est jamais écrasée. Répond au bouton de la carte « À compléter » (UX-E26-F02).
- `etatsInitiative` : `calcule` pour une réponse déduite non remplacée (sponsor, nature), `propose` pour une réponse non validée, `saisi` sinon.

### 3.2 Avis général et adéquation proposés d'abord (application)

**Avis**

```ts
export const AvisGeneral = z.strictObject({ texte, par: Personne, le: DateIso, origine: OrigineSaisie.default('personne') })
```

- `PropositionsNotation` gagne `avis: { fonctionnel: AvisPropose | null; technique: AvisPropose | null }` avec
  `AvisPropose = { texte (≤ 2 000), citations (1 à 3), statut: propose | retenue | ecartee }`.
- **Même appel** que les critères (`demanderPropositionsNotation`, usage `noter_application`) : la sortie du modèle gagne un avis par axe demandé. Une
  demande par onglet (`axe` en entrée) pour ne proposer que ce qu'on regarde.
- **Retenir un avis ne l'enregistre pas** : il remplit la zone de l'avis de l'onglet (état `propose`). C'est l'**« Enregistrer » de l'onglet**
  (`noterAdequationFonctionnelle`, `noterAdequationTechnique`) qui l'écrit, avec `par` = la personne, `origine: assistant` si le texte est celui de la
  proposition. L'avis reste **obligatoire** (`avis_requis` inchangé).
- Le texte d'un avis proposé est assaini et affiché échappé ; jamais interprété comme markdown actif.

**Ordre de l'écran** (front, cible) : sur un onglet d'adéquation dont l'axe n'a pas de note retenue, le premier bloc est « Proposer avec l'assistant »
(bouton plein, en haut à droite de la carte, choix « Depuis un document » dedans) ; les critères et l'avis viennent en dessous, en saisie à la main. Quand
des propositions existent, elles s'affichent **à leur place** (dans chaque critère et dans l'avis), avec Valider / Corriger / Écarter, et « Tout valider »
en tête. L'appel n'est **pas automatique** à l'ouverture (Q3 tranchée, D3) : il coûte, et rien ne part sans un geste.

La lecture `GET /applications/:id/adequation/{fonctionnelle|technique}` ajoute `gestes.proposer` (permis, raison) et l'avis proposé ; le serveur dit
quand le bouton est le premier geste (`premierGeste: 'proposer' | 'saisir'`), le front ne le recalcule pas.

### 3.3 Montant de la porte B repris du chiffrage (revue d'engagement)

**Préremplissage** : fonction pure `demandeDepuisChiffrage(i, revue, contexte)` dans `domaine/src/revues-volet.ts` :

| Revue | Montant total proposé | Durée totale proposée |
| --- | --- | --- |
| Porte A | aucun (le budget d'études n'a pas de chiffrage propre) | aucune |
| Porte B, toute l'initiative | **coût demandé** (`coutTotalDemande`, accompagnement compris) | taille de l'initiative (`dureeTrimestres`, à défaut somme des lots) |
| Porte B, des lots | coût demandé de l'initiative (les lots n'ont pas de chiffrage propre ; LLD revue § 2.2 « sinon le coût actuel »), signalé « chiffrage de toute l'initiative, à ajuster » (Q4 tranchée, D4) | somme des durées des lots du périmètre (`dureeDesLots`) |
| Intermédiaire | coût demandé, **seulement s'il dépasse** le déjà validé | aucune |

L'**écart proposé** = total proposé − déjà validé. « Déjà validé » = ce qu'une revue ou un arbitrage a **réellement** alloué (`i.coutTotalAlloue`
stocké), **0 sinon** (correction de § 1.3, Q2 tranchée, D2).

- Lecture : `GET /initiatives/:id/revues/:revue` (et la lecture de préparation d'une nouvelle revue) rend `demandeProposee: { total: LigneVolet, ecart:
  LigneVolet, mention: 'chiffrage_initiative' | 'chiffrage_lots' | null } | null`. Le formulaire s'ouvre prérempli, montant et durée marqués « proposé ».
- Écriture : `preparerRevue` / `modifierRevue` **inchangées** dans leur contrat. Le serveur compare la saisie au préremplissage du moment : égale →
  `budgetPropose.trace.origine = 'chiffrage'`, sinon `personne` ; `par` = la personne, `le` = aujourd'hui. `BudgetProposeRevue` gagne `trace: TraceSaisie | null`.
- La validation est **le geste d'enregistrer la demande** : rien n'est écrit tant que la personne n'a pas enregistré. RG-REV-26 (pas de go sans montant
  ni durée) reste : une demande seulement proposée n'existe pas pour le serveur.
- Si le chiffrage change après l'enregistrement, l'écran le signale (« le chiffrage a changé depuis la demande ») sans rien réécrire, comme
  `budgetChangeDepuis` aujourd'hui.

### 3.4 Compte rendu de séance tiré de la transcription

**Proposition** : la sortie `SortieTranscription` (usage `transcription`, une seule demande) gagne :

```ts
compteRendu: z.strictObject({
  synthese: z.string().max(1500),                       // 3 à 5 phrases
  points: z.array(z.strictObject({
    sujet: z.string().max(32),                          // ID d'un sujet de l'ordre du jour (décision, initiative), vérifié par le code
    resume: z.string().max(1500),
    segment: z.number().int().min(1), extrait: z.string().max(MAX_EXTRAIT),
  })).max(MAX_PROPOSITIONS),
})
```

- **Le code compose le markdown** : titres fixes (« Synthèse », un titre par sujet = ID et titre lus dans le référentiel, « Décisions », « Actions »),
  issues et actions reprises des propositions, texte du modèle échappé. Le modèle n'écrit ni titre, ni ID, ni date.
- Rangé dans la même pièce `propositions-<REV>.md` (`PropositionsRevue` gagne `compteRendu: { markdown, citations, statut: propose | retenue | ecartee } | null`).
- **Commande renommée** `proposerDepuisTranscription` (l'ancienne `proposerIssuesDepuisTranscription` reste comme alias le temps de la conversion du
  front) : un seul geste propose compte rendu, issues et actions.
- **Retenir** : `retenirCompteRendu({ revue, markdown })` écrit `corps` par la même règle que `redigerCompteRendu` (plafond, assainissement), avec la trace.
  La personne peut corriger le texte avant de retenir. `Instance` gagne `saisies.compteRendu: TraceSaisie`.
- Un compte rendu **déjà saisi** n'est jamais écrasé par une proposition : la proposition s'affiche à côté (« Remplacer par la proposition »), comme les
  réponses validées de la qualification.
- **Écran Séance** (cible) : 1) Transcription (Teams, Plaud, fichier) ; 2) « Proposer avec l'assistant » → compte rendu, issues, actions, chacun avec
  Valider / Corriger / Écarter ; 3) « Rédiger à la main » en lien discret. Sans transcription : le bloc dit « Importez la transcription pour que
  l'assistant propose le compte rendu », et la rédaction à la main reste.
- Clore la séance n'exige pas de compte rendu (Q5 tranchée, D5).

### 3.5 Valeur de l'initiative et autres champs simples

`Initiative` gagne `saisies` (§ 2.3) pour les champs simples suivis ; les commandes `noterValeur`, `modifierObjet` (sponsor, catégorie),
`definirSousEnveloppes` posent la trace des champs qu'elles changent. La complexité garde ses trois champs et gagne la date (`complexiteValideeLe`), lue
comme un `saisi`.

### 3.6 Champs suivis en V1

| Type | Champs | Calculé | Proposé par |
| --- | --- | --- | --- |
| Initiative | 10 réponses de qualification ; 5 notes de valeur, valeur attendue, natures ; complexité ; sponsor, catégorie ; demande de chaque revue (montant, durée) | réponses déduites ; maturité du chiffrage ; attendus automatiques ; budget avant | assistant (qualification, valeur, complexité) ; chiffrage (demande de revue) |
| Application | 5 critères ; nombre d'utilisateurs ; note retenue de chaque axe ; avis fonctionnel et technique | fin de support ; niveaux de conformité calculés ; note proposée | assistant (critères, avis, verdicts) |
| Séance | compte rendu ; issues des décisions inscrites ; actions | ordre du jour proposé par Cadre (déjà) | assistant (compte rendu, issues, actions) |

Hors V1 (noté) : fiche décision (options proposées : lot « geste de décision », UX-E27-geste-decision), enjeux et gaps, schémas C1/C2 (qui ont déjà leur
état brouillon / validé).

## 4. Commandes, lectures, catalogue

| Commande ou lecture | Changement | Droits |
| --- | --- | --- |
| `proposerQualification` (remplace `qualifierDepuisEdb`) | Documents (pièces jointes ou textes) **ou** « ce que Cadre sait » ; écrit des réponses proposées avec citation | architecte, porteur de ses initiatives |
| `repondreQualification` | Pose `trace` (et son origine) à la validation | inchangés |
| `demanderPropositionsNotation` | Entrée `axe` ; la sortie propose aussi l'avis de l'axe | architecte |
| `retenirPropositionsNotation`, `ecarterPropositionNotation` | Acceptent `avis` ; retenir un avis ne l'écrit pas dans l'application (§ 3.2) | architecte |
| `noterAdequationFonctionnelle`, `noterAdequationTechnique` | Posent `origine` de l'avis ; `avis_requis` inchangé | architecte |
| `preparerRevue`, `modifierRevue` | Contrat inchangé ; trace et origine `chiffrage` posées par le serveur | architecte, porteur de ses initiatives |
| `proposerDepuisTranscription` (alias de l'ancienne) | Propose compte rendu, issues, actions | architecte |
| `retenirCompteRendu` (nouvelle) | Écrit `corps` + trace | architecte |
| `redigerCompteRendu` | Pose la trace (`personne`) | architecte |
| Lectures de fiche (initiative, application, séance, adéquation) | Ajoutent `etats` (§ 2.4) | lecture de l'objet |
| Lecture d'une revue | Ajoute `demandeProposee` (§ 3.3) | lecture de l'initiative |

Catalogue d'API (UX-E18) : chaque nouvelle commande y est déclarée avec sa nature. Les demandes à l'assistant sont des **commandes** (elles écrivent une
proposition) : refusées à la provenance `autre` (lecture seule par défaut). Le chat de Cadre peut les déclencher ; comme toute commande de la provenance
`assistant`, elles sont simulées puis rejouées par la confirmation de l'utilisateur.

## 5. Sécurité

- Une proposition ne donne **aucun droit** : demander, retenir et écarter exigent le droit d'écrire le champ visé ; le périmètre (portefeuilles) est
  appliqué avant de construire les données envoyées au modèle.
- `trace`, `origine`, `citation` vérifiée, markdown du compte rendu : **posés par le code**. Une entrée client qui les contient est refusée (`strictObject`).
- Textes du modèle bornés par schéma, assainis à l'écriture, échappés à l'affichage. Transcription et documents passés en données délimitées.
- Chaque appel est tracé (modèle, version du prompt, objet, durée, jetons) comme aujourd'hui.

## 6. Conversion des données

Une migration par le mécanisme existant (`adaptateurs/fichiers/src/migration.ts`, lancée par `migrer-cli`), à blanc d'abord, rapport à l'appui :

1. **Traces d'avant, reconstituées depuis l'historique** (Q6 tranchée, D6) : pour chaque champ suivi qui a une valeur saisie sans trace, la migration
   parcourt les versions de l'objet, trouve la dernière version où la valeur a changé et en reprend l'auteur et la date ; le canal `assistant` ou `mcp` de la
   note d'écriture donne `origine: assistant`. Sans version utilisable (objet créé par import ou modifié directement dans les fichiers) : `origine: import`,
   auteur = `creePar`, date = `creeLe`, et la ligne est listée dans le rapport.
2. **Qualification** : `valide: true` → `trace` reconstituée ; `valide: false` → reste proposée, `citation: null`.
3. **Notation** : `provenance` → `origine` (`saisi` → `personne`, `importe` → `import`, `assistant` → `assistant`, `calcul` → retiré : un critère calculé n'est
   pas stocké). Les lectures acceptent l'ancienne clé jusqu'à la fin de la migration.
4. **Avis** : `origine: personne` (aucun avis n'a été rédigé par l'assistant jusqu'ici).
5. **Revues** : `budgetPropose` existant → `trace` = `creePar`, `creeLe` de la revue, `origine: personne`.
6. **Compte rendu** : `corps` non vide d'une séance → trace reconstituée comme en 1.
7. **Seeds et jeux de démo** (`seeds/jeux-demo/*` de la branche API) réécrits avec des traces fictives ; au moins une proposition de chaque genre en attente
   (une réponse de qualification citée, un avis proposé, une demande de porte B préremplie, un compte rendu proposé sur une séance tenue).

Aucune donnée supprimée. La migration est rejouable (elle ne touche pas un champ qui a déjà sa trace).

## 7. Découpage en étapes

L'ordre suit la règle du porteur : maquette d'abord, validée, puis serveur. Une étape = une PR vers la branche API, tests ciblés.

| Étape | Contenu | Fichiers (pour le parallélisme) |
| --- | --- | --- |
| **A0** | PNG (si le porteur le veut) : onglet d'adéquation avec « Proposer » en premier et avis proposé ; formulaire de porte B prérempli ; Séance avec compte rendu proposé | `/mnt/project-files/usabilite/assistant-d-abord/` |
| **A1** | Maquette (faux serveur) : les quatre écrans, `etats` simulés, IA simulée et signalée | `packages/maquette`, `front/app/components/notation/*`, `fiches/OngletSeance.vue`, `validation/CarteRevue.vue`, `fiches/PastilleEtatChamp.vue` |
| **A2** | Domaine : `TraceSaisie`, `saisies`, `etats-champs.ts`, `Reponse`, `AvisGeneral`, `BudgetProposeRevue`, `PropositionsNotation.avis`, `PropositionsRevue.compteRendu`, `demandeDepuisChiffrage`, correction du « déjà validé » | `packages/domaine/src/*` |
| **A3** | Conversion (§ 6) et seeds | `adaptateurs/fichiers/src/migration*`, `seeds/` |
| **A4** | Commandes et lectures : traces posées, `etats` rendus, `demandeProposee` | `packages/application/src/commandes/*`, `requetes/*` |
| **A5** | Assistant : prompts `qualification`, `noter_application`, `transcription` (version suivante), vérification des citations et de l'avis, `proposerQualification`, `proposerDepuisTranscription`, `retenirCompteRendu` ; jeu de calibrage mis à jour | `adaptateurs/assistant/prompts/fr/*`, `application/src/transcriptions/*`, `commandes/assistant.ts` |
| **A6** | API, catalogue, front branché sur `etats` (fin du calcul d'état côté front), relecture Opus (sécurité, droits, règles serveur, accessibilité, tests) | `packages/api/src/*`, `front/app/*` |

A2 → A4 en séquence (domaine puis application). A3 et A5 peuvent avancer en parallèle de A4 (fichiers disjoints). Le fil « Appliquer les lots textes,
noms et saisie » et le lot « geste de décision » touchent `front/app/components/fiches/*` : **A1 et A6 attendent leur versement** pour ces fichiers.

## 8. Tests

- Domaine : `etats-champs` (un cas par état et par type), `demandeDepuisChiffrage` (A, B toute l'initiative, B lots, intermédiaire, rien d'alloué),
  « déjà validé » sans allocation = 0, schémas (`strictObject` refuse une trace venue du client).
- Application : chaque commande pose la bonne trace et la bonne origine ; écriture sans changement = trace inchangée ; avis retenu non écrit avant
  « Enregistrer » ; `avis_requis` toujours levé ; un compte rendu saisi n'est pas écrasé ; droits refusés pour lecteur et porteur hors périmètre.
- Assistant : sortie invalide rejetée entière ; citation introuvable écartée ; sujet de compte rendu hors ordre du jour rejeté ; mode dégradé.
- Migration : à blanc, rapport, rejouable ; un objet sans historique.
- Front (A6) : la pastille lit `etats` ; aucun calcul d'état dans les composants (test anti-régression sur `OngletQualification.vue`).

## 9. Questions au porteur (toutes tranchées le 14 décembre 2026)

- **Q1 — Proposition corrigée.** Une réponse proposée par l'assistant, que la personne corrige avant de la valider : on l'affiche « Saisi par Marie,
  le 14/12 » (recommandé), avec « d'après l'assistant » dans l'infobulle tant que le texte n'a pas été réécrit en entier ? Autre choix : garder « proposé
  par l'assistant, validé par Marie ».
  *Tranchée par le porteur (14 décembre 2026, 17 h 53) : « Saisi par la personne », origine « d'après l'assistant » en infobulle (D1).*
- **Q2 — « Déjà validé » avant la porte B.** Aujourd'hui, sans budget accordé, Cadre compte le chiffrage comme « déjà validé », donc la demande reprise
  du chiffrage s'affiche « + 0 ». Recommandé : « déjà validé » = seulement ce qu'une revue ou un arbitrage a accordé, 0 sinon.
  *Tranchée par le porteur (14 décembre 2026, 17 h 55) : seulement ce qui a été accordé, 0 sinon (D2).*
- **Q3 — Proposer tout seul ?** Sur un onglet d'adéquation jamais noté, l'assistant propose-t-il dès l'ouverture, ou seulement quand on clique
  « Proposer avec l'assistant » (recommandé : le bouton est le premier geste, l'appel coûte et rien ne part sans geste) ?
  *Tranchée par le porteur (14 décembre 2026, 17 h 56) : sur bouton, en premier geste (D3).*
- **Q4 — Porte B sur une partie des lots.** Les lots n'ont pas de chiffrage propre. On propose le chiffrage de toute l'initiative, signalé « à
  ajuster » (recommandé), ou on ne propose pas de montant dans ce cas ?
  *Tranchée par le porteur (14 décembre 2026, 17 h 57) : chiffrage complet, signalé « à ajuster » (D4).*
- **Q5 — Compte rendu et clôture.** Clore une séance sans compte rendu reste permis (recommandé), ou on l'exige quand une transcription existe ?
  *Tranchée par le porteur (14 décembre 2026, 17 h 57) : toujours permis (D5).*
- **Q6 — Données d'avant.** Pour les réponses déjà validées, on retrouve qui et quand dans l'historique (recommandé), ou on affiche « Saisi » sans nom ?
  *Tranchée par le porteur (14 décembre 2026, 18 h 00) : depuis l'historique (D6). Toutes les questions sont tranchées : LLD close.*

## 10. Hors périmètre (noté)

- Carte « À compléter » sur la fiche application (UX-E26, hors périmètre noté).
- Options d'une décision proposées par l'assistant (lot « geste de décision »).
- Proposition automatique déclenchée par un événement (fin de support, livraison) : à reprendre après Q3.
- Consommé réel (QuimeO) comme source du chiffrage d'une revue intermédiaire.
