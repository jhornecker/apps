import { z } from 'zod'
import { estSeanceATenir } from './decisions.ts'
import { CRITERES_SAISIS } from './notation-champs.ts'
import type { Role } from './role.ts'
import { ajouterJours, type DateIso } from './temps.ts'

// Flash par profil (LLD docs/lld/flash-profil.md) : la forme de la réponse de `GET /flash-profil`, les règles RG-FLP-01, 03, 04, 05 et la composition
// des tuiles et des blocs par profil. Fonctions pures : la date du jour est un paramètre, aucune lecture.

/** Horizon des échéances de gouvernance, en jours. */
export const HORIZON_FLASH_ECHEANCES_JOURS = 7
/** Au-delà de ce nombre de jours d'attente, une décision à arbitrer passe en rouge. */
export const SEUIL_DECISION_ANCIENNE_JOURS = 30
/** RG-FLP-03 : écart toléré, en points, entre la progression et la progression attendue. */
export const TOLERANCE_OKR_POINTS = 10
/** RG-FLP-03 : au-delà de cet écart, en points, le retard est rouge. */
export const SEUIL_OKR_ROUGE_POINTS = 25
/** RG-FLP-03, règle de repli sans échéance ni horizon : retard sous ce pourcentage de progression. */
export const REPLI_OKR_RETARD_PCT = 50
/** RG-FLP-03, règle de repli : rouge sous ce pourcentage de progression. */
export const REPLI_OKR_ROUGE_PCT = 30
/** Nombre de lignes montrées par un bloc de liste. */
export const LIGNES_PAR_BLOC = 3
/** Lignes du bloc « Depuis votre dernière visite » (E31) : il regroupe plusieurs natures. */
export const LIGNES_CHANGEMENTS = 6
/** Le signal des équipes montre tous les portefeuilles (huit au plus) : en couper un en cacherait un dépassement. */
const LIGNES_SIGNAL_EQUIPES = 8

// --- Forme de la sortie ---------------------------------------------------------------------------------------------------------------------

export const PROFILS_FLASH = ['architecte', 'gouvernance_dsi', 'manager_portfolio', 'directeur_hors_dsi', 'lecteur_transverse'] as const
export const ProfilFlash = z.enum(PROFILS_FLASH)
export type ProfilFlash = z.infer<typeof ProfilFlash>

export const CouleurFlash = z.enum(['conforme', 'attente', 'ecart', 'nuance', 'brouillon', 'accent'])
export type CouleurFlash = z.infer<typeof CouleurFlash>

/** `periode` : la période du chiffre (trimestre `2027-T2`), écrite à côté du montant pour qu'un « disponible » ne se lise jamais sans son unité de temps. */
export const PastilleFlash = z.object({ code: z.string(), n: z.number().optional(), periode: z.string().optional(), couleur: CouleurFlash })
export type PastilleFlash = z.infer<typeof PastilleFlash>

export const LienFlash = z.object({ cle: z.string(), chemin: z.string() })
export type LienFlash = z.infer<typeof LienFlash>

/** `valeur` est servie prête à afficher : en `pourcentage`, c'est déjà le pourcentage arrondi (le front ne calcule rien). */
export const TuileFlash = z.object({
  code: z.string(),
  valeur: z.number(),
  format: z.enum(['entier', 'euros', 'pourcentage', 'fraction']),
  sur: z.number().optional(),
  precision: z.object({ code: z.string(), n: z.number().optional(), m: z.number().optional() }).nullable(),
  couleur: CouleurFlash.nullable(),
  lien: LienFlash,
})
export type TuileFlash = z.infer<typeof TuileFlash>

export const LigneEcheanceFlash = z.object({ date: z.string(), instance: z.string(), objet: z.string(), preparer: PastilleFlash, lien: LienFlash })
export type LigneEcheanceFlash = z.infer<typeof LigneEcheanceFlash>

export const LigneBarreFlash = z.object({
  libelle: z.string(),
  segments: z.array(z.object({ code: z.string(), valeur: z.number(), couleur: z.union([CouleurFlash, z.literal('neutre')]) })),
  montants: z.object({ engage: z.number(), enveloppe: z.number() }).nullable(),
  lien: LienFlash.nullable(),
})
export type LigneBarreFlash = z.infer<typeof LigneBarreFlash>

export const LigneListeFlash = z.object({ id: z.string().nullable(), titre: z.string(), pastille: PastilleFlash.nullable(), indication: z.string().nullable(), lien: LienFlash })
export type LigneListeFlash = z.infer<typeof LigneListeFlash>

const enteteBloc = { code: z.string(), largeur: z.number(), lien: LienFlash.nullable() } as const
export const BlocFlash = z.discriminatedUnion('type', [
  z.object({ ...enteteBloc, type: z.literal('echeances'), lignes: z.array(LigneEcheanceFlash) }),
  z.object({ ...enteteBloc, type: z.literal('barres'), lignes: z.array(LigneBarreFlash) }),
  z.object({ ...enteteBloc, type: z.literal('liste'), lignes: z.array(LigneListeFlash) }),
  z.object({ ...enteteBloc, type: z.literal('dette'), dette: z.object({ assumee: z.number(), subie: z.number(), enResorption: z.number() }), lignes: z.array(LigneListeFlash) }),
])
export type BlocFlash = z.infer<typeof BlocFlash>

export const PerimetreFlash = z.object({ type: z.enum(['si', 'portefeuille', 'direction']), libelle: z.string() })
export type PerimetreFlash = z.infer<typeof PerimetreFlash>

export const FlashProfil = z.object({
  profil: ProfilFlash,
  lectureSeule: z.boolean(),
  perimetre: PerimetreFlash,
  derniereVisite: z.string(),
  tuiles: z.array(TuileFlash),
  blocs: z.array(BlocFlash),
  simule: z.array(z.string()),
})
export type FlashProfil = z.infer<typeof FlashProfil>

// --- RG-FLP-01 : le profil -----------------------------------------------------------------------------------------------------------------

/** Ce que Cadre sait du périmètre déclaré d'une personne (au lot F1, toujours vide). */
export type PerimetreDeclare = { readonly portefeuilles: readonly string[]; readonly directions: readonly string[] }
export const PERIMETRE_VIDE: PerimetreDeclare = { portefeuilles: [], directions: [] }

const ROLES_ECRITURE: readonly Role[] = ['architecte', 'decideur', 'porteur', 'responsable_production']

/**
 * RG-FLP-01 : une personne n'a qu'un profil, le premier dont la condition est remplie : architecte, gouvernance DSI (decideur), manager portfolio (porteur),
 * directeur hors DSI (lecteur avec au moins une direction), lecteur transverse (lecteur). `null` sans rôle reconnu.
 */
export const profilDe = (roles: readonly Role[], perimetre: PerimetreDeclare): ProfilFlash | null => {
  if (roles.includes('architecte')) return 'architecte'
  if (roles.includes('decideur')) return 'gouvernance_dsi'
  if (roles.includes('porteur')) return 'manager_portfolio'
  if (roles.includes('lecteur')) return perimetre.directions.length > 0 ? 'directeur_hors_dsi' : 'lecteur_transverse'
  // UX-E16 : le responsable de la production n'écrit que dans les mises en production ; ailleurs il lit comme un lecteur transverse.
  if (roles.includes('responsable_production')) return 'lecteur_transverse'
  return null
}

/** Vrai si la session n'a aucun rôle d'écriture : ne change que les libellés des liens, les droits restent ceux de chaque route. */
export const estLectureSeule = (roles: readonly Role[]): boolean => !roles.some((r) => ROLES_ECRITURE.includes(r))

// --- RG-FLP-03 : résultats clés en retard --------------------------------------------------------------------------------------------------

export type ResultatCleSuivi = {
  readonly enjeu: string
  readonly code: string
  readonly libelle: string
  /** Pourcentage entier (RG-ENJ-07), ou nul : « à mesurer ». */
  readonly progression: number | null
  readonly echeance: DateIso | null
  readonly horizon: number | null
  /** Date de création de l'enjeu : la trajectoire part du 1er janvier de son année. */
  readonly creeLe: DateIso
}
export type RetardOkr = { readonly enjeu: string; readonly code: string; readonly libelle: string; readonly progression: number; readonly ecart: number; readonly rouge: boolean }

const enMs = (jour: string): number => Date.UTC(Number(jour.slice(0, 4)), Number(jour.slice(5, 7)) - 1, Number(jour.slice(8, 10)))

/** Progression attendue (0 à 100) à `aujourdhui`, interpolée linéairement de 0 % au `debut` à 100 % à la `fin`. */
const progressionAttendue = (debut: string, fin: string, aujourdhui: string): number => {
  const d = enMs(debut)
  const f = enMs(fin)
  const t = enMs(aujourdhui)
  if (f <= d) return t >= f ? 100 : 0
  return Math.min(100, Math.max(0, ((t - d) / (f - d)) * 100))
}

/** Le retard d'un résultat clé (`ecart` en points : attendu − réel), ou `null` s'il n'est pas en retard. */
const retardDe = (r: ResultatCleSuivi, aujourdhui: DateIso): RetardOkr | null => {
  if (r.progression === null || r.progression === 0) return null
  const base = { enjeu: r.enjeu, code: r.code, libelle: r.libelle, progression: r.progression }
  const fin = r.echeance ?? (r.horizon === null ? null : `${String(r.horizon)}-12-31`)
  if (fin === null) {
    if (r.progression >= REPLI_OKR_RETARD_PCT) return null
    return { ...base, ecart: REPLI_OKR_RETARD_PCT - r.progression, rouge: r.progression < REPLI_OKR_ROUGE_PCT }
  }
  const attendue = progressionAttendue(`${r.creeLe.slice(0, 4)}-01-01`, fin, aujourdhui)
  const ecart = attendue - r.progression
  if (!(r.progression < attendue - TOLERANCE_OKR_POINTS)) return null
  return { ...base, ecart, rouge: ecart > SEUIL_OKR_ROUGE_POINTS }
}

/**
 * RG-FLP-03 : un résultat clé est en retard quand sa progression est inférieure de plus de 10 points à la progression attendue (linéaire de 0 % au
 * 1er janvier de l'année de création de l'enjeu à 100 % à l'échéance, sinon au 31 décembre de l'horizon) ; rouge si l'écart dépasse 25 points. Sans
 * échéance ni horizon : retard sous 50 % (rouge sous 30 %). Une progression nulle (« à mesurer ») n'est jamais en retard. Les trois plus en retard.
 */
export const okrEnRetard = (resultats: readonly ResultatCleSuivi[], aujourdhui: DateIso, nombre: number = LIGNES_PAR_BLOC): RetardOkr[] =>
  resultats
    .flatMap((r) => retardDe(r, aujourdhui) ?? [])
    .toSorted((a, b) => b.ecart - a.ecart || a.code.localeCompare(b.code))
    .slice(0, nombre)

// --- RG-FLP-04 et RG-FLP-05 : états de qualification ---------------------------------------------------------------------------------------

export type EtatQualification = 'a_qualifier' | 'en_cours' | 'qualifiee'

/** RG-FLP-04 : `brouillon` à qualifier, `en_qualification` en cours, tout autre statut actif qualifié ; `cloturee` et `abandonnee` hors compte (`null`). */
export const etatQualificationInitiative = (statut: string): EtatQualification | null => {
  if (statut === 'cloturee' || statut === 'abandonnee') return null
  if (statut === 'brouillon') return 'a_qualifier'
  if (statut === 'en_qualification') return 'en_cours'
  return 'qualifiee'
}

/** Nombre de critères de notation saisis (`CRITERES_SAISIS`) : un critère nul ou absent ne compte pas. */
export const nombreCriteresSaisis = (criteres: Readonly<Record<string, unknown>>): number => CRITERES_SAISIS.filter((k) => criteres[k] !== undefined && criteres[k] !== null).length

/**
 * RG-FLP-05 (B1, définition de la fiche d'adéquation, la même que la carte TIME) : une application est qualifiée quand ses DEUX notes sont retenues
 * (adéquation fonctionnelle et santé technique : proposées puis retenues ou forcées, sur la fiche) ; en cours dès qu'un critère est saisi ou qu'une
 * des deux notes est retenue ; à qualifier sinon. Une note retenue vaut avec ou sans critères : la notation reste libre.
 */
export const etatQualificationApplication = (a: { readonly criteresSaisis: number; readonly adequationFonctionnelle: number | null; readonly santeTechnique: number | null }): EtatQualification => {
  const notes = (a.adequationFonctionnelle === null ? 0 : 1) + (a.santeTechnique === null ? 0 : 1)
  if (notes === 2) return 'qualifiee'
  return notes > 0 || a.criteresSaisis > 0 ? 'en_cours' : 'a_qualifier'
}

// --- Composition ----------------------------------------------------------------------------------------------------------------------------

/** Nature d'une nouveauté du bloc « Depuis votre dernière visite » (E31). */
export type NatureNouveaute = 'initiative_creee' | 'nc_ouverte' | 'seance_tenue' | 'porte_franchie'

/** Ce que la requête a lu, déjà réduit aux champs utiles : le domaine ne lit rien. */
export type LecturesFlashProfil = {
  readonly aujourdhui: DateIso
  readonly derniereVisite: DateIso
  readonly simule: readonly string[]
  /** `revuesSansDecision` : revues d'engagement ouvertes inscrites à la séance dont aucune décision n'est soumise (elles restent à préparer). */
  readonly seances: readonly { date: DateIso; titre: string; typeInstance: string; statut: string; decisions: readonly { statut: string }[]; revuesSansDecision?: number }[]
  readonly initiatives: readonly { id: string; titre: string; statut: string; completude: number; echeance: string | null }[]
  readonly applications: readonly { id: string; titre: string; criteresSaisis: number; adequationFonctionnelle: number | null; santeTechnique: number | null }[]
  readonly aArbitrer: readonly { adr: string; titre: string; attenteJours: number; initiative: string | null }[]
  readonly decisionsAArbitrer: { readonly total: number; readonly plusDe30Jours: number }
  readonly couvertureGaps: { readonly couverts: number; readonly total: number }
  readonly dette: { readonly assumee: number; readonly subie: number; readonly enResorption: number }
  readonly ncOuvertes: readonly { id: string; titre: string; gravite: string }[]
  readonly resultatsCles: readonly ResultatCleSuivi[]
  /** Enveloppes des portefeuilles de la campagne retenue : seules celles qui ont une enveloppe. */
  readonly budget: readonly { libelle: string; enveloppe: number; retenu: number }[]
  /** Chiffres du budget de l'exercice, lus tels que le serveur les synthétise (`chiffresBudget`) ; absents sans exercice. Utilisés par les profils sans périmètre de portefeuille. */
  readonly budgetExercice?: { readonly disponible: number | null; readonly arbitre: number; readonly depassement: number } | undefined
  readonly ecarts: readonly { libelle: string; ecart: number | null }[]
  /** Trimestre auquel se rapportent les écarts d'équipes (`2027-T2`). */
  readonly trimestreEcarts?: string | undefined
  readonly decisionsRecentes: readonly { id: string; titre: string; statut: string; dateDecision: string | null }[]
  /** Ce qui est arrivé dans le périmètre (E31) : initiatives créées, non-conformités ouvertes, séances tenues, portes franchies, avec leur date. Lu sur les dates que portent déjà les objets ; une nature sans date lisible n'y figure pas. */
  readonly nouveautes?: readonly { id: string; titre: string; nature: NatureNouveaute; date: DateIso; chemin?: string }[]
  /** Enjeux opérationnels servis par une initiative du périmètre (progression : la plus basse de leurs résultats clés). */
  readonly enjeuxServis: readonly { id: string; code: string; titre: string; progression: number | null }[]
  readonly nombreEnjeuxOperationnels: number
  readonly montantsInitiatives: readonly { initiative: string; totalExercice: number }[]
  /** UX-E42 : objets actifs du profil (architecte : tous ; manager : ses initiatives) qui gardent un lien vers un enjeu déprécié, « à revoir ». */
  readonly liensDeprecies?: readonly { id: string; titre: string; cible: string; deprecieLe: DateIso }[]
}

const lien = (cle: string, chemin: string): LienFlash => ({ cle, chemin })
const fiche = (id: string): string => `/fiches/${id}`
const part = (n: number, sur: number): number => (sur === 0 ? 0 : Math.round((n / sur) * 100))

/**
 * Compose le Flash d'un profil. Le périmètre ne fait ici que se dire : au lot F1 il vaut le SI entier pour tous, les lectures ne sont pas filtrées
 * (le filtrage par portefeuille ou par direction vient au lot F2).
 */
export const composerFlashProfil = (l: LecturesFlashProfil, profil: ProfilFlash, perimetre: PerimetreFlash): FlashProfil => {
  const lectureSeule = profil === 'lecteur_transverse' || profil === 'directeur_hors_dsi'
  const action = (cle: string): string => (lectureSeule ? 'consulter' : cle)

  // Qualification
  const actives = l.initiatives.filter((i) => etatQualificationInitiative(i.statut) !== null)
  const iniAQualifier = actives.filter((i) => etatQualificationInitiative(i.statut) === 'a_qualifier')
  const iniEnCours = actives.filter((i) => etatQualificationInitiative(i.statut) === 'en_cours')
  const appsAQualifier = l.applications.filter((a) => etatQualificationApplication(a) === 'a_qualifier')
  const appsEnCours = l.applications.filter((a) => etatQualificationApplication(a) === 'en_cours')
  const appsQualifiees = l.applications.length - appsAQualifier.length - appsEnCours.length

  // Échéances de gouvernance : séances planifiées dans l'horizon ; une revue d'engagement inscrite compte comme un point à arbitrer (UX-E21, LLD § 2.9)
  const limite = ajouterJours(l.aujourdhui, HORIZON_FLASH_ECHEANCES_JOURS)
  const demain = ajouterJours(l.aujourdhui, 1)
  const seances = l.seances.filter((s) => estSeanceATenir(s.statut) && s.date >= l.aujourdhui && s.date <= limite)
  // E22 : une séance encore à tenir dont la date est passée reste visible, en tête, « non tenue » (à tenir et clore, ou à replanifier).
  const nonTenues: LigneEcheanceFlash[] = l.seances
    .filter((s) => estSeanceATenir(s.statut) && s.date < l.aujourdhui)
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .map((s) => ({ date: s.date, instance: s.typeInstance, objet: s.titre, preparer: { code: 'non_tenue', couleur: 'ecart' as const }, lien: lien(action('ordre_du_jour'), '/instances') }))
  const echeancesAVenir: LigneEcheanceFlash[] = seances.map((s) => {
    const nb = s.decisions.filter((d) => d.statut === 'soumise').length + (s.revuesSansDecision ?? 0)
    return {
      date: s.date,
      instance: s.typeInstance,
      objet: s.titre,
      preparer: nb > 0 ? { code: 'a_arbitrer', n: nb, couleur: 'attente' } : { code: 'rien_a_preparer', couleur: 'conforme' },
      lien: lien(action('ordre_du_jour'), '/instances'),
    }
  })
  const echeances: LigneEcheanceFlash[] = [...nonTenues, ...echeancesAVenir]

  // Budget et engagé
  const barresBudget: LigneBarreFlash[] = l.budget.map((p) => ({
    libelle: p.libelle,
    segments: [
      { code: 'engage', valeur: p.retenu, couleur: 'accent' },
      { code: 'libre', valeur: Math.max(p.enveloppe - p.retenu, 0), couleur: 'neutre' },
    ],
    montants: { engage: p.retenu, enveloppe: p.enveloppe },
    lien: null,
  }))
  const totalEngage = l.budget.reduce((s, p) => s + p.retenu, 0)
  const totalEnveloppe = l.budget.reduce((s, p) => s + p.enveloppe, 0)

  // Décisions
  const ligneDecision = (a: LecturesFlashProfil['aArbitrer'][number]): LigneListeFlash => ({
    id: a.adr,
    titre: a.titre,
    // Le dépassement se lit aussi dans le texte (« en attente »), pas seulement dans la couleur.
    pastille: a.attenteJours > SEUIL_DECISION_ANCIENNE_JOURS ? { code: 'jours_ancienne', n: a.attenteJours, couleur: 'ecart' } : { code: 'jours', n: a.attenteJours, couleur: 'brouillon' },
    indication: null,
    lien: lien(profil === 'manager_portfolio' ? 'donner_avis' : action('arbitrer'), fiche(a.adr)),
  })
  const decisions = l.aArbitrer.slice(0, LIGNES_PAR_BLOC).map(ligneDecision)

  // Non-conformités
  const ligneNc = (n: LecturesFlashProfil['ncOuvertes'][number]): LigneListeFlash => ({
    id: n.id,
    titre: n.titre,
    pastille: { code: `gravite_${n.gravite}`, couleur: n.gravite === 'majeure' ? 'ecart' : 'attente' },
    indication: null,
    lien: lien(action('ouvrir'), fiche(n.id)),
  })
  const ncTriees = l.ncOuvertes.toSorted((a, b) => Number(b.gravite === 'majeure') - Number(a.gravite === 'majeure'))

  // OKR en retard
  const okr: LigneListeFlash[] = okrEnRetard(l.resultatsCles, l.aujourdhui).map((r) => ({
    id: r.enjeu,
    titre: `${r.code} · ${r.libelle}`,
    pastille: r.rouge ? { code: 'progression_retard', n: r.progression, couleur: 'ecart' } : { code: 'progression', n: r.progression, couleur: 'attente' },
    indication: null,
    lien: lien(action('ouvrir'), '/enjeux'),
  }))

  // Signal des équipes
  // Les dépassements d'abord (le plus fort en tête), puis les marges qui s'amenuisent, puis les coûts non renseignés ; tous les portefeuilles tiennent dans le bloc.
  const parGravite = l.ecarts.toSorted((a, b) => (a.ecart ?? Number.MAX_SAFE_INTEGER) - (b.ecart ?? Number.MAX_SAFE_INTEGER))
  const signal: LigneListeFlash[] = parGravite.slice(0, LIGNES_SIGNAL_EQUIPES).map((p) => ({
    id: null,
    titre: p.libelle,
    pastille:
      p.ecart === null
        ? { code: 'cout_non_renseigne', couleur: 'attente' }
        : p.ecart < 0
          ? { code: 'depassement', n: Math.round(-p.ecart / 1000), ...(l.trimestreEcarts === undefined ? {} : { periode: l.trimestreEcarts }), couleur: 'ecart' }
          : { code: 'disponible', n: Math.round(p.ecart / 1000), ...(l.trimestreEcarts === undefined ? {} : { periode: l.trimestreEcarts }), couleur: 'conforme' },
    indication: null,
    lien: lien(action('equipes'), '/parametrage'),
  }))

  // Depuis la dernière visite
  // E31 : décisions rendues, initiatives créées, NC ouvertes, séances tenues et portes franchies depuis la dernière visite, les plus récentes d'abord. Chaque ligne mène à sa fiche.
  const dateDe = (d: string): string => d.slice(0, 10)
  const depuisVisite: { date: string; ligne: LigneListeFlash }[] = [
    ...l.decisionsRecentes
      .filter((d) => d.dateDecision !== null && d.dateDecision >= l.derniereVisite && (d.statut === 'acceptee' || d.statut === 'rejetee'))
      .map((d) => ({
        date: dateDe(d.dateDecision as string),
        ligne: {
          id: d.id, titre: d.titre, pastille: { code: `decision_${d.statut}`, couleur: d.statut === 'acceptee' ? 'conforme' : 'ecart' }, indication: d.dateDecision, lien: lien(action('ouvrir'), fiche(d.id)),
        } satisfies LigneListeFlash,
      })),
    ...(l.nouveautes ?? []).filter((n) => n.date >= l.derniereVisite).map((n) => ({
      date: dateDe(n.date),
      ligne: {
        id: n.id, titre: n.titre, pastille: { code: `nouveau_${n.nature}`, couleur: n.nature === 'nc_ouverte' ? 'ecart' : 'conforme' }, indication: n.date, lien: lien(action('ouvrir'), n.chemin ?? fiche(n.id)),
      } satisfies LigneListeFlash,
    })),
  ]
  const changements: LigneListeFlash[] = depuisVisite.toSorted((a, b) => b.date.localeCompare(a.date)).slice(0, LIGNES_CHANGEMENTS).map((x) => x.ligne)

  // Listes de qualification
  const ligneIni = (i: LecturesFlashProfil['initiatives'][number], code: string): LigneListeFlash => ({
    id: i.id,
    titre: i.titre,
    pastille: { code, n: i.completude, couleur: code === 'a_qualifier' ? 'brouillon' : 'attente' },
    indication: null,
    lien: lien(code === 'a_qualifier' ? 'qualifier' : 'poursuivre', fiche(i.id)),
  })
  const ligneApp = (a: LecturesFlashProfil['applications'][number], code: string): LigneListeFlash => ({
    id: a.id,
    titre: a.titre,
    pastille: { code, couleur: code === 'a_qualifier' ? 'brouillon' : 'attente' },
    indication: null,
    lien: lien(code === 'a_qualifier' ? 'qualifier' : 'poursuivre', fiche(a.id)),
  })
  const barresQualification = (): LigneBarreFlash[] => [
    {
      libelle: 'initiatives',
      segments: [
        { code: 'qualifiees', valeur: actives.length - iniAQualifier.length - iniEnCours.length, couleur: 'conforme' },
        { code: 'en_cours', valeur: iniEnCours.length, couleur: 'attente' },
        { code: 'a_qualifier', valeur: iniAQualifier.length, couleur: 'brouillon' },
      ],
      montants: null,
      lien: lien(action('initiatives'), '/initiatives'),
    },
    {
      libelle: 'applications',
      segments: [
        { code: 'qualifiees', valeur: appsQualifiees, couleur: 'conforme' },
        { code: 'en_cours', valeur: appsEnCours.length, couleur: 'attente' },
        { code: 'a_qualifier', valeur: appsAQualifier.length, couleur: 'brouillon' },
      ],
      montants: null,
      lien: lien(action('applications'), '/applications'),
    },
  ]

  const tuileEcheances: TuileFlash = { code: 'echeances', valeur: echeances.length, format: 'entier', precision: { code: 'dont_demain', n: seances.filter((s) => s.date === demain).length }, couleur: 'attente', lien: lien('calendrier', '/instances') }
  const tuileIni: TuileFlash = { code: 'initiatives_a_qualifier', valeur: iniAQualifier.length, format: 'entier', precision: { code: 'en_cours_de_qualification', n: iniEnCours.length }, couleur: null, lien: lien(action('initiatives'), '/initiatives') }
  const tuileApps: TuileFlash = { code: 'applications_a_qualifier', valeur: appsAQualifier.length, format: 'entier', precision: { code: 'en_cours_de_qualification', n: appsEnCours.length }, couleur: null, lien: lien(action('applications'), '/applications') }
  // Profil sans périmètre : le chiffre est celui de l'exercice (le même que le bandeau de l'arbitrage), dépassement compris. Un manager voit ses portefeuilles.
  const be = l.budgetExercice
  const tuileBudget: TuileFlash = be !== undefined && be.disponible !== null && profil !== 'manager_portfolio' && profil !== 'directeur_hors_dsi'
    ? {
        code: 'budget_engage', valeur: be.arbitre, format: 'euros', sur: be.disponible,
        precision: be.depassement > 0 ? { code: 'depassement', n: be.depassement } : { code: 'sur_budget', n: be.disponible, m: part(be.arbitre, be.disponible) },
        couleur: be.depassement > 0 ? 'ecart' : null, lien: lien(action('budget'), '/budget'),
      }
    : { code: 'budget_engage', valeur: totalEngage, format: 'euros', sur: totalEnveloppe, precision: { code: 'sur_enveloppes', n: totalEnveloppe, m: part(totalEngage, totalEnveloppe) }, couleur: null, lien: lien(action('budget'), '/budget') }
  const entete: Pick<FlashProfil, 'profil' | 'lectureSeule' | 'perimetre' | 'derniereVisite' | 'simule'> = { profil, lectureSeule, perimetre, derniereVisite: l.derniereVisite, simule: [...l.simule] }
  const liste = (code: string, largeur: number, lienBloc: LienFlash | null, lignes: LigneListeFlash[]): BlocFlash => ({ code, largeur, lien: lienBloc, type: 'liste', lignes })

  // UX-E42 : bloc « À revoir », seulement quand un lien vers un enjeu déprécié reste à remplacer ou retirer (architecte, manager).
  const aRevoir: BlocFlash[] = (l.liensDeprecies ?? []).length === 0 ? [] : [liste('liens_deprecies', 12, null, (l.liensDeprecies ?? []).slice(0, LIGNES_PAR_BLOC).map((x) => ({
    id: x.id, titre: x.titre, pastille: { code: 'lien_deprecie', couleur: 'attente' }, indication: x.cible, lien: lien('revoir', fiche(x.id)),
  })))]

  switch (profil) {
    case 'architecte':
      return {
        ...entete,
        tuiles: [tuileEcheances, tuileIni, tuileApps, tuileBudget],
        blocs: [
          ...aRevoir,
          { code: 'echeances', largeur: 7, lien: lien('calendrier', '/instances'), type: 'echeances', lignes: echeances },
          { code: 'qualification', largeur: 5, lien: null, type: 'barres', lignes: barresQualification() },
          liste('decisions_en_attente', 4, lien('tout_voir', '/decisions'), decisions),
          liste('non_conformites', 4, lien('tout_voir', '/nc'), ncTriees.slice(0, LIGNES_PAR_BLOC).map(ligneNc)),
          liste('okr_en_retard', 4, lien('tout_voir', '/enjeux'), okr),
          liste('signal_equipes', 6, lien('roadmap', '/roadmap'), signal),
          liste('changements', 6, null, changements),
        ],
      }
    case 'gouvernance_dsi':
      return {
        ...entete,
        tuiles: [
          tuileEcheances,
          { code: 'decisions_a_arbitrer', valeur: l.decisionsAArbitrer.total, format: 'entier', precision: { code: 'dont_plus_30', n: l.decisionsAArbitrer.plusDe30Jours }, couleur: 'ecart', lien: lien('arbitrer', '/decisions') },
          tuileBudget,
          { code: 'qualification', valeur: iniAQualifier.length + appsAQualifier.length, format: 'entier', precision: { code: 'en_cours_de_qualification', n: iniEnCours.length + appsEnCours.length }, couleur: null, lien: lien('initiatives', '/initiatives') },
        ],
        blocs: [
          { code: 'ordre_du_jour', largeur: 7, lien: lien('calendrier', '/instances'), type: 'echeances', lignes: echeances },
          { code: 'budget_par_portefeuille', largeur: 5, lien: lien('budget', '/budget'), type: 'barres', lignes: barresBudget },
          liste('decisions_a_arbitrer', 4, lien('tout_voir', '/decisions'), decisions),
          { code: 'dette', largeur: 4, lien: lien('tout_voir', '/nc'), type: 'dette', dette: l.dette, lignes: ncTriees.slice(0, 1).map(ligneNc) },
          liste('okr_en_retard', 4, lien('tout_voir', '/enjeux'), okr),
          liste('signal_equipes', 6, lien('roadmap', '/roadmap'), signal),
          liste('changements', 6, null, changements),
        ],
      }
    case 'manager_portfolio':
      return {
        ...entete,
        tuiles: [tuileEcheances, tuileIni, tuileApps, tuileBudget],
        blocs: [
          { code: 'echeances_portefeuille', largeur: 7, lien: lien('calendrier', '/instances'), type: 'echeances', lignes: echeances },
          { code: 'budget_portefeuille', largeur: 5, lien: lien('budget', '/budget'), type: 'barres', lignes: barresBudget },
          ...aRevoir,
          liste('initiatives_a_qualifier', 4, lien('tout_voir', '/initiatives'), [...iniAQualifier.map((i) => ligneIni(i, 'a_qualifier')), ...iniEnCours.map((i) => ligneIni(i, 'en_qualification'))].slice(0, LIGNES_PAR_BLOC)),
          liste('applications_a_qualifier', 4, lien('tout_voir', '/applications'), [...appsAQualifier.map((a) => ligneApp(a, 'a_qualifier')), ...appsEnCours.map((a) => ligneApp(a, 'en_qualification'))].slice(0, LIGNES_PAR_BLOC)),
          liste('decisions_avis', 4, lien('tout_voir', '/decisions'), decisions),
          liste('changements', 6, null, changements),
          liste('signal_equipes', 6, lien('roadmap', '/roadmap'), signal),
        ],
      }
    case 'directeur_hors_dsi': {
      const enCours = actives.filter((i) => i.statut === 'en_realisation').length
      const idsActives = new Set(actives.map((i) => i.id))
      const budgetDirection = l.montantsInitiatives.filter((m) => idsActives.has(m.initiative))
      return {
        ...entete,
        tuiles: [
          { code: 'initiatives_direction', valeur: actives.length, format: 'entier', precision: { code: 'repartition', n: enCours, m: actives.length - enCours }, couleur: null, lien: lien('consulter', '/initiatives') },
          { code: 'decisions_touchant', valeur: l.aArbitrer.length, format: 'entier', precision: { code: 'dont_plus_30', n: l.aArbitrer.filter((a) => a.attenteJours > SEUIL_DECISION_ANCIENNE_JOURS).length }, couleur: 'attente', lien: lien('consulter', '/decisions') },
          { code: 'budget_initiatives', valeur: budgetDirection.reduce((s, m) => s + m.totalExercice, 0), format: 'euros', precision: { code: 'initiatives_chiffrees', n: budgetDirection.length }, couleur: null, lien: lien('consulter', '/budget') },
          { code: 'enjeux_servis', valeur: l.enjeuxServis.length, format: 'fraction', sur: l.nombreEnjeuxOperationnels, precision: null, couleur: null, lien: lien('consulter', '/enjeux') },
        ],
        blocs: [
          liste('mes_enjeux', 6, lien('consulter', '/enjeux'), l.enjeuxServis.slice(0, LIGNES_PAR_BLOC).map((e) => ({
            id: e.id,
            titre: `${e.code} · ${e.titre}`,
            pastille: e.progression === null ? { code: 'sans_resultat_cle', couleur: 'brouillon' } : { code: 'progression', n: e.progression, couleur: e.progression < REPLI_OKR_ROUGE_PCT ? 'ecart' : e.progression < REPLI_OKR_RETARD_PCT ? 'attente' : 'conforme' },
            indication: null,
            lien: lien('consulter', '/enjeux'),
          }))),
          liste('mes_initiatives', 6, lien('consulter', '/initiatives'), actives.slice(0, LIGNES_PAR_BLOC).map((i) => ({
            id: i.id, titre: i.titre, pastille: { code: `statut:${i.statut}`, couleur: 'accent' }, indication: i.echeance, lien: lien('consulter', fiche(i.id)),
          }))),
          liste('decisions_touchant', 6, lien('consulter', '/decisions'), decisions),
          liste('changements', 6, null, changements),
        ],
      }
    }
    case 'lecteur_transverse':
      return {
        ...entete,
        tuiles: [
          { code: 'initiatives_en_cours', valeur: actives.filter((i) => i.statut !== 'brouillon').length, format: 'entier', precision: null, couleur: null, lien: lien('consulter', '/initiatives') },
          { code: 'applications_suivies', valeur: l.applications.length, format: 'entier', precision: { code: 'part_qualifiees', n: part(appsQualifiees, l.applications.length) }, couleur: null, lien: lien('consulter', '/applications') },
          tuileBudget,
          { code: 'couverture_gaps', valeur: part(l.couvertureGaps.couverts, l.couvertureGaps.total), format: 'pourcentage', precision: { code: 'gaps_sans_initiative', n: l.couvertureGaps.total - l.couvertureGaps.couverts }, couleur: 'conforme', lien: lien('consulter', '/capacites') },
        ],
        blocs: [
          { code: 'echeances_lecture', largeur: 7, lien: lien('calendrier', '/instances'), type: 'echeances', lignes: echeances },
          { code: 'qualification', largeur: 5, lien: null, type: 'barres', lignes: barresQualification() },
          { code: 'dette', largeur: 5, lien: lien('consulter', '/nc'), type: 'dette', dette: l.dette, lignes: [] },
          liste('changements', 7, null, changements),
        ],
      }
  }
}
