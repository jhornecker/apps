# LLD : serveur des données maîtres (UX-E23-F03)

Le porteur a figé les PNG le 14 décembre 2026 (dossier projet `donnees-maitres/` : 01 liste, 02 fiche Client, 02b fiche Prestataire), puis validé
la maquette (PR 206 dans E05, éditeur complet choisi le 14 décembre à 13 h 44) et demandé d'enchaîner sur le serveur (« ok tu peux enchainer sur le
serveur dès que c'est remonté », 13 h 54). Ce document dit ce que la maquette simule, ce que le serveur fait à la place, la conversion et les étapes.

Méthode : pas d'ADR de projet ; les choix sont écrits ici et dans `backlog/ux/UX-E23-donnees-maitres/`. Dev sur une branche partie de la branche API
(`claude/project-thread-h83zqy`), au format de la refonte d'API (chemins en anglais, gestes en dernier segment, code et champs en français).
Données fictives, droits appliqués par le serveur, tests ciblés à chaque étape.

## 0. En bref

- **Un nouveau type d'objet `donnee_maitre`** (ID `DM-01`), un fichier `.md` par donnée dans `donnees-maitres/`, historique et export comme les
  autres types. Plafond de **10 données actives** par client (D1 du porteur).
- **Le graphe de circulation est un schéma du composant commun** (UX-E22) : mêmes `ElementSchema` et `RelationSchema` (positions, technologies,
  mode), même disposition (`dispositionDe`), même écart (`ecartSchemas`), même mise en page par l'IA. Il est **embarqué dans le fichier de la donnée**
  (actuel et cible), pas dans des pièces jointes : pas de pptx, pas de second fichier. Aucune seconde version du code d'UX-E22.
- **Rien n'est saisi en double, tout se calcule** (§ 2.3) : le rôle d'un flux vient de son libellé (« Crée », « Modifie », « Lit ») ; le **système
  maître est coché à la main sur sa boîte** (Q1 tranchée le 14 décembre, § 8) ; l'état (un maître = vert, plusieurs = orange, aucun = gris), les comptes et le nombre
  d'applications sont calculés par le serveur à la lecture.
- **Signal, jamais blocage** : plusieurs maîtres n'empêchent aucune écriture (D5).
- **Aucun lien avec la carte des capacités ni avec la notion de bounded context** (décision du porteur, 14 décembre, 13 h 27). Le domaine de
  rattachement est un simple libellé.
- Lecture pour tout rôle reconnu, écriture par l'architecte, extension Architecture requise (comme la rubrique du menu).

## 1. Inventaire : ce que la maquette simule

| # | Sujet | Maquette (front, `packages/front/app/`) | Serveur aujourd'hui |
| --- | --- | --- | --- |
| S1 | Les 8 données (nom, description, résumé, domaine) | Tableau fixe `DONNEES_MAITRES` (`utils/donnees-maitres-simule.ts`), jeu Distrinova | Rien |
| S2 | Graphe de départ | `grapheDe()` : donnée au centre, écrivains à gauche, lecteurs à droite | Rien |
| S3 | Maîtres | Drapeau `maitre` posé à la main dans le tableau fixe (toujours sur un flux « crée ») | Rien |
| S4 | État vert / orange, comptes, nombre d'applications | `etatMaitre`, `comptesRoles`, `applicationsDe` (front) | Rien |
| S5 | Rôle d'un flux (couleur) | `habillageEtat()` : libellé « Crée » / « Modifie » / « Lit » | Rien |
| S6 | Enregistrer le graphe | `sessionStorage` du navigateur | Rien |
| S7 | Recherche de la liste | `filtrerDonnees` (nom, domaine, sans casse ni accents) | Rien |
| S8 | « + Ajouter une donnée maître » | Bouton désactivé | Rien |
| S9 | Cible, calques, mise en page, export | Éditeur commun (UX-E22) : cible en mémoire, mise en page locale | Serveur UX-E22 en cours (branche `claude/project-thread-epujea`) |

Ce qui sert tel quel : le composant `EditeurSchemaToile` et la prop `habillage` (front, PR 206), le domaine des schémas d'UX-E22
(`domaine/src/schemas.ts`, `schemas-ecart.ts`, `schemas-mise-en-page.ts`), la recherche du référentiel pour lier une boîte à une application, les
lectures de notation pour les calques TIME et Criticité, le verrou d'écriture (`enEcriture`), l'historique et l'export du dépôt.

## 2. Modèle cible

### 2.1 Type et identifiant

- `TYPES_OBJET` gagne `donnee_maitre` ; `DmId = id('DM', /^DM-\d{2,}$/)` dans `domaine/src/id.ts`, ajouté à `ObjetId` et à la table des ID par type.
  Les tables `Record<TypeObjet, …>` (25 environ) suivent ; le compilateur les liste. Dossier `donnees-maitres/`.
- Cycle de vie : `active` → `retiree` → `active` (`cycles-de-vie.ts`). Une donnée retirée ne compte plus dans le plafond, reste lisible et
  restaurable. Pas de suppression en V1.
- Aucun couple de liens en V1 (`couples.ts` inchangé) : les applications sont citées par les boîtes du graphe (`ElementSchema.application`).

### 2.2 Schéma (`domaine/src/objets/donnee-maitre.ts`)

```ts
export const DonneeMaitre = baseObjet.extend({            // id, type, titre (= nom), statut, cree_le, cree_par, commentaires… comme les autres types
  type: z.literal('donnee_maitre'),
  id: DmId,
  statut: z.enum(['active', 'retiree']),
  description: z.string().trim().max(600).default(''),     // « Ce que ça décrit », fiche
  resume: z.string().trim().max(80).default(''),           // une ligne, liste (retour de comparaison du 14 décembre)
  domaine: z.string().trim().min(1).max(60),               // libellé libre (D2)
  circulation: Circulation,                                // graphe actuel
  circulationCible: Circulation.nullable().default(null),  // cible, facultative
})
export const Circulation = z.strictObject({
  elements: ContenuSchema.shape.elements,                  // ElementSchema d'UX-E22, positions comprises
  relations: ContenuSchema.shape.relations,                // RelationSchema d'UX-E22
  revision: z.number().int().min(0).default(0),            // contrôle de version de la face (§ 3.2)
  genese: z.strictObject({ le: DateIso, par: Personne }).nullable().default(null),
  maitres: z.array(CleElement).max(40).default([]),        // clés des boîtes cochées « maître » (Q1), hors ElementSchema d'UX-E22
})
```

- Champs YAML en `snake_case` (`circulation_cible`), clés vides omises (`circulation_cible` tant que nulle, `resume` vide).
- **Contrôle de cohérence** `erreursCirculation(contenu)` (domaine, fonction pure, codes neutres) : celui d'UX-E22 avec ses propres types permis
  `TYPES_CIRCULATION = ['systeme', 'application', 'externe']` et **exactement une boîte `systeme`**, la donnée elle-même (`systeme_unique`, code
  existant). Schéma libre pour le reste (flux vers soi, flux en double permis, comme UX-E22 Q1). Bornes d'UX-E22 (40 boîtes, 80 flux).
  Maîtres : chaque clé de `maitres` désigne une boîte existante (`maitre_inconnu`), jamais la boîte centrale (`maitre_sur_donnee`) ; doublons
  retirés à l'écriture. Retirer une boîte retire sa clé (même écriture, fait par la commande, pas par le client). La case est posée **hors**
  `ElementSchema` : le composant commun d'UX-E22 n'est pas modifié.
- À la création, le graphe vaut la seule boîte centrale (`cle: 'donnee'`, nom = titre, `type: 'systeme'`, sans position). Renommer la donnée
  renomme la boîte centrale (même écriture).

### 2.3 Calculs à la lecture (`domaine/src/donnees-maitres.ts`, fonctions pures)

| Fonction | Règle |
| --- | --- |
| `roleDuFlux(libelle)` | `cree`, `modifie`, `lit` si le libellé normalisé (sans casse, accents ni espaces en trop) vaut « crée », « modifie », « lit » (et « cree »). Sinon `null` : flux libre, dessiné neutre. Les libellés reconnus sont une liste du domaine, jamais traduite à la lecture. |
| `maitresDe(donnee)` | **RG-DM-01** : les boîtes dont la clé figure dans `circulation.maitres`, cochées à la main (Q1). Indépendant des flux : une boîte maître sans flux « crée » reste maître. Une application citée par deux boîtes cochées compte une fois. |
| `etatMaitre` | `aucun` (0), `unique` (1), `plusieurs` (≥ 2). Orange = signal, jamais un refus (**RG-DM-02**). |
| `comptesRoles` | nombre de flux par rôle (`cree`, `modifie`, `lit`), flux libres non comptés. |
| `applicationsDe` | nombre d'applications distinctes citées par les boîtes (centre exclu). |
| `plafondAtteint` | **RG-DM-03** : 10 données `active` (constante `MAX_DONNEES_MAITRES`, un seul endroit). |

La maquette marquait le maître à la main dans son tableau fixe (S3) ; le serveur garde ce principe (Q1) et le rend éditable par une case.

### 2.4 Domaines de rattachement

Libellé libre (D2), comparé sans casse ni accents pour la recherche. La lecture de la liste rend `domaines` (libellés distincts déjà utilisés) pour
proposer une saisie cohérente. Pas de paramétrage des domaines en V1.

## 3. Commandes et lectures

### 3.1 Routes (format de la refonte d'API, entrées dans `CHEMINS`)

| Opération | Méthode et chemin | Entrée | Sortie | Droits |
| --- | --- | --- | --- | --- |
| `listerDonneesMaitres` (lecture) | `GET /master-data` | `q` (≤ 80), `statut` (`active` par défaut, `retiree`, `toutes`) | `ListeDonneesMaitres` (§ 3.3) | tout rôle reconnu |
| `lireDonneeMaitre` (lecture) | `GET /master-data/:id` | `id` | `FicheDonneeMaitre` (§ 3.3) | tout rôle reconnu |
| `creerDonneeMaitre` | `POST /master-data` | `{ titre, domaine, description?, resume? }` | `{ id }` | architecte |
| `modifierDonneeMaitre` | `PATCH /master-data/:id` | `{ titre?, domaine?, description?, resume? }` | `{ id }` | architecte |
| `enregistrerCirculation` | `PATCH /master-data/:id/circulation` | `{ face: 'actuel' \| 'cible', revision, contenu: ContenuSchema, maitres: CleElement[] }` | `{ revision }` | architecte |
| `retirerCibleCirculation` | `DELETE /master-data/:id/circulation/target` | `id` | `{ ok }` | architecte |
| `proposerMiseEnPageCirculation` | `POST /master-data/:id/circulation/propose-layout` | `{ contenu, consigne?, precedente? }` | `{ degrade, positions, explication }` | architecte ; n'écrit rien |
| `retirerDonneeMaitre` | `POST /master-data/:id/retire` | `id` | `{ id }` | architecte |
| `restaurerDonneeMaitre` | `POST /master-data/:id/restore` | `id` | `{ id }` | architecte |

Toutes passent par `autoriser(action, objet)` dans le use case, exigent l'extension Architecture (`extension_inactive` sinon, 403) et sont
déclarées au catalogue (nature, effets) ; l'OpenAPI est régénéré. Les lignes de `commandes-assistant.ts` sont demandées au fil « Refonte API »
(fichier partagé, je n'y touche pas).

### 3.2 Règles des écritures

- **Création** : titre unique parmi les données actives (sans casse ni accents, `titre_deja_pris`, 409) ; plafond (`plafond_donnees_maitres`, 409,
  paramètres `max`) ; ID suivant (`DM-01`…), graphe = la boîte centrale.
- **Enregistrer la circulation** : `erreursCirculation` (422, codes), chaque `application` d'une boîte existe dans l'index et est lisible par
  l'utilisateur (`application_inconnue`, 422), **contrôle de version** : `revision` reçue = révision stockée de la face, sinon `conflit_version`
  (409, avec la révision courante), puis révision + 1. La boîte centrale garde la clé `donnee` et le nom de la donnée (le serveur les rétablit, il ne
  refuse pas). Positions arrondies au pas d'UX-E22. Rien de changé : aucune écriture.
- **Cible** : même règles, face `cible` ; `retirerCibleCirculation` la remet à nul.
- **Mise en page par l'IA** : appelle le cœur d'UX-E22 (`proposerMiseEnPage(contenu, consigne, precedente)`, garde-fous du code, dégradé = mise en
  page classique). **Prérequis** : que le fil « Concevoir le serveur de l'éditeur de graphe » expose ce cœur sans l'initiative (aujourd'hui
  `EntreeProposerMiseEnPage.initiative` sert au droit et à la trace). Même chose plus tard pour l'import d'image (demande du porteur du 14 décembre,
  portée par ce fil-là).
- Notes d'écriture : `creerDonneeMaitre`, `modifierDonneeMaitre`, `enregistrerCirculation` (avec la face), `retirerCibleCirculation`,
  `retirerDonneeMaitre`, `restaurerDonneeMaitre`. `modifiable.ts` : titre, domaine, description, résumé (le graphe passe par sa commande).

### 3.3 Sorties (schémas zod, `application/src/requetes/donnees-maitres.ts`)

```ts
LigneDonneeMaitre = { id, titre, resume, domaine, statut, etat: EtatMaitre, maitres: { application, titre }[], applications: number }
ListeDonneesMaitres = { lignes, total, max, domaines: string[], gestes: { creer: Geste } }          // creer refusé : role | plafond | extension_inactive
FicheDonneeMaitre = {
  id, titre, description, resume, domaine, statut,
  etat, maitres: { application, titre }[], comptes: { cree, modifie, lit }, applications: number,
  circulation: { elements, relations, revision, genese, disposition: Disposition, roles: (RoleFlux | null)[] },  // roles : un par relation
  cible: { …même forme… } | null, ecart: EcartSchemas | null,
  derniereVersion: { le, par },
  gestes: { modifier, enregistrer, proposerMiseEnPage, retirer, restaurer },
}
```

- Le titre d'une application vient de l'index ; une application que l'utilisateur ne peut pas lire, ou supprimée, garde son ID et le titre
  « non disponible » (`maitres[].titre: null`), jamais une erreur.
- Le front n'a plus à calculer ni rôle, ni maître, ni état, ni comptes : `habillageEtat` lit `roles` et `maitres` de la fiche pour l'état
  enregistré, et garde le seul calcul local de l'aperçu pendant l'édition (un flux ajouté prend sa couleur avant l'enregistrement, comme
  dans la maquette). Le serveur fait foi au rechargement.

## 4. Front

- Client `app/api/donnees-maitres.ts` (+ `.types.ts`), une fonction par opération ; `gardes-api` mis à jour.
- `pages/donnees-maitres/index.vue` et `[id].vue` lisent l'API ; « + Ajouter une donnée maître » ouvre un `Dialogue` (titre, domaine avec
  propositions `domaines`, résumé, description) quand `gestes.creer` est permis ; un stylo sur le bandeau de la fiche (`modifier`).
- `EditeurCirculation.vue` : état de départ = `circulation` de la fiche ; « Enregistrer » appelle `enregistrerCirculation` avec la révision,
  relit la fiche ; `conflit_version` dit « modifié entre-temps, rechargez » (texte existant d'UX-E22 si elle en pose un). Cible : enregistrée
  par la même commande. **Case « Système maître »** (Q1) : dans `EditeurCirculation.vue` (pas dans le panneau commun d'UX-E22), visible
  quand une boîte autre que la donnée est choisie ; cochée, la boîte prend la marque maître (prop `habillage.marques` déjà versée) et
  l'état vert/orange se recalcule ; envoyée avec le graphe. Ajoutée d'abord à la maquette (étape M0). Mise en page par l'IA : bouton d'UX-E22 quand il existera dans l'éditeur commun.
- `utils/donnees-maitres-simule.ts` est retiré (sauf la partie habillage, déplacée dans `utils/donnees-maitres.ts`).

## 5. Maquette et jeux

- `packages/maquette` : le jeu Distrinova (`jeu.json`) reçoit les 8 données de la maquette (S1, S2) au nouveau format, avec positions.
- **Test de concordance** (`packages/maquette/tests/donnees-maitres.test.ts`) : liste, fiche, création, refus du plafond, enregistrement avec
  conflit de version, relecture, sur le faux serveur et le vrai.
- Seeds de démo (Lumenor, Hélianthe) : 6 à 8 données chacun, dont un cas orange (Prestataire à Lumenor : Gestion sinistres et Portail experts) —
  à faire en fin de lot, scripts de seeds existants.

## 6. Conversion des données

Aucune : le type est nouveau. Aucun fichier existant ne change. `ETAPES_MIGRATION` inchangé.

## 7. Découpage

| Étape | Contenu | Tests ciblés |
| --- | --- | --- |
| M0 maquette | case « Système maître » dans `EditeurCirculation.vue` (simulée, session), PR vers E05 | `front/tests/donnees-maitres-simule.test.ts` |
| M1 domaine | `DmId`, type, schéma, cycle de vie, `erreursCirculation`, calculs § 2.3, tables par type | `domaine/tests/donnees-maitres.test.ts` |
| M2 écriture | commandes § 3.1-3.2, permissions, stockage (dossier, format YAML, export), notes d'écriture | `application/tests/donnees-maitres.test.ts`, `controle-acces` |
| M3 lecture et API | requêtes § 3.3, routes, `CHEMINS`, catalogue, OpenAPI | `api/tests/donnees-maitres.test.ts`, test de dérive OpenAPI |
| M4 front | client, pages sur l'API, dialogue de création, enregistrement réel | `front/tests/donnees-maitres*.test.ts`, `gardes-api`, `cles-i18n` |
| M5 maquette | jeu Distrinova, concordance, captures comparées aux PNG | `maquette/tests/donnees-maitres.test.ts` |
| M6 IA | `proposerMiseEnPageCirculation` sur le cœur d'UX-E22 | après exposition du cœur par UX-E22 |
| M7 relecture | Opus : sécurité, droits, règles, accessibilité, tests | — |

**Dépendance** : M1 importe `ElementSchema`, `RelationSchema`, `ContenuSchema`, `dispositionDe`, `ecartSchemas` dans leur version d'UX-E22
(positions, technologies, mode). M1 part donc de la branche API **après** le versement d'UX-E22-F01 à F03 (branche `claude/project-thread-epujea`),
ou d'un commit de cette branche si le fil « Refonte API » le préfère.

**Frontière des fichiers avec le fil de l'éditeur de graphe** : je ne touche ni `domaine/src/schemas*.ts`, ni `application/src/commandes/schemas*.ts`,
ni `routes-schemas.ts`, ni `EditeurSchema*.vue` sauf la prop `habillage` déjà versée. Ce fil-là expose le cœur de la mise en page sans initiative
(accord du 14 décembre, LLD éditeur § 2.9, commit 18ce25ed) : `proposerMiseEnPage(deps, { auteur, objet, contenu, consigne?, precedente? })`,
et plus tard l'import `reconstruireSchema(deps, { auteur, objet, fichier, niveau?, consigne?, marques? })` où `marques: ['maitre']` renvoie
`{ maitre: cle[] }` en proposition, sans rien écrire. Je les appelle depuis mes commandes, avec mes droits. `chemins.ts` et `permissions.ts`
sont partagés : ajouts seuls de part et d'autre. Sur `EditeurSchemaToile.vue`, son lot 3 remplace les lignes des flux par des polylignes
(boucles) et garde la prop `habillage`. Fichiers partagés touchés de mon côté, en ajout seulement : `id.ts`, `objets/index.ts`,
`cycles-de-vie.ts`, `modifiable.ts`, `export.ts`, `chemins.ts` (API), `permissions.ts`, `menu.ts` (déjà fait).

## 8. Question au porteur

**Q1 — Qui est maître ? TRANCHÉE le 14 décembre (porteur)** : une **case « maître » cochée à la main** sur la boîte, indépendante des flux.
Plusieurs boîtes cochées = orange, aucune = gris. Proposé et non retenu : déduire le maître du flux « Crée ».
**Précision du porteur (14 décembre)** : sauf si le maître est indiqué sur l'image importée. Quand le graphe est reconstruit par l'IA depuis une
image ou une diapositive (import porté par le fil de l'éditeur de graphe), le maître lu sur l'image est **proposé** : la proposition de l'import
porte, en plus du graphe, une liste `maitres` de clés de boîtes (même forme que `Circulation.maitres`, mêmes contrôles). L'éditeur affiche ces
cases déjà cochées dans l'aperçu ; rien n'est écrit avant que l'utilisateur valide puis enregistre (le code écrit, jamais le modèle). Demande
à transmettre au fil de l'éditeur de graphe : que sa sortie d'import d'image puisse renvoyer des marques propres à l'appelant (ici `maitres`).

## 9. Reporté

- Liens au référentiel (fiche application « données dont je suis maître », recherche plein texte) : V2, par un couple de liens dérivé du graphe.
- Paramétrage des domaines, droits par portefeuille, données de plusieurs domaines.
- Import d'une image ou d'une diapositive pour reconstruire le graphe : porté par le fil de l'éditeur de graphe, branché ici quand il existe, maître proposé compris (§ 8).
