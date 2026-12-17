# LLD : serveur de la structure des données maîtres (UX-E38)

Le porteur a validé les PNG « Structure » (v5) le 17 décembre 2026 (dossier projet `donnees-maitres/structure/`), confirmé la vue d'ensemble
(« cœur, pétales en détail, dépendances autour », 16 h 36) et figé les termes **« Agrégat »** et **« Value object »**. Les vues Structure et Ensemble
sont codées dans la maquette (commit 1e247f17, branche `claude/project-thread-h2jbpv`, partie de `lot/mobile-pwa`), avec une structure **simulée
côté front** et gardée pour la session. À la question « Y a une partie serveur ? » (17 décembre, 18 h 43), le porteur a dit « Go » pour cette LLD.

Ce document dit ce que la maquette simule, ce que le serveur fera à la place, les droits, la conversion et les étapes. Il complète
`docs/lld/donnees-maitres.md` (UX-E23), qu'il ne remet pas en cause. Méthode : pas d'ADR, choix écrits ici et dans `backlog/ux/UX-E38-structure-donnees-maitres/`.
Données fictives seulement, droits appliqués par le serveur, tests ciblés à chaque étape.

**Ce qui n'est pas fait ou pas vérifié** : aucun code ; la maquette n'est pas encore validée (un autre fil comble les écarts aux PNG) ; la LLD suppose
que la forme de la structure ne changera plus pendant ces corrections (sinon, § 2 est à reprendre, à la marge).

## 0. En bref

- **La structure est un champ de la donnée maître**, dans son fichier `.md`, comme le graphe de circulation : `structure = { revision, attributs,
  valueObjects, references }`. Pas de nouveau type d'objet, pas de second fichier.
- **Une seule écriture** : `PATCH /master-data/:id/structure`, qui remplace la structure entière, avec contrôle de version (comme
  `enregistrerCirculation`). Architecte seulement, extension Architecture.
- **La lecture passe par la fiche existante** (`GET /master-data/:id`) : elle gagne `structure` (références résolues : titre, statut) et le
  geste `enregistrerStructure`. La vue Ensemble n'a besoin d'aucune autre route : les applications et leurs rôles viennent déjà de la circulation.
- **Une référence vise une donnée maître par son ID** (`DM-02`), jamais par son titre : renommer une donnée ne casse rien.
- **Rien à convertir** : un fichier sans structure se lit comme une structure vide ; le champ est omis du fichier tant qu'il est vide.
- **Pas de positions** : la vue Structure se dessine seule (racine, Value objects, références), comme dans la maquette.

## 1. Inventaire : ce que la maquette simule

| # | Sujet | Maquette (front, `packages/front/app/`) | Serveur aujourd'hui |
| --- | --- | --- | --- |
| S1 | Attributs de l'agrégat (racine) | `Structure.attributs: string[]`, libellés libres (« Identifiant client (clé) ») | Rien |
| S2 | Value objects (nom, cardinalité 1 / 1 à n / 0 à n, attributs) | `Structure.valueObjects`, clé locale `vo_n` (`utils/donnees-maitres-structure.ts`) | Rien |
| S3 | Références vers d'autres données maîtres | `Structure.references: string[]`, **par titre** | Rien |
| S4 | Structure de départ | `CATALOGUE` fictif par titre (Client, Commande…), sinon « Identifiant … (clé) », « Statut » et un Value object « Identité » | Rien |
| S5 | Enregistrer | `emit('update:structure')` : gardé dans la page, perdu au rechargement | Rien |
| S6 | Liste des données à référencer | `listerDonneesMaitres` (vrai serveur), titres seuls | Route existante |
| S7 | Vue Ensemble : applications qui alimentent ou lisent, maître | `fiche.circulation` (vrai serveur) : rôles et maîtres servis | **Existe** (UX-E23) |
| S8 | Vue Ensemble : pétales (Value objects) et références | Structure simulée (S2, S3) | Rien |

Ce qui sert tel quel : le type `donnee_maitre`, son fichier, son historique, son export ; `autoriser`, `exigerArchitecture`, `enEcriture`,
`enregistrer`, `noteAction` ; `chargerDonnee` ; la fiche `lireDonneeMaitre` ; le scénario de maquette `scenario-donnees-maitres.ts`, qui passe déjà
par les vraies commandes.

## 2. Modèle cible

### 2.1 Schéma (`domaine/src/objets/donnee-maitre.ts`, ajout)

```ts
export const CARDINALITES = ['un', 'un_n', 'zero_n'] as const                   // 1 · 1 à n · 0 à n
export const BORNES_STRUCTURE = { attributs: 30, attributMax: 120, valueObjects: 20, nomMax: 80, references: 20 } as const
export const CleValueObject = z.string().regex(/^[a-z0-9_]{1,40}$/)

const Attribut = z.string().trim().min(1).max(BORNES_STRUCTURE.attributMax)   // libellé libre, comme la maquette
export const ValueObject = z.strictObject({
  cle: CleValueObject,                                                         // stable : la vue Ensemble et l'historique s'y fient
  nom: z.string().trim().min(1).max(BORNES_STRUCTURE.nomMax),
  cardinalite: z.enum(CARDINALITES),
  attributs: z.array(Attribut).max(BORNES_STRUCTURE.attributs).default([]),
})
export const Structure = z.strictObject({
  revision: z.number().int().min(0).default(0),                                // contrôle de version (§ 3.2)
  attributs: z.array(Attribut).max(BORNES_STRUCTURE.attributs).default([]),    // racine de l'agrégat
  valueObjects: z.array(ValueObject).max(BORNES_STRUCTURE.valueObjects).default([]),
  references: z.array(DmId).max(BORNES_STRUCTURE.references).default([]),      // autres données maîtres, par ID
})
// DonneeMaitre gagne : structure: Structure.default({ revision: 0, attributs: [], valueObjects: [], references: [] })
```

- Un attribut reste **un libellé libre** en V1, comme dans la maquette validée : la clé, le type ou les valeurs possibles s'écrivent dans le texte
  (« Statut : actif, inactif »). Pas de type de donnée, pas d'obligation : Cadre n'est pas un outil de modélisation (D1 d'UX-E23).
- Pas de face cible pour la structure en V1 (la circulation en a une, la structure n'en a pas besoin pour l'instant).
- Bornes : 20 références suffisent (le plafond est de 10 données actives, les retirées restent citées).

### 2.2 Cohérence (`domaine/src/donnees-maitres.ts`, fonction pure `erreursStructure`)

| Code | Règle |
| --- | --- |
| `cle_dupliquee` | deux Value objects avec la même clé |
| `nom_duplique` | deux Value objects au même nom (sans casse ni accents) |
| `reference_a_soi` | une donnée ne se référence pas elle-même |
| `reference_inconnue` | l'ID ne désigne pas une donnée maître existante (contrôlé par la commande, qui lit le dépôt) |

Nettoyages faits à l'écriture, sans refus : références en double retirées, attributs en double (même libellé exact) retirés dans chaque bloc,
espaces en trop retirés (zod `trim`).

**RG-DMS-01** : une référence se pose vers une donnée **active**. Une donnée retirée **après coup** reste citée ; la lecture la marque « retirée »
(signal, pas une erreur). Réenregistrer une structure qui cite déjà une donnée retirée est permis (on ne force pas l'utilisateur à la retirer).

**RG-DMS-02** : retirer une donnée maître citée par d'autres n'est jamais refusé (comme le maître multiple : un signal, jamais un blocage).

### 2.3 Calculs à la lecture

| Fonction | Règle |
| --- | --- |
| `referencesResolues(donnee, index)` | pour chaque ID : `{ id, titre, statut }` lus dans l'index ; donnée absente (supprimée à la main) : `{ id, titre: null, statut: null }`, jamais une erreur |
| `referenceePar(id, donnees)` | les données qui citent celle-ci, actives d'abord puis retirées, par ID (vue Ensemble, Q1 tranchée oui le 17 décembre) |
| `comptesStructure` | `{ attributs, valueObjects, references }` pour la liste et la vue Ensemble (« 4 Value objects ») |

Les deux premières vivent dans la requête (elles lisent l'index), la troisième dans le domaine.

## 3. Commande et lecture

### 3.1 Routes (format de la refonte d'API, entrées dans `CHEMINS`)

| Opération | Méthode et chemin | Entrée | Sortie | Droits |
| --- | --- | --- | --- | --- |
| `enregistrerStructure` | `PATCH /master-data/:id/structure` | `{ revision, attributs, valueObjects, references }` | `{ revision }` | architecte, extension Architecture |
| `lireDonneeMaitre` (existe) | `GET /master-data/:id` | `id` | `FicheDonneeMaitre` + `structure` (§ 3.3) | tout rôle reconnu |
| `listerDonneesMaitres` (existe) | `GET /master-data` | inchangé | `LigneDonneeMaitre` + `valueObjects: number` | tout rôle reconnu |

Corps borné à 64 Ko, limite stricte 20 par minute (comme `enregistrerCirculation`). Commande déclarée au catalogue (nature : écriture, effet :
la donnée elle-même) ; OpenAPI régénéré ; client front régénéré (`api/genere/chemins-commandes.ts`).

**Assistant et MCP** : la lecture passe par `lireDonneeMaitre`, déjà ouverte. L'écriture de la structure est **fermée à l'assistant en V1**, comme
les gestes de l'éditeur de circulation (ligne ajoutée à la liste d'exclusion de `commandes-assistant.ts`, en ajout seul, fichier partagé).

### 3.2 Règles de l'écriture (`application/src/commandes/enregistrer-structure.ts`)

Dans l'ordre, comme `enregistrerCirculation` :

1. `autoriser(deps, 'enregistrerStructure', id)` puis `exigerArchitecture` (403 `extension_inactive`).
2. Relecture zod de l'entrée (`Structure` sans `revision`), sinon 422 `validation` avec le champ fautif.
3. Hors verrou : chaque référence **nouvelle** (absente de la structure stockée) doit désigner une donnée maître active (`reference_inconnue`, 422).
4. Sous verrou (`enEcriture`) : relire la donnée ; retirée : `etat_incompatible` (409) ; `revision` reçue ≠ révision stockée :
   `conflit_version` (409, avec la révision courante et l'auteur de la dernière version) ; `erreursStructure` (422, premier code) ; nettoyages ;
   rien de changé : aucune écriture, on rend la révision courante ; sinon révision + 1, `enregistrer` avec la note `enregistrerStructure`.

Les clés des Value objects sont données par le front (il les crée, `vo_n`) ; le serveur les contrôle (motif, unicité), il ne les réécrit pas.
Renommer la donnée ne touche pas à la structure. Retirer ou restaurer une donnée ne touche pas aux structures qui la citent.

### 3.3 Sorties (`application/src/requetes/donnees-maitres.ts`, ajout)

```ts
VueStructure = {
  revision, attributs: string[],
  valueObjects: { cle, nom, cardinalite, attributs: string[] }[],
  references: { id: DmId, titre: string | null, statut: 'active' | 'retiree' | null }[],
  referenceePar: { id, titre, statut }[],  // calculé (Q1), lecture seule
}
FicheDonneeMaitre += { structure: VueStructure, gestes.enregistrerStructure: GesteDonneeMaitre }
LigneDonneeMaitre += { valueObjects: number }
```

Le geste `enregistrerStructure` suit la règle des autres écritures de la fiche : refusé `role` pour un non-architecte, `retiree` pour une donnée
retirée, `extension_inactive` sinon.

## 4. Droits : chacun ne voit que ses données

- **Lecture** : celle de la fiche, inchangée (`lireDonneeMaitre` : tout rôle reconnu, extension Architecture). Les données maîtres ne sont pas
  rangées par portefeuille (UX-E23 § 9) : tout utilisateur reconnu les voit toutes. La structure ne dit rien de plus que la fiche.
- **Références** : on ne rend que l'ID, le titre et le statut de la donnée citée, jamais son contenu. Une donnée citée qu'on ne peut pas lire
  (extension coupée entre-temps, fichier supprimé) rend `titre: null`.
- **Applications de la vue Ensemble** : déjà servies par la circulation, avec le titre masqué (`null`) pour une application que l'utilisateur ne
  peut pas lire (`objetVisible`). Rien de nouveau.
- **Écriture** : architecte seulement (`PERMISSIONS.enregistrerStructure = ARCHITECTE`), contrôlée dans le use case, jamais dans la route ni le front.
  Les refus sont journalisés comme les autres (`autoriser`).
- Le modèle (IA) n'écrit jamais la structure : pas de route IA en V1 ; si un jour l'IA propose une structure, ce sera une proposition validée par
  l'utilisateur puis écrite par cette commande.

## 5. Front, maquette et jeux

- **Front** (après le versement du fil maquette dans `lot/mobile-pwa`, pour ne pas toucher ses fichiers avant) :
  `pages/donnees-maitres/[id].vue` lit `fiche.structure` au lieu de `structureDe(titre)` ; `StructureDonnee.vue` « Enregistrer » appelle
  `enregistrerStructure` avec la révision, relit la fiche, dit « modifié entre-temps, rechargez » sur `conflit_version` ; le choix d'une référence
  propose les données actives par **ID** (titre affiché) ; une référence retirée s'affiche en grisé avec « retirée ». `VueEnsemble.vue` lit
  `fiche.structure` (pétales, références). La note « Structure simulée… » disparaît ; « + Modifier la structure » suit le geste servi.
- **Structure vide** : le serveur rend une structure vide. Pour garder l'aide de la maquette, le front **propose** en édition un brouillon de départ
  (« Identifiant … (clé) », « Statut », Value object « Identité ») ; rien n'est écrit avant « Enregistrer ».
- `utils/donnees-maitres-structure.ts` garde les fonctions pures d'édition ; le `CATALOGUE` fictif part dans le scénario de maquette.
- **Maquette** : `scenario-donnees-maitres.ts` enregistre la structure des huit données Distrinova par la vraie commande, à partir de l'ancien
  `CATALOGUE` (références converties de titres en ID).
- **Seeds** : Hélianthe (DM-01 à DM-04 : Patient, Séjour, Prescription, Agent) reçoit une structure par les scripts de seeds existants ;
  Lumenor n'a pas de données maîtres, rien à faire.

## 6. Conversion des données

Aucune migration. `structure` a une valeur par défaut (vide, révision 0) : les fichiers existants se lisent sans changement. `sansDonneeMaitreVide`
omet `structure` tant qu'elle est vide (révision 0, trois listes vides), donc **aucun fichier existant ne change** à la relecture ni à l'export.
`ETAPES_MIGRATION` inchangé. Les références simulées par titre (maquette) ne sont jamais stockées : rien à convertir.

## 7. Découpage

| Étape | Contenu | Tests ciblés |
| --- | --- | --- |
| T1 domaine | `Structure`, `ValueObject`, bornes, défaut, `erreursStructure`, nettoyages, `comptesStructure`, omission dans le fichier ; sections « Structure des données maîtres » dans `typage.md` et `stockage.md` | `domaine/tests/donnees-maitres-structure.test.ts` |
| T2 écriture | `enregistrerStructure` (§ 3.2), permission, note d'écriture, catalogue | `application/tests/donnees-maitres-structure.test.ts`, `controle-acces` |
| T3 lecture et API | `VueStructure`, fiche et ligne enrichies, route, `CHEMINS`, OpenAPI, liste d'exclusion de l'assistant | `api/tests/donnees-maitres.test.ts`, dérive OpenAPI |
| T4 front | vues Structure et Ensemble sur l'API, conflit de version, brouillon de départ | `front/tests/donnees-maitres-structure.test.ts`, `gardes-api`, `cles-i18n` |
| T5 maquette et seeds | scénario Distrinova par la vraie commande, Hélianthe, captures comparées aux PNG v5 | `maquette/tests/donnees-maitres.test.ts` (vitest depuis la racine) |
| T6 relecture | Opus : sécurité, droits, règles, accessibilité, tests | — |

**Branche** : partie de `lot/mobile-pwa` **après** le versement du fil maquette (branche `claude/project-thread-h2jbpv`). T1 à T3 ne touchent aucun
fichier front et peuvent commencer avant ; T4 attend ce versement. Un seul travail serveur à la fois.

**Fichiers partagés touchés, en ajout seul** : `objets/donnee-maitre.ts`, `donnees-maitres.ts` (domaine), `requetes/donnees-maitres.ts`,
`permissions.ts`, `composition.ts`, `chemins.ts`, `routes-donnees-maitres.ts`, `commandes-assistant.ts`. Aucun fichier des schémas C1/C2
(`schemas*.ts`, `EditeurSchema*.vue`) n'est touché.

## 8. Questions au porteur (une à la fois)

**Q1 — Montrer aussi « référencée par » ? TRANCHÉE le 17 décembre (porteur) : oui, calculé par le serveur.** Exemple : Client cite Commande. Faut-il que la vue Ensemble de **Commande**
montre aussi « référencée par Client », calculé par le serveur, en lecture seule ? Proposé : **oui**, calculé (rien de saisi en double), affiché en
bas de la vue Ensemble à côté des références, avec un style distinct. Sans cela, une donnée ne voit pas qui dépend d'elle.

Le front l'affiche en bas de la vue Ensemble, avec un style distinct des références sortantes, sans geste.

Questions suivantes, à poser seulement si le porteur veut aller plus loin (sinon les choix proposés s'appliquent ; la LLD est close) :

- Q2 — Attributs : libellé libre en V1 (proposé), ou une case « clé » à part ?
- Q3 — Structure de départ d'une donnée nouvelle : brouillon proposé par le front, non enregistré (proposé), ou structure vide sans aide ?

## 9. Reporté

- Structure cible (face actuelle et cible, comme la circulation).
- Type, obligation et valeurs possibles d'un attribut.
- Proposition de structure par l'IA (à partir d'un document), validée puis écrite par la commande.
- Lien d'un attribut à une application (« qui renseigne quoi ») : à voir avec la cartographie des API et des événements, si elle vient un jour.
