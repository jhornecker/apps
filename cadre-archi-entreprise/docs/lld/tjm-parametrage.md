# LLD courte : TJM interne et externe dans le Paramétrage (UX-E34)

**Base** : branche `claude/project-thread-qllnvc` (contient la branche API) · **Date** : 15 décembre 2026 · **Epic** : [UX-E34](../../backlog/ux/UX-E34-tjm-parametrage/EPIC.md) (F01 à F05) · **Maquette** validée le 15 décembre (`useTjmSimule.ts`, `components/parametrage/{ChampsTjm,CarteTjmGlobal,FenetreEquipe,FenetrePortefeuille}.vue`, `components/budget/CapaciteInterne.vue`). Données fictives seulement.

> **Changement de contrat, à faire en séquence (lot T1)** : schémas `Exercice` et `ParametresPortefeuilleExercice` (retrait de `tjInterne` et `tj`, ajout de `tjmFige`), `ParametragePortefeuilles`, `Portefeuille`, `Equipe` (TJM), signature de `contexteMontants` et des règles qui lisaient `tjInterne` (`ExerciceCalcul`), `LigneCampagne` (`tjInterne`), `LignePortefeuilleExercice` (`tjm`), `ParametresPassage` (retrait des TJ), nouveau port `EcrivainTjm`. Rien d'autre ne démarre avant que T1 soit fusionné.

## 1. Objectif

Le TJM moyen interne et le TJM moyen externe se saisissent une fois dans le Paramétrage du client, avec une surcharge facultative par portefeuille ou par équipe (équipe > portefeuille > global, champ vide = hérite). L'exercice budgétaire n'a plus de TJM à saisir : il hérite du Paramétrage, et un exercice clos garde une photo de ses TJM pour qu'aucun chiffre passé ne bouge.

## 2. Inventaire des usages actuels

| Zone | Fichiers | Usage |
| --- | --- | --- |
| Domaine, schéma | `objets/exercice.ts` (`tjInterne: Tj.default(700)`, `ParametresPortefeuilleExercice.tj`), `budget.ts` (`Tj` 1..100 000) | Stockage dans `exercices/EXE-AAAA.md` (`tj_interne`, `portefeuilles[].tj`) |
| Domaine, règles | `budget-exercice.ts` (`tjDuPortefeuille` RG-EXE-05, `syntheseExercice.tjEffectif`, `contexteMontants` : `tj`, `tjTransverse`) | Contexte de calcul de toute initiative |
| | `budget-montants.ts` (`chargeInterne` RG-BUD-13 : j/h = € ÷ `ctx.tj` ; `chargeTransverse` RG-BUD-14 : `ctx.tjTransverse` ; `trimestresHorizon`) | j/h et ETP de la charge interne et transverse |
| | `budget-arbitrage.ts` (`chargePortefeuille`, `entetePortefeuille`, `blocs` : `interneJh = interneEuros ÷ tj`) | En-tête de portefeuille de la grille |
| | `budget-roadmap.ts` (`seriesCharge` → `statsCharge.coutDuPic` = ETP temporaires × jours × TJ ; total et « sans portefeuille » au TJ global), `budget-roadmap-infobulle.ts` (`l.ctx.tj`), `budget-lissage.ts` (`seriesCharge`) | Vue Capacitaire, lissage |
| | `budget-passage.ts` (`tjInterne` et `portefeuilles[].tj` recopiés dans N+1 et dans l'aperçu) | Passage d'exercice |
| | `historique.ts` (`tjInterne` dans les champs suivis) | Historique de l'exercice |
| Application | `commandes/exercice.ts` (`definirParametresExercice.tjInterne`, `definirParametresPortefeuilleExercice.tj`) ; `requetes/exercice.ts` (`capaciteEuros = jh × tjEffectif`) ; `requetes/budget-initiative.ts` (`tjTransverse`) ; 18 appels de `contexteMontants(exercice, portefeuille)` : `commandes/{arbitrage-campagne,budget-initiative,campagnes,etalement,retention,revues-commun}.ts`, `requetes/{apercu-arbitrage,budget-initiative,campagne,reste-a-faire,revues-vue,roadmap-campagne,roadmap-vues,geste-decision}.ts` | |
| API | `routes-budget.ts` (entrée `tjInterne`), `sorties-budget.ts` (`ComplementsInitiativeSortie.tj`, `tjTransverse`), `docs/api/openapi.json` | |
| Adaptateur | `fichiers/src/format.ts` (lecture de l'exercice), test `depot-fichiers.test.ts` (ordre de `tj_interne`) | |
| Seeds et jeux | `seeds/referentiel/exercices/EXE-2027.md` (700 ; 650, 750), `seeds/jeux-demo/hopital-helianthe/…` (600 ; socle 650), `seeds/jeux-demo/assurance-lumenor/…` (720 ; 680, 750), copies `infrastructure/jeux-demo/demo-{hopital,assurance}/referentiel/…`, `packages/api/scripts/generer-seeds.ts`, `packages/maquette/src/jeu.json` | |
| Front | `api/budget.types.ts` (`tjInterne`, `tjEffectif`, `tjTransverse`, `parametres.portefeuilles[].tj`), `components/budget/{CapaciteInterne,PassageExercice}.vue`, `locales/fr/historique.json`, `tests/socle/{budget-fixtures,passage-exercice.test}.ts`, maquette `useTjmSimule` et `components/parametrage/*Tjm*` | |
| Tests | domaine : `budget-exercice`, `budget-montants`, `budget-lecture`, `budget-passage`, `budget-reste-a-faire`, `budget-ajustement-propriete`, `budget-arbitrage-gestes`, `budget`, `fixtures/revues` ; application : `exercice.test.ts` ; API : `budget.test.ts` | |
| MCP, assistant | aucun usage (ni `packages/mcp`, ni `outils-catalogue.ts`, ni les prompts) ; les clichés ne portent aucun TJ | |

Un TJM externe n'existe nulle part. Les équipes n'ont qu'un nombre d'internes et d'externes et un coût annuel global (coût facial), qui ne change pas.

## 3. Modèle cible

### 3.1 Où vit le TJM global : `parametrage/portefeuilles.yaml`

Choix : une clé de premier niveau `tjm` dans `parametrage/portefeuilles.yaml`, et les surcharges dans les entrées `portefeuilles` et `equipes` du **même fichier**. Raisons : (1) les trois niveaux se lisent en une fois, sous la même file d'écriture : jamais de surcharge qui pointe vers un portefeuille absent d'un autre fichier ; (2) précédent exact : `plafond_p1` global et `plafond_p1` par portefeuille vivent déjà là ; (3) le lecteur `LecteurParametragePortefeuilles` est déjà dans les dépendances des cas d'usage Budget (capacité staffée). Un fichier `parametrage/tjm.yaml` à part obligerait à croiser deux fichiers à chaque calcul. Pas d'historique de version (règle de `parametrage/`).

```yaml
tjm: { interne: 600, externe: 780 }
portefeuilles:
  - code: socle
    libelle: Socle technique
    tjm_interne: 650        # omis tant que nul (= hérite)
equipes:
  - code: offshore_parcours
    portefeuille: parcours
    tjm_externe: 520        # omis tant que nul
```

### 3.2 Types (domaine, nouveau fichier `packages/domaine/src/tjm.ts`)

```ts
/** TJM moyen, euros entiers par jour. Borne basse 1 (pas 0 : j/h = € ÷ TJM). */
export const Tjm = z.number().int().min(1).max(99_999)
export const NatureTjm = z.enum(['interne', 'externe'])
export const OrigineTjm = z.enum(['equipe', 'portefeuille', 'global'])
/** Valeurs globales du client : interne requis (700 par défaut), externe nul = non renseigné (Q3). */
export const TjmGlobal = z.strictObject({ interne: Tjm.default(700), externe: Tjm.nullable().default(null) })
/** Surcharge d'un portefeuille ou d'une équipe : nul = hérite. */
export const SurchargeTjm = z.strictObject({ interne: Tjm.nullable(), externe: Tjm.nullable() })
/** Les trois niveaux, indexés par code : ce que lit la résolution (Paramétrage courant, ou photo d'un exercice). */
export const TjmDesNiveaux = z.strictObject({
  global: TjmGlobal,
  portefeuilles: z.record(CodeParametre, SurchargeTjm),
  equipes: z.record(CodeParametre, SurchargeTjm.extend({ portefeuille: CodeParametre.nullable() })),
})
export const RaisonFige = z.enum(['cloture', 'conversion'])
/** Photo figée dans un exercice. */
export const InstantaneTjm = TjmDesNiveaux.extend({ le: Instant, raison: RaisonFige })
export const TjmResolu = z.strictObject({ valeur: Tjm, origine: OrigineTjm })
/** Jours valorisés : > 0, au plus 100 000, deux décimales au plus. */
export const JoursValorises = z.number().positive().max(100_000)
  .refine((j) => Math.abs(j * 100 - Math.round(j * 100)) < 1e-9, 'deux_decimales_au_plus')
export const Valorisation = z.strictObject({
  jours: JoursValorises, nature: NatureTjm, unite: z.literal('EUR'), tjm: TjmResolu,
  portefeuille: CodeParametre.nullable(), equipe: CodeParametre.nullable(),
  montant: MontantEuros,
})
// Types : z.infer de chacun, jamais écrits à la main.
```

Schémas modifiés :

| Schéma | Changement |
| --- | --- |
| `ParametragePortefeuilles` (`portefeuilles.ts`) | `+ tjm: TjmGlobal.prefault({})` |
| `Portefeuille` | `+ tjmInterne: Tjm.nullable().default(null)`, `+ tjmExterne: Tjm.nullable().default(null)` |
| `Equipe` (`equipes.ts`) | mêmes deux champs ; une équipe inactive garde sa valeur |
| `Exercice` (`objets/exercice.ts`) | `− tjInterne` ; `+ tjmFige: InstantaneTjm.nullable().default(null)` (omis tant que nul) |
| `ParametresPortefeuilleExercice` | `− tj` |
| `Tj` (`budget.ts`) | devient un réexport de `Tjm` (une seule source) ; les sorties calculées (`ContexteMontants.tj`, `ChargePortefeuille.tj`) le gardent |
| `LigneCampagne` (`budget-campagne.ts`) | `+ tjInterne: number` (TJM interne résolu de l'initiative, posé avec ses montants) |
| `LignePortefeuilleExercice` (`budget-exercice.ts`) | `tjEffectif` garde son sens (interne résolu au niveau portefeuille) ; `+ tjm: z.strictObject({ interne: TjmResolu, externe: TjmResolu.nullable() })` |
| `ParametresPassage` (`budget-passage.ts`) | `− tjInterne`, `− portefeuilles[].tj` : N+1 hérite |
| `ExerciceCalcul` (nouveau type, `budget-exercice.ts`) | `Exercice & { readonly tjm: TjmDesNiveaux }`, construit par l'application ; remplace `Pick<Exercice, 'tjInterne' \| 'portefeuilles'>` partout où un TJ était lu |

## 4. Règles de gestion (domaine, fonctions pures de `tjm.ts`)

| Règle | Fonction | Contenu |
| --- | --- | --- |
| RG-TJM-01 | `resoudreTjm(niveaux, cible, nature): TjmResolu \| null` | Valeur propre de l'équipe, sinon du portefeuille, sinon globale ; vide = hérite ; rend l'origine. Nul seulement pour un externe global non renseigné. |
| RG-TJM-02 | (dans `resoudreTjm`) | Le portefeuille de référence est celui de la cible (`cible.portefeuille`, celui de l'initiative), sinon celui de l'équipe (Q2). Un code inconnu est ignoré (on hérite). |
| RG-TJM-03 | `tjmInterne(niveaux, cible): TjmResolu` | Interne toujours résolu (le global interne est requis). |
| RG-TJM-04 | `tjmDeLExercice(exercice, niveauxCourants): TjmDesNiveaux` | `exercice.tjmFige` s'il existe, sinon le Paramétrage courant. |
| RG-TJM-05 | `figerTjm(niveaux, le, raison): InstantaneTjm` | Photo prise à la clôture de l'exercice (`cloturerExercice`) et par la conversion. |
| RG-TJM-06 | `valoriser(jours, tjm): number` | `Math.round(jours × tjm.valeur)`, euros entiers. |
| RG-TJM-07 | `tjmDesNiveaux(parametrage): TjmDesNiveaux` | Projection du Paramétrage (seules les surcharges non nulles sont gardées). |

Effet sur les calculs existants (aucune règle actuelle ne change de forme) :

| Calcul | TJM utilisé |
| --- | --- |
| Charge interne d'une initiative (RG-BUD-13, `ctx.tj`) | interne résolu pour `{ portefeuille: initiative.portefeuille, equipe: initiative.equipe }` |
| Charge transverse (RG-BUD-14, `ctx.tjTransverse`) | interne **global** (inchangé de sens) |
| En-tête de portefeuille (`chargePortefeuille`) | `interneJh = Σ interne_i ÷ tjInterne_i` (par ligne : deux équipes d'un même portefeuille peuvent différer) ; `tj` affiché = interne résolu du portefeuille |
| Vue Capacitaire, lissage (`statsCharge.coutDuPic`) | interne résolu du portefeuille (niveau portefeuille) ; total et « sans portefeuille » : global |
| Capacité en euros (`requetes/exercice.ts`) | ETP × jours × interne résolu du portefeuille |
| Capacité en ETP | inchangée (personnes des équipes actives) |

**L'externe ne change aucun calcul existant** : la capacité ne sert qu'à l'interne (règle actuelle gardée), les sous-enveloppes externes restent en euros. Le TJM externe sert à la valorisation (§ 8) et à l'affichage. Les lots gardent la charge de leur initiative (pas de TJM par lot).

## 5. Use cases

| Use case | Fichier | Entrée (zod strict) | Sortie | Rôle | Erreurs |
| --- | --- | --- | --- | --- | --- |
| `lireTjm` (requête) | `application/src/requetes/tjm.ts` (nouveau) | aucune | `LectureTjm` : `global`, `portefeuilles[] { code, libelle, propre: SurchargeTjm, resolu: { interne: TjmResolu, externe: TjmResolu \| null } }`, `globalResolu` (ce que reçoit un niveau sans portefeuille ni valeur propre), `equipes[]` (idem + `portefeuille`), `surcharges: { portefeuilles, equipes }` (comptes) | tous (`lireTjm` = `TOUS`, comme `lirePortefeuilles`) | — |
| `definirTjmGlobal` | `application/src/commandes/tjm.ts` (nouveau) | `{ interne?: Tjm, externe?: Tjm }` | `TjmGlobal` | architecte | `validation` (`aucun_champ`, `valeur_invalide`), `parametrage_non_modifiable`, `non_autorise` |
| `definirTjmPortefeuille` | idem | `{ code: CodeParametre, interne?: Tjm \| null, externe?: Tjm \| null }` (absent = inchangé, `null` = hérite) | `SurchargeTjm` | architecte | + `objet_introuvable` |
| `definirTjmEquipe` | idem | idem, équipe déclarée (active ou non) | `SurchargeTjm` | architecte | + `objet_introuvable` |
| `heriterTjmExercice` | `application/src/commandes/exercice.ts` | `{ id: ExerciceId, empreinte? }` | `Exercice` | architecte seul | `etat_incompatible` (exercice clos), `conflit_modification`, `extension_inactive` |
| `valoriserCharge` (requête) | `application/src/requetes/tjm.ts` | `{ jours: JoursValorises, nature: NatureTjm, portefeuille?: string, equipe?: string }` (code, ou libellé exact sans casse ni accents) | `Valorisation` | tous | `validation` (`portefeuille_inconnu`, `equipe_inconnue`), `tjm_non_renseigne` (`{ nature }`, 422) |

- `heriterTjmExercice` retire `tjmFige` d'un exercice **ouvert** que la conversion a figé (Q1). Note d'écriture `heriterTjmExercice`.
- `definirParametresExercice` perd `tjInterne`, `definirParametresPortefeuilleExercice` perd `tj` : un envoi qui les porte est refusé (entrée stricte, 400).
- `cloturerExercice` (`commandes/cloture-campagne.ts`) pose `tjmFige = figerTjm(niveaux courants, horloge, 'cloture')` dans la même écriture.
- `ouvrirExerciceSuivant` (`commandes/passage-exercice.ts`) : N+1 naît sans `tjmFige` (il hérite).
- Contrôle de rôle dans chaque use case (`autoriser`), aucune logique dans les routes. Les quatre écritures ne valident rien d'autre que les bornes : modifier un TJM change les j/h et ETP des exercices ouverts, c'est voulu (règle du porteur).
- Le TJM appartient au Paramétrage (socle) : lisible et modifiable sans l'extension Budget ; seuls les calculs Budget l'utilisent.

Construction de `ExerciceCalcul` : helper `application/src/requetes/tjm-exercice.ts` (`exerciceCalcul(deps, exercice)` : lit `deps.portefeuilles`, applique RG-TJM-04). Sans lecteur câblé : défauts du domaine (global 700, aucune surcharge). Chaque site d'appel de `contexteMontants` passe par lui (le type l'impose à la compilation) et donne l'équipe de l'initiative : `contexteMontants(exerciceCalcul, initiative.portefeuille, initiative.equipe)`.

## 6. Ports et adaptateurs

```ts
// packages/application/src/ports/parametrage-portefeuilles.ts (ajout)
/** Écrit les TJM dans `parametrage/portefeuilles.yaml` sans toucher au reste du fichier. */
export interface EcrivainTjm {
  /** Fusion partielle sous la file d'écriture (clé absente = inchangé) ; rend le TJM global résultant. */
  definirTjmGlobal(tjm: { interne?: number; externe?: number | null }): Promise<TjmGlobal>
  /** Clé absente = inchangée, `null` = clé retirée du fichier. Rend la surcharge résultante ; `null` : code inconnu (rien n'est écrit). */
  definirTjmPortefeuille(code: string, tjm: DemandeTjm): Promise<SurchargeTjm | null>
  definirTjmEquipe(code: string, tjm: DemandeTjm): Promise<SurchargeTjm | null>
}
```

- `ParametragePortefeuillesFichiers` l'implémente (même file d'écriture, lecture `parseDocument`, validation `ParametragePortefeuilles` avant écriture, temporaire puis `rename`, fichier invalide jamais écrasé : `yaml_invalide`, `parametrage_invalide`). `remplacer` et `remplacerEquipe` gardent déjà les clés inconnues : les TJM survivent à une modification de libellé. Pendant mémoire : `ParametragePortefeuillesMemoire`.
- `format.ts`, **lecture tolérante** de l'exercice : une clé `tj_interne` ou `portefeuilles[].tj` (fichier non migré, version archivée) devient `tjmFige` (`raison: conversion`, `le` = date de dernière modification) ; la prochaine écriture n'écrit plus les anciennes clés. Un référentiel non migré affiche donc exactement les mêmes chiffres.
- Ordre des clés : `tjm_fige` après `cout_integration_etp_jours` (le test d'ordre de `depot-fichiers.test.ts` change).

## 7. API

Chemins en anglais ; enregistrés par `commande()` / `lecture()` avec leur `meta` (catalogue, OpenAPI). Nouveau fichier `packages/api/src/routes-tjm.ts`.

| Route | Opération | Nature | Rôle | CSRF |
| --- | --- | --- | --- | --- |
| `GET /daily-rates` | `lireTjm` | lecture | tous | — |
| `PATCH /daily-rates` | `definirTjmGlobal` | commande | architecte | oui |
| `PATCH /portfolios/{code}/daily-rates` | `definirTjmPortefeuille` | commande | architecte | oui |
| `PATCH /teams/{code}/daily-rates` | `definirTjmEquipe` | commande | architecte | oui |
| `POST /budget/fiscal-years/{id}/inherit-daily-rates` | `heriterTjmExercice` (geste) | commande | architecte | oui |
| `GET /daily-rates/valuation?jours=&nature=&portefeuille=&equipe=` | `valoriserCharge` | lecture | tous | — |

Sorties modifiées : lecture de l'exercice (`tjInterne` retiré ; `+ tjm: { fige, raison, le, global: TjmGlobal, parametrage: TjmGlobal (Paramétrage courant : ce que N+1 héritera, utilisé par l'aperçu du passage), peutHeriter: boolean }` ; lignes de synthèse avec `tjm`), `ComplementsInitiativeSortie` (`+ tjOrigine: OrigineTjm`), aperçu de passage (TJ retirés), sorties `/portfolios` et `/teams` (`+ tjmInterne`, `tjmExterne` propres). Hors `/settings/` volontairement : `valoriserCharge` doit rester visible des tools (`CHEMINS_JAMAIS_EXPOSES`). `docs/api/openapi.json`, `chemins.md` et `droits.md` régénérés par `pnpm catalogue:api`. Les quatre commandes ne portent pas d'outil (`outil: false`).

## 8. Assistant et MCP (F05)

- **Tool `valoriser_charge`** dans `OUTILS` (`packages/api/src/outils-catalogue.ts`), adossé à `GET /daily-rates/valuation` (`ROUTE_DE_OUTIL`) : listé seulement si la lecture est visible (rôle, provenance ; lecture donc ouverte aussi aux clients `autre`). Arguments `{ jours, nature: 'interne' | 'externe', portefeuille?, equipe? }` (code ou libellé). Rend la `Valorisation` plus `origineLibelle` composé par l'API (« TJM externe du portefeuille Finance », comme `etatLibelle` des agrégats). Description : « Le montant est calculé par Cadre : citez-le avec son origine, ne multipliez jamais vous-même ; `tjm_non_renseigne` : dites que le TJM n'est pas saisi dans le Paramétrage, n'en supposez aucun. »
- `packages/mcp` (processus séparé, périmètre V1 initiatives et décisions) n'est pas touché ; le serveur `/mcp` de l'API sert `OUTILS`.
- **Consigne** : nouveau fichier `packages/adaptateurs/assistant/prompts/fr/cadre_valoriser_charge.md` (en-tête `version: 1`), ajouté par le chargeur **après** `conversation_cadre.md` (dans `chargerPrompt` et `reglesCadre`, donc aussi dans les instructions MCP). La version tracée devient `<version conversation>+vc<version du fichier>`. Les fichiers `conversation*.md` ne changent pas. Contenu, en substance : « Valoriser une charge en jours : appelez `valoriser_charge` (nature, portefeuille ou équipe dits par l'utilisateur ; une question s'il manque la nature). Citez le montant et l'origine du TJM. Proposer un budget : c'est une proposition ; passez par `proposer_modification` sur les sous-enveloppes de l'initiative (montant = celui rendu par l'outil, source = la nature). Rien n'est écrit sans le « oui » de l'utilisateur ; le code écrit, jamais vous. »
- Écriture : chemin existant (carte « avant → après », confirmation, `canal: assistant`) ; aucune écriture nouvelle (voir Q4).

## 9. Conversion des données (étape de migration `tjm_parametrage`)

En fin d'`ETAPES_MIGRATION` (`adaptateurs/fichiers/src/migration.ts`, modèle : `capacite_equipes`). Idempotente, à blanc possible, journal par codes et ID.

1. Paramétrage illisible : rien n'est touché (`parametrage_invalide`).
2. **Global** (si `tjm` absent du Paramétrage) : `interne` = `tj_interne` de l'exercice **ouvert le plus récent** (sinon le plus récent ; aucun exercice : 700, `ignore`, `tjm_defaut`). `externe` = nul, journal `a_saisir`, `tjm_externe` (Q3).
3. **Surcharges de portefeuille** : `tj` non nul de ce même exercice → `tjm_interne` du portefeuille, s'il est connu du Paramétrage et n'a pas déjà sa valeur (`modifie`, `tjm_portefeuille:<code>`) ; portefeuille inconnu : `a_saisir`.
4. **Exercices** (du plus récent au plus ancien), seulement s'ils portent encore `tj_interne` ou un `tj` (sinon `ignore`, `deja_migre`) :
   - clos : `tjm_fige` = leurs anciennes valeurs (`raison: conversion`) ; anciennes clés retirées (`modifie`, `tjm_fige`) ;
   - ouvert dont chaque portefeuille (de l'exercice et du Paramétrage) se résout à la même valeur qu'avant : anciennes clés retirées, il hérite (`modifie`, `tjm_herite`) ;
   - ouvert qui diffère : `tjm_fige` (`a_saisir`, `tjm_fige_ecart`), libérable par `heriterTjmExercice` après vérification.
5. Aucun TJM d'équipe n'est créé : **aucun chiffre affiché ne change** (j/h, ETP, capacité en euros, coût du pic, euros de toute initiative).

Seeds et jeux (réécrits à l'état migré, pas de migration à l'exécution) : global interne et surcharges = valeurs actuelles de `EXE-2027` (référentiel 700 ; hôpital 600, `socle` 650 ; assurance 720 et ses deux surcharges) ; TJM externe global fictif (référentiel 820, hôpital 780, assurance 850) et une surcharge **externe** d'équipe par jeu (sans effet sur les chiffres) pour illustrer la fenêtre Équipe. Fichiers : `seeds/referentiel/{parametrage/portefeuilles.yaml,exercices/EXE-2027.md}`, `seeds/jeux-demo/{hopital-helianthe,assurance-lumenor}/…`, copies `infrastructure/jeux-demo/demo-{hopital,assurance}/referentiel/…`, `packages/api/scripts/generer-seeds.ts`, `packages/maquette/src/jeu.json`.

## 10. Sécurité

- Entrées validées par zod dans la route et le use case (bornes `Tjm`, `JoursValorises`, `CodeParametre`) ; aucun chemin de fichier construit depuis une saisie (fichier unique `parametrage/portefeuilles.yaml`, `sousRacine`).
- Droits dans chaque use case : écriture architecte, lecture `TOUS` ; refus journalisés. Le front ne fait que masquer.
- CSRF sur les quatre écritures. Provenance : `valoriserCharge` est une lecture (ouverte à `autre`) ; les commandes sont refusées à `assistant` et `autre` hors simulation.
- IA : le serveur calcule (RG-TJM-06) ; le modèle ne fournit ni montant ni TJM ; le budget proposé passe par la carte et le « oui » humain.
- Écriture atomique, fichier invalide jamais écrasé, file d'écriture unique du paramétrage.

## 11. Tests

| Niveau | Fichier | Cas |
| --- | --- | --- |
| Domaine | `domaine/tests/tjm.test.ts` (nouveau) | priorité équipe > portefeuille > global par nature ; vide hérite ; portefeuille de la cible avant celui de l'équipe ; code inconnu ; externe non renseigné → nul ; `tjmDeLExercice` (figé l'emporte) ; `valoriser` (arrondi, 120 j × 680 = 81 600) ; bornes (0, 100 000, décimales) |
| Domaine | `budget-exercice`, `budget-montants`, `budget-arbitrage-gestes`, `budget-passage`, `budget-lecture`, `budget-reste-a-faire`, `budget-ajustement-propriete`, `budget`, `fixtures/revues` | adaptés à `ExerciceCalcul` ; **non-régression** : mêmes j/h, ETP, coût du pic qu'avant pour des niveaux égaux aux anciens TJ ; `interneJh` par ligne avec deux équipes de TJM différents |
| Use cases | `application/tests/tjm.test.ts` (nouveau, adaptateurs mémoire) | lire ; définir global, portefeuille, équipe (architecte ok, porteur et lecteur refusés, `null` hérite, code inconnu, `aucun_champ`) ; `valoriserCharge` (libellé, équipe seule, `tjm_non_renseigne`) |
| Use cases | `application/tests/exercice.test.ts`, clôture, passage | `tjInterne` refusé ; clôture pose `tjmFige` ; N+1 sans `tjmFige` ; `heriterTjmExercice` (clos refusé) |
| Adaptateur | `adaptateurs/fichiers/tests/parametrage-portefeuilles.test.ts`, `depot-fichiers.test.ts`, `migration.test.ts` | écriture des trois niveaux sans perte du reste ; clés omises si nulles ; lecture tolérante → `tjmFige` ; étape `tjm_parametrage` (clos figé, ouvert identique hérite, ouvert différent figé, portefeuille inconnu, idempotence, à blanc) |
| Contrat | `ParametragePortefeuillesMemoire` et fichiers | même suite `EcrivainTjm` |
| API | `api/tests/tjm.test.ts` (nouveau), `budget.test.ts`, catalogue, `outils-catalogue.test.ts`, OpenAPI | routes, codes HTTP, CSRF ; `valoriser_charge` listé et rendu, refus délimités |
| Assistant | `adaptateurs/assistant/tests/prompts.test.ts` | consigne ajoutée après les règles Cadre, version composée, `conversation*.md` inchangés |
| Front | composants `parametrage/*Tjm*`, `CapaciteInterne`, `PassageExercice`, `tests/api/tjm.test.ts` | lecture servie, saisie, origine affichée |
| Maquette | `packages/maquette/tests/` | concordance faux serveur / vrai serveur pour `GET/PATCH /daily-rates`, portefeuille, équipe |

## 12. Découpage en lots

| Lot | Contenu | Fichiers | Tests ciblés |
| --- | --- | --- | --- |
| **T1** (séquence, contrat) | `tjm.ts`, schémas, `ExerciceCalcul`, règles budget, port `EcrivainTjm`, helper `exerciceCalcul`, les 18 sites de `contexteMontants`, clôture et passage, retrait des entrées `tjInterne` / `tj`, conventions | domaine : `tjm.ts`, `index.ts`, `budget.ts`, `portefeuilles.ts`, `equipes.ts`, `objets/exercice.ts`, `budget-exercice.ts`, `budget-arbitrage.ts`, `budget-roadmap.ts`, `budget-lissage.ts`, `budget-campagne.ts`, `budget-passage.ts`, `historique.ts` ; application : `ports/parametrage-portefeuilles.ts`, `requetes/tjm-exercice.ts`, `requetes/{exercice,budget-initiative,campagne,apercu-arbitrage,reste-a-faire,revues-vue,roadmap-campagne,roadmap-vues,geste-decision}.ts`, `commandes/{exercice,arbitrage-campagne,budget-initiative,campagnes,etalement,retention,revues-commun,cloture-campagne,passage-exercice}.ts` ; `docs/conventions/{typage,stockage}.md` | `pnpm --filter @cadre/domaine test`, `--filter @cadre/application test -- exercice budget campagne` |
| **T2** (après T1, // T3) | adaptateur fichiers et mémoire, lecture tolérante, étape `tjm_parametrage` | `adaptateurs/fichiers/src/{parametrage-portefeuilles,format,migration,index}.ts`, adaptateur mémoire du paramétrage, leurs tests | `parametrage-portefeuilles`, `depot-fichiers`, `migration` |
| **T3** (après T1, // T2) | use cases TJM, permissions, routes, sorties, câblage | `application/src/{commandes,requetes}/tjm.ts`, `securite/permissions.ts`, `index.ts` ; `api/src/{routes-tjm,routes-budget,sorties-budget,routes-portefeuilles,main}.ts` (câblage `ecrivainTjm` une fois T2 fusionné) ; `docs/api/*` régénérés en fin de lot | `tjm`, `budget`, catalogue, openapi |
| **T4** (après T3) | tool et consigne | `api/src/outils-catalogue.ts`, `adaptateurs/assistant/prompts/fr/cadre_valoriser_charge.md`, `adaptateurs/assistant/src/prompts.ts` | `outils-catalogue`, `prompts` |
| **T5** (après T2) | seeds et jeux | § 9 | chargement des jeux, `budget.test.ts` |
| **T6** (front, après T3) | client `app/api/tjm.ts` (+ `.types.ts`), `useTjmSimule` remplacé, composants `parametrage/*Tjm*`, `CapaciteInterne`, `PassageExercice`, `api/budget.types.ts`, locales, faux serveur de la maquette et concordance | `packages/front/app/…`, `packages/front/tests/…`, `packages/maquette/…` | front ciblés, concordance |

**Disjonction avec le fil serveur « Signaler l'atterrissage au-dessus de l'enveloppe »** : ce LLD ne touche ni `budget-periode.ts`, ni `budget-synthese.ts`, ni `budget-bilan.ts`, ni `budget-cloture.ts`, ni `agregats.ts`, ni la requête des synthèses de campagne. Points de contact probables, à sérialiser : `api/src/sorties-budget.ts` et `routes-budget.ts` (T1/T3 : lignes TJ seulement), `api/src/outils-catalogue.ts` (T4 : ajout d'un tool en fin de tableau), `front/app/api/budget.types.ts` (T6), `docs/api/openapi.json` (régénéré par le dernier qui fusionne). `commandes/cloture-campagne.ts` (T1 : une ligne dans `cloturerExercice`) est à vérifier contre ce fil.

## 13. Questions pour le porteur

1. **Exercices ouverts dont les TJM diffèrent du nouveau global** (plusieurs exercices ouverts, ou valeurs qui ne coïncident pas) : *recommandation* : le global vient de l'exercice ouvert le plus récent ; un autre exercice ouvert qui diffère est figé à ses valeurs (aucun chiffre ne bouge) et l'architecte le libère par « hériter du Paramétrage ».
2. **Équipe qui travaille sur une initiative d'un autre portefeuille, sans TJM propre** : hérite-t-elle du portefeuille de l'initiative ou du sien ? *Recommandation* : de celui de l'initiative (le budget vit dans le portefeuille de l'initiative) ; seule, l'équipe hérite de son portefeuille.
3. **TJM externe initial** : aucune donnée n'existe. *Recommandation* : « à saisir » (nul) après conversion, la valorisation externe répond « TJM externe non saisi » sans inventer de valeur ; valeurs fictives dans les jeux de démo. (Écart au brief signalé : borne basse 1 € et non 0, car j/h = € ÷ TJM.)
4. **Budget proposé par l'assistant** : le montant passe par le modèle (copié de l'outil) puis est confirmé par l'humain sur la carte. *Recommandation* : suffisant en V1 ; en V2, la proposition porte `{ jours, nature }` et le serveur recalcule le montant à la simulation et à la confirmation, pour qu'aucun chiffre ne transite par le modèle.

Hors périmètre : TJM par lot, TJM des fonctions transverses du Budget (restent au global interne), valorisation des externes d'équipe dans la capacité, droit de saisie du manager de portefeuille (la story F02 le cite, les règles de l'EPIC réservent la saisie à l'architecte : à aligner dans l'EPIC).
