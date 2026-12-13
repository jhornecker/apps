# LLD — Fiche application : adéquation fonctionnelle et technique (UX-E19)

**Base** : `epic/UX-E05-refonte-adherences` (tête 27233715) · **PNG validés** : dossier projet `fiche-adequation/`, `01-synthese-v2.png`, `02-adequation-fonctionnelle-v2.png`, `03-adequation-technique-v2.png`, validés par le porteur le 13 décembre 2026 · **Date** : 13 décembre 2026 · **Epic** : `backlog/ux/E19-fiche-application-adequation/EPIC.md`.

**Ordre de travail** : le porteur a lancé la maquette Vue et la spec en même temps (« on valide les png on lance la maquette et la spec »). La maquette (fil à part) simule ce qui manque côté serveur et le signale ; chaque étape serveur ci-dessous remplace une simulation.

Pas d'ADR projet : les décisions sont ici et dans l'epic, puis dans `docs/conventions/typage.md` et `stockage.md` au développement.

Données : tous les noms, règles et valeurs de ce document sont fictifs.

## 0. En bref

- **Plus d'évaluation datée.** Le graphe, les verdicts par règle et les propositions de verdicts de l'assistant passent de l'objet `evaluation` (`EVA-NNN`) à l'**application**, mis à jour en place (D1). Le type `evaluation` est converti puis archivé (§ 5, § 6).
- **Verdicts en trois niveaux plus N/A** : `conforme` (5), `moyennement_conforme` (3), `non_conforme` (1), `non_applicable` (ne compte pas) (D8).
- **Cascade** : les règles notées donnent le niveau de leur famille, les familles donnent la note globale d'architecture ; un niveau saisi ou forcé l'emporte (D9). La note globale effective est le critère « architecture » de la santé technique. La règle actuelle « la plus fine compte » (UX-E10-F06, RG-NAR-04) disparaît.
- **Deux onglets, deux enregistrements** : `noterAdequationFonctionnelle` et `noterAdequationTechnique` remplacent `noterApplication`, `noterArchitecture`, `evaluerFamilles` et `enregistrerVerdict`. Chacun exige l'**avis général** de son onglet (D6) et date sa mise à jour.
- **Ce qui ne change pas** : critères et barème 5 / 3 / 1, note proposée (moyenne arrondie, plafond à 2), retenue ou forcée avec motif, TIME proposé / décidé, priorité de refonte, fin de support calculée, référentiel des technologies, « à revoir », seuils, droits du geste `noter`, import et export xlsx du parc (une colonne de plus).
- **URL propres** : `?onglet=adequation-fonctionnelle`, `?onglet=adequation-technique`, etc., écrit à chaque changement d'onglet ; anciens liens redirigés (D12). C'est la correction du bug de départ (§ 4.3).
- **Découpage** : 5 étapes (§ 7). **8 questions** au porteur (§ 8), avec une proposition par défaut pour chacune.

## 1. Inventaire de l'existant

### 1.1 Ce qui sert tel quel

| Élément | Où | Usage |
| --- | --- | --- |
| Critères, barème, note proposée, plafond | `domaine/src/notation.ts` (`BAREME_NOTATION`, `noteProposee`, `CRITERES_PAR_AXE`) | Inchangés. `architecture` reste un critère de l'axe santé. |
| Note retenue (proposée, forcée, manuelle) | `notation.ts` (`retenirNote`, `NoteRetenue`) | Inchangée, une par axe. |
| « À revoir » et revue planifiée | `notation.ts` (`etatRevue`, `dateRevue`) | Passe par axe (§ 2.4, Q1). |
| Fin de support calculée, technologies | `notation.ts`, `objets/technologie.ts`, `TechnologiesUtilisees.vue` | Inchangés. |
| Règles et familles | `objets/regle.ts` (`FamilleRegle` : donnees, integration, build, saas, code, securite ; `StatutRegle`) | Source des règles de l'accordéon (règles `active`). |
| C1 / C2 depuis le graphe | `domaine/src/evaluations.ts` (`schemasEvaluation`), `ContenuSchema`, `disposer` | Réutilisés sur le graphe de l'application. |
| Import d'un graphe markdown | `evaluations.ts` (`grapheDepuisMarkdown`), `importer-graphe-markdown.ts` | Réutilisé, cible = application. |
| Export pptx d'un schéma | `telecharger-schema-evaluation.ts`, rendu Python | Réutilisé, cible = application. |
| Propositions de l'assistant | `propositions-notation.ts` (critères), `verdicts-proposes.ts` (verdicts) | Gardées ; les verdicts proposés passent sur l'application. |
| Charte des exports | `socle/BoutonExportSlide.vue`, `IconeExport.vue` | « Exporter en slide ». |

### 1.2 Ce qui change

| Élément | Aujourd'hui | Demain |
| --- | --- | --- |
| Note d'architecture | 3 niveaux indépendants, la plus fine compte (`architecture.ts`, `noteArchitecture`) | Cascade règles → familles → globale, forçage par niveau (§ 2.2) |
| Avis de famille | `AvisFamilleArchitecture` : conforme, ecarts_mineurs, ecart_majeur ; stocké dans `architecture.avisFamilles` | Niveau de famille saisi ou forcé, vocabulaire des verdicts, motif (§ 2.1) |
| Note de l'architecte | `architecture.noteArchitecte` (note, commentaire) | Note globale forcée ou saisie (`architecture.globale`, motif) |
| Verdicts | Sur l'évaluation : conforme, ecart, a_confirmer, non_applicable ; gravité de NC | Sur l'application : 3 niveaux + N/A ; la gravité se choisit à l'ouverture de la NC |
| Graphe | Sur l'évaluation, avec contradictions et validation | Sur l'application, sans contradictions ni validation (Q5) |
| Date de revue | Une : `revueNotationLe` | Deux : par onglet (Q1) |
| Avis général | n'existe pas | Un par onglet, obligatoire à l'enregistrement |
| Écriture | `noterApplication` (tout d'un coup), `noterArchitecture`, `evaluerFamilles`, `enregistrerVerdict` | `noterAdequationFonctionnelle`, `noterAdequationTechnique` |
| Lecture | `onglet-notation.ts`, `lire-note-architecture.ts`, `evaluation-ecran.ts`, `lister-evaluations.ts` | `lireAdequationFonctionnelle`, `lireAdequationTechnique`, synthèse (§ 3.2) |
| OKR « conformes à une règle » | `arbre-enjeux.ts` lit les verdicts de l'évaluation retenue | Lit les verdicts de l'application (`conforme` compte, `moyennement` et `non_conforme` non) |
| NC depuis un écart | `creerNcDepuisEvaluation` (source `evaluation`) | `ouvrirNcDepuisVerdict` (source `notation`, liens vers l'application et la règle) |

### 1.3 Ce qui disparaît

Type `evaluation` (`objets/evaluation.ts`, `EvaId`, dossier `evaluations/`, lien `cite` depuis une évaluation), `evaluations.ts` sauf les fonctions de graphe, commandes `lancerEvaluation`, `modifierGraphe` (sur `EvaId`), `trancherContradiction`, `validerGraphe`, `validerEvaluation`, `redigerAdrEvaluation`, `creerNcDepuisEvaluation`, `telechargerSchemaEvaluation`, `proposerVerdicts` / `retenirVerdictsProposes` / `ecarterVerdictPropose` sur `EvaId`, lectures `/evaluations/:id`, `/applications/:id/evaluations[/onglet]` (`api/src/routes-evaluations.ts`), écran `pages/evaluations/[id].vue`, `components/evaluation/*` (sauf ce qui sert le graphe : `ApercuC4`, `TableauGraphe`, `DialogueGraphe`, `PreuveEvaluation`, `PastilleConfiance`, renommés), `OngletEvaluations.vue`, `OngletsApplication.vue`, `NoteArchitectureEvaluation.vue`, onglet `notation`. Environ 90 fichiers citent l'évaluation aujourd'hui (33 de tests) : la liste exacte se refait au début de l'étape 5 (`grep -rlw evaluation`).

## 2. Modèle cible (domaine)

### 2.1 Types (`domaine/src/notation-champs.ts`)

```ts
export const NiveauConformite = z.enum(['conforme', 'moyennement_conforme', 'non_conforme', 'non_applicable'])
export const BAREME_CONFORMITE = { conforme: 5, moyennement_conforme: 3, non_conforme: 1 } as const // non_applicable : hors calcul

export const VerdictApplication = z.strictObject({
  regle: RegId,
  niveau: NiveauConformite,
  raison: texteOuNul(500),          // requise si non_applicable
  explication: texteOuNul(2000),
  preuve: Preuve.nullable().default(null),
  appui: CleElement.nullable().default(null), // élément ou échange du graphe
  nc: NcId.nullable().default(null),          // seulement si non_conforme
  provenance: z.enum(['saisi', 'assistant', 'importe']).default('saisi'),
  par: Personne, le: DateIso,
})

export const NiveauFamille = z.strictObject({   // saisi ou forcé ; absent = suivre le calcul
  famille: FamilleRegle, niveau: NiveauConformite,
  motif: texteOuNul(500),                       // requis si un calcul existe (forçage), Q7
  par: Personne, le: DateIso,
})

export const NoteGlobaleArchitecture = z.strictObject({
  note: NoteSurCinq, motif: texteOuNul(1000),
  provenance: z.enum(['saisi', 'assistant', 'importe']).default('saisi'),
  par: Personne, le: DateIso,
})

export const NotationArchitecture = z.strictObject({
  verdicts: z.array(VerdictApplication).max(MAX_VERDICTS).default([]),   // une entrée par règle
  familles: z.array(NiveauFamille).max(FamilleRegle.options.length).default([]),
  globale: NoteGlobaleArchitecture.nullable().default(null),
  graphe: GrapheApplication.prefault({}),        // § 2.3
  propositionsVerdicts: PropositionsVerdicts.nullable().default(null),
})

export const AvisGeneral = z.strictObject({ texte: z.string().trim().min(1).max(2000), par: Personne, le: DateIso })
```

Champs de l'application (`champsNotationApplication`) :

- `architecture` : nouveau schéma ci-dessus (remplace `noteArchitecte` + `avisFamilles`).
- `avisFonctionnel`, `avisTechnique` : `AvisGeneral | null`.
- `revueFonctionnelLe`, `revueTechniqueLe` : `DateIso | null`, qui remplacent `revueNotationLe` (Q1 ; si le porteur garde une seule date, on garde `revueNotationLe` et ces deux champs n'existent pas).

Tous facultatifs et **omis du fichier tant qu'ils sont vides** (convention UX-E10, `sansNotationVide`).

### 2.2 Calculs (`domaine/src/architecture.ts`, fonctions pures)

```ts
moyenneArrondie(valeurs)                          // existante : demi vers le haut, null sans valeur
niveauDepuisNote(n: 1..5): 'conforme' | 'moyennement_conforme' | 'non_conforme'   // 4-5, 3, 1-2

niveauCalculeFamille(famille, verdicts, regles) =
  moyenneArrondie(verdicts des règles de la famille, hors N/A, en barème) → niveauDepuisNote, ou null

niveauEffectifFamille(famille, ...) = saisi ?? calculé
etatFamille = 'calcule' | 'saisi' (pas de calcul) | 'force' (calcul existant, différent ou non) | 'vide'

noteGlobaleCalculee = moyenneArrondie(niveaux effectifs des familles, hors N/A et vides, en barème)
noteGlobaleEffective = globale?.note ?? noteGlobaleCalculee
```

Exemples des PNG, à reprendre en tests : Sécurité (conforme, moyennement, moyennement, non conforme) = 12 / 4 = 3 → Moyennement ; Intégration (5, 5, 3) = 4,33 → 4 → Conforme ; Données (5, 1) = 3 → Moyennement, forcée Non conforme ; familles effectives 3, 5, 1, 3 = 3 → note globale 3.

`noteArchitecture()` est réécrite : elle rend `{ note, etat: 'calculee' | 'forcee' | 'saisie' | null, familles: [{ famille, regles: { notees, total }, calcule, effectif, etat, saisie }], calculee }`. L'entrée « évaluation retenue » disparaît.

`valeursCriteres` (note proposée de l'axe santé) prend `noteGlobaleEffective` pour le critère `architecture`.

### 2.3 Graphe de l'application

`GrapheApplication` = `GrapheEvaluation` sans `contradictions` (éléments 40 au plus, échanges 80 au plus, mêmes contrôles de clés et de relations). `schemasEvaluation` devient `schemasApplication` (même code). `grapheDepuisMarkdown` rend un `GrapheApplication` ; une section « contradictions » du markdown est ignorée et signalée dans la réponse.

### 2.4 Revue par onglet

`etatRevue` prend un axe. Signaux : `fin_support`, `referentiel_techno` → technique ; `livraison` → les deux ; `revue_planifiee` → chaque axe avec sa date ; `revue_architecture` (né d'une évaluation validée) disparaît. Une application notée avant l'epic sans date garde la règle implicite actuelle (date de dernière modification), appliquée aux deux axes.

### 2.5 Contrôles de cohérence (refine)

- Un verdict par règle ; `raison` requise si et seulement si `non_applicable` ; `nc` seulement si `non_conforme`.
- Une entrée de famille par famille ; motif requis si la famille a un calcul (contrôlé dans la commande, qui connaît les règles) (Q7).
- Avis : 1 à 2 000 caractères, espaces retirés.

## 3. Application et API

### 3.1 Commandes (`application/src/commandes/`)

| Commande | Entrée | Effet |
| --- | --- | --- |
| `noterAdequationFonctionnelle` | `{ id, avis, criticite?, nombreUtilisateurs?, criteres?: { completude, satisfaction, contournements }, retenue?: choixAxe }` | Écrit les critères fonctionnels, la retenue d'adéquation, l'avis fonctionnel, `revueFonctionnelLe = aujourd'hui`. Refus `avis_requis` si l'avis manque. |
| `noterAdequationTechnique` | `{ id, avis, criteres?: { dette, stabilite }, verdicts?: [{ regle, niveau \| null, raison?, explication? }], familles?: [{ famille, niveau \| null, motif? }], globale?: { note \| null, motif? }, retenue?: choixAxe }` | Écrit tout l'onglet technique d'un coup ; `niveau: null` efface ; contrôle motif (Q7) et règles existantes ; date `revueTechniqueLe`. |
| `modifierGrapheApplication` | `{ id, graphe }` | Remplace le graphe (limite de corps 256 Ko, comme aujourd'hui). N'exige pas l'avis (ce n'est pas une notation). |
| `importerGrapheMarkdownApplication` | `{ id, markdown }` | Idem, depuis un `.md`. |
| `exporterSchemaApplication` | `{ id, niveau: 'c1' \| 'c2' }` | pptx en base64, rien n'est stocké (charte « Exporter en slide »). |
| `ouvrirNcDepuisVerdict` | `{ id, regles?, gravite }` | Ouvre une NC par verdict `non_conforme` sans NC (source `notation`, liens vers l'application et la règle), pose `nc` sur le verdict. |
| `proposerVerdicts`, `retenirVerdictsProposes`, `ecarterVerdictPropose` | `{ id: AppId, ... }` | Mêmes règles qu'aujourd'hui (F13), cible = application ; proposition `a_confirmer` de l'assistant → `moyennement_conforme`. Retenir n'exige pas l'avis ; l'avis est exigé au prochain « Enregistrer » de l'onglet. |
| `retenirNotes`, propositions de critères, `marquerRevue` | inchangées | `marquerRevue` prend un axe. |

Retirées : `noterApplication`, `noterArchitecture`, `evaluerFamilles`, `enregistrerVerdict`, toutes les commandes sur `EvaId` (§ 1.3).

Droits : ceux du geste `noter` d'aujourd'hui, pour les deux onglets et le graphe ; le serveur les applique, le front n'affiche le stylo et « Enregistrer » que si le geste est permis.

Journal et Historique : chaque commande écrit une entrée du journal existant (avant / après), ce qui alimente l'onglet Historique ; c'est la trace qui remplace l'historisation des évaluations.

### 3.2 Lectures (`application/src/requetes/`)

| Route | Rend |
| --- | --- |
| `GET /applications/:id/adequation/synthese` | Poids et état (criticité, utilisateurs, priorité, signaux « à revoir »), pour chaque axe : note retenue, mode, barre, détail des critères, avis (texte complet ; la coupe à 3 lignes est faite par le front), date et auteur de mise à jour, prochaine revue conseillée. TIME décidé et `ecartTime` pour l'en-tête. |
| `GET /applications/:id/adequation/fonctionnelle` | Ce que rend `lireOngletNotation` pour l'axe adéquation + criticité et poids + avis + revue de l'axe + propositions de l'assistant de l'axe + gestes. |
| `GET /applications/:id/adequation/technique` | Santé (fin de support calculée, technologies, dette, stabilité), conformité (familles en accordéon : règles actives triées par identifiant, plus les règles retirées qui portent encore un verdict, marquées), niveaux calculé / effectif / état, note globale, graphe, C1 et C2 calculés, propositions de verdicts, avis, revue de l'axe, gestes. |
| `POST .../apercu` (existant) | Garde son rôle : recalcule la note proposée et la cascade pendant la saisie, sans écrire. |

`notation-parc.ts`, `onglet-notation.ts`, `lire-note-architecture.ts`, `arbre-enjeux.ts`, `notation.ts` cessent de lire le type `evaluation`.

### 3.3 Import et export xlsx du parc (UX-E10-F14)

La colonne `architecture` devient la note globale (forcée à l'import si différente du calcul, provenance `importe`). Deux colonnes facultatives : `avis_fonctionnel`, `avis_technique`. Un import sans avis est accepté (Q6) : les valeurs sont marquées « importées » et l'avis est exigé au prochain enregistrement à l'écran.

## 4. Front

### 4.1 Onglets (`utils/fiches/onglets.ts`)

Application : `synthese`, `adequation-fonctionnelle`, `adequation-technique`, puis les onglets communs (`commentaires`, `documents`, `historique`). Les autres types d'objets ne changent pas.

### 4.2 Synthèse, onglets d'adéquation

Selon les PNG validés : 3 cartes `align-items: stretch` ; « Noter → » ouvre l'onglet de l'axe ; avis en `line-clamp: 3`, texte complet dans une infobulle au survol et au focus clavier (accessible, `aria-describedby`) ; accordéon de la conformité (bouton de famille `aria-expanded`), stylo (`aria-label` « Modifier le niveau de la famille X ») qui ouvre un panneau sur place (Suivre le calcul / 3 niveaux / N/A / motif / Valider / Annuler) ; schémas C1 / C2 en `InterrupteurChoix`, « Ouvrir en grand » en dialogue plein écran, `BoutonExportSlide`. Composants retirés : `OngletNotation.vue` est découpé en `OngletAdequationFonctionnelle.vue` et `OngletAdequationTechnique.vue` ; `BlocArchitecture.vue` devient `ConformiteArchitecture.vue`.

### 4.3 URL propres (correction du bug de départ)

Cause du bug : `useOngletUrl` ne connaît que 4 onglets ouvrables par l'URL (`ONGLETS_URL`) et, quand on choisit un onglet à la main, **retire** `?onglet=` au lieu de l'écrire ; l'URL ne reflète donc pas l'onglet courant, et `OngletsApplication.vue` relit l'URL de son côté (`ongletDeUrl`), ce qui désynchronise les deux.

Cible :

- L'onglet courant est **dérivé de l'URL** (une seule source de vérité) : `onglet = computed(() => valide(route.query.onglet) ?? 'synthese')`, avec `valide` = clé présente dans les onglets de la fiche affichée.
- Choisir un onglet fait `navigateTo({ query: { ...route.query, onglet: cle === 'synthese' ? undefined : cle } })` **sans `replace`** : retour arrière et avant passent d'un onglet à l'autre.
- Clé inconnue pour ce type d'objet : synthèse, URL corrigée en `replace`.
- Redirections (`replace`) : `notation` → `adequation-fonctionnelle`, `evaluations` → `adequation-technique` ; page `/evaluations/:id` → `/fiches/<application>?onglet=adequation-technique` via la table de conversion (§ 5.3), sinon page 404 générique.
- Liens internes à mettre à jour : `lienNotation` (`utils/notation.ts`), `NoteArchitectureEvaluation.vue`, `pages/evaluations/[id].vue`, carte TIME et parc (« Noter »), `menu.ts` (entrée `evaluation`).
- Forme `?onglet=xxx` plutôt que `/fiches/:id/:onglet` (le porteur laisse le choix) : c'est la convention déjà en place (Paramétrage, fiche d'arbitrage) et la page de fiche est commune à tous les types.

## 5. Conversion des données

### 5.1 Script

`packages/api/scripts/convertir-evaluations.ts`, lancé à la main, **simulation par défaut** (`--appliquer` pour écrire), rejouable (une application déjà convertie est passée, repérée par l'absence d'évaluation non archivée). Il passe par les commandes du domaine (pas d'écriture directe de fichier), sous un auteur technique `conversion`.

### 5.2 Correspondances

| Avant | Après |
| --- | --- |
| Évaluation retenue d'une application : la validée la plus récente, sinon le brouillon le plus récent avec un graphe | Source du graphe et des verdicts |
| `conforme` | `conforme` |
| `ecart` (+ gravité, + NC) | `non_conforme` (NC gardée ; la gravité reste sur la NC) |
| `a_confirmer` (+ question) | **non noté** ; la question est ajoutée à l'explication et listée dans le rapport (Q2) |
| `non_applicable` (+ raison) | `non_applicable` (+ raison) |
| Contradictions du graphe | Rapport seulement, non reprises (Q5) |
| `avisFamilles` : conforme / ecarts_mineurs / ecart_majeur | `familles` : conforme / moyennement_conforme / non_conforme, motif « repris de l'avis de famille du JJ/MM/AAAA » |
| `noteArchitecte` (note, commentaire) | `globale` (note, motif = commentaire ou « repris de la note de l'architecte ») |
| `revueNotationLe` | copiée dans `revueFonctionnelLe` et `revueTechniqueLe` (Q1) |
| Propositions de verdicts en attente | Copiées sur l'application |
| Avis général | Vide : exigé au prochain enregistrement |

### 5.3 Archive et redirections

Les fichiers `evaluations/*.md` sont déplacés dans `archives/evaluations/` (hors index, lisibles pour un audit), pas supprimés (Q3). Le script écrit `archives/evaluations/correspondances.yaml` (`EVA-NNN: APP-NNN`), lu par la redirection de `/evaluations/:id`. Les liens `cite` d'une NC ou d'un ADR vers une évaluation sont réécrits vers l'application ; la NC garde sa source `evaluation` (valeur conservée dans `SourceNc` pour l'historique).

### 5.4 Maquette

`packages/maquette/src/jeu.json` ne contient aucune évaluation aujourd'hui ; le scénario de la fiche pose directement des verdicts, familles et graphes sur les applications du jeu.

## 6. Sécurité, droits, accessibilité

- Droits : inchangés (geste `noter`) ; lectures soumises au périmètre de l'application (chacun ne voit que ses données) ; le front ne décide d'aucun droit.
- L'assistant ne fait que proposer ; c'est le code qui écrit, après un geste humain (retenir) ; l'avis général n'est jamais rédigé par l'assistant (pas de proposition d'avis en V1).
- Texte libre (avis, motifs, explications) : longueur bornée par le schéma, affiché échappé.
- Accessibilité : accordéon et panneaux au clavier, infobulle de l'avis atteignable au focus, schéma en grand avec équivalent texte (tableaux Éléments et Échanges, comme l'aperçu C4 actuel).

## 7. Découpage en étapes

Chaque étape : tests ciblés seulement, versée dans la branche commune quand ses tests et les contrôles GitHub sont verts.

| Étape | Contenu | Remplace dans la maquette |
| --- | --- | --- |
| E1 | Domaine : types § 2.1, calculs § 2.2, graphe § 2.3, revue par axe § 2.4 ; tests des exemples des PNG. Aucune route ne change. | — |
| E2 | Commandes et lectures § 3 (les routes des évaluations restent en place) ; OKR « conformes à une règle » ; import / export xlsx. | cascade, verdicts, avis, dates simulés |
| E3 | Graphe et schémas sur l'application, export en slide, NC depuis un verdict, verdicts proposés sur l'application. | schémas simulés |
| E4 | Script de conversion § 5 : simulation sur les jeux de démo (Lumenor, Hélianthe), rapport au porteur, puis application ; table de redirection. | — |
| E5 | Front branché sur le vrai serveur, URL propres § 4.3, puis retrait de l'ancien (§ 1.3), conventions, catalogue d'API, métamodèle, seeds. Relecture Opus. | — |

## 8. Questions au porteur

Chacune a une proposition par défaut ; le développement part de la proposition si la question n'est pas tranchée avant l'étape concernée.

| N° | Question | Proposition | Étape |
| --- | --- | --- | --- |
| Q1 | Une date de mise à jour par onglet, ou une seule pour toute la notation ? | **Une par onglet** (les PNG en montrent deux ; fonctionnel et technique sont revus par des personnes différentes). | E1 |
| Q2 | Que devient un ancien verdict « à confirmer » ? | **Non noté**, la question gardée dans l'explication et listée dans le rapport de conversion. | E4 |
| Q3 | Les anciennes évaluations : archivées ou supprimées ? | **Archivées** hors de l'outil (`archives/evaluations/`), pour un audit, plus jamais affichées. | E4 |
| Q4 | Le geste « Rédiger un ADR depuis l'évaluation » : on le garde sur l'onglet technique ? | **Abandonné** : un ADR se rédige depuis Décisions, comme les autres. | E5 |
| Q5 | Les contradictions entre sources et la validation du graphe : on les garde ? | **Abandonnées** : le graphe est mis à jour en place, comme le reste. | E3 |
| Q6 | Un import xlsx sans avis général est-il accepté ? | **Oui**, valeurs marquées « importées » ; l'avis est exigé au prochain enregistrement à l'écran. | E2 |
| Q7 | Le motif d'un forçage (famille, note globale) est-il obligatoire ? | **Obligatoire** pour un forçage (il remplace un calcul) ; il reste facultatif pour une saisie sans calcul et pour la note retenue (décision UX-E10 Q6). | E1 |
| Q8 | Préremplir N/A avec l'applicabilité des règles (données client, build, SaaS) ? | **Pas en V1** (idée notée). | — |
