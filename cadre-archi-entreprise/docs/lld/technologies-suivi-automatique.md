# LLD — UX-E43 · Suivi automatique endoflife.date et bloc « À traiter » des technologies

**Epic** : `backlog/ux/UX-E43-technologies-suivi-automatique/EPIC.md` · **Spec** : message du porteur du 18 décembre 2026 (« Technologies : fiche latérale et endoflife.date automatisé ») · **Maquette** : branche `claude/project-thread-6rc6sa` (3 commits, non versée : panneau latéral, bloc « À traiter » calculé côté front, version en double refusée, « Synchroniser » dans un menu) · **Remplace en partie** : [UX-E10-F05](UX-E10-F05.md) (N5-3), [UX-E10-F15](UX-E10-F15.md) (N15-6, N15-8), [UX-E10-F04](UX-E10-F04.md) (encadré « Dates saisies à la main »).

Pas d'ADR. Une conversion de données (§ 6), jouée à blanc d'abord. Garde-fous de sécurité **inchangés** (`docs/securite` : https, 10 s, 1 Mo, zod, aucune donnée du référentiel envoyée, double verrou `CADRE_ENDOFLIFE` / `synchronisationAuto`).

Principe : **la source travaille, l'architecte traite les exceptions**. Tout ce que l'écran affiche (liste « À traiter », raisons, tris, applications impactées, gestes) est calculé par le serveur ; le front affiche.

---

## 1. Inventaire (base `lot/mobile-pwa`, plus la maquette `6rc6sa`)

| Élément | Où | Aujourd'hui | Cible |
| --- | --- | --- | --- |
| Modèle `Technologie`, `VersionTechnologie` | `domaine/src/objets/technologie.ts` | `produitEndoflife`, `suiviEndoflife: 'manuel'`, versions avec `source` `endoflife` / `manuelle`, `valeurSource` (correction), `position`, `synchroniseeLe`, `finModifieeLe` | 4 champs ajoutés (§ 2) ; rien de retiré |
| Proposition de produit | `domaine/src/rattachement.ts` `propositionProduit` | `verifie: true` aussi pour le **produit le plus proche** (distance d'édition) | Distinguer `exacte` (nom deviné présent dans la liste) : seule une proposition exacte rattache d'office (R1) |
| Création | `application/commandes/creer-technologie.ts` | Sans produit ni `manuel` : « non rattachée » (N15-6) | Rattachement automatique si proposition exacte (R1) |
| Synchronisation | `domaine/src/cycle-de-vie.ts` `synchroniserTechnologie`, `application/commandes/synchroniser-technologies.ts`, `api/src/planificateur.ts` (vérification toutes les 6 h, passage tous les 7 jours) | Met à jour les dates ; nouvelles versions **signalées, non ajoutées** (`nouvellesVersions`, N5-3) ; corrigée : seule `valeurSource` change, sans signal à l'architecte | Rattache d'office (R1), ne met à jour que nos versions et n'annonce plus de nouvelles versions (R2), marque « source changée » (R4) |
| Saisie d'une version | `domaine/src/technologies.ts` `enregistrerVersionDans` | Ajout, correction avec motif, retour à la source (`suivreSource`) ; doublon refusé (`ajout`, maquette) | Inchangé ; « Revenir à la source » = `suivreSource` existant ; nouveau geste « Garder ma correction » (R4) |
| Position | `positionnerVersionDans` | Écrit `position` | Efface aussi `positionAConfirmer` (confirmer = repositionner, même valeur permise) |
| Retrait d'une version | `application/commandes/retirer-version.ts` | Refus si utilisée | Inchangé (la synchronisation n'ajoute rien d'elle-même, R2) |
| Écran | `application/requetes/ecran-technologies.ts` | `alerte`, `changements`, `nouvellesVersions`, `manuelles`, `rattachement`, `synchronisation`, catalogue | Nouveau bloc `aTraiter` + en-tête `suivi` ; `alerte`, `changements`, `nouvellesVersions`, `manuelles` retirés en fin de lot (étape T6) ; `rattachement` garde ses lignes pour le dialogue « Choisir… » |
| Panneau | `application/requetes/lire-technologie.ts` | `applicationsImpactees` (maquette, déjà côté serveur), versions avec niveau et applications, `synchroniseeLe` | + `suivi`, + par version `origine`, `positionAConfirmer`, `sourceChangee`, gestes |
| Fiche `/fiches/TEC-…` | front `pages/fiches/[id].vue`, `utils/fiches/configuration.ts`, `utils/ids.ts` | Redirection et retrait faits dans la maquette | Rien côté serveur ; à verser tel quel (T6) |
| Origine d'une version dans le panneau | front `DetailTechnologie.vue` (maquette, ligne `origine`) | **Faux** : « corrigée » dès que `source === 'manuelle'` **ou** `finModifieeLe !== null` ; or `finModifieeLe` date un changement de la source (signal N4-6), pas une correction, et une version d'une technologie suivie à la main n'est pas « corrigée » | Le front lit `origine` servi par le serveur (`origineVersion`, § 2) : `source`, `corrigee` (manuelle avec `valeurSource`) ou `manuelle` |
| Simulé front | `front/app/utils/a-traiter-technologies.ts` | Calcule « À traiter » à partir de l'écran | Supprimé (T6) |
| Bug N10 « Fin de support : redis » | front (ancienne fiche) | Produit affiché sous le libellé « Fin de support » | Disparaît avec la fiche ; le panneau lit `suivi.produit` sous « Suivi » |
| Faux serveur | `maquette/src/serveur.ts` | Pas de source : `synchroniserTechnologies` répond « non disponible en maquette » | Une `SourceCycleDeVieMemoire` à données fixes (fictives) dans la maquette, pour montrer l'ajout avec dates lues et « source changée » (T6) |

---

## 2. Modèle cible

```ts
// VersionTechnologie (ajouts ; tous facultatifs à la lecture, défaut neutre : aucune conversion forcée)
positionAConfirmer: z.boolean().default(false)   // position reprise de la version précédente à l'ajout (R3)
sourceChangeeLe: DateIso.nullable().default(null) // version corrigée dont la source a changé une date depuis la correction (R4)

// Technologie (ajouts)
relueLe: DateIso.nullable().default(null)          // dernière relecture des dates d'une technologie suivie à la main (R6)
```

**Origine d'une version** (calculée, jamais stockée) : `origineVersion(tech, v)` →
- `source` : `v.source === 'endoflife'` ;
- `corrigee` : `v.source === 'manuelle'` et `v.valeurSource !== null` ;
- `manuelle` : le reste (technologie suivie à la main, ou version absente de la source).

**Suivi d'une technologie** (calculé) : `{ mode: 'endoflife' | 'manuel' | 'non_rattachee', produit, aJourLe }`, `aJourLe` = date du dernier passage abouti qui a lu ce produit (journal), sinon le plus récent `synchroniseeLe` de ses versions, sinon nul. Le panneau affiche « endoflife.date · redis · à jour le 14 déc. 2026 » ou « suivie à la main ».

Pas de nouvel état « rattachement à trancher » stocké : c'est `etatRattachement(t) === 'non_rattachee'` sur une technologie active (R1).

---

## 3. Règles calculées par le serveur

### R1 · Rattachement automatique

`propositionProduit(nom, liste)` rend `{ produit, verifie, exacte }`. **Rattachement d'office** seulement si la liste officielle est lue et que le nom deviné (`proposerProduit`) y figure tel quel (`exacte: true`). Un produit seulement « proche » (distance d'édition) reste une proposition : la technologie est « rattachement à trancher ».

- **À la création** (`creerTechnologie`) : sans produit ni `manuel` fourni, proposition exacte → `produitEndoflife` posé, note d'écriture `rattachementAutomatique`. Liste indisponible ou désactivée : rien (N15-3 inchangé), la synchronisation réessaiera.
- **À chaque passage de synchronisation** : avant de lire les produits, les technologies actives « non rattachées » sont proposées contre la liste (déjà en cache 24 h, N15-2) ; les propositions exactes sont posées (identité système, note `rattachementAutomatique`), puis synchronisées dans le même passage.
- Jamais d'office sur une technologie `manuel` (choix explicite de l'architecte), ni si deux technologies actives donnent le même produit exact (cas ambigu, ex. « Java » et « Java SE ») : les deux vont dans « À traiter ».
- Le choix explicite « Pas suivi » et « Choisir… » restent ceux de UX-E10-F15 (`rattacherTechnologie`).

### R2 · On ne suit que nos versions ; un ajout va chercher ses dates à la source

**Tranché par le porteur (Q1, 18 déc.)** : « seules à notre catalogue ». La synchronisation ne met à jour que les versions déjà au catalogue ; elle n'ajoute **jamais** d'elle-même une version de la source. Quand l'architecte ajoute une version (ex. Redis 6), Cadre **va chercher ses dates à la source tout de suite**, sans saisie.

- **Nouvelle requête** `lireCyclesSource({ id })` (tout rôle qui peut ajouter : architecte ; `GET /technologies/{id}/source-cycles`) : technologie rattachée → `lireProduit(produit)` (mêmes garde-fous, même double verrou) → `{ etat: 'lu' | 'indisponible' | 'desactive' | 'non_rattachee', cycles: { cycle, sortie, finRetenue, niveau, auCatalogue }[] }`, triés du plus récent au plus ancien. Le dialogue « + Ajouter une version » les propose (ceux déjà au catalogue grisés) ; le front n'en calcule rien.
- **Ajout** : `enregistrerVersion({ id, cycle, ajout: true, suivreSource: true })` lit le produit **avant** le verrou (comme la synchronisation, N5-7), puis écrit la version avec les dates de la source (`source: 'endoflife'`, `synchroniseeLe` = jour). Cycle absent de la source : refus `cycle_absent_source` (l'architecte peut l'ajouter en `manuelle` avec ses dates et un motif). Source indisponible ou désactivée : la version est ajoutée **sans date**, comme aujourd'hui, et le passage suivant la complète ; l'écran le dit (`dates_en_attente`).
- `nouvellesVersions` du journal (« signalée, non ajoutée ») et son affichage sont **retirés** (lecture des anciens journaux : champ accepté et ignoré). L'écran n'annonce plus les nouvelles versions de la source.

### R3 · Position héritée « à confirmer »

Une version ajoutée (R2) reprend la position de la **version précédente** : la plus récente version positionnée du catalogue dont la sortie (sinon l'ordre des cycles, comparaison numérique) est antérieure. Elle est marquée `positionAConfirmer: true`. Sans version précédente positionnée : `position: null`.

`positionnerVersion` (même valeur comprise) remet `positionAConfirmer` à `false` : c'est le geste « Confirmer ».

### R4 · Dates : la source fait foi, la correction est une exception

- Une version `source` prend toujours les dates de la source (inchangé).
- Corriger à la main une version `source` exige un motif (inchangé, N4-5) ; elle devient `corrigee` (dates saisies retenues, dates de la source gardées dans `valeurSource`).
- « Revenir à la source » = `enregistrerVersion({ suivreSource: true })` existant ; efface aussi `sourceChangeeLe`.
- **Nouveau (Q2 tranchée le 18 déc.)** : quand la synchronisation change une **date** (`sortie`, `finSupportActif`, `finSecurite`, `supportEtendu`, `sansCalendrier`, `finAtteinte`, `supportActifTermine`, `supportEtenduTermine` ; pas `derniereVersion`, pas `lts`) dans `valeurSource` d'une version corrigée, elle pose `sourceChangeeLe = jour`. La version entre dans « À traiter » (qu'elle soit utilisée ou non).
- **Nouveau geste** `garderCorrection({ id, cycle })` (architecte) : efface `sourceChangeeLe`, garde la correction et son motif. Un nouveau changement de la source la fera revenir.

Le signal `referentiel_techno` des applications (N4-6, `finModifieeLe`) ne change pas : il suit la date **retenue**, donc une correction gardée n'en pose pas.

### R5 · Bloc « À traiter » (`aTraiter` de `GET /technologies/ecran`)

Une entrée par sujet, **technologies actives seulement**, triées par gravité puis criticité la plus haute des applications, puis nom :

| Gravité | Type | Quand | Applications | Geste servi |
| --- | --- | --- | --- | --- |
| 1 | `erreur_synchronisation` | Dernier passage : produit en erreur (`produit_inconnu`, `reponse_invalide`, `indisponible` si tous les produits sont en erreur), `catalogue_versions_plein`, ou journal illisible (`journal_invalide`) | — | `produit_inconnu` : « Choisir… » (`rattacherTechnologie`) ; autres : aucun |
| 2 | `hors_support` | Version hors support (`niveauVersion`) utilisée | Applications impactées (`applicationsImpactees`, sans les décommissionnées) | Ouvrir le panneau |
| 3 | `source_changee` | Version `corrigee` avec `sourceChangeeLe` | Applications qui l'utilisent | `revenirALaSource`, `garderCorrection` |
| 4 | `position_a_confirmer` | Version **utilisée** avec `positionAConfirmer` | Idem | `positionnerVersion` (« Confirmer » / changer) |
| 5 | `sans_position` | Version **utilisée** sans position | Idem | `positionnerVersion` |
| 6 | `rattachement` | Technologie non rattachée (proposition approchée, absente ou ambiguë) | — | « Choisir… », « Pas suivi » (`rattacherTechnologie`) avec la proposition |
| 7 | `relecture` | Technologie suivie à la main, **utilisée**, `relueLe` (sinon `creeLe`) de plus de 12 mois (R6) | Idem | `marquerRelue` |

Forme servie :

```ts
EntreeATraiter = {
  type: TypeATraiter, technologie: TecId, titre: string, cycle: CycleTechnologie | null,
  raison: string,               // libellé servi : « hors support depuis août 2024 », « la source annonce le 30 juin 2027 (vous : 31 déc. 2027) », « Redis 7.4 reprend Strategic de 7.2 »
  applications: { id: AppId, titre: string, criticite: Criticite }[],
  proposition: PropositionProduit | null,   // rattachement seulement
  gestes: Record<string, Geste>,           // permis / raison, comme ailleurs
}
ATraiter = { total: number, entrees: EntreeATraiter[] }   // au plus 200 entrées ; total = nombre réel
```

Un lecteur voit la liste (lecture pour tout rôle reconnu, comme l'écran) ; les gestes lui sont refusés (`role`).

### R6 · Technologie suivie à la main

Dates saisies, aucune source. Rappel de relecture **annuel** (12 mois, constante du domaine) seulement si (Q3 tranchée le 18 déc.) une application l'utilise (même logique que R5 : seul l'utilisé réclame un geste). `marquerRelue({ id })` (architecte) pose `relueLe = jour` ; toute saisie de version (`enregistrerVersion`) sur cette technologie pose aussi `relueLe`.

### R7 · En-tête et menu

`synchronisation` (existant) gagne `aJourLe` = date du dernier passage abouti. L'écran l'affiche « endoflife.date · à jour le … ». Le geste `synchroniser` est inchangé ; le front le range dans un menu (maquette faite). Le passage hebdomadaire du planificateur est inchangé (N5-4).

---

## 4. Use cases et API

| Use case | Type | Rôle | Changement |
| --- | --- | --- | --- |
| `creerTechnologie` | commande | architecte | R1 à la création |
| `synchroniserTechnologies` | commande | architecte / système | R1, R4 ; journal `{ …, rattachements: { technologie, produit }[] }`, `nouvellesVersions` retiré |
| `positionnerVersion` | commande | architecte | Efface `positionAConfirmer` |
| `enregistrerVersion` | commande | architecte | Ajout : dates lues à la source (R2), position héritée (R3) ; `suivreSource` efface `sourceChangeeLe` ; pose `relueLe` sur une technologie `manuel` |
| `lireCyclesSource` | **nouvelle** requête | architecte | R2 |
| `garderCorrection` | **nouvelle** commande | architecte | R4 |
| `marquerRelue` | **nouvelle** commande | architecte | R6 |
| `lireEcranTechnologies` | requête | tout rôle | + `aTraiter`, + `synchronisation.aJourLe` ; − `alerte`, `changements`, `nouvellesVersions`, `manuelles` (T6) |
| `lireTechnologie` | requête | tout rôle | + `suivi`, versions + `origine`, `positionAConfirmer`, `sourceChangeeLe`, `gestes` |

Routes : `POST /commandes/garderCorrection` (`{ id: TecId, cycle: CycleTechnologie }`), `POST /commandes/marquerRelue` (`{ id: TecId }`), corps stricts, `bodyLimit` 1 Ko. Permissions ajoutées dans `securite/permissions.ts` (architecte). Catalogue d'API (`docs/api/chemins.md`, règle du 14 déc.) : chemins anglais `/technologies/{id}/versions/{cycle}/keep-correction` et `/technologies/{id}/reviewed` ; les noms de commande restent en français.

Les outils de l'assistant qui lisent l'écran des technologies (`outils-catalogue.ts`) lisent `aTraiter` au lieu de `alerte` (même étape que le retrait, T6).

---

## 5. Sécurité

- Aucun nouvel appel sortant : la liste `all.json` (cache 24 h) et `/api/<produit>.json` sont déjà lues ; le rattachement automatique ne fait qu'utiliser la liste en cache. Double verrou inchangé : réglage désactivé ou `CADRE_ENDOFLIFE=inactif` → ni rattachement automatique, ni ajout.
- Le code écrit, jamais le modèle : rattachements et ajouts passent par `enregistrer` (trace `modifications`, auteur = identité système ou créateur, notes `rattachementAutomatique`, `synchroniserTechnologies`).
- Les données de la source restent validées par zod (`lireReponseEndoflife`) avant toute écriture ; un cycle hors motif rejette la réponse entière (inchangé).
- Droits : toutes les écritures restent réservées à l'architecte (rôle « admin » à l'écran, UX-E41) ; chacun ne voit que ce que l'écran lui sert déjà (les technologies ne sont pas filtrées par portefeuille ; les applications listées sont celles que le rôle lit déjà).

---

## 6. Conversion des données

**Pas de script (décision du porteur, 19 déc.)** : la conversion se fait dans l'application, par la commande « Mettre à jour depuis endoflife.date » (toutes les technologies, ou une seule depuis son panneau ; mêmes droits architecte, même réglage `synchronisationAuto`, trace dans la note de chaque technologie). Règles de conversion :

1. **Rattacher** les technologies actives non rattachées dont la proposition est exacte et unique (R1). Ex. : Redis → `redis`.
2. **Versions manuelles d'une technologie rattachée** (cas Redis « saisie manuelle alors que la source le suit ») : pour chaque version `manuelle` sans `valeurSource` dont le cycle existe dans la source :
   - dates identiques à la source → passe `source: 'endoflife'` (motif effacé) ;
   - **(Q4 tranchée le 18 déc.)** dates différentes → devient `corrigee` : dates saisies gardées, `valeurSource` = source, motif « Saisie reprise avant le suivi automatique » si vide, `sourceChangeeLe` = jour → elle apparaît dans « À traiter » ;
   - cycle absent de la source → reste `manuelle`.
3. Aucune version ajoutée par la conversion (R2).

Le rapport à blanc liste, par technologie : rattachement posé, versions passées à la source, versions devenues corrigées, versions laissées manuelles. Le porteur le relit avant `--appliquer`. Les jeux fictifs (`infrastructure/jeux-demo/*`, `packages/maquette` `jeu.json`, seeds) sont convertis par le même script et versés.

---

## 7. Découpage en étapes

| Étape | Contenu | Fichiers (frontière avec le fil wizards : aucun fichier commun) | Tests ciblés |
| --- | --- | --- | --- |
| T1 Domaine | Champs du § 2, `origineVersion`, `suiviTechnologie`, `propositionProduit.exacte`, plus d'annonce de nouvelles versions dans `synchroniserTechnologie`, R3 à l'ajout, R4 (`sourceChangeeLe`), `garderCorrectionDans`, `aTraiterTechnologies` (R5, R6) | `domaine/src/objets/technologie.ts`, `technologies.ts`, `cycle-de-vie.ts`, `rattachement.ts` (+ tests) | `domaine/tests/technologies*.test.ts`, `cycle-de-vie*.test.ts`, `rattachement*.test.ts` |
| T2 Synchronisation | R1 dans le passage, journal (rattachements, `nouvellesVersions` lu et ignoré) | `application/commandes/synchroniser-technologies.ts`, `retirer-version.ts`, `adaptateurs/fichiers` (journal) | `application/tests/technologies.test.ts`, `rattachement-technologies.test.ts`, contrat du journal |
| T3 Création et gestes | R1 à la création, R2 (`lireCyclesSource`, ajout qui lit la source), `garderCorrection`, `marquerRelue`, `positionnerVersion`, `enregistrerVersion` ; permissions ; routes | `creer-technologie.ts`, 2 nouvelles commandes, `positionner-version.ts`, `enregistrer-version.ts`, `permissions.ts`, `api/src/routes-technologies.ts` | tests des commandes, `controle-acces.test.ts`, `api/tests/technologies.test.ts` |
| T4 Lectures | `aTraiter` et `aJourLe` dans l'écran, `suivi` et versions enrichies dans le panneau (anciens champs encore servis) | `requetes/ecran-technologies.ts`, `lire-technologie.ts`, `synchronisation-technologies.ts` | `application/tests/technologies.test.ts`, `ecrans-l5.test.ts` |
| T5 Conversion | Conversion jouée par la mise à jour (toutes ou une seule), jeux fictifs | `application/src/commandes/synchroniser-technologies.ts`, `infrastructure/jeux-demo/*/referentiel/technologies/`, `maquette` `jeu.json` | test de la mise à jour sur une technologie fictive |
| T6 Front et nettoyage | Versement de la maquette `6rc6sa` ; `BlocATraiter` lit `aTraiter`, panneau lit `suivi`/`origine`/gestes (fin du calcul de « corrigée » par `finModifieeLe`) ; `utils/a-traiter-technologies.ts` supprimé ; `alerte`, `changements`, `nouvellesVersions`, `manuelles` retirés du serveur et de l'outil assistant ; source mémoire fixe dans le faux serveur | front `technologies/*`, `api/technologies.types.ts`, `outils-catalogue.ts`, `maquette/src/serveur.ts` | `front/tests/socle/technologies-ecran.test.ts`, tests touchés |
| T7 Relecture Opus | Sécurité, droits, règles serveur, accessibilité, tests | — | suite complète à la remontée seulement |

T1 → T2 → T3 → T4 en séquence (même domaine) ; T5 après T2 ; T6 après T4.

---

## 8. Tests (exemples « Étant donné », données fictives)

- **Lien et panneau** : un lien `TEC-007` ouvre `/technologies?tec=TEC-007` ; `/fiches/TEC-007` redirige ; panneau de Redis : `suivi = endoflife · redis · à jour le 2026-12-14`.
- **Applications impactées** : APP-002 sur Node.js 16 (hors support depuis 2023-09-11) → `hors_support` ; APP-009 sur Node.js 20 (fin 2026-04-30, à 4 mois) → `moins_de_2_ans` ; APP-011 à décommissionner sur Node.js 22 → `a_decommissionner` ; technologie sans application → « Aucune application impactée » (liste vide).
- **Rattachement automatique** : « Redis » créé, `redis` dans la liste → rattaché, note `rattachementAutomatique` ; « Postgre » → proposition `postgresql` approchée, non rattaché, entrée `rattachement` ; « Progiciel RH maison » → aucune proposition, entrée `rattachement` ; liste indisponible → non rattaché, rattaché au passage suivant ; « Java » et « Java SE » → aucun des deux, deux entrées.
- **Ajout d'une version** : Redis au catalogue avec 7.2 Strategic ; « + Ajouter » propose les cycles de la source (7.2 grisé) ; ajout de 6 → dates de la source tout de suite, `source: endoflife`, `position: strategic` héritée seulement si une version plus ancienne est positionnée, sinon nulle ; ajout de 7.4 → `strategic`, `positionAConfirmer` ; utilisée par APP-004 → entrée `position_a_confirmer` ; non utilisée → aucune ; `positionnerVersion(7.4, strategic)` → confirmée. Cycle inconnu de la source → `cycle_absent_source` ; source indisponible → ajoutée sans date, complétée au passage suivant. La source publie 8.0 → **rien n'est ajouté** par la synchronisation ; idempotence du passage.
- **Source changée** : Node.js 18 corrigée (fin 2026-12-31, motif « contrat éditeur »), la source passe de 2025-04-30 à 2025-05-30 → `sourceChangeeLe`, entrée `source_changee` ; `garderCorrection` → entrée retirée ; « Revenir à la source » → version `source`, entrée retirée ; `derniereVersion` seule changée → rien.
- **« À traiter » ne liste que l'utilisé** pour `position_a_confirmer`, `sans_position`, `relecture` ; une technologie retirée n'y figure jamais.
- **Synchronisation en échec** : `produit_inconnu` sur `redis-stack` → entrée `erreur_synchronisation` avec « Choisir… » ; tous les produits `indisponible` → une entrée ; journal illisible → une entrée ; réglage désactivé → aucun rattachement ni ajout (aucun appel).
- **Droits** : lecteur → `aTraiter` servi, gestes refusés (`role`) ; `garderCorrection` et `marquerRelue` refusés hors architecte.
- **Conversion** : à blanc n'écrit rien ; Redis manuel aux dates identiques → `source` ; aux dates différentes → `corrigee` + entrée `source_changee`.

---

## 9. Questions au porteur (une à la fois)

| # | Question | Proposé |
| --- | --- | --- |
| Q1 | Quelles versions de la source ajouter d'office ? | **Tranchée (18 déc.)** : aucune ; on ne suit que nos versions ; un ajout à la main va chercher ses dates à la source (R2) |
| Q2 | Quand la source change une date que l'architecte avait corrigée, que propose « À traiter » ? | **Tranchée (18 déc.)** : « Revenir à la source » ou « Garder ma correction » ; la ligne revient au prochain changement de la source (R4) |
| Q3 | Rappel annuel des technologies suivies à la main : pour toutes ou seulement les utilisées ? | **Tranchée (18 déc.)** : seulement celles qu'une application utilise (R6) |
| Q4 | À la conversion, une version saisie à la main dont la date diffère de la source : laquelle garder ? | **Tranchée (18 déc.)** : la date saisie, marquée « corrigée », et la ligne dans « À traiter » (§ 6) |

Toutes les questions sont tranchées : **LLD close**, prête pour le développement sur feu vert du coordinateur.
