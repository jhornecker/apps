import { z } from 'zod'
import { Personne } from './objets/commun.ts'
import { DateIso, Instant } from './temps.ts'
import { err, ok, type Result } from './result.ts'
import type { ErreurMetier } from './erreur.ts'
import { quadrantTime } from './time.ts'
import type { Application } from './objets/application.ts'
import type {
  AxeNotation,
  NiveauFinDeSupport,
  NoteRetenue} from './notation-champs.ts';
import {
  CritereNotation,
  CriteresNotation,
  ModeNote,
  NiveauFinDeSupport as NiveauFinDeSupportSchema,
  MotifRevue,
  NombreUtilisateurs,
  NoteSurCinq,
  PrioriteRefonte,
  StatutRevue,
} from './notation-champs.ts'

export * from './notation-champs.ts'

// Notation des applications (UX-E10-F01, F02, F03 ; LLD docs/lld/UX-E10-F0*.md). Fonctions pures, sans horloge implicite :
// la date du jour et les seuils sont des paramètres. Aucun libellé : les écrans composent les phrases à partir des codes.

// --- Seuils (EPIC Q12) : défauts dans le domaine, modifiables dans `parametrage/notation.yaml` ---

export const SeuilsNotation = z
  .strictObject({
    prioriteRefonte: z
      .strictObject({
        adequationMax: NoteSurCinq.default(3),
        utilisateursHaute: z.number().int().min(1).max(100_000_000).default(1000),
        utilisateursMoyenne: z.number().int().min(1).max(100_000_000).default(300),
      })
      .prefault({})
      // Maquette 08 : la moyenne est strictement sous la haute.
      .refine((p) => p.utilisateursMoyenne < p.utilisateursHaute, { message: 'seuils_incoherents', path: ['utilisateursMoyenne'] }),
    delaiRevueMois: z.number().int().min(1).max(60).default(12),
    horizonFinSupportMois: z.number().int().min(0).max(36).default(6),
    /**
     * Synchronisation automatique avec endoflife.date (UX-E10-F05, LLD N5-1 ; maquette 08) : réglage de l'outil, activé par défaut.
     * Désactivé : aucun appel sortant, ni planifié ni à la demande. Sans effet si le déploiement l'interdit (`CADRE_ENDOFLIFE=inactif`).
     */
    synchronisationAuto: z.boolean().default(true),
  })
export type SeuilsNotation = z.infer<typeof SeuilsNotation>
export const SEUILS_NOTATION_PAR_DEFAUT: SeuilsNotation = SeuilsNotation.parse({})

/** Modification tracée des seuils : instant, auteur, motif facultatif, seuils posés. */
export const ModificationSeuils = z.strictObject({ le: Instant, par: Personne, motif: z.string().trim().min(1).max(500).nullable().default(null), seuils: SeuilsNotation })
export type ModificationSeuils = z.infer<typeof ModificationSeuils>
export const MAX_MODIFICATIONS_SEUILS = 50

/** Contenu de `parametrage/notation.yaml` : les seuils (un seuil manquant vaut son défaut) et les dernières modifications, plus récente d'abord. */
export const ParametrageNotation = z.strictObject({
  prioriteRefonte: z.unknown().optional(),
  delaiRevueMois: z.unknown().optional(),
  horizonFinSupportMois: z.unknown().optional(),
  synchronisationAuto: z.unknown().optional(),
  modifications: z.array(ModificationSeuils).max(MAX_MODIFICATIONS_SEUILS).default([]),
}).transform((v, ctx) => {
  const { modifications, ...seuils } = v
  const lu = SeuilsNotation.safeParse(seuils)
  if (!lu.success) {
    for (const i of lu.error.issues) ctx.addIssue({ code: 'custom', message: i.message, path: i.path })
    return z.NEVER
  }
  return { seuils: lu.data, modifications }
})
export type ParametrageNotation = z.infer<typeof ParametrageNotation>

/** Seuils partiels (saisie de la commande) fusionnés sur les seuils courants, puis validés. */
export const fusionnerSeuils = (courants: SeuilsNotation, saisie: unknown): Result<SeuilsNotation, ErreurMetier> => {
  const Partiel = z.strictObject({
    prioriteRefonte: z.strictObject({ adequationMax: z.unknown(), utilisateursHaute: z.unknown(), utilisateursMoyenne: z.unknown() }).partial().optional(),
    delaiRevueMois: z.unknown().optional(),
    horizonFinSupportMois: z.unknown().optional(),
    synchronisationAuto: z.unknown().optional(),
  })
  const partiel = Partiel.safeParse(saisie)
  if (!partiel.success) return err({ code: 'validation', chemin: partiel.error.issues[0]?.path.join('.') ?? '', detail: 'valeur_invalide' })
  const p = partiel.data
  const fusion = {
    prioriteRefonte: { ...courants.prioriteRefonte, ...Object.fromEntries(Object.entries(p.prioriteRefonte ?? {}).filter(([, v]) => v !== undefined)) },
    delaiRevueMois: p.delaiRevueMois ?? courants.delaiRevueMois,
    horizonFinSupportMois: p.horizonFinSupportMois ?? courants.horizonFinSupportMois,
    synchronisationAuto: p.synchronisationAuto ?? courants.synchronisationAuto,
  }
  const lu = SeuilsNotation.safeParse(fusion)
  if (!lu.success) {
    const [probleme] = lu.error.issues
    return err({ code: 'validation', chemin: probleme?.path.join('.') ?? '', detail: probleme?.message === 'seuils_incoherents' ? 'seuils_incoherents' : 'valeur_invalide' })
  }
  return ok(lu.data)
}

// --- Dates ---

/** Date ISO + n mois (n peut être négatif) ; le jour est borné à la fin du mois (31/01 + 1 mois → 28/02 ou 29/02). */
export const ajouterMois = (date: string, mois: number): string => {
  const annee = Number(date.slice(0, 4))
  const m = Number(date.slice(5, 7)) - 1 + mois
  const jour = Number(date.slice(8, 10))
  const a = annee + Math.floor(m / 12)
  const mm = ((m % 12) + 12) % 12
  const dernier = new Date(Date.UTC(a, mm + 1, 0)).getUTCDate()
  return `${String(a).padStart(4, '0')}-${String(mm + 1).padStart(2, '0')}-${String(Math.min(jour, dernier)).padStart(2, '0')}`
}

// --- F01 : barème et note proposée ---

/** Barème unique (RG-CRI-03) : bon 5, moyen 3, mauvais 1. */
export const BAREME_NOTATION = {
  fin_support: { supportee: 5, moins_de_2_ans: 3, hors_support: 1 },
  dette: { faible: 5, moyenne: 3, forte: 1 },
  stabilite: { bonne: 5, moyenne: 3, mauvaise: 1 },
  completude: { complete: 5, partielle: 3, insuffisante: 1 },
  satisfaction: { bonne: 5, moyenne: 3, mauvaise: 1 },
  contournements: { aucun: 5, quelques_uns: 3, nombreux: 1 },
} as const

export const CRITERES_PAR_AXE = {
  sante: ['fin_support', 'dette', 'stabilite', 'architecture'],
  adequation: ['completude', 'satisfaction', 'contournements'],
} as const satisfies Record<AxeNotation, readonly CritereNotation[]>

/** Plafond d'un axe dès qu'un critère renseigné est à son plus mauvais niveau (RG-CRI-05, N8). */
export const PLAFOND_AU_PLUS_BAS = 2
/** Horizon du cran « fin de support dans moins de 2 ans ». */
const MOIS_FIN_PROCHE = 24

/** Niveau de fin de support à une date (RG-CRI-03) : passée → hors support ; avant deux ans → moins de 2 ans ; sinon supportée. */
export const niveauFinDeSupport = (fin: string, aujourdhui: string): NiveauFinDeSupport => {
  if (fin < aujourdhui) return 'hors_support'
  return fin < ajouterMois(aujourdhui, MOIS_FIN_PROCHE) ? 'moins_de_2_ans' : 'supportee'
}

export type EntreesProposition = {
  readonly criteres: CriteresNotation
  readonly finDeSupport: NiveauFinDeSupport | null
  readonly noteArchitecture: number | null
}

/** Note de 1 à 5 de chaque critère, ou `null` s'il est vide. */
export const valeursCriteres = (e: EntreesProposition): Record<CritereNotation, number | null> => {
  const c = e.criteres
  return {
    fin_support: e.finDeSupport === null ? null : BAREME_NOTATION.fin_support[e.finDeSupport],
    dette: c.dette === null ? null : BAREME_NOTATION.dette[c.dette.valeur],
    stabilite: c.stabilite === null ? null : BAREME_NOTATION.stabilite[c.stabilite.valeur],
    architecture: e.noteArchitecture,
    completude: c.completude === null ? null : BAREME_NOTATION.completude[c.completude.valeur],
    satisfaction: c.satisfaction === null ? null : BAREME_NOTATION.satisfaction[c.satisfaction.valeur],
    contournements: c.contournements === null ? null : BAREME_NOTATION.contournements[c.contournements.valeur],
  }
}

export const PropositionNote = z.strictObject({
  /** Note proposée (arrondie, plafonnée), `null` sans aucun critère renseigné (RG-CRI-06). */
  note: NoteSurCinq.nullable(),
  /** Moyenne non arrondie, `null` sans critère. */
  moyenne: z.number().nullable(),
  comptes: z.array(z.strictObject({ critere: CritereNotation, valeur: NoteSurCinq })),
  /** Vrai si le plafond a changé la note (moyenne arrondie au-dessus de 2). */
  plafonnee: z.boolean(),
  criteresAuPlusBas: z.array(CritereNotation),
})
export type PropositionNote = z.infer<typeof PropositionNote>

/** Note proposée d'un axe (RG-CRI-04 à 07) : moyenne simple des critères renseignés, demi vers le haut, plafond à 2. */
export const noteProposee = (axe: AxeNotation, entrees: EntreesProposition): PropositionNote => {
  const valeurs = valeursCriteres(entrees)
  const comptes = CRITERES_PAR_AXE[axe].flatMap((critere) => {
    const valeur = valeurs[critere]
    return valeur === null ? [] : [{ critere, valeur }]
  })
  if (comptes.length === 0) return { note: null, moyenne: null, comptes: [], plafonnee: false, criteresAuPlusBas: [] }
  const moyenne = comptes.reduce((s, c) => s + c.valeur, 0) / comptes.length
  const arrondie = Math.round(moyenne)
  const criteresAuPlusBas = comptes.filter((c) => c.valeur === 1).map((c) => c.critere)
  const plafonnee = criteresAuPlusBas.length > 0 && arrondie > PLAFOND_AU_PLUS_BAS
  return { note: plafonnee ? PLAFOND_AU_PLUS_BAS : arrondie, moyenne, comptes, plafonnee, criteresAuPlusBas }
}

// --- F02 : note retenue, TIME, priorité ---

/**
 * Note posée par un import sur une application existante (EPIC Q6, audit L1) : valeur prise telle quelle, marquée `importe`, sans motif ;
 * le mode se déduit de la proposée du moment : égale → `proposee`, différente → `forcee`, absente → `manuelle`.
 */
export const retenueImportee = (note: number, proposee: number | null, par: NoteRetenue['par'], le: NoteRetenue['le']): NoteRetenue => ({
  mode: proposee === null ? 'manuelle' : proposee === note ? 'proposee' : 'forcee',
  proposee,
  motif: null,
  provenance: 'importe',
  par,
  le,
})

export type SaisieRetenue = { readonly mode: ModeNote; readonly note?: number | undefined }

/** Contrôle d'une note retenue contre la proposée du moment (RG-NRE-01, 11 ; LLD N2-3). Rend la note à écrire. */
export const retenirNote = (axe: AxeNotation, saisie: SaisieRetenue, proposee: number | null): Result<number, ErreurMetier> => {
  const refus = (detail: string): Result<number, ErreurMetier> => err({ code: 'validation', chemin: axe, detail })
  if (saisie.mode === 'proposee') return proposee === null ? refus('note_proposee_absente') : ok(proposee)
  if (saisie.note === undefined || !NoteSurCinq.safeParse(saisie.note).success) return refus('note_invalide')
  if (saisie.mode === 'forcee') {
    if (proposee === null) return refus('note_proposee_absente')
    return saisie.note === proposee ? refus('note_egale_proposee') : ok(saisie.note)
  }
  return proposee === null ? ok(saisie.note) : refus('note_proposee_presente')
}

/** Mode d'une note : celui de la retenue, `manuelle` implicite pour une note d'avant l'epic, `null` si l'axe n'est pas noté (LLD N2-4). */
export const modeEffectif = (note: number | null, retenue: Pick<NoteRetenue, 'mode'> | null): { mode: ModeNote | null; implicite: boolean } => {
  if (note === null) return { mode: null, implicite: false }
  return retenue === null ? { mode: 'manuelle', implicite: true } : { mode: retenue.mode, implicite: false }
}

/** TIME proposé par les deux notes retenues (RG-NRE-06), `null` si l'une manque. */
export const timePropose = (adequation: number | null, sante: number | null) => (adequation === null || sante === null ? null : quadrantTime(adequation, sante))

/** Écart : TIME décidé renseigné et différent du proposé (RG-NRE-07). Sans proposé, pas d'écart. */
export const ecartTime = (decide: string | null, propose: string | null): boolean => decide !== null && propose !== null && decide !== propose

export type AxeMarque = { readonly mode: ModeNote | null; readonly motif: string | null }

/** Marques calculées (RG-NRE-08) : « M » (au moins un axe manuel), « ✎ » (au moins un axe forcé), forcée sans motif (EPIC Q6). */
export const marquesNotation = (sante: AxeMarque, adequation: AxeMarque) => ({
  placeeALaMain: sante.mode === 'manuelle' || adequation.mode === 'manuelle',
  forcee: sante.mode === 'forcee' || adequation.mode === 'forcee',
  sansMotif: [sante, adequation].some((a) => a.mode === 'forcee' && a.motif === null),
})

/**
 * Priorité de refonte (RG-NRE-09, révisée par la décision A8 du porteur) : croisement de l'adéquation basse et de la criticité.
 * `null` si l'adéquation manque ou dépasse le seuil (3 par défaut) ; sinon la priorité est la criticité (haute, moyenne, basse).
 * Le nombre d'utilisateurs ne fait plus que départager les ex æquo (`comparerParc`) : les seuils `utilisateursHaute` et
 * `utilisateursMoyenne` ne servent plus à ce calcul.
 */
export const prioriteRefonte = (adequation: number | null, criticite: Application['criticite'], seuils: SeuilsNotation): PrioriteRefonte | null =>
  adequation === null || adequation > seuils.prioriteRefonte.adequationMax ? null : criticite

const RANG_PRIORITE: Record<PrioriteRefonte, number> = { haute: 3, moyenne: 2, basse: 1 }

/** Tri par défaut du parc (RG-NRE-10) : priorité décroissante, puis nombre d'utilisateurs décroissant. */
export const comparerParc = (
  a: { readonly priorite: PrioriteRefonte | null; readonly utilisateurs: number | null },
  b: { readonly priorite: PrioriteRefonte | null; readonly utilisateurs: number | null },
): number => {
  const p = (b.priorite === null ? 0 : RANG_PRIORITE[b.priorite]) - (a.priorite === null ? 0 : RANG_PRIORITE[a.priorite])
  return p !== 0 ? p : (b.utilisateurs ?? -1) - (a.utilisateurs ?? -1)
}

// --- F03 : « à revoir » (tout dérivé, LLD N3-1) ---

export const SignalRevue = z.strictObject({ motif: MotifRevue, ref: z.string().nullable(), le: DateIso })
export type SignalRevue = z.infer<typeof SignalRevue>

export const EtatRevue = z.strictObject({
  statut: StatutRevue,
  aRevoir: z.boolean(),
  /** Date de revue qui fait foi : `revueNotationLe`, ou la dernière modification de la fiche (application notée avant l'epic, EPIC Q4), figée à la première écriture (`figerRevueImplicite`). */
  revueLe: DateIso.nullable(),
  revueImplicite: z.boolean(),
  prochaineRevue: DateIso.nullable(),
  motifs: z.array(SignalRevue),
})
export type EtatRevue = z.infer<typeof EtatRevue>

type AppNotee = {
  readonly santeTechnique: number | null
  readonly adequationFonctionnelle: number | null
  readonly revueNotationLe: string | null
  readonly modifieLe: string
}

/** Notée : au moins une note retenue (RG-REV-08). */
export const estNotee = (app: Pick<AppNotee, 'santeTechnique' | 'adequationFonctionnelle'>): boolean => app.santeTechnique !== null || app.adequationFonctionnelle !== null

/** Date de revue qui fait foi (RG-REV-01, EPIC Q4). */
export const dateRevue = (app: AppNotee): { le: string | null; implicite: boolean } => {
  if (!estNotee(app)) return { le: null, implicite: false }
  return app.revueNotationLe !== null ? { le: app.revueNotationLe, implicite: false } : { le: app.modifieLe, implicite: true }
}

export type EntreesRevue = {
  readonly app: AppNotee
  /** Événements datés (livraison ; plus tard référentiel techno, revue d'architecture). */
  readonly evenements: readonly SignalRevue[]
  /** Fin de support de l'application (F04) et sa référence, ou `null`. */
  readonly finDeSupport: { readonly le: string | null; readonly connueLe?: string | null; readonly ref: string | null } | null
  readonly aujourdhui: string
  readonly seuils: SeuilsNotation
}

/**
 * État de revue (RG-REV-02 à 08 ; LLD N3-6) : revue planifiée dépassée si aujourd'hui > revue + délai ; fin de support : le signal naît
 * à `fin − horizon` (strictement dépassée : 6 mois pile, pas encore) ; un événement ne compte que s'il est strictement postérieur à la revue (et déjà survenu). Motifs du plus récent au plus ancien.
 */
export const etatRevue = (e: EntreesRevue): EtatRevue => {
  const revue = dateRevue(e.app)
  if (revue.le === null) return { statut: 'a_noter', aRevoir: false, revueLe: null, revueImplicite: false, prochaineRevue: null, motifs: [] }
  const revueLe = revue.le
  const prochaineRevue = ajouterMois(revueLe, e.seuils.delaiRevueMois)
  const motifs: SignalRevue[] = []
  if (e.aujourdhui > prochaineRevue) motifs.push({ motif: 'revue_planifiee', ref: null, le: prochaineRevue })
  if (e.finDeSupport !== null) {
    // Fin atteinte sans date : le signal naît le jour où le fait est connu (et compte le jour même).
    const atteinte = e.finDeSupport.le === null
    const naissance = e.finDeSupport.le === null ? (e.finDeSupport.connueLe ?? null) : ajouterMois(e.finDeSupport.le, -e.seuils.horizonFinSupportMois)
    if (naissance !== null && (atteinte ? naissance <= e.aujourdhui : naissance < e.aujourdhui) && naissance > revueLe) motifs.push({ motif: 'fin_support', ref: e.finDeSupport.ref, le: naissance })
  }
  for (const s of e.evenements) if (s.le > revueLe && s.le <= e.aujourdhui) motifs.push(s)
  const tries = motifs.toSorted((a, b) => (a.le === b.le ? a.motif.localeCompare(b.motif) || (a.ref ?? '').localeCompare(b.ref ?? '') : a.le < b.le ? 1 : -1))
  return { statut: tries.length > 0 ? 'a_revoir' : 'a_jour', aRevoir: tries.length > 0, revueLe, revueImplicite: revue.implicite, prochaineRevue, motifs: tries }
}

// --- F03 : faits datés de la livraison (initiative, lot) ---

/**
 * Fige la date de revue implicite (audit L1) : une application notée avant l'epic, sans `revueNotationLe`, a pour date implicite sa
 * dernière modification **d'avant l'epic**. À la première écriture qui ne pose pas elle-même `revueNotationLe`, on la fige à l'ancienne
 * `modifieLe` (lue avant l'écriture) pour qu'elle ne glisse pas à chaque écriture. Seulement si l'application reste notée.
 */
export const figerRevueImplicite = <T extends AppNotee>(avant: AppNotee | null, apres: T): T =>
  avant !== null && avant.revueNotationLe === null && apres.revueNotationLe === null && estNotee(avant) && estNotee(apres)
    ? { ...apres, revueNotationLe: avant.modifieLe }
    : apres

type LotLivrable = { readonly id: string; readonly statut: string; readonly livreLe: string | null; readonly liens: readonly { readonly type: string; readonly cible: string }[] }
type InitiativeLivrable = {
  readonly id: string
  readonly statut: string
  readonly validation: string
  readonly livreeLe: string | null
  readonly liens: readonly { readonly type: string; readonly cible: string }[]
  readonly lots: readonly LotLivrable[]
}

const estLivree = (i: Pick<InitiativeLivrable, 'statut' | 'validation'>): boolean => i.statut === 'cloturee' || i.validation === 'livree'

/**
 * Pose la date de livraison au **passage** à l'état livré (LLD N3-3) : initiative clôturée ou validation `livree` → `livreeLe` ;
 * lot `livre` → `livreLe`. Jamais à la création (`avant` nul), jamais effacée, jamais réécrite.
 */
export const daterLivraisons = <T extends InitiativeLivrable>(avant: InitiativeLivrable | null, apres: T, jour: string): T => {
  if (avant === null) return apres
  const livreeLe = apres.livreeLe ?? (estLivree(apres) && !estLivree(avant) ? jour : null)
  let lotsChanges = false
  const lots = apres.lots.map((l) => {
    if (l.livreLe !== null || l.statut !== 'livre') return l
    const ancien = avant.lots.find((x) => x.id === l.id)
    if (ancien === undefined || ancien.statut === 'livre') return l
    lotsChanges = true
    return { ...l, livreLe: jour }
  })
  if (livreeLe === apres.livreeLe && !lotsChanges) return apres
  return { ...apres, livreeLe, lots }
}

/**
 * Événements `livraison` d'une application (RG-REV-03 ; LLD N3-4) : un lot livré vaut pour les applications qu'il touche (à défaut,
 * celles de son initiative) ; une initiative livrée vaut pour ses `touche` et ceux de ses lots.
 */
export const signauxLivraison = (app: string, initiatives: readonly InitiativeLivrable[]): SignalRevue[] => {
  const signaux: SignalRevue[] = []
  for (const i of initiatives) {
    const toucheIni = i.liens.some((l) => l.type === 'touche' && l.cible === app)
    const toucheLot = (l: LotLivrable): boolean => l.liens.some((x) => x.type === 'touche' && x.cible === app)
    if (i.livreeLe !== null && (toucheIni || i.lots.some(toucheLot))) signaux.push({ motif: 'livraison', ref: i.id, le: i.livreeLe })
    for (const l of i.lots) {
      if (l.livreLe === null) continue
      const propres = l.liens.some((x) => x.type === 'touche')
      if (propres ? toucheLot(l) : toucheIni) signaux.push({ motif: 'livraison', ref: l.id, le: l.livreLe })
    }
  }
  return signaux
}

// --- Fichier : clés omises tant que vides ---

const sansVidesNiFaux = (o: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== false))

/** UX-E10-F04, F15 : technologie sans produit ni suivi manuel, versions sans leurs clés nulles ou fausses (`lts`, `sansCalendrier`), y compris dans `valeurSource`. */
const sansTechnologieVide = (entete: Record<string, unknown>): Record<string, unknown> => {
  const garde = Object.fromEntries(Object.entries(entete).filter(([k, v]) => !((k === 'produitEndoflife' || k === 'suiviEndoflife') && v === null)))
  if (Array.isArray(garde['versions'])) {
    garde['versions'] = garde['versions'].map((v: unknown) => {
      if (v === null || typeof v !== 'object') return v
      const compacte = sansVidesNiFaux(v as Record<string, unknown>)
      const source = compacte['valeurSource']
      if (source !== null && typeof source === 'object') compacte['valeurSource'] = sansVidesNiFaux(source as Record<string, unknown>)
      return compacte
    })
  }
  return garde
}

const CLES_NOTATION_APPLICATION = [
  'nombreUtilisateurs', 'retenueSante', 'retenueAdequation', 'revueNotationLe', 'revueFonctionnelLe', 'revueTechniqueLe', 'avisFonctionnel', 'avisTechnique', 'propositionsNotation',
] as const

const estObjet = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v)
/** Objet sans ses clés nulles, récursivement dans ses sous-objets et ses listes d'objets (preuves, versions). */
function sansNuls(o: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null).map(([k, v]) => [k, estObjet(v) ? sansNuls(v) : listeSansNuls(v)]))
}
function listeSansNuls(v: unknown): unknown {
  return Array.isArray(v) ? v.map((x: unknown) => (estObjet(x) ? sansNuls(x) : x)) : v
}

/** UX-E10-F06 : `architecture` omise si vide ; note de l'architecte nulle et commentaire nul omis. */
const sansArchitectureVide = (garde: Record<string, unknown>): void => {
  const a = garde['architecture']
  if (!estObjet(a)) return
  const avis = Array.isArray(a['avisFamilles']) ? a['avisFamilles'] : []
  if (a['noteArchitecte'] === null && avis.length === 0) {
    delete garde['architecture']
    return
  }
  garde['architecture'] = sansNuls(a)
}

/** UX-E19 : `conformite` omise si vide ; sinon sans ses clés nulles (graphe, verdicts, niveaux de famille, note globale). */
const sansConformiteVide = (garde: Record<string, unknown>): void => {
  const c = garde['conformite']
  if (!estObjet(c)) return
  const liste = (cle: string): unknown[] => (Array.isArray(c[cle]) ? c[cle] : [])
  const g = c['graphe']
  const grapheVide = !estObjet(g) || (['elements', 'echanges', 'contradictions'].every((k) => !Array.isArray(g[k]) || g[k].length === 0) && g['valideLe'] === null)
  if (liste('verdicts').length === 0 && liste('familles').length === 0 && c['globale'] === null && grapheVide && c['propositionsVerdicts'] === null) {
    delete garde['conformite']
    return
  }
  const sortie: Record<string, unknown> = { ...c }
  if (grapheVide) delete sortie['graphe']
  else if (estObjet(g)) sortie['graphe'] = { ...sansNuls(g), elements: listeSansNuls(g['elements']), echanges: listeSansNuls(g['echanges']), contradictions: listeSansNuls(g['contradictions']) }
  sortie['verdicts'] = listeSansNuls(c['verdicts'])
  sortie['familles'] = listeSansNuls(c['familles'])
  garde['conformite'] = sansNuls(sortie)
}

const CLES_VALIDATION_EVALUATION = ['grapheValideLe', 'grapheValidePar', 'valideeLe', 'valideePar', 'propositionsVerdicts'] as const

/** UX-E10-F07 : évaluation sans ses dates de validation nulles ; éléments, échanges, contradictions et verdicts sans leurs clés nulles. */
const sansEvaluationVide = (entete: Record<string, unknown>): Record<string, unknown> => {
  const garde = Object.fromEntries(Object.entries(entete).filter(([k, v]) => !((CLES_VALIDATION_EVALUATION as readonly string[]).includes(k) && v === null)))
  const graphe = garde['graphe']
  if (estObjet(graphe)) garde['graphe'] = { elements: listeSansNuls(graphe['elements']), echanges: listeSansNuls(graphe['echanges']), contradictions: listeSansNuls(graphe['contradictions']) }
  garde['verdicts'] = listeSansNuls(garde['verdicts'])
  if (estObjet(garde['propositionsVerdicts'])) garde['propositionsVerdicts'] = sansNuls(garde['propositionsVerdicts'])
  return garde
}

/**
 * Retire du fichier les champs de notation vides (aucune migration) : sur l'application, critères nuls (et `criteres` s'il ne reste rien),
 * `nombreUtilisateurs`, `retenue*`, `revueNotationLe` nuls ; `livreeLe` nul de l'initiative et `livreLe` nul de ses lots.
 */
export const sansNotationVide = (entete: Record<string, unknown>): Record<string, unknown> => {
  if (entete['type'] === 'application') {
    const garde = Object.fromEntries(Object.entries(entete).filter(([k, v]) => !((CLES_NOTATION_APPLICATION as readonly string[]).includes(k) && v === null)))
    const criteres = garde['criteres']
    if (criteres !== null && typeof criteres === 'object') {
      const pleins = Object.fromEntries(Object.entries(criteres).filter(([, v]) => v !== null))
      if (Object.keys(pleins).length === 0) delete garde['criteres']
      else garde['criteres'] = pleins
    }
    sansArchitectureVide(garde)
    sansConformiteVide(garde)
    for (const avis of ['avisFonctionnel', 'avisTechnique'] as const) if (estObjet(garde[avis])) garde[avis] = sansNuls(garde[avis])
    if (estObjet(garde['propositionsNotation'])) garde['propositionsNotation'] = sansNuls(garde['propositionsNotation'])
    return garde
  }
  if (entete['type'] === 'technologie') return sansTechnologieVide(entete)
  if (entete['type'] === 'evaluation') return sansEvaluationVide(entete)
  if (entete['type'] === 'initiative') {
    const garde = Object.fromEntries(Object.entries(entete).filter(([k, v]) => !(k === 'livreeLe' && v === null)))
    if (Array.isArray(garde['lots'])) {
      garde['lots'] = garde['lots'].map((l: unknown) => (l !== null && typeof l === 'object' ? Object.fromEntries(Object.entries(l).filter(([k, v]) => !(k === 'livreLe' && v === null))) : l))
    }
    return garde
  }
  return entete
}

// --- F04 : fin de support d'une application (calculée depuis les technologies, `technologies.ts`) ---

/** Fin de support d'une application (RG-TEC-07) : date retenue, version qui la fixe (`TEC-001:22`) ou repli sur l'année saisie. */
export const FinDeSupportApplication = z.strictObject({
  /** Date de fin retenue ; nulle quand la fin est atteinte sans date. */
  le: DateIso.nullable(),
  /** Fin atteinte sans date (`eol: true`, LLD N5-5) : hors support ; aucune date fabriquée. */
  atteinte: z.boolean(),
  /** Fin atteinte : date à laquelle le fait est connu (naissance du signal `fin_support`) ; nulle sinon. */
  connueLe: DateIso.nullable(),
  ref: z.string().nullable(),
  source: z.enum(['technologie', 'repli']),
})
export type FinDeSupportApplication = z.infer<typeof FinDeSupportApplication>

// --- Sortie de la requête `lireNotationApplication` (F01 à F04) ---

const AxeNotationSortie = z.strictObject({
  proposition: PropositionNote,
  retenue: NoteSurCinq.nullable(),
  mode: ModeNote.nullable(),
  implicite: z.boolean(),
  motif: z.string().nullable(),
  proposeeAuGeste: NoteSurCinq.nullable(),
  provenance: z.enum(['saisi', 'importe', 'assistant']).nullable(),
  par: z.string().nullable(),
  le: DateIso.nullable(),
  /** Proposée du moment quand elle diffère de la retenue en mode `proposee` (RG-NRE-03), sinon `null`. */
  nouvelleProposition: NoteSurCinq.nullable(),
})

export const NotationApplication = z.strictObject({
  application: z.string(),
  criteres: CriteresNotation,
  nombreUtilisateurs: NombreUtilisateurs.nullable(),
  sante: AxeNotationSortie,
  adequation: AxeNotationSortie,
  time: z.strictObject({
    propose: z.enum(['tolerate', 'invest', 'migrate', 'eliminate']).nullable(),
    decide: z.enum(['tolerate', 'invest', 'migrate', 'eliminate']).nullable(),
    justification: z.string().nullable(),
    ecart: z.boolean(),
  }),
  marques: z.strictObject({ placeeALaMain: z.boolean(), forcee: z.boolean(), sansMotif: z.boolean() }),
  prioriteRefonte: PrioriteRefonte.nullable(),
  /** UX-E10-F04 : fin de support calculée et son niveau (critère de la santé), `null` sans technologie datée ni année saisie. */
  finDeSupport: FinDeSupportApplication.extend({ niveau: NiveauFinDeSupportSchema }).nullable(),
  revue: EtatRevue,
  seuils: SeuilsNotation,
})
export type NotationApplication = z.infer<typeof NotationApplication>

export const EtatSeuilsNotation = z.strictObject({
  seuils: SeuilsNotation,
  source: z.enum(['fichier', 'defaut']),
  erreur: z.string().nullable(),
  modifications: z.array(ModificationSeuils),
})
export type EtatSeuilsNotation = z.infer<typeof EtatSeuilsNotation>
