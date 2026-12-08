# UX-E13-L4 — LLD : mise à jour en masse par segment (F08)

> **À lire d'abord : ce qui n'est pas tranché ou pas vérifié**
>
> - **Écran manquant à la maquette** : `docs/maquettes/assistant-saisie/index.html` n'a **aucun scénario de masse par segment**. Les scénarios 4 (« masse depuis un fichier ») et 5 (« valeur inconnue » en masse) relèvent de F09 (L5) : ils montrent la correspondance des colonnes, un tableau avant / après d'un classeur et des lignes « sans correspondance » ou « doublon », qui n'existent pas en F08. Manquent pour F08 : la **consigne** dite en clair (valeur fixe, « +10 % sur le capex », « décale d'un trimestre ») ; le **segment** nommé (liste, filtres, nombre) ; des lignes **refusées pour droit** (porteur, 10 sur 12) ; l'**alerte agrégée** de plafond de P1 en tête avec « Oui, appliquer quand même » ; la **pagination** au-delà de 100 lignes, total et refus en tête ; l'**application en cours** (progression) ; l'**application interrompue** et « Reprendre » ; le **bilan** après le « oui » (appliquées, inchangées, en conflit, en échec). Il faut **un scénario 12 « Masse par segment »** (avec ses variantes, § 9.6), **validé par le porteur avant tout écran** (CLAUDE.md). Le contrat et le serveur peuvent avancer sans lui ; la branche front ne démarre qu'après validation.
> - **Dépendances au lot 3** (en cours sur `lot/UX-E13-L3`, LLD lu, rien de fusionné) : le contrat L4 se pose **après la fusion de L3** et se rebase sur lui. Fichiers communs aux deux contrats : `domaine/src/conversation.ts`, `domaine/src/catalogue-saisie.ts`, `application/src/chat/modification/trace.ts` (L3 ajoute `TraceSaisie.source` : la masse le passe à `null`), `chat/modification/valeur-saisie.ts` (L3 déplace `ValeurSaisie` dans le domaine : L4 l'importe d'où L3 l'aura mis), `requetes/chat.ts`, `api/src/chat.ts`, `composition.ts`, `index.ts`, `front/utils/chat.ts`, `front/locales/fr/chat.json`, `components/chat/FilChat.vue`, et le prompt `conversation.md` (**v5 par L3, donc v6 ici** ; v5 si L3 n'est pas fusionné avant). L4 n'utilise ni `LigneSaisie.appui` ni `ModificationProposee.source` ni les usages `analyse` de L3.
> - **Non vérifié** : code lu sur l'instantané `ux-e13-l4-lecture` (L1 et L2 fusionnés), aucun test lancé. Le temps d'un aperçu et d'une application sur 2 000 lignes (2 000 lectures du dépôt, puis jusqu'à 2 000 × 3 commandes sous le verrou d'écriture) n'est pas mesuré ; la confirmation est synchrone comme la collecte UX-E11, dont le comportement sous un délai du BFF n'est pas vérifié non plus (risque R3).
> - Décisions par défaut du § 16 (A1 à A12), à confirmer ; questions au porteur au § 18.
> - **Demandes de L5 intégrées (8 décembre 2026)** : D1, D2, D3, D4, D6, D7 du LLD L5 (§ 3.2, § 5.2, § 13), **sans rien changer à ce que montre la maquette L4 (scénarios 17 à 23)** : pour un segment, les mêmes formes, les mêmes bornes et le même comportement. D5 (filtre `non_rapprochee`) n'est pas repris : L5 n'en a plus besoin. Le genre `source` de l'origine est posé par le contrat de L5, pas ici.
>
> **Changements de contrat (à faire en séquence dans le commit de contrat, § 13)**
>
> - **Domaine, nouveau module** `domaine/src/masse.ts` : `TypeMasse`, `RegleMasse`, `ConsigneChamp`, `appliquerRegle` (pure). **Catalogue** (`catalogue-saisie.ts`, additif) : ambiguïté `perimetre_budget`, `CHAMPS_GENERIQUES`, `CHAMPS_HORS_MASSE`, `champMassable`.
> - **Stockage de la conversation** (`conversation.ts`, additif) : `LigneMasse` (avec `rang`, 12 champs au plus : D2, D6), `BilanLigneMasse`, `SegmentMasse`, `OrigineMasse` (union, D1), `ComptesMasse`, `BilanMasse`, `MasseProposee`, `PropositionBase.masse` (nulle par défaut) ; règle croisée « exactement un de : objets, collecte, modification, **masse** » ; `prealables` admis avec une masse. Une conversation d'avant se relit.
> - **Matrice** : `proposerMasse`, `confirmerMasse`, `reprendreMasse` (`SAUF_LECTEUR`, égal à l'union des rôles des commandes du catalogue, test d'égalité de L1) ; `lireLignesMasse` (`TOUS` : sa propre conversation).
> - **API** : `POST /commandes/confirmerMasse`, `POST /commandes/reprendreMasse`, `GET /chat/conversations/:id/propositions/:proposition/lignes` ; `SortieProposition` gagne `masse` (sans les lignes au-delà de la première page, sans `cibles` ni empreintes). Le flux SSE ne change pas (`proposition`, `resultat` existent).
> - **Port `Assistant`, ports du référentiel** : **aucun changement**. Aucun nouvel usage, aucun nouveau niveau : `conversation` (`orchestration`), prompt v6. **Pas d'ADR** (décision du porteur).

Prérequis : branche `lot/UX-E13-L4`, tirée de `epic/UX-E13-…` **après fusion de L3**.

## 1. Objectif

Dire une fois ce qu'on ferait 25 fois : « passe toutes les priorités à P2 », « +10 % sur le capex de toutes les initiatives du portefeuille Dépôts », « décale d'un trimestre le démarrage de ces initiatives ». Le **segment** est celui que l'utilisateur voit (la liste affichée, revalidée par le serveur) ou qu'il décrit (type et filtres, ou quelques identifiants) ; le **modèle ne fait que nommer le segment et la consigne**, le **code** résout le segment, applique la consigne à chaque objet, contrôle les droits ligne par ligne, montre un tableau avant / après avec total, lignes inchangées et refusées, et alertes agrégées ; **un seul « oui »** ; chaque ligne valide est écrite par la commande habituelle, au nom de l'utilisateur, tracée « via l'assistant » avec un repère commun.

Feature : [F08](UX-E13-F08-masse-par-segment.md). Réutilise L1 (catalogue, `normaliserValeur`, `obstacleSaisie`, `planifierSaisie`, `executerEtapes`, `tracerSaisie`, `prendreProposition`, « oui » tapé) et L2 (correspondance, préalable `creerPortefeuille`), et le modèle de compte rendu par paquets de la collecte UX-E11 (`appliquerCollecte`, sans la modifier).

### 1.1 Ce que le lot ne couvre pas

| Hors L4 | Pourquoi / où |
| --- | --- |
| Source libre (Excel, tableau collé, liste de mail), correspondance des colonnes, rapprochement par nom, doublons, lignes « sans correspondance » | F09 (L5). F08 ne rapproche rien : le segment est fait d'objets existants et visibles. |
| Créer en masse | F09, question 1 ; la création garde ses 10 objets par proposition. |
| Lots d'initiatives en masse (« décale tous les lots ») | `listerObjets` ne liste pas les lots ; A9. |
| Appliquer en deux temps, « oui » par ligne | F08 Q2 : un seul « oui » (RG-SEG-05) ; on affine le filtre sinon. |
| Annuler une saisie en bloc | Idée notée (EPIC Q8). Le repère commun la rendra possible plus tard. |
| Recherche libre d'une liste | `ListeObjets` n'en a pas (filtres seulement) ; L1 A7 : aucun texte libre n'est envoyé. RG-SEG-01 la cite : sans objet aujourd'hui. |
| Règles de calcul autres que pourcentage et décalage de trimestre | A5. |

## 2. Couches touchées

Chemins relatifs à `cadre-archi-entreprise/packages/`. **C** = commit de contrat ; **B** = dev-back ; **F** = dev-front.

### 2.1 Domaine (`domaine/src/`)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `masse.ts` | créé | C (schémas, `appliquerRegle` complète et testée) | `TYPES_MASSE`, `TypeMasse`, `RegleMasse`, `ConsigneChamp`, `appliquerRegle`, `decrireRegle` (§ 3.1, § 4) |
| `catalogue-saisie.ts` | modifié | C | `perimetre_budget` dans `AMBIGUITES_SAISIE` ; `CHAMPS_GENERIQUES`, `CHAMPS_HORS_MASSE`, `champMassable` (§ 3.1) |
| `conversation.ts` | modifié | C | § 3.2 |
| `index.ts` | modifié | C | export de `masse.ts` |

### 2.2 Application (`application/src/`)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `chat/masse/segment.ts` | créé | C (schéma, signature, bouchon), B | `EntreeSegment`, `resoudreSegment` (RG-SEG-01, 11) |
| `chat/masse/consigne.ts` | créé | C (schéma, signature), B | `EntreeConsigne`, `normaliserConsigne` (RG-SEG-02, 09, 10) |
| `chat/masse/lignes.ts` | créé | B | `lignesMasse` : application de la consigne à chaque objet, droits, avant / après (RG-SEG-03, 04) |
| `chat/masse/alertes-masse.ts` | créé | B | `alertesMasse` : alertes agrégées sur l'état après (RG-SEG-06) |
| `chat/masse/executer-masse.ts` | créé | B | `executerMasse` : lignes une à une, paquets, réentrance (RG-SEG-07, 08) |
| `chat/outils-masse.ts` | créé | C (déclaration, entrée, bouchon), B | outil `proposer_masse`, `OUTILS_MASSE` |
| `chat/question-correspondance.ts` | modifié | B | `EntreeQuestion.occurrences` (1 par défaut) : une question pour toutes les lignes (RG-SEG-10) |
| `chat/correspondance.ts` | modifié | B | `nouvelleCorrespondance` accepte `occurrences` |
| `chat/acquiescement.ts` | modifié | B | `propositionAConfirmer` accepte une masse |
| `chat/contexte.ts` | modifié | B | le résumé des propositions dit une masse et son issue (comptes seulement) |
| `chat/limites.ts` | modifié | C | `lignesMasse: 2000`, `idsMasse: 50`, `champsMasse: 3`, `pageMasse: 100`, `paquetMasse: 100` |
| `chat/outils-modification.ts` | modifié | B | description : renvoie vers `proposer_masse` pour plusieurs objets |
| `commandes/chat-masse.ts` | créé | C (signatures, bouchons), B | `confirmerMasse`, `reprendreMasse` |
| `commandes/chat-proposition.ts` | modifié | C | `prendreProposition` : `genre` accepte `'masse'` |
| `commandes/chat.ts` | modifié | C | `ConfirmerEnAttente.genre` accepte `'masse'` |
| `requetes/chat.ts` | modifié | C | `MasseVue`, `PropositionVue.masse`, `vueProposition` ; `lireLignesMasse` (C : signature, B : corps) |
| `securite/permissions.ts` | modifié | C | `proposerMasse`, `confirmerMasse`, `reprendreMasse` : `SAUF_LECTEUR` ; `lireLignesMasse` : `TOUS` |
| `composition.ts` | modifié | C | `extras` + `OUTILS_MASSE` ; `confirmerMasse`, `reprendreMasse`, `lireLignesMasse` ; `confirmer` du « oui » tapé |
| `index.ts` | modifié | C | exports |

### 2.3 Adaptateurs

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `adaptateurs/assistant/prompts/fr/conversation.md` | modifié | B | version 6 (§ 7.1) |

Aucun autre : la conversation est rangée par l'adaptateur existant (schéma `Conversation`, défauts).

### 2.4 API (`api/src/`)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `chat.ts` | modifié | C | commandes `confirmerMasse`, `reprendreMasse` ; lecture `lignes` ; `SortieProposition.masse` |

### 2.5 Front (`front/`) — **après validation de la maquette** (§ 9.6)

| Fichier | État | Qui | Contenu |
| --- | --- | --- | --- |
| `utils/chat.ts` | modifié | C | types § 13 |
| `locales/fr/chat.json`, `historique.json` | modifiés | C | textes § 9.5 |
| `tests/socle/masse-fixtures.ts` | créé | C (généré) | générées par `application/tests/chat-masse-fixtures.test.ts` |
| `components/chat/CarteMasse.vue` | créé | F | la carte : segment, consigne, total, tableau, pied (§ 9.1) |
| `components/chat/TableauMasse.vue` | créé | F | tableau paginé, filtre par issue (§ 9.2) |
| `components/chat/BilanMasse.vue` | créé | F | progression, bilan après le « oui », « Reprendre » (§ 9.3) |
| `components/chat/FilChat.vue` | modifié | F | `masse` → `CarteMasse` |
| `components/chat/ResultatSaisie.vue` | modifié | F | résultat d'une masse |
| `components/chat/CarteCorrespondance.vue` | modifié | F | question de masse : « {n} lignes » (§ 9.4) |
| `composables/useLignesMasse.ts` | créé | F | page de lignes (`GET …/lignes`), dernier appel gagnant |
| `utils/masse.ts` | créé | F | texte de la consigne et des raisons (pur) |
| `utils/chat-session.ts` | modifié | F | `confirmerMasse`, `reprendreMasse`, relecture pendant l'application, signal de la liste |

### 2.6 Documentation

`docs/conventions/ia.md` (§ 7.2), `typage.md` (§ 3 en résumé), `stockage.md` (une ligne : rien de nouveau dans le référentiel, notes `canal`/`saisie` sur chaque objet) : B. `front-nuxt.md` (carte de masse) : F. EPIC : § 17.

## 3. Types

Tout type est un schéma zod ; le type TypeScript en dérive.

### 3.1 Domaine : consigne et catalogue

```ts
// domaine/src/masse.ts
/** Types qu'une masse vise : ceux de la saisie, sauf le lot (A9). */
export const TYPES_MASSE = ['initiative', 'application', 'decision', 'nc', 'capacite', 'regle', 'enjeu', 'gap', 'instance'] as const satisfies readonly TypeSaisie[]
export const TypeMasse = z.enum(TYPES_MASSE)

/**
 * Ce que le code fait de chaque objet (RG-SEG-02) : une valeur fixe, ou une règle simple **calculée par le code**, jamais par le modèle.
 * `pourcentage` : genres `montant`, `run` (annuel), `sous_enveloppes` (lignes de la nature dite ; `toutes` : toutes) ; arrondi à l'euro.
 * `decalage` : genre `trimestre`, en trimestres (± 12, jamais 0).
 */
export const RegleMasse = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('valeur') }),
  z.strictObject({ genre: z.literal('pourcentage'), pct: z.number().min(-90).max(500).refine((x) => x !== 0), nature: z.enum(['capex', 'opex', 'toutes']).nullable() }),
  z.strictObject({ genre: z.literal('decalage'), trimestres: z.number().int().min(-12).max(12).refine((x) => x !== 0) }),
])
export type RegleMasse = z.infer<typeof RegleMasse>

/** Un champ de la consigne : la règle et, pour une valeur fixe, la valeur **normalisée** (codes, euros, trimestres) ; nulle pour une règle. */
export const ConsigneChamp = z.strictObject({ champ: z.string().max(60), regle: RegleMasse, valeur: ValeurNormalisee.nullable() })
export type ConsigneChamp = z.infer<typeof ConsigneChamp>

/** Résultat pour un objet : la valeur cible normalisée, ou `sans_valeur` (règle sur un champ vide : rien à calculer). */
export const appliquerRegle = (champ: ChampSaisie, consigne: ConsigneChamp, actuelle: unknown): { readonly apres: ValeurNormalisee } | 'sans_valeur' | 'regle_inapplicable'
```

```ts
// domaine/src/catalogue-saisie.ts (ajouts)
// AMBIGUITES_SAISIE gagne 'perimetre_budget' : « les budgets » = sous-enveloppes capex, opex, run annuel ? (RG-SEG-09)
/** Mots génériques admis par `proposer_masse` **seulement pour poser la question** : jamais une écriture. */
export const CHAMPS_GENERIQUES: Readonly<Partial<Record<TypeSaisie, Readonly<Record<string, AmbiguiteSaisie>>>>> = { initiative: { budget: 'perimetre_budget' } }
/** Champs jamais modifiés en masse (A4) : l'identité d'un objet. */
export const CHAMPS_HORS_MASSE: readonly string[] = ['titre']
/** Un champ du catalogue est-il saisissable en masse, et avec quelles règles (`valeur` toujours ; `pourcentage`, `decalage` selon le genre) ? */
export const champMassable = (champ: ChampSaisie): readonly RegleMasse['genre'][]   // [] : hors masse
```

### 3.2 Conversation (`domaine/src/conversation.ts`, ajouts)

```ts
/** Raison d'une ligne refusée à l'aperçu : celles de `obstacleSaisie` (L1), plus deux propres au calcul. */
export const RaisonLigneMasse = z.enum([
  'non_autorise', 'pas_sur_cet_objet', 'statut_final', 'etat_incompatible', 'exercice_clos', 'champ_non_modifiable', 'transition_interdite',
  'regle_inapplicable',   // ex. décalage d'un démarrage invalide, pourcentage qui rend un montant négatif
  /** D7 (L5) : jamais produits par une masse de segment ; une ligne de source dont la valeur est refusée par `normaliserValeur`, ou illisible au redépôt. */
  'valeur_refusee', 'valeur_illisible',
])
/** `sans_valeur` n'est pas un refus : la ligne est `inchangee` (rien à calculer), avec ce motif. */
export const MotifInchange = z.enum(['deja_a_cette_valeur', 'sans_valeur'])

export const BilanLigneMasse = z.strictObject({
  /** `conflit` : modifié par un tiers depuis l'aperçu (empreinte) et pas déjà à la valeur cible ; `non_tentee` : application interrompue avant elle. */
  statut: z.enum(['appliquee', 'inchangee', 'conflit', 'echec', 'non_tentee']),
  etapes: z.array(BilanEtape).max(12),
  erreur: z.strictObject({ code: z.string().max(60), chemin: z.string().max(80).optional(), detail: z.string().max(200).optional() }).nullable(),
})

/** D2 (L5) : 12 champs au plus par ligne (une source peut porter jusqu'à 12 colonnes). La consigne d'un segment reste à 3 (`OrigineMasse`). */
export const CHAMPS_LIGNE_MASSE = 12

export const LigneMasse = z.strictObject({
  cible: ObjetId,
  /** D6 (L5) : rang de la ligne dans la source (pour la dire et pour le fichier d'arbitrage). Toujours nul pour un segment. */
  rang: z.number().int().min(1).max(5100).nullable().default(null),
  titre: z.string().max(200),
  /** Empreinte lue à l'aperçu (RG-SEG-11). Jamais rendue au client. */
  empreinte: z.string().min(1).max(64),
  issue: z.enum(['modifiee', 'inchangee', 'refusee']),
  raison: RaisonLigneMasse.nullable(),
  motif: MotifInchange.nullable(),
  /** Champ en cause d'un refus. */
  champ: z.string().max(60).nullable(),
  /** Une entrée par champ changé : avant → après, typés comme la carte de L1. 3 au plus pour un segment (règle croisée de `MasseProposee`). */
  valeurs: z.array(z.strictObject({ champ: z.string().max(60), avant: ValeurAffichee, apres: ValeurAffichee })).max(CHAMPS_LIGNE_MASSE),
  /** Valeurs cibles normalisées, calculées à l'aperçu : **ce que la confirmation écrit** (réentrant). Jamais rendues au client. */
  cibles: z.array(ChangementNormalise).max(CHAMPS_LIGNE_MASSE),
  bilan: BilanLigneMasse.nullable().default(null),
})

/** Le segment tel que le serveur l'a résolu (RG-SEG-01) : d'où il vient et ce qui le définit. Les IDs figés sont ceux des lignes. */
export const SegmentMasse = z.strictObject({
  origine: z.enum(['page', 'filtre', 'liste']),
  type: TypeMasse,
  statut: z.string().max(40).nullable(),
  filtres: z.record(z.string().max(40), z.string().max(80)),
})

/** D1 (L5) : d'où vient la masse. L4 pose l'union avec le seul genre `segment` ; le contrat de L5 ajoute `{ genre: 'source', source: SourceMasse }`. */
export const OrigineMasse = z.discriminatedUnion('genre', [
  z.strictObject({ genre: z.literal('segment'), segment: SegmentMasse, consigne: z.array(ConsigneChamp).min(1).max(3) }),
])

/** D4 (L5) : `lignes` peut valoir 0 pour une source (tout est à problème ou non modifiable). Pour un segment, 1 au moins (règle croisée). */
export const ComptesMasse = z.strictObject({ lignes: z.number().int().min(0).max(2000), modifiees: z.number().int().min(0), inchangees: z.number().int().min(0), refusees: z.number().int().min(0) })
export const BilanMasse = z.strictObject({ appliquees: …, inchangees: …, conflits: …, echecs: …, nonTentees: …, refusees: … })   // entiers ≥ 0

export const MasseProposee = z.strictObject({
  origine: OrigineMasse,
  lignes: z.array(LigneMasse).max(2000),
  comptes: ComptesMasse,
  /** Alertes et infos **agrégées**, calculées sur l'état après application complète (RG-SEG-06). */
  alertes: z.array(SignalSaisie).max(10),
  infos: z.array(SignalSaisie).max(10),
  /** Lignes traitées pendant l'application (paquets de 100) : une relecture montre la progression. */
  traitees: z.number().int().min(0).max(2000).default(0),
  /** Rempli à la fin (ou à l'interruption). */
  bilan: BilanMasse.nullable().default(null),
}).superRefine((m, ctx) => {
  // Invariants d'un segment (ce que L4 produit, inchangé) : au moins une ligne ; 3 champs au plus par ligne ; aucun `rang` ; jamais `valeur_refusee` ni `valeur_illisible`.
  // Pour toute origine : `comptes.lignes` = nombre de lignes ; `modifiees` = 0 ⇒ la carte n'a pas de « Oui » (D4, cas source seulement : un segment sans ligne modifiée donne `rien_a_modifier`).
})
// PropositionBase gagne : masse: MasseProposee.nullable().default(null)
// Proposition (superRefine) : exactement un de (objets non vide, collecte, modification, masse) ; `prealables` non vide ⇒ création, modification ou masse.
```

Taille rangée : une ligne fait de l'ordre de 300 à 600 octets (titre tronqué à 200, trois champs) ; une masse de 2 000 lignes, de 0,6 à 1,2 Mo dans la conversation. Pas de plafond de taille du fichier de conversation aujourd'hui ; la vue n'en rend qu'une page (§ 3.3).

**Ce qui ne change pas pour un segment** (D1 à D7) : les lignes, les comptes, les alertes et la carte sont les mêmes ; seul le chemin change (`masse.origine.segment` et `masse.origine.consigne` au lieu de `masse.segment` et `masse.consigne`), dans le contrat qui n'est pas encore écrit. Une ligne de segment a `rang: null`.

### 3.3 Vue rendue au front (`application/src/requetes/chat.ts`)

```ts
export type LigneMasseVue = Omit<LigneMasse, 'empreinte' | 'cibles'>
export type MasseVue = Omit<MasseProposee, 'lignes'> & {
  /** Première page (100 lignes) dans l'ordre servi : refusées, puis modifiées, puis inchangées (RG-SEG-03 « refus en tête »). */
  readonly lignes: readonly LigneMasseVue[]
  readonly pages: number
}
// PropositionVue gagne : readonly masse: MasseVue | null ; `modifiable` faux pour une masse.

export const EntreeLignesMasse = z.strictObject({ id: ConvId, proposition: IdProposition, page: z.coerce.number().int().min(1).max(20).default(1), issue: z.enum(['modifiee', 'inchangee', 'refusee', 'echec']).optional() })
export type PageLignesMasse = { readonly page: number; readonly pages: number; readonly total: number; readonly lignes: readonly LigneMasseVue[] }
```

`issue: 'echec'` filtre, après le « oui », les lignes dont le bilan est `conflit` ou `echec`.

## 4. Règles (fonctions pures)

| Règle | Fonction | Où |
| --- | --- | --- |
| RG-SEG-02 : une règle simple, calculée par le code | `appliquerRegle(champ, consigne, actuelle)` : `valeur` → la valeur fixe ; `pourcentage` → `round(x × (1 + pct/100))` sur un montant, le run annuel, ou chaque sous-enveloppe de la nature dite (rendue en `{ mode: 'remplacer', lignes }`) ; un résultat négatif → `regle_inapplicable` ; montant nul, run nul, aucune sous-enveloppe de cette nature → `sans_valeur` ; `decalage` → `trimestreDe(indexDe(t) + n)` ; trimestre nul → `sans_valeur` | domaine (`masse.ts`) |
| Règle dite en clair | `decrireRegle(consigne)` → `SignalSaisie` (`consigne_valeur { champ }`, `consigne_pourcentage { champ, pct, nature }`, `consigne_decalage { champ, trimestres }`) : la carte dit la règle (front), jamais le modèle | domaine |
| Champ massable | `champMassable` : `CHAMPS_HORS_MASSE` exclus ; `pourcentage` pour `montant`, `run`, `sous_enveloppes` ; `decalage` pour `trimestre` ; `valeur` pour tout autre genre du catalogue | domaine |
| RG-SEG-09 : « les budgets » | `CHAMPS_GENERIQUES` : `budget` sur une initiative → `precision_requise { ambiguite: 'perimetre_budget', choix: sousEnveloppes capex, sousEnveloppes opex, run }` ; un `pourcentage` sur `sousEnveloppes` sans `nature` → `precision_requise { ambiguite: 'nature_sous_enveloppe' }` avec le choix supplémentaire `toutes` ; une valeur fixe de sous-enveloppes : ambiguïtés de L1 (source, nature, `ajout_ou_remplacement` dès qu'**une** ligne du segment a des sous-enveloppes) | application (`consigne.ts`) |
| RG-SEG-01, 11 : segment résolu par le code | `resoudreSegment` (§ 5.1) | application |
| RG-SEG-03, 04 : lignes | `lignesMasse` : pour chaque ID, `chargerCible` (L1, masqué → ligne retirée et comptée dans `infos` `objets_disparus`), puis par champ `appliquerRegle`, `estInchange` (L1), `obstacleSaisie` (L1, le premier obstacle refuse la ligne) ; `afficher` (L1) avant et après ; `cibles` = changements utiles. Une ligne est `modifiee` si au moins un champ change et aucun n'est refusé ; `inchangee` si rien ne change ; `refusee` sinon | application |
| RG-SEG-04 : un refus est dit, jamais forcé | `obstacleSaisie` donne la raison ; la ligne reste dans le tableau avec elle ; elle n'est jamais tentée à la confirmation | application |
| RG-SEG-06 : alertes agrégées | `alertesMasse(deps, type, lignes, fondee)` : `plafond_p1_depasse_masse { portefeuille, plafond, nombre, ajoutees }` par portefeuille dépassé, `etatPlafond` (domaine) sur **toutes** les initiatives visibles avec les lignes `modifiee` appliquées (priorité et portefeuille), **Budget actif seulement** ; `plafond_p1_respecte_masse { portefeuilles }` sinon (si la priorité ou le portefeuille change) ; `statut_budget_incoherent_masse { nombre }` ; `lots_avant_demarrage_masse { nombre }` (initiatives dont un lot passerait avant le démarrage) ; `fondee_sur_donnees` ; `alerte_non_bloquante` dès une alerte. Jamais bloquantes | application |
| Infos de la carte | `consigne_*` (une par champ), `segment_fige` (« le « oui » s'applique à ces lignes, même si la liste change »), `lignes_refusees_non_tentees`, `valeur_creee`, `portefeuille_a_completer`, `valeur_rapprochee` | application |
| Ordre des lignes servies | refusées, modifiées, inchangées ; dans chaque groupe, l'ordre de `listerObjets` | application (`requetes/chat.ts`) |
| RG-SEG-07 : réentrance | à la confirmation, une ligne dont l'objet porte **déjà** ses `cibles` est `inchangee` (quelle que soit son empreinte) ; sinon, empreinte différente → `conflit` ; sinon `planifierSaisie(cible, cibles)` puis `executerEtapes` | application (`executer-masse.ts`) |

`normaliserValeur` (L1) et `resoudreValeur` (L2) gardent leur signature : `normaliserConsigne` les appelle une fois par champ (la valeur fixe est la même pour toutes les lignes).

## 5. Use cases

| Use case | Entrée | Sortie | Ports | Contrôle de rôle | Erreurs |
| --- | --- | --- | --- | --- | --- |
| **Outil `proposer_masse`** (`OutilChat`, jamais MCP) | `EntreeProposerMasse` (§ 5.3) | bloc `proposition`, `arreter: true` ; ou bloc `correspondance` ; résultat au modèle : **comptes et codes seulement** (§ 5.2) | `DepotObjets`, `Index`, `Horloge`, `Aleatoire`, paramétrage, conversations | action `proposerMasse` (offre de l'outil) ; `listerObjets` pour le segment (identité de la requête) ; `obstacleSaisie` par ligne | `segment_sans_page`, `segment_incertain { ignores }`, `filtre_inconnu`, `type_hors_masse`, `segment_vide`, `segment_trop_grand { nombre, plafond }`, `trop_d_identifiants`, `objet_introuvable { id }` (liste d'IDs), `champ_inconnu`, `champ_hors_masse`, `regle_hors_champ`, `champ_en_double`, `valeur_inconnue` → correspondance, `precision_requise`, `montant_illisible`, `trimestre_illisible`, `hors_echelle`, `rien_a_modifier` (aucune ligne modifiée : tout est inchangé ou refusé ; la carte n'est pas montrée, les comptes sont rendus), `trop_de_propositions`, `non_configure` |
| **`confirmerMasse`** | `{ conversation, proposition, jeton, canal? }` | `Result<PropositionVue, ErreurCommande>` | conversations, use cases tracés, `CasPrealables` | `confirmerMasse` ; **puis chaque commande contrôle le sien**, ligne par ligne | `objet_introuvable`, `etat_incompatible`, `jeton_invalide`, `proposition_incoherente` ; une ligne refusée par sa commande : bilan de ligne `echec`, les autres continuent |
| **`reprendreMasse`** | `{ conversation, proposition }` | idem | idem | `reprendreMasse` (propriétaire de la conversation) | `etat_incompatible` si la proposition n'est pas `echec` avec `masse_interrompue`, ou si elle a plus de 30 minutes depuis l'interruption |
| **`lireLignesMasse`** | `EntreeLignesMasse` | `PageLignesMasse` | conversations | `lireLignesMasse` (`TOUS`, sa propre conversation) | `objet_introuvable`, `proposition_incoherente` (pas une masse) |
| `envoyerMessage` | inchangée | inchangée | | inchangé | le « oui » tapé confirme aussi une masse (`ConfirmerEnAttente.genre: 'masse'`) |
| `annulerProposition` | inchangée | | | | |

### 5.1 Résoudre le segment (`resoudreSegment`)

`EntreeSegment` :

```ts
export const EntreeSegment = z.discriminatedUnion('genre', [
  /** La liste affichée : le `ContextePage` revalidé du dernier message qui en porte un (`pageCourante`). */
  z.strictObject({ genre: z.literal('page') }),
  /** Un type et des filtres dits par l'utilisateur (« les initiatives du portefeuille Dépôts ») : mêmes filtres que l'écran Liste. */
  z.strictObject({ genre: z.literal('filtre'), type: TypeMasse, statut: z.string().max(40).optional(), filtres: z.record(z.string().max(40), z.string().max(80)).optional() }),
  /** Des identifiants **dits par l'utilisateur dans sa phrase** (jamais une liste construite par le modèle à partir d'une lecture). */
  z.strictObject({ genre: z.literal('liste'), ids: z.array(ObjetId).min(2).max(50) }),
])
```

1. `page` : `pageCourante(conversation.messages)` doit être une `liste` d'un `TypeMasse`, sinon `segment_sans_page`. Si `ignores` n'est pas vide → **`segment_incertain`** : un filtre de l'écran que le serveur ne reconnaît pas ferait un segment **plus large** que celui que l'utilisateur voit ; on refuse plutôt que d'élargir.
2. `filtre` : un filtre hors `COLONNES_LISTE[type]` ou un statut hors du type → **refus** `filtre_inconnu` (jamais ignoré : l'ignorer élargirait le segment). Une valeur de filtre sur une liste paramétrable (portefeuille, origine) passe par `normaliserValeur` (« Dépôts » → `depots`) ; inconnue → `filtre_inconnu` avec les codes proches (pas de correspondance : on ne crée pas une valeur pour filtrer).
3. `page` et `filtre` : **`listerObjets(ctx.deps)`** avec le type, le statut et les filtres : le use case de l'écran, avec l'identité de la requête (`autoriser('listerObjets')`, `tousVisibles` : extensions inactives masquées). Les droits de lecture à venir s'y appliqueront d'eux-mêmes.
4. `liste` : chaque ID par `chargerCible` (L1 : masqué ou absent → `objet_introuvable { id }`, l'ID vient de la phrase de l'utilisateur) ; tous du même type, sinon `type_hors_masse`.
5. `segment_vide` si 0 ligne ; `segment_trop_grand { nombre, plafond: 2000 }` au-delà (RG-SEG-08), sans proposition.
6. Les IDs sont **figés** dans les lignes de la proposition (RG-SEG-11) : le « oui » ne relit jamais la liste.

### 5.2 Parcours

1. **Tour du modèle** : le bloc `page` (L1) dit « page : liste, type : initiative, filtre portefeuille : digital, affichees : 12 ». « passe toutes les priorités à P2 » → le modèle appelle `proposer_masse({ segment: { genre: 'page' }, changements: [{ champ: 'priorite', valeur: 'P2' }] })`. Il ne lit ni ne liste aucun objet.
2. **`proposer_masse`** : `resoudreSegment` ; `normaliserConsigne` (catalogue **visible**, `champMassable`, génériques, ambiguïtés, valeur fixe normalisée une fois ; valeur inconnue : `resoudreValeur`, sinon `questionCorrespondance` avec `occurrences` = nombre de lignes du segment et `objet: { type, id: null, titre: null }` → bloc `correspondance`, arrêt) ; `lignesMasse` ; `alertesMasse` ; préalable `creer_portefeuille` si une correspondance « créer » est retenue ; proposition `PRO-n` (jeton, 30 min) ; les autres en attente deviennent `remplacee` ; arrêt du tour. **Résultat rendu au modèle** : `{ proposition, segment: { type, nombre }, comptes, champs, alertes: codes, consigne }` — **aucun identifiant, aucun titre, aucune valeur de ligne**. Consigne : « La carte est affichée ; résume en une phrase : le segment, la consigne, le total (modifiées, inchangées, refusées) et les alertes ; termine par « J'applique ? » et attends. »
3. **Carte** (§ 9.1) : segment, consigne en clair (lus dans `origine`, genre `segment`), total, alertes agrégées en tête, tableau, « Oui, appliquer les {n} lignes ».
4. **« Oui »** (bouton → `confirmerMasse`, ou mot tapé, L1) : `prendreProposition(…, 'masse')` (jeton à temps constant, `en_attente` → `en_cours`, expiration). Rôles des commandes de la consigne contrôlés avant tout préalable (`premierRefus`, L2) ; préalables (`executerPrealables`, L2 : un échec → `echec`, aucune ligne tentée). Puis `executerMasse` : pour chaque ligne `modifiee`, **sous les verrous habituels de chaque commande** : `chargerCible` ; si l'objet porte déjà les `cibles` → `inchangee` ; si l'empreinte a changé → `conflit` ; sinon `planifierSaisie` et `executerEtapes` avec `casTraces({ saisie: '<conv>.<PRO-n>', action, source })` avec `source` reçu par `executerMasse` (D3 : toujours `null` pour un segment, la note de la source pour L5) : même identité, mêmes droits, mêmes états refusés, même trace. Une ligne en échec n'arrête pas les autres ; dans une ligne, la première étape refusée arrête les suivantes (L1). Tous les 100 lignes, `traitees` et les bilans sont enregistrés (`majConversation`). Les lignes `refusee` et `inchangee` de l'aperçu ne sont pas tentées.
5. **Fin** : `executee` dès que toutes les lignes ont été traitées (les échecs et conflits sont **dits**, ligne par ligne, dans `bilan` et le bilan de chaque ligne) ; une exception → `echec` avec `masse_interrompue`, les lignes non atteintes `non_tentee`, `traitees` à jour. Bloc `resultat` (L1) ; la liste ouverte se relit.
6. **Reprise** (`reprendreMasse`) : bouton de la carte en `echec`/`masse_interrompue`, dans les 30 minutes ; rejoue `executerMasse` sur **les mêmes lignes et les mêmes cibles** : les lignes déjà écrites sont `inchangee` (réentrance, § 4), jamais recalculées (un « +10 % » ne s'applique jamais deux fois).

### 5.3 Entrée de l'outil

```ts
export const EntreeProposerMasse = z.strictObject({
  segment: EntreeSegment,
  changements: z.array(z.strictObject({
    champ: z.string().max(60),
    /** Valeur fixe telle que l'utilisateur l'a dite (comme `proposer_modification`) ; absente pour une règle. */
    valeur: ValeurSaisie.optional(),
    /** Règle : « +10 % », « −5 % » (pct) ; « décale d'un trimestre » (trimestres). */
    regle: z.discriminatedUnion('genre', [
      z.strictObject({ genre: z.literal('pourcentage'), pct: z.number(), nature: z.enum(['capex', 'opex', 'toutes']).optional() }),
      z.strictObject({ genre: z.literal('decalage'), trimestres: z.number().int() }),
    ]).optional(),
  })).min(1).max(3),
  mode: z.enum(['ajouter', 'remplacer']).optional(),
})
// Exactement un de `valeur`, `regle` par changement (sinon `regle_hors_champ`) ; bornes de `pct` et `trimestres` vérifiées par `RegleMasse` (sinon `hors_echelle`).
```

## 6. Ports

Aucun port modifié. `listerObjets`, `chargerCible`, `obstacleSaisie`, `executerEtapes`, `tracerSaisie`, `executerPrealables` sont réutilisés tels quels (avec `TraceSaisie.source` de L3 à `null`).

## 7. Adaptateurs et documentation

### 7.1 Prompt `conversation.md` version 6 (v5 si L3 n'est pas fusionné)

- Remplacer « Une demande qui vise plusieurs objets (« toutes les initiatives… ») n'est pas faite en masse : propose de procéder un objet à la fois » par : « Une demande qui vise **plusieurs objets** (« toutes ces initiatives », « les initiatives du portefeuille X », « INI-004, INI-007 et INI-009 ») se fait par **`proposer_masse`**, en un appel : `segment` vaut `page` quand l'utilisateur parle de ce qu'il voit (« ces », « toutes », bloc `page` de genre liste), `filtre` quand il décrit le segment (type et filtres de l'écran Liste), `liste` quand il nomme les identifiants dans sa phrase. **Ne liste jamais les objets toi-même, ne lis pas les fiches pour construire le segment, ne calcule rien** : donne la consigne telle qu'il la dit (valeur, ou règle `pourcentage` / `decalage`) ; le système résout le segment, calcule chaque ligne et vérifie les droits. Si l'utilisateur dit « les budgets » sans préciser, passe le champ `budget` : le système pose la question. Après la carte, résume en une phrase (segment, consigne, total, alertes) et termine par « J'applique ? ». »
- Garder : « UN objet par appel » pour `proposer_modification`.

### 7.2 Texte à écrire dans `docs/conventions/ia.md` (B)

> ## Masse par segment (UX-E13-L4)
>
> - Une consigne sur **plusieurs objets** passe par `proposer_masse` : le modèle ne nomme que le segment (la liste affichée, un type et ses filtres, ou des identifiants dits par l'utilisateur, 50 au plus) et la consigne (une valeur, ou une règle `pourcentage` / `decalage`). **Le code** résout le segment par `listerObjets` avec l'identité de l'utilisateur (objets visibles seulement ; un filtre inconnu est refusé, jamais ignoré), applique la consigne à chaque objet, vérifie les droits ligne par ligne et calcule les alertes sur l'état après. **Le modèle ne voit aucune ligne** : il reçoit des comptes et des codes.
> - Une carte unique : segment, consigne en clair, total, tableau avant / après, lignes inchangées et refusées avec la raison, alertes agrégées. **Un seul « oui »** ; les lignes valides sont écrites par les commandes habituelles, les refusées ne sont jamais tentées ; chaque objet porte `canal: assistant` et le **même repère** `<conversation>.<PRO-n>`.
> - Le « oui » vaut pour les lignes de l'aperçu (IDs figés) ; un objet modifié entre-temps est en conflit, sauf s'il porte déjà la valeur cible (réentrance). Application par paquets de 100 ; interrompue, elle se reprend sur les mêmes valeurs cibles, jamais recalculées.
> - Plafond : 2 000 lignes. Valeur inconnue : une question pour tout le segment (« « Digital » : 12 lignes »). Aucun nouvel usage, aucun nouveau niveau : `conversation` (`orchestration`), prompt v6.

## 8. API

| Route | Méthode | Entrée | Sortie | Rôle | CSRF |
| --- | --- | --- | --- | --- | --- |
| `/commandes/confirmerMasse` | POST | `{ conversation: ConvId, proposition: string ≤ 10, jeton: string ≤ 64 }` | `SortieProposition` | `confirmerMasse`, puis chaque commande | oui ; `limiteStricte(10, 60_000)` |
| `/commandes/reprendreMasse` | POST | `{ conversation: ConvId, proposition: string ≤ 10 }` | `SortieProposition` | `reprendreMasse`, puis chaque commande | oui ; `limiteStricte(10, 60_000)` |
| `/chat/conversations/:id/propositions/:proposition/lignes` | GET | `?page=1..20&issue=` | `SortiePageLignesMasse` | `lireLignesMasse` (propriétaire) | — |
| `/chat/conversations/:id` | GET | inchangée | propositions avec `masse` (première page) | inchangé | — |
| `/chat/messages` | POST (SSE) | inchangée | inchangés (`proposition`, `resultat`) | inchangé | oui |

`SortieProposition` gagne `masse: SortieMasse.nullable()` où `SortieMasse = MasseProposee.omit({ lignes }).extend({ lignes: z.array(LigneMasse.omit({ empreinte, cibles })).max(100), pages: z.number().int().min(1).max(20) })`, `satisfies z.ZodType<MasseVue>`. Le BFF n'a rien à changer (proxy générique).

### 8.1 Ce que le front lit (forme exacte)

```jsonc
{ "id": "PRO-3", "statut": "en_attente", "jeton": "…", "modifiable": false, "modification": null, "creation": null, "collecte": null, "prealables": [],
  "masse": {
    "origine": { "genre": "segment",
      "segment": { "origine": "page", "type": "initiative", "statut": null, "filtres": { "portefeuille": "digital" } },
      "consigne": [ { "champ": "priorite", "regle": { "genre": "valeur" }, "valeur": "p2" } ] },
    "comptes": { "lignes": 12, "modifiees": 9, "inchangees": 2, "refusees": 1 },
    "alertes": [],
    "infos": [ { "code": "consigne_valeur", "parametres": { "champ": "priorite" } }, { "code": "segment_fige", "parametres": { "nombre": 12 } } ],
    "traitees": 0, "bilan": null, "pages": 1,
    "lignes": [
      { "cible": "INI-005", "rang": null, "titre": "SSO sur les applications SaaS", "issue": "refusee", "raison": "statut_final", "motif": null, "champ": "priorite",
        "valeurs": [ { "champ": "priorite", "avant": { "genre": "code", "code": "p1" }, "apres": { "genre": "code", "code": "p2" } } ], "bilan": null },
      { "cible": "INI-101", "rang": null, "titre": "Portail partenaires", "issue": "modifiee", "raison": null, "motif": null, "champ": null,
        "valeurs": [ { "champ": "priorite", "avant": { "genre": "code", "code": "p3" }, "apres": { "genre": "code", "code": "p2" } } ], "bilan": null } ] } }
// après le « oui » : "statut": "executee", "jeton": null, "traitees": 9,
// "bilan": { "appliquees": 8, "inchangees": 0, "conflits": 1, "echecs": 0, "nonTentees": 0, "refusees": 1 }, chaque ligne avec son `bilan`.
```

## 9. Front

Le front n'affiche que ce que le serveur rend : aucun calcul (ni règle, ni total, ni alerte), aucun droit. Aucun composant au-delà de 250 lignes.

### 9.1 `CarteMasse`

En-tête « Mise à jour en masse » et état ; segment (« Initiatives · portefeuille Digital · 12 lignes », filtres par le paramétrage et `fiche.champ`) ; consigne en clair (`utils/masse.ts` depuis `consigne` : « Priorité → P2 », « Sous-enveloppes capex : +10 % », « Démarrage : décalé d'un trimestre ») ; **total** (« 12 lignes · 9 modifiées · 2 inchangées · 1 refusée ») ; alertes agrégées **en tête** ; `TableauMasse` ; `PiedSaisie` (L2) avec `bilan: []`, préalables, infos, « Oui, appliquer les {n} lignes » (« … quand même » dès une alerte), « Corriger ». Après le « oui » : `BilanMasse`. Segment et consigne sont lus dans `origine` quand son genre est `segment` ; un autre genre (L5) n'est pas rendu par L4. Sans ligne `modifiee` (`comptes.modifiees = 0`, D4), pas de bouton « Oui » : ce cas n'arrive pas pour un segment (`rien_a_modifier`), la maquette ne change pas.

### 9.2 `TableauMasse`

`Tableau` du socle ; colonnes : objet (`IdLink` + titre), une colonne par champ de la consigne (« avant → après » par `ValeurSaisie`, « inchangé » en discret), issue (pastille), raison (`chat.masse.raison.<raison>`, motif `chat.masse.motif.<motif>`). Filtre par issue (`InterrupteurChoix` : toutes, modifiées, inchangées, refusées ; après le « oui » : « en échec ou en conflit »), pagination de 100 par `useLignesMasse` (la première page vient de la proposition). Le nombre de lignes affichées est annoncé (`role="status"`).

### 9.3 `BilanMasse`

Pendant l'application : « Application… {traitees} sur {modifiees} » (la session relit la conversation toutes les 2 s tant que la proposition est `en_cours`). Après : « 8 modifiées · 0 inchangée · 1 en conflit · 0 en échec · 1 refusée à l'aperçu », repère « PRO-3 » ; interruption : « Application interrompue après {traitees} lignes. » et le bouton « Reprendre » (`reprendreMasse`).

### 9.4 Correspondance d'une masse

`CarteCorrespondance` (L2) : quand `occurrences > 1`, l'objet est remplacé par « {n} lignes » (« « Digital » : 12 lignes ») et l'aide de création dit « en même temps que la mise à jour ». Règle du contrat : `objet.id` nul **et** `occurrences > 1` = masse ; `objet.id` nul et `occurrences = 1` = création (L2).

### 9.5 Textes posés par le contrat (`locales/fr/chat.json`, sous `chat`)

| Clé | Texte |
| --- | --- |
| `masse.titre` | Mise à jour en masse |
| `masse.etat.<statut>` | En attente de votre « oui » / Application… / Appliquée / Non appliquée / Annulée / Remplacée par une autre demande / Expirée |
| `masse.segment` | {type} · {filtres} · {n} ligne \| {type} · {filtres} · {n} lignes |
| `masse.segment_tous` | {type} · tous · {n} lignes |
| `masse.total` | {lignes} lignes · {modifiees} modifiées · {inchangees} inchangées · {refusees} refusées |
| `masse.consigne.valeur` | {champ} → {valeur} |
| `masse.consigne.pourcentage` | {champ} : {pct} |
| `masse.consigne.pourcentage_nature` | {champ} ({nature}) : {pct} |
| `masse.consigne.decalage` | {champ} : décalé de {n} trimestre \| {champ} : décalé de {n} trimestres |
| `masse.issue.modifiee` / `inchangee` / `refusee` | Modifiée / Inchangée / Refusée |
| `masse.raison.<raison>` | Vous n'avez pas ce droit / Initiative d'un autre porteur / Statut final, non modifiable / État incompatible / Exercice clos / Champ non modifiable dans cet état / Transition de statut interdite / La règle ne s'applique pas à cette valeur |
| `masse.motif.deja_a_cette_valeur` / `sans_valeur` | Déjà à cette valeur / Rien à calculer (valeur vide) |
| `masse.filtre.*` | Toutes / Modifiées / Inchangées / Refusées / En échec ou en conflit |
| `masse.oui` / `oui_quand_meme` | Oui, appliquer les {n} lignes / Oui, appliquer quand même |
| `masse.progression` | Application… {traitees} sur {total} |
| `masse.bilan` | {appliquees} modifiées · {inchangees} inchangées · {conflits} en conflit · {echecs} en échec · {refusees} refusées à l'aperçu |
| `masse.bilan_ligne.<statut>` | Enregistrée / Déjà à cette valeur / Modifiée entre-temps : non appliquée / Refusée : {raison} / Non tentée |
| `masse.interrompue` | Application interrompue après {traitees} lignes. Les lignes enregistrées le restent. |
| `masse.reprendre` | Reprendre |
| `masse.lignes_affichees` | {n} ligne affichée \| {n} lignes affichées |
| `modification.signal.plafond_p1_depasse_masse` | Le plafond de P1 du portefeuille {portefeuille} ({plafond}) serait dépassé : {nombre} P1 actives après cette mise à jour ({ajoutees} de plus). |
| `modification.signal.plafond_p1_respecte_masse` | Plafond de P1 respecté pour {portefeuilles} après cette mise à jour. |
| `modification.signal.statut_budget_incoherent_masse` | {nombre} initiative(s) auraient un statut budget qui ne correspond pas à leurs portes. |
| `modification.signal.lots_avant_demarrage_masse` | {nombre} initiative(s) auraient un lot qui commence avant leur démarrage. |
| `modification.signal.segment_fige` | Le « oui » s'applique à ces {nombre} lignes, même si la liste change d'ici là. |
| `modification.signal.consigne_valeur` / `consigne_pourcentage` / `consigne_decalage` | (textes de la consigne, paramètres `champ`, `pct`, `nature`, `trimestres`) |
| `modification.signal.lignes_refusees_non_tentees` | Les lignes refusées ne seront pas tentées. |
| `modification.signal.objets_disparus` | {nombre} objet(s) de la liste ne sont plus visibles : ils sont retirés. |
| `correspondance.lignes` | « {brut} » : {n} ligne \| « {brut} » : {n} lignes |
| `correspondance.aide_creation_masse` | Le portefeuille serait créé avec votre « oui », en même temps que la mise à jour. |
| `resultat.masse` | Terminé : {appliquees} modifiées, {inchangees} inchangées, {nonAppliquees} non appliquées. |
| `resultat.masse_interrompue` | Application interrompue : voir le détail sur la carte. |
| `resultat.historique_masse` | Chaque modification est dans l'historique de l'objet : saisie à votre nom, via l'assistant, repère {repere}. |
| `outils.proposer_masse` | préparation de la mise à jour en masse |
| `erreur.segment_trop_grand` | Ce segment compte {nombre} lignes, au-delà de {plafond} : affinez le filtre. |
| `erreur.segment_incertain` | Un filtre de la liste n'est pas reconnu : la mise à jour en masse n'est pas possible sur cette liste. |
| `bilan.commande.*` | inchangés (L1, L2) |

`ambiguite.perimetre_budget` et le choix `toutes` (`chat.json` ou `libelles-modele.ts` côté serveur pour le modèle) : texte « Quel budget : sous-enveloppes capex, sous-enveloppes opex, ou run annuel ? ».

### 9.6 Maquette à faire valider (avant la branche front)

Ajouter à `docs/maquettes/assistant-saisie/index.html` un **scénario 12 « Masse par segment »** (liste Initiatives filtrée sur Digital, 12 lignes ; « passe toutes les priorités à P2 ») avec ses étapes et variantes : carte en attente (segment, consigne, total, alerte agrégée de plafond, tableau avec une refusée « statut final » et deux inchangées, « Oui, appliquer quand même ») ; « oui » → progression puis bilan avec une ligne en conflit ; variante porteur (2 modifiées, 10 refusées « initiative d'un autre porteur ») ; variante « +10 % sur le capex » (règle dite, ligne « rien à calculer ») ; variante 150 lignes (pagination, filtre par issue) ; variante interrompue (« Reprendre ») ; refus « 2 500 lignes » (message, pas de carte). Captures `12-*.png`. Le produit de la maquette **n'est pas** dans ce lot.

## 10. Sécurité

| Point | Comment |
| --- | --- |
| Au nom de l'utilisateur, avec ses droits (RG-ASS-01, RG-SEG-04) | Segment par `listerObjets` composé pour l'identité de la requête ; chaque ligne par `obstacleSaisie` à l'aperçu (prédicats des commandes, sans écriture) **et** par chaque commande à la confirmation (`autoriser`, rôle sur l'objet, états, extension, zod). Une ligne refusée est dite et **jamais tentée** ; une ligne refusée à la confirmation est `echec`, jamais contournée. |
| Le segment est celui que l'utilisateur voit | Revalidé par le serveur ; IDs figés ; un filtre inconnu ou un statut hors du type est **refusé** (`filtre_inconnu`), jamais ignoré ; une page dont un filtre est ignoré (`ignores`) est `segment_incertain` ; objets masqués par une extension absents ; liste d'IDs : seulement ceux de la phrase, chacun relu. |
| Aucune fuite | Le modèle ne reçoit **ni ID, ni titre, ni valeur de ligne** : des comptes et des codes. Les titres des lignes ne vont qu'à l'utilisateur, qui les voit déjà dans sa liste. Les valeurs « avant » sont celles qu'il lit à l'écran. |
| Modèle de données | Le modèle ne connaît que `decrireModele` (catalogue visible) ; `champMassable` et les règles s'appliquent aux champs du catalogue seulement. |
| Le modèle ne confirme jamais | Jeton jamais rendu ; « oui » par la route (CSRF) ou mot tapé reconnu par le code (L1). `reprendreMasse` n'écrit que les cibles déjà confirmées. |
| Le modèle ne calcule pas | Les valeurs cibles viennent de `appliquerRegle` (domaine), une fois, à l'aperçu ; la confirmation écrit ces cibles (rien n'est recalculé). |
| Trace | `tracerSaisie` sur chaque écriture : `canal: assistant`, repère commun `<conv>.<PRO-n>` ; l'auteur est l'utilisateur. |
| Entrées validées | `EntreeProposerMasse` (`strictObject`, 3 changements, 50 IDs, bornes des règles) ; `EntreeLignesMasse` ; routes en `strict`. |
| Journaux sans contenu | `chat_masse` (`{ evenement, lignes, modifiees, inchangees, refusees }`) à l'aperçu ; `chat_confirmation` gagne `lignes`, `appliquees`, `conflits`, `echecs` ; jamais un ID, un titre ni une valeur. Refus des commandes journalisés par `autoriser`. |
| Débit et volume | 2 000 lignes ; `limiteStricte(10, 60_000)` sur les confirmations ; une seule masse en attente par conversation (règle existante). |
| Concurrence | Empreinte par ligne ; réentrance ; pas de transaction entre lignes ni entre commandes d'une ligne (R2 de L1) ; le bilan dit tout. |
| Mode dégradé | Sans assistant, pas de tour : l'outil n'est pas offert ; une carte affichée reste utilisable par son bouton. |

## 11. Plafonds et coût

| Sujet | Valeur | Pourquoi |
| --- | --- | --- |
| Lignes d'un segment | 2 000 (`LIMITES_CHAT.lignesMasse` = `LIGNES_MAX_COLLECTE`) | EPIC Q7, RG-SEG-08 ; au-delà, refus avec le nombre |
| IDs dans la phrase | 50 | au-delà, un filtre est plus juste ; limite l'entrée écrite par le modèle |
| Champs d'une consigne | 3 | tableau lisible |
| Page du tableau | 100 | cas limite de F08 |
| Paquet d'enregistrement | 100 | comme la collecte |
| Coût du modèle | **un** appel d'outil par consigne, entrée de quelques centaines de caractères, résultat de moins de 1 000 caractères, quel que soit le nombre de lignes | EPIC Q10 : le modèle ne traite jamais les lignes ; niveau `orchestration` |
| Coût serveur | aperçu : 1 `listerObjets` + N lectures du dépôt + 1 lecture des initiatives (alertes) ; confirmation : N relectures + 1 à 3 commandes par ligne modifiée | à mesurer (R3) |

## 12. Tests

**Domaine**
- `masse.test.ts` : `appliquerRegle` — valeur fixe ; +10 % sur 500 000 → 550 000 ; −10 % sur 1 → 1 (arrondi) ; −90 % borne ; pourcentage capex sur sous-enveloppes capex + opex (seules les capex changent, `remplacer`) ; `toutes` ; aucune ligne de la nature → `sans_valeur` ; run nul → `sans_valeur` ; décalage +1 de 2027-T4 → 2028-T1, −1 de 2027-T1 → 2026-T4 ; démarrage nul → `sans_valeur` ; `RegleMasse` refuse 0, 600 %, 13 trimestres ; `decrireRegle`.
- `catalogue-saisie.test.ts` : `champMassable` (titre exclu ; `sousEnveloppes` : valeur et pourcentage ; `demarrage` : valeur et décalage ; `priorite` : valeur) ; `CHAMPS_GENERIQUES` ne cite que des ambiguïtés connues.
- `conversation.test.ts` : une conversation d'avant L4 se relit (`masse: null`) ; règle croisée (masse avec objets refusée ; préalables avec masse admis ; collecte et masse refusées) ; `LigneMasse` refuse une 13e valeur et accepte 12 (D2) ; origine `segment` : une 4e valeur sur une ligne refusée, 0 ligne refusée, un `rang` non nul refusé, `valeur_refusee` refusée (règle croisée) ; `rang` absent → `null` (D6) ; `ComptesMasse.lignes = 0` accepté par le schéma (D4) ; `OrigineMasse` refuse un genre inconnu (D1).

**Application (adaptateurs en mémoire, `AssistantFactice`)**
- `segment.test.ts` : page liste Digital (12) → 12 IDs ; page avec `ignores` → `segment_incertain` ; page fiche → `segment_sans_page` ; filtre inconnu → `filtre_inconnu` (jamais élargi) ; portefeuille « Dépôts » → `depots` ; IDs de la phrase (dont un masqué → `objet_introuvable`) ; types mélangés → `type_hors_masse` ; 0 → `segment_vide` ; 2 500 → `segment_trop_grand { nombre: 2500, plafond: 2000 }` ; une extension inactive masque ses objets.
- `proposer-masse.test.ts` : critères de F08 — 12 lignes, « priorités à P2 » : tableau, total, rien n'est écrit ; initiative close → `refusee: statut_final`, les autres modifiées ; porteur avec 2 initiatives sur 12 → 2 modifiées, 10 refusées `pas_sur_cet_objet` ; « les budgets » → `precision_requise perimetre_budget` ; pourcentage sur `sousEnveloppes` sans nature → `precision_requise` avec `toutes` ; plafond de P1 dépassé (Budget) → alerte agrégée en tête, « oui » possible ; sans Budget, aucune alerte de plafond ; portefeuille inconnu → une question avec `occurrences` = 12, puis « créer » → préalable ; tout inchangé → `rien_a_modifier` (pas de carte, même avec D4) ; chaque ligne a `rang: null` ; le résultat rendu au modèle ne contient **aucun** ID ni titre (test sur la chaîne JSON) ; jeton absent ; une nouvelle proposition remplace la précédente.
- `confirmer-masse.test.ts` : « oui » → `definirPriorite` par ligne, une version par objet avec `canal: assistant` et le **même** repère ; ligne modifiée par un tiers entre-temps → `conflit`, les autres appliquées ; ligne déjà à la cible malgré une empreinte différente → `inchangee` ; deuxième confirmation (rejeu) → refusée (`etat_incompatible`) ; même consigne reproposée puis confirmée → toutes `inchangee` ; refus d'une commande à la confirmation → ligne `echec`, les suivantes continuent ; préalable refusé → aucune ligne tentée ; `executerMasse` avec `source: null` → trace `source: null` sur chaque version, avec une note de source factice → la note est sur chaque trace (D3) ; rôle absent pour une commande → aucun préalable écrit ; paquets : `traitees` enregistré tous les 100 (2 000 lignes avec un dépôt qui compte les `majConversation`) ; exception à la ligne 150 → `echec` `masse_interrompue`, `traitees` = 100 ou plus, suivantes `non_tentee` ; `reprendreMasse` → les lignes déjà écrites `inchangee`, un « +10 % » jamais appliqué deux fois ; reprise après 30 minutes → `etat_incompatible`.
- `chat-oui.test.ts` (complété) : « oui » confirme une masse sans appel au modèle.
- `lire-lignes-masse.test.ts` : pages, ordre (refusées, modifiées, inchangées), filtre par issue et `echec` ; jamais `empreinte` ni `cibles` ; conversation d'un autre utilisateur → `objet_introuvable`.
- `controle-acces.test.ts` : `proposerMasse`, `confirmerMasse`, `reprendreMasse` égaux à l'union des rôles des commandes du catalogue.
- `chat-masse-fixtures.test.ts` : génère `front/tests/socle/masse-fixtures.ts` (`-u`) : masses en attente (valeur fixe avec refus et inchangées ; alerte agrégée ; porteur ; pourcentage ; décalage ; 150 lignes sur 2 pages), en cours (`traitees`), exécutée avec conflit, interrompue, avec préalable ; une page de lignes ; une correspondance de masse ; la liste des codes de signal et de raison. Au contrat : construites par `vueProposition` sur des objets validés par zod ; à la jonction : par les use cases réels.

**API** : `chat.test.ts` — `confirmerMasse` (200, 409 état, 400 jeton) ; `reprendreMasse` ; `GET …/lignes` (page, filtre, 400 sur page hors bornes) ; `SortieProposition` n'expose ni `empreinte` ni `cibles` et rend au plus 100 lignes.

**Front** (après la maquette) : `carte-masse.test.ts` (segment et consigne lus dans `origine`, total, pas de « Oui » si `modifiees = 0` (D4), alertes en tête, « Oui, appliquer quand même », « Corriger » sans appel, états) ; `tableau-masse.test.ts` (pagination, filtre, raison des refusées, clavier, annonce du nombre) ; `bilan-masse.test.ts` (progression, bilan, « Reprendre ») ; `carte-correspondance.test.ts` (masse : « 12 lignes ») ; `cles-i18n.test.ts` ; `gardes-socle.test.ts` (250 lignes) ; Playwright si possible : scénario 12.

## 13. Contrat (commit « Fixe le contrat de UX-E13-L4 »)

Un seul agent, en séquence, **après la fusion de L3** et **avant** les branches back et front. Il compile, ses tests passent (`pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise`) ; les fonctions nouvelles y sont des bouchons (`err(validation('', 'non_implemente'))`) ; aucun comportement de L1 à L3 ne change.

| Élément | Chemin | Ce qui est figé |
| --- | --- | --- |
| Domaine masse | `domaine/src/masse.ts` | § 3.1 **complet**, dont `appliquerRegle` et `decrireRegle` (pures, courtes) avec `masse.test.ts` |
| Catalogue | `domaine/src/catalogue-saisie.ts` | `perimetre_budget`, `CHAMPS_GENERIQUES`, `CHAMPS_HORS_MASSE`, `champMassable` (avec leurs tests) |
| Conversation | `domaine/src/conversation.ts` | § 3.2 **complet** (schémas, défauts, règle croisée), dont les demandes de L5 : `OrigineMasse` (D1, genre `segment` seul), `CHAMPS_LIGNE_MASSE = 12` (D2), `ComptesMasse.lignes ≥ 0` (D4), `LigneMasse.rang` (D6), `valeur_refusee` et `valeur_illisible` (D7), avec `conversation.test.ts` |
| Segment | `application/src/chat/masse/segment.ts` | `EntreeSegment` ; `resoudreSegment(ctx: ContexteOutilChat, entree: EntreeSegment): Promise<Result<{ segment: SegmentMasse; ids: readonly ObjetId[] }, { code: string } & Record<string, unknown>>>` (bouchon) |
| Consigne | `application/src/chat/masse/consigne.ts` | `normaliserConsigne(ctx, type: TypeMasse, entree: EntreeConsigne, nombreLignes: number, ids: readonly string[] = [], charger: ChargerCible = chargerCible): Promise<{ consigne: ConsigneChamp[]; prealables: PrealableSaisie[]; infos: SignalSaisie[] } \| { sortie: SortieOutilChat }>` (bouchon) |
| Lignes, alertes, exécution | `chat/masse/lignes.ts`, `alertes-masse.ts`, `executer-masse.ts` | signatures : `lignesMasse(deps, utilisateur, ids, consigne, charger = chargerCible): Promise<{ lignes: LigneMasse[]; disparus: number }>` ; `alertesMasse(deps, type, lignes, fondee): Promise<{ alertes; infos }>` ; `executerMasse(deps, casTraces, saisie, source: SourceNote \| null, lignes, progres: (lignes: readonly LigneMasse[], traitees: number) => Promise<boolean>): Promise<{ lignes: LigneMasse[]; bilan: BilanMasse; interrompue: boolean; arretee: boolean }>` |
| Outil | `application/src/chat/outils-masse.ts` | `EntreeProposerMasse` (§ 5.3) ; `proposerMasse: OutilChat` (action `proposerMasse`, bouchon) ; `OUTILS_MASSE` |
| Correspondance | `chat/question-correspondance.ts`, `chat/correspondance.ts` | `EntreeQuestion.occurrences?: number` ; `nouvelleCorrespondance(entree, conversation, maintenant, occurrences = 1)` (corps : B) |
| Confirmation | `application/src/commandes/chat-masse.ts` | `confirmerMasse` et `reprendreMasse` passent à `executerMasse` la `source` tirée de l'origine (D3) : `null` pour un segment (fonction `sourceDeMasse(origine): SourceNote \| null`, figée au contrat, que L5 complète) ; `confirmerMasse(deps: DepsChat, casTraces: (t: TraceSaisie) => CasSaisie, prealables: CasPrealables) => (entree: { conversation: string; proposition: string; jeton: string; canal?: 'bouton' \| 'saisie' }) => Promise<Result<PropositionVue, ErreurCommande>>` ; `reprendreMasse(deps, casTraces) => (entree: { conversation: string; proposition: string }) => …` (bouchons) |
| Prise | `commandes/chat-proposition.ts` | `prendreProposition(…, genre: 'creation' \| 'modification' \| 'masse')` (la vérification de genre suit) |
| Oui tapé | `commandes/chat.ts`, `chat/acquiescement.ts` | `ConfirmerEnAttente.genre` accepte `'masse'` ; `propositionAConfirmer` rend une masse en attente |
| Vue, lecture | `application/src/requetes/chat.ts` | `LigneMasseVue`, `MasseVue`, `PropositionVue.masse`, `vueProposition` (première page, ordre § 4), `EntreeLignesMasse`, `PageLignesMasse`, `lireLignesMasse` (bouchon : page 1) |
| Limites | `application/src/chat/limites.ts` | `lignesMasse: 2000`, `idsMasse: 50`, `champsMasse: 3`, `pageMasse: 100`, `paquetMasse: 100` |
| Droits | `application/src/securite/permissions.ts` | `proposerMasse`, `confirmerMasse`, `reprendreMasse` : `SAUF_LECTEUR` (test d'égalité) ; `lireLignesMasse` : `TOUS` |
| Composition | `application/src/composition.ts` | `extras: [...OUTILS_CREATION, ...OUTILS_MODIFICATION, ...OUTILS_MASSE]` ; `confirmerMasse(deps, casTraces, casPrealables)`, `reprendreMasse`, `lireLignesMasse` ; `confirmer` du « oui » tapé aiguille `masse` |
| Routes | `api/src/chat.ts` | § 8 : deux commandes, une lecture, `SortieProposition.masse`, `SortiePageLignesMasse` |
| Types front | `front/utils/chat.ts` | `RegleMasseApi`, `ConsigneChampApi`, `SegmentMasseApi`, `OrigineMasseApi`, `LigneMasseApi` (sans `empreinte`, `cibles` ; avec `rang`), `BilanLigneMasseApi`, `ComptesMasseApi`, `BilanMasseApi`, `MasseVueApi`, `PageLignesMasseApi`, `PropositionVueApi.masse` |
| Textes | `front/locales/fr/chat.json` | § 9.5 |
| Fixtures | `application/tests/chat-masse-fixtures.test.ts` → `front/tests/socle/masse-fixtures.ts` | § 12 |

**Déjà vrai, inchangé** : `listerObjets`, `COLONNES_LISTE`, `revaliderContexte`, `pageCourante`, `chargerCible`, `obstacleSaisie`, `normaliserValeur`, `estInchange`, `afficher`, `planifierSaisie`, `executerEtapes`, `tracerSaisie`, `executerPrealables`, `premierRefus` (à exporter de `chat-proposition.ts` si besoin : B), `resoudreValeur`, `questionCorrespondance`, `etatPlafond`, `indexDe`/`trimestreDe`, `PiedSaisie`, le proxy du BFF.

## 14. Découpage pour le parallélisme

**0. Contrat** (un agent, séquence, après la fusion de L3) : § 13. Les demandes de L5 (D1, D2, D3, D4, D6, D7) sont **dans ce commit** : L5 n'a qu'à ajouter le genre `source` et compléter `sourceDeMasse`. Puis deux branches depuis ce commit, un agent par branche, deux au plus : `lot/UX-E13-L4-back` et `lot/UX-E13-L4-front`. **La branche front ne démarre qu'après validation du scénario 12 de la maquette** ; le back peut partir dès le contrat. Après le contrat, **aucun fichier n'est commun**.

### Back (dev-back, Sonnet) — `domaine/`, `application/`, `adaptateurs/`, `api/`, `docs/conventions/ia.md`, `typage.md`, `stockage.md`, EPIC E13

1. Segment (`segment.ts`), consigne (`consigne.ts`, génériques, ambiguïtés, correspondance groupée).
2. Lignes (`lignes.ts`), alertes agrégées (`alertes-masse.ts`), outil `proposer_masse`, résultat sans ligne pour le modèle.
3. Exécution (`executer-masse.ts` : réentrance, conflit, paquets, interruption, `source` passée à la trace (D3)), `confirmerMasse`, `reprendreMasse`, « oui » tapé, diagnostic.
4. `lireLignesMasse`, route de lecture.
5. Prompt v6 ; descriptions de `proposer_modification` et `proposer_masse`.
6. Conventions (`ia.md` § 7.2, `typage.md`, `stockage.md`) ; EPIC en fin de lot ; fixtures régénérées par les use cases réels.

### Front (dev-front, Sonnet) — `front/` sauf `utils/chat.ts` (types), `locales/fr/chat.json`, `tests/socle/masse-fixtures.ts` ; `docs/conventions/front-nuxt.md`

1. `CarteMasse` (lit `origine` ; pas de « Oui » si `modifiees = 0`, D4), `TableauMasse`, `useLignesMasse`, `utils/masse.ts` ; choix de la carte dans `FilChat`.
2. `BilanMasse`, relecture pendant l'application, « Reprendre » ; `ResultatSaisie` ; signal de la liste.
3. `CarteCorrespondance` en masse.
4. `front-nuxt.md`.

Un texte manquant découvert côté front s'ajoute dans `locales/` par le front.

### Jonction

Back fusionné, puis front ; fixtures régénérées (`pnpm --filter @cadre/application test -- -u chat-masse-fixtures`) ; tests front ; quatre contrôles ; audit (Opus).

## 15. Risques

| # | Risque | Parade |
| --- | --- | --- |
| R1 | Le modèle construit une liste d'IDs à partir d'une lecture (`lister_objets`) au lieu de passer `page` ou `filtre` : coût et segment non vu. | Prompt ; `liste` bornée à 50 ; la description de l'outil dit « IDs dits par l'utilisateur » ; au pire 50 IDs, tous relus avec les droits. |
| R2 | Segment plus large que ce que l'utilisateur voit (filtre ignoré, valeur de filtre mal comprise). | Filtre inconnu refusé ; page avec `ignores` refusée ; valeur de filtre normalisée par le code (jamais devinée) ; le segment est nommé sur la carte avec son nombre, à comparer au nombre affiché. |
| R3 | Confirmation synchrone longue (2 000 lignes, verrou d'écriture global) : délai du BFF, écritures des autres utilisateurs ralenties. | Comme la collecte ; paquets enregistrés ; interruption et reprise sans risque ; à mesurer en jonction ; plafond abaissable (`LIMITES_CHAT.lignesMasse`). |
| R4 | Conversation volumineuse (jusqu'à ~1 Mo par masse). | Une page seulement dans la vue ; titres tronqués à 200 ; une seule masse en attente à la fois ; conservation 30 jours. |
| R5 | Prédicat d'aperçu et commande divergent : ligne « modifiée » puis refusée au « oui ». | Prédicats exportés des commandes (L1) ; la ligne est `echec` avec la raison, les autres continuent. |
| R6 | « +10 % » appliqué deux fois par une relance. | Cibles figées à l'aperçu ; réentrance ; reprise sur les mêmes cibles ; une nouvelle demande montre le nouvel « avant ». |

## 16. À valider

| # | Question | Réponse par défaut |
| --- | --- | --- |
| A1 **(porteur)** | Maquette : scénario 12 (§ 9.6) à ajouter et valider. | À faire avant la branche front. |
| A2 **(porteur)** | Plafond (EPIC Q7, F08 Q1) | **2 000 lignes** par segment ; création en masse hors F08. |
| A3 **(porteur)** | Coût (EPIC Q10) | Le modèle ne voit **jamais** une ligne : un appel, des comptes en retour. |
| A4 **(porteur)** | Champs exclus de la masse | `titre` seulement. |
| A5 **(porteur)** | Règles de calcul admises | `pourcentage` (montants, run, sous-enveloppes par nature) et `decalage` de trimestre ; rien d'autre en L4. |
| A6 **(porteur)** | Segment d'**un seul** objet (cas limite F08 : « devient F02 ») | **Carte de masse à une ligne** : la règle de calcul ne vit que là ; une valeur fixe sur un objet nommé reste `proposer_modification`. |
| A7 **(porteur)** | Reprise après interruption | Bouton « Reprendre » sur la carte, 30 minutes, mêmes cibles. |
| A8 | Appliquer en deux temps (F08 Q2) | Non : un seul « oui ». |
| A9 | Lots en masse | Hors L4. |
| A10 | IDs dans la phrase | 50 au plus. |
| A11 | Filtre inconnu, page avec filtre ignoré | Refus, jamais d'élargissement. |
| A12 | Statut final d'une masse avec des lignes en échec ou en conflit | `executee` (toutes traitées), le bilan dit les échecs ; `echec` seulement pour une interruption ou un préalable refusé. |

## 17. Lignes à reporter dans l'EPIC

- Tableau « Lotissement proposé », ligne L4 : `| L4 | F08 | LLD écrit ([UX-E13-L4-LLD](UX-E13-L4-LLD.md)), validé ; maquette validée (scénarios 17 à 23) ; prêt pour F09 (D1 à D7 de L5, sauf D5) | La masse par segment. |`
- F08, en-tête : `**LLD** : [UX-E13-L4-LLD](UX-E13-L4-LLD.md)`.
- Question 7 (taille d'un lot de masse) : « **Décision par défaut (LLD L4, à confirmer)** : 2 000 lignes par segment, refus au-delà avec le nombre ; 50 identifiants dits dans la phrase ; 3 champs par consigne. La création garde 10 objets par proposition. »
- Question 10 (coût) : « **Décision par défaut (LLD L4, à confirmer)** : pour un segment, le modèle ne voit aucune ligne : un appel d'outil (segment et consigne), des comptes et des codes en retour ; le code résout le segment, calcule chaque ligne et vérifie les droits. F09 reste à trancher en L5 (correspondance des colonnes et des valeurs seulement). »
- Décisions par défaut de L4 (nouvelle ligne sous les questions) : « L4 : titre jamais modifié en masse ; règles `pourcentage` et `decalage` seulement ; un segment d'un objet garde la carte de masse ; reprise d'une application interrompue sur les mêmes valeurs cibles ; filtre inconnu refusé, jamais ignoré. »
- Décisions par défaut de L4, suite : « Préparé pour F09 (L5) : origine d'une masse en union (segment, puis source en L5), 12 champs par ligne, rang de ligne, comptes à 0 possibles, raisons `valeur_refusee` et `valeur_illisible`, source passée à la trace ; rien ne change pour un segment. »
- « Conventions à mettre à jour » : L4 : `ia.md` (masse par segment), `typage.md` (`masse.ts`, `MasseProposee`, `OrigineMasse`), `stockage.md` (aucune migration, même repère sur chaque objet), `front-nuxt.md` (carte de masse).

## 18. Questions au porteur (avec recommandation)

1. **Maquette** : valider un scénario 12 « Masse par segment » (§ 9.6) avant les écrans. *Recommandation : oui, c'est bloquant pour le front ; le back et le contrat avancent sans.*
2. **Plafond** (EPIC Q7) : 2 000 lignes par segment ? *Recommandation : oui (même plafond que la collecte), abaissable par réglage si la confirmation se révèle lente.*
3. **Coût** (EPIC Q10) : le modèle ne voit jamais les lignes d'un segment ? *Recommandation : oui ; c'est aussi la meilleure garantie contre la fuite.*
4. **Règles de calcul** : se limiter à « +x % » (montants, run, sous-enveloppes capex ou opex) et « décale de n trimestres » ? *Recommandation : oui pour L4 ; d'autres règles s'ajoutent par une entrée de `RegleMasse`.*
5. **Titre** : exclu de la masse ? *Recommandation : oui (identité de l'objet) ; tout le reste du catalogue est permis.*
6. **Un seul objet dans le segment** : carte de masse à une ligne plutôt que carte simple ? *Recommandation : carte de masse (la règle de calcul ne vit que là) ; un objet nommé avec une valeur reste une modification simple.*
7. **Reprise** après interruption par un bouton « Reprendre » ? *Recommandation : oui ; sans elle, relancer un « +10 % » le réappliquerait aux lignes déjà faites.*
8. **Masse de lots** (« décale tous les lots de ces initiatives ») ? *Recommandation : plus tard (après F09).*

## Ajouts après audit (8 décembre 2026, décisions du porteur)

- **Application orpheline** : `MasseProposee.progresLe` (instant, nul par défaut) est daté au début de l'application puis à chaque paquet ; `reprendreMasse` accepte aussi une proposition `en_cours` sans progrès depuis `MASSE_SANS_PROGRES_MIN` (5) minutes. Les lignes déjà traitées gardent leur bilan et ne sont jamais refaites.
- **Arrêt** : `arreterMasse { conversation, proposition }` (action `arreterMasse`, `SAUF_LECTEUR`, propriétaire de la conversation) pose `MasseProposee.arretDemande` sur une proposition `en_cours` (sinon `etat_incompatible`). `executerMasse` le lit à chaque paquet (`progres` rend `true`) et s'arrête : lignes non atteintes `non_tentee`, état `echec` avec `masse_arretee`, `expireLe` + 30 minutes ; la reprise remet `arretDemande` à faux. Route `POST /commandes/arreterMasse` (10 par minute).
- **Vue** : `MasseVue.arretDemande` et `MasseVue.gestes` ; `progresLe` n'est pas rendu. `gestes.arreter` est vrai seulement en `en_cours` sans arrêt déjà demandé ; `gestes.reprendre` est vrai quand `reprendreMasse` serait accepté : une seule fonction, `masseReprenable` (`chat/masse/reprise.ts`, avec `MASSE_SANS_PROGRES_MIN`), sert la commande et la vue (`vueProposition` reçoit l'instant). Interrompue ou arrêtée : vrai dans les 30 minutes de reprise, faux ensuite ; `en_cours` : faux à 4 min 59 s sans progrès, vrai à 5 min, sans autre borne ; jamais pour une masse en attente, exécutée ou en échec d'une autre cause.
- **Sans code** : pas de second paragraphe libre dans le message de fin ; une conversation passée garde le titre et les valeurs des lignes même si l'accès à l'objet est perdu ensuite.
- **Lecture unique** : un aperçu lit chaque objet du segment une fois (`charger` partagé entre `normaliserConsigne` et `lignesMasse`).
- **Partie front des ajouts** (voir aussi `docs/conventions/front-nuxt.md`) :
  - *Message « trop de lignes »* : l'événement SSE `erreur` porte `parametres` (`{ nombre, plafond }`) ; `lireEvenement` les garde (textes et nombres finis), la session les expose (`parametresErreur`, pour le code qu'ils accompagnent), `PanneauChat` met les nombres en forme par `Intl`. `segment_trop_grand` et `masse_arretee` sont des codes connus.
  - *Non appliquées* : `texteResultatMasse` lit `bilan.nonAppliquees` ; le front ne somme plus.
  - *Délai dépassé* : 504 ou `TimeoutError` disent `api_delai`, 502 ou 503 `api_indisponible`, y compris sans corps lisible et pour la relecture d'une conversation ; plus de « erreur interne » pour un délai.
  - *« Arrêter »* (`chat.masse.arreter`) si `gestes.arreter`, appel `commandes/arreterMasse` par `arreterMasse(id)` de la session ; `arretDemande` : `chat.masse.arret_demande` à la place du bouton.
  - *« Arrêtée »* : `echec` + `masse_arretee` = phase `interrompue`, état `chat.masse.etat.arretee`, texte `chat.masse.arretee` (« après {traitees} lignes »), « Reprendre » comme pour `masse_interrompue` ; `estArretee` complète `estInterrompue`.
  - *« Reprendre »* si et seulement si `gestes.reprendre`. Aucun minuteur côté client : tant qu'une masse est `en_cours`, la session relit toutes les 2 s (intervalle existant, borné) et le geste apparaît à la relecture ; une application orpheline dit `chat.masse.orpheline`.
  - Tests : `tests/socle/masse-arret.test.ts` ; fixtures `arretee`, `arretDemandee`, `orpheline` générées par le serveur ; côté serveur, `chat-masse-arret.test.ts` (« gestes.reprendre »).
