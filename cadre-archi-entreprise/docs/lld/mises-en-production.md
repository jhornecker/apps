# LLD — Mises en production et comité de mise en production (UX-E16) : partie serveur

Maquette validée par le porteur le 11 décembre 2026 (PNG `mise-en-production/01` à `04`, maquette Vue versée dans `epic/UX-E05-refonte-adherences` par la
PR 53). Tout est simulé dans `packages/maquette/src/simule-mep.ts` (routes `/api/simule/mep/*`). Ce document rend le serveur réel : **le serveur calcule
l'état des releases, le blocage et les gestes permis ; le front affiche tel quel**. Backlog : `backlog/ux/E16-mises-en-production/` (D1 à D6, RG-MEP-0xx).

## 1. Inventaire

| Sujet | Aujourd'hui | Où |
|---|---|---|
| Documents de gouvernance (HLD, sécurité, conformité) | N'existent pas côté serveur. Simulés : un lien par type et par initiative, auteur et date | `simule-mep.ts` (`documents`) |
| Pièces jointes | Existent (`piecesJointes`, fichiers sous `documents/`), mais ce sont des fichiers stockés, pas des liens externes | `domaine/objets/commun.ts` |
| Avis de la design authority | Décision `avis_architecture` + lien `avis_sur` vers l'initiative, demandée par `demanderAvisArchitecture` (architecte ou porteur de l'initiative), inscrite à la prochaine séance, décidée par `deciderAdr` | `application/commandes/validation.ts` |
| Release | N'existe pas. Simulée : objet à ID global `REL-NNN`, version, lot ou initiative, dates prévue et réelle, séance, décision | `simule-mep.ts` |
| Lots | Embarqués dans l'initiative (`lots[]`, `INI-001-L1`, `compteurLots` jamais décrémenté) | `domaine/lots.ts` |
| Instances | Une séance = un objet `instance` (`INS-NN`), `typeInstance` parmi `comite_portefeuille`, `comite_dsi`, `revue_architecture` (cette dernière seulement avec l'extension Architecture). Ordre du jour = décisions liées par `inscrit_a` (avec `issue`) | `domaine/objets/instance.ts`, `codes.ts`, `commandes/seances.ts`, `liens.ts` |
| Comité de MEP | Simulé : séances `COMEP-…` fixes, inscription et décision par release | `simule-mep.ts`, `front/pages/comite-mep.vue` (404 hors maquette) |
| Non-conformités | Objet `nc` (`NC-NNN`) : statut `ouverte → acceptee / en_remediation → levee`, `gravite` mineure/moyenne/majeure, `source` instruction/audit/evaluation, liens `viole` (règle), `concerne` (initiative ou application), `remediee_par` (gap). Pas de notion de blocage | `domaine/objets/nc.ts`, `commandes/non-conformites.ts` |
| NC du rejet | Simulée : `bloquante` (booléen), `levee`, liée à la release ; aucune règle violée | `simule-mep.ts` (`ncs`) |
| Droits | Réels : `ouvrirNc`, `leverNc`, `rattacherNcAGap` = architecte ; `accepterNcParAdr` = décideur ; `planifierRevue` = architecte. Provisoires en maquette : documents et releases = architecte ou porteur ; inscription, décision, requalification, levée = architecte ou décideur ; lecteur en lecture | `application/securite/permissions.ts`, `simule-mep.ts` (`peut`) |
| Trace | L'historique du dépôt est la seule trace (pas de second journal) | `domaine/historique.ts` |

## 2. Modèle cible

### 2.1 Documents de gouvernance (F01, RG-MEP-011 à 014)

Nouveau champ de l'initiative, omis du fichier tant qu'il est vide :

```ts
documentsGouvernance: z.strictObject({
  hld: DocumentLie.nullable().default(null),
  securite: DocumentLie.nullable().default(null),
  conformite: DocumentLie.nullable().default(null),
}).prefault({})
DocumentLie = { url: UrlHttps, libelle: texte ≤ 200 (défaut : l'url), par: Personne, le: DateIso }
```

- `UrlHttps` (domaine) : https seulement, hôte non vide, sans identifiants ni espace, 2 000 caractères au plus (règle de la maquette reprise telle quelle).
  Le document reste externe : Cadre ne le télécharge jamais et ne le transmet pas à l'assistant (seul le libellé l'est).
- Commande `definirDocumentGouvernance({ initiative, type, url | null, libelle? })` : `url: null` retire le lien. `par` et `le` posés par le code.
- **Avis de la design authority** : la vue de l'avis (`avis_architecture`) lit les trois liens **depuis l'initiative** (pas de copie : le lien à jour est
  celui que la DA ouvre). `documentsManquants(initiative)` (pure) alimente l'alerte `documents_gouvernance_manquants`, **non bloquante**, sur la demande
  d'avis, la fiche de l'avis et la séance du comité (Q4 tranchée : jamais bloquante, voir 2.4).

### 2.2 Release (F02, RG-MEP-021 à 024)

La release vit **dans le fichier de l'initiative**, comme les lots (pas de nouveau type racine, pas de nouveau dossier) :

```ts
releases: z.array(Release).max(200).default([])
compteurReleases: z.number().int().min(0).default(0)      // jamais décrémenté : un ID retiré n'est pas réutilisé
Release = {
  id: RelIniId,                       // INI-001-R1 (nouvel ID adressable, comme INI-001-L1)
  version: texte 1..40,               // unique dans l'initiative (sans casse)
  lot: LotIniId | null,               // un lot de CETTE initiative, ou nul = initiative entière
  prevue: DateIso | null, reelle: DateIso | null,
  commentaire: texte ≤ 500,
  passages: Passage[]                 // inscriptions au comité, dans l'ordre (voir 2.3)
}
Passage = { seance: InstanceId, inscritPar, inscritLe, decision: 'validee'|'rejetee'|'reportee'|null, decidePar|null, decideLe|null, nc: NcId|null }
```

- L'ID `REL-NNN` de la maquette devient `INI-NNN-Rk` : la release est toujours lue avec son initiative, et le droit sur l'initiative s'applique.
- **État calculé** (RG-MEP-023), jamais saisi, `etatRelease(release)` : aucun passage → `pas_inscrite` ; dernier passage sans décision → `a_valider` ;
  sinon la décision du dernier passage (`validee`, `rejetee`, `reportee`). Le front reçoit `etat`, `inscriptible`, `decidable` déjà calculés.
- Commandes `ajouterRelease`, `modifierRelease` (version, lot, dates, commentaire ; liste blanche des champs), `retirerRelease` (seulement sans passage).
  Une release décidée garde ses champs modifiables sauf `version` et `lot` (la décision porte sur eux) ; `reelle` se renseigne après déploiement.
- Un lot supprimé alors qu'une release le cite : la suppression du lot est refusée (`lot_cite_par_release`), comme pour les dépendances.

### 2.3 Comité de mise en production (F03, RG-MEP-031 à 034)

- Nouveau `TypeInstance` **`comite_mep`**, disponible sans extension (la gestion des MEP n'est pas réservée à l'extension Architecture). Une séance du
  comité est une `instance` ordinaire : `planifierRevue({ typeInstance: 'comite_mep', date, … })`, statuts `planifiee → ordre_du_jour_valide → tenue →
  close`, membres, actions, export de la slide : tout est réutilisé.
- **L'ordre du jour d'une séance de comité est fait de releases**, pas de décisions : il se calcule en lisant l'index des initiatives (releases dont le
  dernier passage cite la séance). Pas de lien `inscrit_a` ni d'objet `decision` par release : le passage dans la release suffit et évite deux fichiers à
  tenir d'accord.
- `inscrireRelease({ release, seance })` : séance de type `comite_mep`, ni `tenue` ni `close` ; release sans passage ou dont le dernier passage est
  `reportee` (RG-MEP-032) ; refus `nc_bloquante_ouverte` si l'initiative a une NC bloquante ouverte (RG-MEP-034, 2.4) ; alerte (non bloquante) si une NC
  non bloquante est ouverte ou si un document manque. Ajoute un passage.
- `retirerInscription({ release })` : seulement si le dernier passage n'est pas décidé ; retire ce passage.
- `deciderRelease({ release, decision, nc? })` (RG-MEP-033) : dernier passage non décidé, séance du comité ni `close` ; trace `decidePar`, `decideLe`.
  `rejetee` exige `nc = { intitule, description?, bloquante }` (refus `nc_obligatoire_au_rejet`, 2.4). `reportee` : la release redevient inscriptible.
- Toutes les règles ci-dessus sont des fonctions pures du domaine (`domaine/src/mises-en-production.ts`) : `etatRelease`, `inscriptible`,
  `bloqueePar`, `documentsManquants`, `verifierDecision`.

### 2.4 Non-conformités du comité (F04, RG-MEP-041 à 044)

L'objet `nc` existant est étendu, pas doublé :

- `source` gagne la valeur **`comite_mep`** ; nouveau champ `motif` (`documents_manquants` ou nul, omis tant que nul) ; nouveau champ **`bloquante: boolean`** (défaut `false`, omis du fichier tant que faux) ; nouveau champ
  **`release: RelIniId | null`** (la release rejetée ; nul pour une NC du comité sans rejet, RG-MEP-044).
- Liens : `concerne` → l'initiative (obligatoire pour `source: comite_mep`). **Pas de `viole`** : une NC du comité n'a pas de règle violée (l'entrée de
  `ouvrirNc` qui l'exige n'est pas touchée ; la NC du comité est créée par `deciderRelease` ou `ouvrirNcComite`).
- `gravite` reste obligatoire dans le schéma : une NC bloquante est créée `majeure`, une non bloquante `moyenne` ; requalifier change les deux. Elle reste
  ainsi visible dans l'écran Non-conformités et dans les propositions d'ordre du jour (`nc_majeure`) sans autre changement.
- **Blocage** (RG-MEP-042) : `bloqueePar(initiative)` = la première NC `source: comite_mep`, `bloquante`, statut ≠ `levee`, qui `concerne` l'initiative.
- `requalifierNc({ nc, bloquante })` (RG-MEP-043) : NC du comité non levée. Le changement est tracé par l'historique du dépôt (avant, après, auteur).
- Lever : la commande existante `leverNc`, inchangée sur le fond ; pour une NC `comite_mep` le droit suit Q3.
- **Validation sans les documents** (RG-MEP-045, Q4) : quand une release est `validee` alors qu'un des trois documents manque à l'initiative,
  `deciderRelease` crée **automatiquement** une NC `source: comite_mep`, **non bloquante**, `release` = la release validée, intitulé
  « Documents de gouvernance manquants », description qui nomme les documents absents (codes traduits à l'affichage). Une seule par initiative : si
  une NC « documents manquants » est déjà ouverte, sa description est mise à jour, aucune autre n'est créée (repérée par le champ
  `motif: documents_manquants`, nul pour les autres NC). Aucun blocage : rien n'empêche d'inscrire ni de valider. Le responsable de la production
  la requalifie en bloquante s'il veut bloquer, ou la lève une fois les liens fournis. Même écriture en deux fichiers que le rejet (ci-dessous).
- **Écriture du rejet** : tout est validé avant d'écrire ; sous `enEcriture`, la NC est créée d'abord, puis l'initiative (passage décidé avec `nc`). Si la
  seconde écriture échoue, la NC créée est supprimée dans le même verrou ; à défaut, la cohérence signale `nc_mep_sans_rejet` (jamais silencieux).

### 2.5 Routes (ajouts en fin de bloc de `routes.ts`, sorties zod dans `sorties.ts`)

| Route | Use case |
|---|---|
| `GET /initiatives/:id/mises-en-production` | Documents, releases (avec `etat`, `inscriptible`, `decidable`, documents fournis), NC du comité, lots, séances à venir, `bloqueePar`, gestes |
| `PUT /initiatives/:id/documents-gouvernance` | `definirDocumentGouvernance` |
| `POST /initiatives/:id/releases`, `PATCH /initiatives/:id/releases/:rel`, `DELETE …/:rel` | `ajouterRelease`, `modifierRelease`, `retirerRelease` |
| `GET /instances?typeInstance=comite_mep` (existante), `GET /instances/:seance/releases` | Séances du comité, ordre du jour, releases inscriptibles, gestes |
| `POST /instances/:seance/releases`, `DELETE /instances/:seance/releases/:rel` | `inscrireRelease`, `retirerInscription` |
| `POST /instances/:seance/releases/:rel/decision` | `deciderRelease` |
| `POST /non-conformites/:nc/qualification` | `requalifierNc` (lever : route existante) |

La maquette perd `simule-mep.ts` et ses routes `/api/simule/mep/*` ; le front appelle les vraies routes (mêmes formes de réponse, ID `INI-…-Rk`).

## 3. Droits et sécurité

### 3.1 Nouveau rôle « responsable de la production » (Q3, tranchée le 11 décembre 2026)

Le porteur a tranché : c'est le **responsable de la production** qui décide au comité et qui requalifie ou lève une NC du comité. C'est un
**cinquième rôle**, code neutre `responsable_production`, libellé « Responsable de la production » (`locales/fr`).

- Domaine : `ROLES` (`domaine/src/role.ts`) gagne `responsable_production`, en fin de liste. `TOUS` le prend donc pour toutes les lectures.
- Comme les autres, il vient de l'**IdP** : variable `CADRE_GROUPES_RESPONSABLE_PRODUCTION` (dérivée de `ROLES` dans `api/configuration.ts`, à ajouter à la
  main dans `mcp/configuration.ts`) ; en multi-client, **rôle d'application du CIAM** (claim `roles`), attribué dans Paramétrage > Utilisateurs
  (LLD `deploiement-multi-client.md`, § 2.4 bis : la liste des rôles proposés s'y étend, à signaler au fil du déploiement). Aucun utilisateur stocké.
- Une personne peut cumuler les rôles (un architecte peut aussi être responsable de la production) : les droits s'additionnent, comme aujourd'hui.
- Rôle **d'écriture limité aux MEP** : hors du tableau ci-dessous, il a les droits du lecteur. Flash par profil : sans rôle plus élevé, il a le profil
  `lecteur_transverse`, mais `lectureSeule` est faux (il fait partie des rôles d'écriture). Rien d'autre ne change dans le Flash (Q2).
- Tests : chaque test de matrice qui énumère les rôles gagne une ligne ; le test `permissions` vérifie qu'aucune action d'écriture hors MEP ne lui est
  ouverte.

### 3.2 Matrice (ajouts en fin de bloc de `permissions.ts`)

| Action | Rôles | Contrôle dans le use case |
|---|---|---|
| `lireMisesEnProduction`, `lireComiteMep` | tous | — |
| `definirDocumentGouvernance`, `ajouterRelease`, `modifierRelease`, `retirerRelease` | architecte, porteur | porteur : seulement ses initiatives (`roleSurObjet`) |
| `inscrireRelease`, `retirerInscription` | architecte, responsable de la production | — |
| `deciderRelease`, `requalifierNc`, `ouvrirNcComite` | **responsable de la production** | — |
| `leverNc` sur une NC `source: comite_mep` | **responsable de la production** | les autres NC restent à l'architecte |

Le décideur n'a plus de geste au comité. La maquette (`simule-mep.ts`, `peut.comite`) suit ce tableau au lot M4, avec un compte fictif
« responsable de la production » dans son sélecteur de rôle.

- Les gestes rendus au front sont calculés par le serveur avec la même fonction que le contrôle ; le front ne fait que masquer. Refus : 403
  `non_autorise`, journalisés (`deps.journal.refus`).
- Les URL sont validées par le domaine ; le front n'affiche en lien cliquable que les `https` servis (déjà fait), `rel="noopener noreferrer"`.
- L'assistant n'écrit rien de ce domaine en V1 ; il lit libellés, versions, dates et états (pas les URL). C'est le code qui écrit.

## 4. Conversion des données

Aucune migration : `documentsGouvernance`, `releases`, `compteurReleases`, `bloquante`, `release` ont des défauts et sont omis tant qu'ils sont vides ;
les nouvelles valeurs d'énumération (`comite_mep` en type d'instance et en source de NC) n'invalident aucun fichier existant. Les fichiers écrits par la
nouvelle version ne sont pas relus par une ancienne (strictObject) : accepté, comme pour les lots.

Seed fictif (`seeds/referentiel`) : les données de la maquette y passent (trois séances `comite_mep`, documents de INI-001, INI-004, INI-006, six releases,
une NC bloquante sur INI-001), pour que les captures validées restent identiques. Aucune donnée client.

## 5. Découpage

Chaque lot : une PR vers `epic/UX-E05-refonte-adherences`, tests ciblés (Vitest depuis `cadre-archi-entreprise/`), ajouts en fin de bloc dans
`permissions.ts`, `routes.ts`, `sorties.ts`. Hors `packages/mcp`, `infrastructure/`, `services/rendu-python` et `front/utils/menu.ts` (autres fils).

| Lot | Contenu | Simulé restant |
|---|---|---|
| M1 | Domaine : rôle `responsable_production` (configuration API et MCP, libellé), `UrlHttps`, `DocumentLie`, `Release`, `RelIniId`, champs de l'initiative, extensions de `nc` et `TypeInstance`, règles pures de `mises-en-production.ts` ; tests du domaine | tout le reste |
| M2 | Documents : commande, route, alerte `documents_gouvernance_manquants` sur la demande et la fiche d'avis DA ; maquette branchée pour les documents | releases, comité, NC |
| M3 | Releases : commandes, route de lecture de l'onglet, refus `lot_cite_par_release` ; onglet branché | comité, NC |
| M4 | Comité : type `comite_mep`, inscription, retrait, décision, NC du rejet, blocage ; onglet du comité dans l'écran Instances (Q1), page `comite-mep.vue` retirée | requalification |
| M5 | NC : `requalifierNc`, `leverNc` élargi, `ouvrirNcComite` ; `simule-mep.ts` supprimé ; seed ; captures | aucun |

Chaque lot qui branche la maquette sur une vraie route ajoute son **test de concordance** (`packages/maquette/tests/`, même scénario sur la
simulation et sur le vrai serveur), comme l'exige `docs/conventions/tests.md`. Conventions à compléter au fil des lots : `typage.md` (release,
`comite_mep`, champs de la NC) et `stockage.md` (clés omises).

Relecture Opus à la fin (droits, refus journalisés, écriture du rejet sur deux fichiers, validation des URL, accessibilité).

## 6. Questions au porteur (une à la fois)

- **Q1 — Écran du comité** : tranchée le 11 décembre 2026, **onglet dans l'écran Instances** (pas d'écran à part). Les séances `comite_mep`
  s'affichent avec les autres instances ; la page `comite-mep.vue` de la maquette et son entrée de menu sont retirées au lot M4 (l'entrée de menu
  est retirée en accord avec le fil qui modifie le menu). Le modèle serveur ne change pas ; les routes `/comite-mep/…` deviennent
  `/instances/:seance/releases…`.
- **Q2 — Roadmap et Flash** : tranchée le 11 décembre 2026, **rien en V1** (le porteur ne veut pas charger ces écrans). Le lot M6 est retiré.
- **Q3 — Droits définitifs** : tranchée le 11 décembre 2026, nouveau rôle « responsable de la production » qui décide au comité et requalifie
  ou lève les NC du comité (3.1, 3.2).
- **Q4 — Documents requis** : tranchée le 11 décembre 2026, **rien de bloquant** (on doit pouvoir passer outre l'outil). Les documents manquants
  sont signalés ; une validation sans eux crée une NC non bloquante « Documents de gouvernance manquants » (2.4, RG-MEP-045). Pour bloquer, le
  responsable de la production la requalifie en bloquante.

LLD close le 11 décembre 2026 : les quatre questions sont tranchées.
