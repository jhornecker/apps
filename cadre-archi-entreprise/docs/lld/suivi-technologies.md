# LLD — Suivi automatique des technologies par endoflife.date et bloc « À traiter » (UX-E43)

**Epic** : `backlog/ux/UX-E43-suivi-technologies/EPIC.md` · **Spec** : message du porteur du 18 décembre 2026 (« Technologies : fiche latérale et endoflife.date automatisé ») · **Maquette validée** : bloc « À traiter » validé par le porteur le 18 décembre 2026 (« Ok »), branche `claude/project-thread-6rc6sa` (commits `d2ecaa92`, `e23e2328`, `67a26768`), captures `/mnt/project-files/technologies-panneau/` · **Remplace** : la décision N5-3 de [UX-E10-F05](UX-E10-F05.md) (« nouvelle version signalée seulement, jamais ajoutée ») et la règle RG-RAT-12 de [UX-E10-F15](UX-E10-F15.md) (« rien n'est appelé au rattachement ») · **Garde** : tous les garde-fous de `docs/conventions/securite.md` (https, 10 s, 1 Mo, zod, double verrou `CADRE_ENDOFLIFE` / `synchronisationAuto`).

Pas d'ADR. Aucune migration de fichier : les champs ajoutés sont facultatifs, omis tant qu'ils sont nuls ou faux. Une seule conversion de données, par une commande qui se lance d'abord à blanc (§ 5).

## Décisions prises dans cette conception

| # | Point | Décision |
| --- | --- | --- |
| T-1 | Proposition « vérifiée et unique » | Seul un nom **exact** de la liste officielle compte (`proposerProduit(titre)` présent dans `all.json`). Aujourd'hui `propositionProduit` rend aussi `verifie: true` pour un nom **proche** (distance d'édition) : ce cas devient « rattachement à trancher », jamais un rattachement d'office. Liste indisponible ou désactivée : aucun rattachement d'office |
| T-2 | Moment du rattachement d'office | À la création (`creerTechnologie` sans produit ni « pas suivi ») et par la commande de conversion (§ 5). Jamais sur une technologie que l'architecte a rattachée, décrochée ou marquée « pas suivie » après la conversion |
| T-3 | Versions de la source | Ajoutées d'office à chaque synchronisation, avec leurs dates (source `endoflife`), selon la règle de Q1. Le journal garde la liste des versions **ajoutées** (`nouvellesVersions`, même champ, sens changé). Catalogue plein (100 versions) : rien n'est ajouté au-delà, une ligne « catalogue plein » va dans « À traiter » |
| T-4 | Position d'une version ajoutée | Celle de la version précédente (la plus récente du catalogue sortie avant elle ; à défaut d'une date de sortie, le cycle inférieur le plus proche), marquée `positionAConfirmer`. Précédente sans position : aucune position, rien à confirmer |
| T-5 | Confirmer une position | `positionnerVersion` efface `positionAConfirmer`, **même si la position ne change pas** (aujourd'hui une position égale n'écrit rien : ce court-circuit ne vaut plus que sans marque à confirmer) |
| T-6 | Date corrigée que la source change | La synchronisation met à jour `valeurSource` (inchangé) et pose `sourceChangeeLe` sur la version. La ligne va dans « À traiter » tant que l'architecte n'a pas choisi : « Garder ma correction » (efface la marque) ou « Revenir à la source » (`enregistrerVersion` avec `suivreSource`, efface aussi la marque) |
| T-7 | Origine d'une date | Servie par le serveur, une valeur par version : `source` (suit endoflife.date), `corrigee` (manuelle avec `valeurSource`), `main` (saisie à la main : technologie suivie à la main, ou cycle que la source ne connaît pas). Le panneau actuel la calcule dans le front avec `finModifieeLe`, ce qui marque « corrigée » une version simplement changée par la source : corrigé par ce lot |
| T-8 | « À jour le » | Date du **dernier passage qui a lu le produit** sans erreur, lue dans le journal des synchronisations (20 derniers passages). Le champ actuel `synchroniseeLe` de la lecture (dernière version **changée**) est retiré. Aucune écriture hebdomadaire sur les technologies pour dater le suivi |
| T-9 | Rappel de relecture annuel | Technologie suivie à la main **avec au moins une version utilisée** : ligne « dates à relire » dans « À traiter » quand `datesReluesLe` a plus de 12 mois. « Marquer comme relues » pose la date du jour ; enregistrer une date d'une de ses versions la pose aussi. Sans `datesReluesLe` : la date de la conversion (pas de vague de rappels le premier jour) |
| T-10 | Synchronisation désactivée | Verrou de déploiement ou réglage coupé : « À traiter » ne montre ni rattachement à trancher ni erreur de source (rien n'est actionnable) ; l'en-tête dit « endoflife.date désactivé ». Les versions hors support et les positions à confirmer restent |
| T-11 | Lecture immédiate au rattachement | Voir Q3 : recommandé, un produit nouvellement rattaché (d'office ou à la main) est lu tout de suite, hors du verrou d'écriture, avec les mêmes garde-fous ; un échec laisse la synchronisation hebdomadaire faire le travail |

## 1. Inventaire (branche `lot/mobile-pwa`, `cc3fc62b`, plus la maquette `claude/project-thread-6rc6sa`)

### 1.1 Modèle (`packages/domaine/src/objets/technologie.ts`)

- `Technologie` : `produitEndoflife` (nul : pas rattachée), `suiviEndoflife` (`'manuel'` ou nul ; exclusif du produit), `versions[]` (100 au plus, cycles uniques).
- `VersionTechnologie` : dates (`DatesVersion` : sortie, fins, `sansCalendrier`, `finAtteinte`…), `source` (`endoflife` | `manuelle`), `motif`, `position` (Invest, Strategic, Tolerate, Decommission ou nulle), `valeurSource` (dates de la source gardées à côté d'une correction), `synchroniseeLe` (posé seulement quand la version change), `finModifieeLe` (fait daté qui fait passer les applications « à revoir »).
- `etatRattachement` : `rattachee` | `manuel` | `non_rattachee`, calculé.

### 1.2 Règles et commandes

| Élément | Fichier | Ce qu'il fait aujourd'hui | Ce qui change |
| --- | --- | --- | --- |
| `synchroniserTechnologie` | `domaine/src/cycle-de-vie.ts` | Met à jour les versions `endoflife`, la seule `valeurSource` d'une version corrigée ; **signale** les nouvelles versions sans les ajouter (N5-3) | Ajoute les versions (T-3, T-4), pose `sourceChangeeLe` (T-6) |
| `propositionProduit` | `domaine/src/rattachement.ts` | Nom deviné présent, sinon le plus proche, les deux `verifie: true` | Gagne `exacte: boolean` ; seul `exacte` rattache d'office (T-1) |
| `synchroniserTechnologies` | `application/src/commandes/synchroniser-technologies.ts` | Lit les produits 4 à la fois hors verrou, écrit par technologie sous le verrou, journal à chaque passage | Inchangé dans sa forme ; écrit les versions ajoutées |
| Passage hebdomadaire | `api/src/planificateur.ts` (`demarrerSynchronisationTechnologies`) | Vérifie toutes les 6 h, passe si 7 jours écoulés, identité système | Inchangé (la spec demande « sans geste » : c'est déjà le cas) |
| `creerTechnologie` | `application/src/commandes/creer-technologie.ts` | Valide un produit fourni contre la liste ; sans produit : « non rattachée » | Rattache d'office (T-1, T-2), puis lecture immédiate (Q3) |
| `rattacherTechnologie` | `application/src/commandes/rattacher-technologie.ts` | Pose ou retire le produit ou « pas suivi », aucun appel | Lecture immédiate (Q3) |
| `enregistrerVersion` | `application/src/commandes/enregistrer-version.ts` | Ajout (refus d'un cycle en double, maquette), correction avec motif, retour à la source | Retour à la source et correction effacent `sourceChangeeLe` ; une date saisie sur une technologie suivie à la main pose `datesReluesLe` |
| `positionnerVersion` | `application/src/commandes/positionner-version.ts` | N'écrit rien si la position est égale | Efface `positionAConfirmer` (T-5) |

### 1.3 Lectures

| Lecture | Fichier | Aujourd'hui | Ce qui change |
| --- | --- | --- | --- |
| `GET /technologies/screen` | `application/src/requetes/ecran-technologies.ts` | Catalogue groupé, compteurs, `alerte`, `synchronisation`, `changements` (dernier passage), `nouvellesVersions`, `manuelles` (« Dates saisies à la main »), `rattachement` (bloc), `gestes` | Gagne `aTraiter` (§ 2.4) et `suivi` (en-tête) ; perd `alerte`, `changements`, `nouvellesVersions`, `manuelles`, `rattachement` (repris dans `aTraiter`) |
| `GET /technologies/:id` | `application/src/requetes/lire-technologie.ts` | Technologie, versions (fin retenue, niveau, applications), `synchroniseeLe`, `applicationsImpactees` (fait, maquette) | Gagne `suivi`, `origine`, `positionAConfirmer`, `sourceChangee` et les gestes par version ; perd `synchroniseeLe` (T-8) |

### 1.4 Ce que la maquette simule

- `packages/front/app/utils/a-traiter-technologies.ts` : calcule « À traiter » dans le front (versions utilisées hors support, versions utilisées sans position, compteur de technologies non rattachées, `journal_invalide`). **Seul calcul simulé**, retiré à l'étape T4.
- `DetailTechnologie.vue` : l'origine de la date (`origine`) est calculée dans le front (faux, T-7).
- Non joué : rattachement d'office, versions ajoutées, « à confirmer », date corrigée que la source change, rappel annuel, erreurs par produit. La maquette n'a pas de source endoflife.date (la synchronisation y répond « non disponible en maquette »).

## 2. Modèle cible

### 2.1 Champs ajoutés (facultatifs, omis tant que nuls ou faux)

```ts
// VersionTechnologie
positionAConfirmer: z.boolean().default(false)   // position héritée d'une version précédente (T-4), effacée par positionnerVersion (T-5)
sourceChangeeLe: DateIso.nullable().default(null) // la source a changé la date d'une version corrigée (T-6) ; effacée par garderCorrection ou le retour à la source

// Technologie
datesReluesLe: DateIso.nullable().default(null)   // dernière relecture des dates d'une technologie suivie à la main (T-9)
```

Cohérence (superRefine) : `positionAConfirmer` exige une position ; `sourceChangeeLe` exige `valeurSource`. `synchroniseeLe` et `finModifieeLe` restent tels quels (ils servent au signal « à revoir » des applications).

### 2.2 Fonctions pures du domaine

| Fonction | Fichier | Rôle |
| --- | --- | --- |
| `origineVersion(tech, version)` | `technologies.ts` | T-7 : `source` si `source === 'endoflife'` ; `corrigee` si `manuelle` et `valeurSource` ; sinon `main` |
| `propositionProduit(nom, liste)` | `rattachement.ts` | Rend `{ produit, verifie, exacte }` ; `exacte` vrai seulement si le nom deviné est dans la liste |
| `rattachementDOffice(tech, liste)` | `rattachement.ts` | Produit à poser, ou nul : technologie active, `non_rattachee`, liste `verifiee`, proposition `exacte` |
| `versionsAAjouter(tech, cycles, jour)` | `cycle-de-vie.ts` | Cycles de la source absents du catalogue, filtrés selon Q1, dans l'ordre de sortie, bornés par la place restante (100) ; rend aussi `debordement` (nombre non ajouté) |
| `versionPrecedente(tech, cycle)` | `cycle-de-vie.ts` | T-4 : la plus récente version du catalogue sortie avant (date de sortie, ou `valeurSource.sortie`) ; sans date, le cycle inférieur le plus proche (comparaison numérique par segments) ; nulle sinon |
| `synchroniserTechnologie(tech, cycles, jour)` | `cycle-de-vie.ts` | Comme aujourd'hui, plus : versions ajoutées (source `endoflife`, `synchroniseeLe = jour`, position héritée et `positionAConfirmer`), `sourceChangeeLe = jour` sur une version corrigée dont la `valeurSource` change une date retenue (`finSecurite`, `finSupportActif`, `sansCalendrier`, `finAtteinte`). Rend `nouvellesVersions` (ajoutées) et `debordement` |
| `aJourLe(produit, journaux)` | `cycle-de-vie.ts` | T-8 : instant du dernier passage où le produit a le statut `lu` ; nul sinon |
| `aTraiterTechnologies(entree)` | nouveau `a-traiter-technologies.ts` | § 2.4, pur : technologies, applications, journaux, liste officielle, état de la synchronisation, date du jour |

### 2.3 Applications utilisées et versions concernées

« Utilisée » = citée par un lien `utilise` d'une application dont le statut n'est pas `decommissionnee` (même règle que `applicationsImpactees`). Une version ajoutée par la source n'est utilisée par personne au moment de l'ajout : sa marque « à confirmer » n'apparaît dans « À traiter » que le jour où une application la cite (spec : « seule une version utilisée réclame une confirmation »). Dans le panneau, elle se voit toujours (« Tolerate · à confirmer »).

### 2.4 Bloc « À traiter » (calcul serveur)

Rendu dans `EcranTechnologies.aTraiter`, dans cet ordre, chaque groupe trié par gravité puis par nom :

```ts
ATraiter = {
  total: number,                           // nombre de lignes, tous groupes
  horsSupport: LigneVersion[],             // versions utilisées dont le niveau est hors_support (fin atteinte, datée ou non)
  aConfirmer: LigneVersion[],              // versions utilisées sans position, ou avec positionAConfirmer (motif: 'sans_position' | 'heritee')
  sourceChangee: LigneSourceChangee[],     // versions corrigées dont la source a changé la date (T-6) : avant, après, correction gardée
  rattachements: LigneRattachement[],      // technologies actives non rattachées : proposition proche (non exacte) ou aucune ; « Choisir… » (dialogue existant)
  datesARelire: LigneRelecture[],          // technologies suivies à la main, utilisées, relues il y a plus de 12 mois (T-9)
  erreurs: LigneErreur[],                  // dernier passage : produit en erreur (technologies concernées, code) ; source injoignable (passage sans produit lu) ; journal illisible ; catalogue plein
}
LigneVersion = { technologie, titre, cycle, position, motif?, finRetenue, finAtteinte, applications: { id, titre, criticite }[] (triées criticité puis id) }
```

- Gravité : `horsSupport` d'abord (spec : « avec les applications impactées »), puis `aConfirmer`, `sourceChangee`, `rattachements`, `datesARelire`, `erreurs`. Le front affiche les groupes non vides dans cet ordre.
- T-10 : synchronisation inactive, `rattachements` et les erreurs de source sont vides.
- Chaque ligne porte ses gestes (`Geste`, comme le reste de l'écran) : `positionner`, `garderCorrection`, `revenirSource`, `rattacher`, `marquerRelues`. Un lecteur voit le bloc sans gestes.
- Le catalogue (tableau) ne change pas. Les compteurs restent. `alerte` disparaît (son contenu est `horsSupport` ; la colonne « moins de 2 ans » reste dans le panneau, par application).

### 2.5 En-tête et panneau

- `EcranTechnologies.suivi = { etat: 'actif' | 'inactif', aJourLe: Instant | null, menu: Geste }` : « endoflife.date · à jour le <date> » ; le menu (architecte) porte « Synchroniser » et « Rattacher les technologies reconnues… » (§ 5). Inactif : « endoflife.date désactivé ».
- `LectureTechnologie` gagne `suivi = { mode: 'source' | 'main' | 'a_trancher', produit: string | null, aJourLe: Instant | null, relueLe: DateIso | null }` et, par version, `origine`, `positionAConfirmer`, `sourceChangee: { le, avant, apres } | null`, `gestes`. L'ordre du panneau (applications impactées, suivi, versions, nom et catégorie, historique) est celui de la maquette validée.

### 2.6 Commandes

| Commande | Rôle | Entrée | Règle |
| --- | --- | --- | --- |
| `creerTechnologie` | architecte | inchangée | Sans produit ni « pas suivi » : `rattachementDOffice` avec la liste (en cache 24 h). Note d'historique `creerTechnologie` (le produit posé d'office y figure). Puis Q3 |
| `rattacherTechnologie` | architecte | inchangée | Puis Q3 |
| `garderCorrection` (nouvelle) | architecte | `{ id, cycle }` | Version corrigée avec `sourceChangeeLe` : efface la marque, garde dates et motif. Sans marque : aucune écriture |
| `enregistrerVersion` | architecte | inchangée | Retour à la source : efface `sourceChangeeLe` ; correction : efface aussi ; date saisie sur une technologie `manuel` : `datesReluesLe = jour` |
| `positionnerVersion` | architecte | inchangée | T-5 |
| `marquerDatesRelues` (nouvelle) | architecte | `{ id }` | Technologie active suivie à la main : `datesReluesLe = jour` ; sinon `etat_incompatible` |
| `rattacherTechnologiesReconnues` (nouvelle) | architecte | `{ simulation: boolean }` | § 5 |
| `synchroniserTechnologies` | architecte (système chaque semaine) | inchangée | Ajoute les versions ; journal |

Aucune règle dans les routes : `routes-technologies.ts` ajoute trois commandes strictes (`garderCorrection`, `marquerDatesRelues`, `rattacherTechnologiesReconnues`), `chemins.ts` les nomme en anglais (règle API du 14 décembre : `/technologies/{id}/versions/{cycle}/keep-correction`, `/technologies/{id}/mark-reviewed`, `/technologies/attach-known`), le catalogue d'API est régénéré.

### 2.7 Droits

Lecture ouverte à tout rôle reconnu (comme aujourd'hui) ; toutes les écritures réservées à l'architecte (`permissions.ts`), gestes servis par le serveur. Le planificateur garde l'identité système. Aucun appel sortant nouveau : la lecture immédiate (Q3) utilise `lireProduit`, la liste utilise `listerProduits` (cache 24 h), sous le même double verrou ; désactivé, rien ne part et rien n'est rattaché d'office.

## 3. Règles calculées par le serveur (récapitulatif pour les tests)

1. Rattachement d'office : exact seulement (T-1), à la création et à la conversion (T-2).
2. Versions de la source ajoutées d'office (T-3, Q1), position héritée marquée à confirmer (T-4).
3. Date corrigée : la source ne touche jamais la date retenue ; un changement de la source la remet dans « À traiter » (T-6).
4. Origine de chaque date (T-7), « à jour le » par produit (T-8).
5. « À traiter » : versions **utilisées** seulement pour les groupes de versions (§ 2.3), groupes et tri du § 2.4, rien d'inactionnable quand la synchronisation est coupée (T-10).
6. Applications impactées du panneau : déjà serveur (hors support, moins de 2 ans, à décommissionner ; gravité puis criticité).

## 4. Tests (ciblés, adaptateurs en mémoire, aucun réseau)

- Domaine : `propositionProduit` exacte / proche / aucune ; `versionsAAjouter` (règle Q1, débordement à 100) ; `versionPrecedente` (par date, par cycle, aucune) ; `synchroniserTechnologie` ajoute avec position héritée « à confirmer », pose `sourceChangeeLe` sur une correction dont la source change la fin, ne la pose pas pour `derniereVersion` ; idempotence (second passage identique : aucune écriture) ; `origineVersion` (source, corrigée, main ; une version changée par la source reste « source ») ; `aJourLe` ; `aTraiterTechnologies` : version non utilisée exclue, version utilisée hors support avec ses applications, sans position, héritée, source changée, rattachement proche, relecture > 12 mois, produit en erreur, source injoignable, journal illisible, catalogue plein, synchronisation inactive (T-10).
- Application : création avec nom exact → rattachée ; nom proche → non rattachée et ligne « à trancher » ; liste indisponible → non rattachée ; source coupée → aucun appel ; `positionnerVersion` même position efface la marque ; `garderCorrection` ; retour à la source efface la marque ; `marquerDatesRelues` hors `manuel` refusé ; `rattacherTechnologiesReconnues` à blanc n'écrit rien et rend la liste, puis réelle écrit la même liste ; refus hors rôle pour chaque commande.
- API : routes strictes (champ inconnu → 400), sorties validées, catalogue d'API à jour.
- Front (T4) : lien TEC → panneau et redirection `/fiches/TEC-…` (déjà couverts par la maquette) ; « À traiter » rendu depuis le serveur (plus d'appel à l'utilitaire simulé) ; boutons « Confirmer », « Garder ma correction », « Revenir à la source », « Marquer comme relues ».

## 5. Conversion des données

Commande `rattacherTechnologiesReconnues({ simulation })`, architecte, dans le menu « endoflife.date » :

1. **À blanc** (`simulation: true`) : lit la liste officielle (refus `liste_indisponible` si elle n'est pas `verifiee`), rend pour chaque technologie active dont la proposition est **exacte** : `{ technologie, titre, etatAvant ('non_rattachee' | 'manuel'), produit, versionsManuelles: { cycle, connueDeLaSource, memesDates }[] }`. Rien n'est écrit.
2. **Réelle** (`simulation: false`) : pour la même liste, pose le produit, efface `manuel`, puis traite les versions saisies à la main selon Q2, et lit le produit tout de suite (Q3). Une écriture par technologie, note d'historique `rattacherTechnologiesReconnues`. `datesReluesLe` vide prend la date du jour pour les technologies qui restent suivies à la main (T-9).
3. Comprend les technologies marquées « pas suivie » que la source connaît (spec : « ex. Redis ») ; l'à blanc les montre à part (`etatAvant: 'manuel'`) pour que l'architecte voie ce qui change avant de valider.

Jeux fictifs (`packages/maquette/src/jeu.json`, `infrastructure/jeux-demo/demo-assurance`, `demo-hopital`, fixtures de test) : à blanc d'abord, résultat montré au porteur, puis conversion. La maquette reçoit une source en mémoire avec des cycles fictifs (Node.js, PostgreSQL, .NET, Kafka…) pour que la synchronisation tourne dans l'aperçu et montre « à confirmer », « source changée » et une erreur de produit.

## 6. Découpage en étapes (Sonnet, un travail serveur à la fois, tests ciblés)

| Étape | Contenu | Fichiers (périmètre) |
| --- | --- | --- |
| T1 Domaine | Champs du § 2.1, fonctions du § 2.2, `aTraiterTechnologies`, tests domaine ; `typage.md` et `stockage.md` (nouvelles clés omises tant que vides) | `packages/domaine/src/{objets/technologie,technologies,cycle-de-vie,rattachement,a-traiter-technologies}.ts`, tests |
| T2 Commandes | § 2.6 et 2.7, lecture immédiate (Q3), conversion (§ 5), permissions, tests application | `packages/application/src/commandes/{creer-technologie,rattacher-technologie,enregistrer-version,positionner-version,synchroniser-technologies,garder-correction,marquer-dates-relues,rattacher-technologies-reconnues}.ts`, `securite/permissions.ts`, `composition.ts` |
| T3 Lectures et API | `aTraiter` et `suivi` dans l'écran, panneau (`lire-technologie.ts`), retrait des anciens blocs, routes, chemins, catalogue d'API régénéré | `packages/application/src/requetes/{ecran-technologies,lire-technologie}.ts`, `packages/api/src/{routes-technologies,chemins}.ts`, `docs/api/` |
| T4 Front et maquette | `BlocATraiter` branché sur `aTraiter`, utilitaire simulé supprimé, panneau sur `origine` / `positionAConfirmer` / `sourceChangee`, menu, source mémoire de la maquette, captures JPEG légères | `packages/front/app/{components/technologies,api,utils,locales/fr/technologie.json}`, `packages/maquette/src/` |
| T5 Conversion et relecture | À blanc sur les jeux, montré au porteur, conversion ; relecture Opus (sécurité, droits, règles serveur, accessibilité, tests) | jeux fictifs, fixtures |

Fichiers partagés avec d'autres chantiers : `permissions.ts`, `composition.ts`, `chemins.ts`, catalogue d'API généré. À fusionner en séquence avec le fil des wizards (qui code en parallèle), pas en même temps.

## 7. Questions au porteur (une à la fois)

- **Q1** — Quelles versions de la source ajouter d'office ? (a) seulement celles encore supportées ou sans calendrier, plus récentes que la plus ancienne du catalogue (**recommandé** : le catalogue reste court ; une version ancienne utilisée s'ajoute à la main en un clic, ses dates viennent de la source) ; (b) toutes les versions de la source (Node.js en a plus de 25, certains produits plus de 100 : catalogue plein).
- **Q2** — Au rattachement d'une technologie existante, que deviennent ses versions saisies à la main que la source connaît ? (a) dates identiques ou sans motif : passent à la source ; dates différentes avec un motif : deviennent « corrigées » et gardent la saisie (**recommandé**) ; (b) toutes passent à la source, la saisie est perdue (reste dans l'historique).
- **Q3** — Lire tout de suite un produit qu'on vient de rattacher (d'office ou à la main), pour que ses versions et dates apparaissent sans attendre la synchronisation de la semaine ? (a) oui, un appel, mêmes garde-fous (**recommandé**) ; (b) non, attendre le passage hebdomadaire (jusqu'à 7 jours sans date).

## 8. Hors périmètre

- Le tableau du catalogue (inchangé, spec).
- La suppression de `/fiches/TEC-…` et le panneau : faits en maquette (`claude/project-thread-6rc6sa`), seulement relus en T5.
- Une source autre qu'endoflife.date, un fichier hors ligne (N5-2 reste).
- Les notes d'application : le signal « à revoir » (`finModifieeLe`) ne change pas ; une version ajoutée n'en pose pas.
