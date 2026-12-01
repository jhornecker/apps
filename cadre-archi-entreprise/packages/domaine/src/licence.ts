import { z } from 'zod'
import { err, ok, type Result } from './result.ts'
import { DateIso } from './temps.ts'

/**
 * Comptage des contributeurs actifs pour la licence (L6-E01-F01, RG-TRV-01).
 * Tout est pur et déterministe (RG-LIC-10) : aucune horloge, aucune entrée-sortie, aucune IA.
 * La sortie ne porte que des **agrégats** : jamais l'identifiant d'une personne (RG-LIC-08, minimisation).
 * Voir `docs/adr/ADR-PROJET-licence.md`.
 */

/** RG-TRV-01 : fenêtre glissante, en jours, jour courant compris. */
export const FENETRE_CONTRIBUTEUR_JOURS = 90
/** RG-LIC-05 : mois affichés par l'historique, mois courant compris. */
export const MOIS_HISTORIQUE = 12
/** Paliers par défaut (plafonds inclusifs) : la spec ne donne pas les bornes, elles se changent sans code (`CADRE_LICENCE_PALIERS`). */
export const PALIERS_LICENCE_PAR_DEFAUT: readonly number[] = [25, 50, 100, 250, 500]
/** Part du plafond d'un palier à partir de laquelle une alerte « palier proche » est levée. */
export const SEUIL_PALIER_PROCHE = 0.9
/** Auteurs techniques : une écriture de l'outil n'est pas celle d'un contributeur (RG-LIC-04). */
export const AUTEURS_TECHNIQUES: readonly string[] = ['migration']

// ---------------------------------------------------------------------------------------------------------------------
// Dates (jours ISO, calendrier UTC)
// ---------------------------------------------------------------------------------------------------------------------

const enMs = (jour: string): number => Date.UTC(Number(jour.slice(0, 4)), Number(jour.slice(5, 7)) - 1, Number(jour.slice(8, 10)))
const depuisMs = (ms: number): DateIso => new Date(ms).toISOString().slice(0, 10)
const JOUR_MS = 86_400_000

export const ajouterJours = (jour: DateIso, n: number): DateIso => depuisMs(enMs(jour) + n * JOUR_MS)

/** Premier jour de la fenêtre de 90 jours qui se termine au `jour` (inclus) : `jour - 89`. */
export const debutFenetre = (jour: DateIso): DateIso => ajouterJours(jour, -(FENETRE_CONTRIBUTEUR_JOURS - 1))

const dernierJourDuMois = (annee: number, mois: number): DateIso => depuisMs(Date.UTC(annee, mois, 0))

/** Mois de référence de l'historique, du plus ancien au plus récent : le mois clos se lit à son dernier jour, le mois courant au `jour`. */
export const moisDeReference = (jour: DateIso, nombre: number = MOIS_HISTORIQUE): readonly { readonly mois: string; readonly jour: DateIso; readonly encours: boolean }[] => {
  const annee = Number(jour.slice(0, 4))
  const mois = Number(jour.slice(5, 7))
  const liste: { mois: string; jour: DateIso; encours: boolean }[] = []
  for (let k = nombre - 1; k >= 0; k -= 1) {
    const indice = annee * 12 + (mois - 1) - k
    const a = Math.floor(indice / 12)
    const m = (indice % 12) + 1
    const encours = k === 0
    liste.push({ mois: `${String(a).padStart(4, '0')}-${String(m).padStart(2, '0')}`, jour: encours ? jour : dernierJourDuMois(a, m), encours })
  }
  return liste
}

/** Jour le plus ancien qu'il faut relire pour calculer l'historique entier : début de la fenêtre du plus ancien mois. */
export const horizonLecture = (jour: DateIso, nombre: number = MOIS_HISTORIQUE): DateIso => {
  const premier = moisDeReference(jour, nombre)[0]
  return debutFenetre(premier === undefined ? jour : premier.jour)
}

// ---------------------------------------------------------------------------------------------------------------------
// Écritures qualifiantes (RG-LIC-01)
// ---------------------------------------------------------------------------------------------------------------------

/** Champs qui ne comptent pas : les commentaires (RG-TRV-01) et la trace de modification qu'ils laissent. */
const CHAMPS_IGNORES: ReadonlySet<string> = new Set(['commentaires', 'modifieLe', 'modifiePar'])

const canonique = (valeur: unknown): string => {
  if (Array.isArray(valeur)) return `[${valeur.map(canonique).join(',')}]`
  if (valeur !== null && typeof valeur === 'object') {
    const o = valeur as Record<string, unknown>
    const paires = Object.keys(o).sort((x, y) => Number(x > y) - Number(x < y)).filter((k) => o[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonique(o[k])}`)
    return `{${paires.join(',')}}`
  }
  return JSON.stringify(valeur) ?? 'null'
}

/**
 * Une écriture compte-t-elle comme une modification d'objet ? Oui dès qu'un champ autre que les commentaires (et la trace de modification)
 * diffère entre l'état d'avant et l'état d'après : lire ne change rien, commenter ne compte pas.
 */
export const ecritureQualifiante = (avant: Readonly<Record<string, unknown>>, apres: Readonly<Record<string, unknown>>): boolean => {
  const cles = new Set([...Object.keys(avant), ...Object.keys(apres)])
  for (const cle of cles) {
    if (CHAMPS_IGNORES.has(cle)) continue
    if (canonique(avant[cle]) !== canonique(apres[cle])) return true
  }
  return false
}

/** Un auteur compte s'il est identifié : ni vide, ni technique (migration), et l'écriture n'est pas une modification faite hors de l'application. */
export const auteurEligible = (auteur: string, horsApplication: boolean = false): boolean => !horsApplication && auteur.trim() !== '' && !AUTEURS_TECHNIQUES.includes(auteur.trim())

/**
 * Clé de comptage d'un auteur : l'adaptateur de fichiers range l'historique sous un nom assaini (`a.durand@x.fr` devient `a.durand_x.fr`),
 * alors que la création garde l'identifiant tel quel ; sans cette normalisation, la même personne serait comptée deux fois.
 */
export const cleAuteur = (auteur: string): string => auteur.trim().replaceAll(/[^A-Za-z0-9._-]/g, '_')

/** Une écriture qualifiante : qui (usage interne au calcul, jamais exposé) et quel jour. */
export type EcritureContribution = { readonly auteur: string; readonly jour: DateIso }

// ---------------------------------------------------------------------------------------------------------------------
// Comptage (RG-TRV-01, RG-LIC-02, RG-LIC-03)
// ---------------------------------------------------------------------------------------------------------------------

/** Contributeurs actifs au `jour` : auteurs distincts d'au moins une écriture qualifiante dans les 90 jours qui se terminent ce jour-là. */
export const compterContributeursActifs = (ecritures: readonly EcritureContribution[], jour: DateIso): number => {
  const debut = debutFenetre(jour)
  const auteurs = new Set<string>()
  for (const e of ecritures) if (e.jour >= debut && e.jour <= jour) auteurs.add(cleAuteur(e.auteur))
  return auteurs.size
}

// ---------------------------------------------------------------------------------------------------------------------
// Paliers (RG-LIC-06)
// ---------------------------------------------------------------------------------------------------------------------

export const PLAFOND_PALIER_MAX = 100_000
export const PALIERS_MAX = 10

/** Lit une liste de plafonds `25,50,100` : entiers strictement croissants, de 1 à 100 000, 10 au plus. */
export const lirePaliers = (texte: string): Result<readonly number[], { readonly code: 'paliers_invalides' }> => {
  const morceaux = texte.split(',').map((m) => m.trim())
  const valeurs = morceaux.map((m) => (/^\d{1,6}$/.test(m) ? Number(m) : Number.NaN))
  const valide = valeurs.length >= 1 && valeurs.length <= PALIERS_MAX
    && valeurs.every((v, i) => Number.isInteger(v) && v >= 1 && v <= PLAFOND_PALIER_MAX && (i === 0 || v > (valeurs[i - 1] ?? 0)))
  return valide ? ok(valeurs) : err({ code: 'paliers_invalides' })
}

export const Palier = z.strictObject({
  /** Rang du palier, à partir de 1 ; `paliers.length + 1` pour « au-delà du dernier palier ». */
  rang: z.number().int().min(1),
  /** Borne basse incluse (0 pour le premier palier). */
  min: z.number().int().min(0),
  /** Plafond inclus, `null` au-delà du dernier palier. */
  plafond: z.number().int().min(1).nullable(),
  horsPaliers: z.boolean(),
})
export type Palier = z.infer<typeof Palier>

/** Palier d'un nombre de contributeurs : le premier dont le plafond le contient ; au-delà du dernier plafond, « hors paliers ». */
export const palierDe = (nombre: number, paliers: readonly number[]): Palier => {
  const i = paliers.findIndex((p) => nombre <= p)
  if (i === -1) return { rang: paliers.length + 1, min: (paliers.at(-1) ?? 0) + 1, plafond: null, horsPaliers: true }
  return { rang: i + 1, min: i === 0 ? 0 : (paliers[i - 1] ?? 0) + 1, plafond: paliers[i] ?? null, horsPaliers: false }
}

// ---------------------------------------------------------------------------------------------------------------------
// Alertes (RG-LIC-07) : rien ne bloque
// ---------------------------------------------------------------------------------------------------------------------

export const CODES_ALERTE_LICENCE = ['palier_proche', 'hors_paliers', 'donnees_partielles'] as const
export const GRAVITES_ALERTE_LICENCE = ['information', 'avertissement'] as const

export const AlerteLicence = z.strictObject({
  code: z.enum(CODES_ALERTE_LICENCE),
  gravite: z.enum(GRAVITES_ALERTE_LICENCE),
  valeur: z.number().optional(),
  seuil: z.number().optional(),
})
export type AlerteLicence = z.infer<typeof AlerteLicence>

export const evaluerAlertesLicence = (courant: number, palier: Palier, illisibles: number): readonly AlerteLicence[] => {
  const alertes: AlerteLicence[] = []
  if (palier.horsPaliers) alertes.push({ code: 'hors_paliers', gravite: 'avertissement', valeur: courant, seuil: palier.min - 1 })
  else if (palier.plafond !== null && courant >= Math.ceil(palier.plafond * SEUIL_PALIER_PROCHE)) alertes.push({ code: 'palier_proche', gravite: 'avertissement', valeur: courant, seuil: palier.plafond })
  if (illisibles > 0) alertes.push({ code: 'donnees_partielles', gravite: 'information', valeur: illisibles })
  return alertes
}

// ---------------------------------------------------------------------------------------------------------------------
// Vue (lecture, réservée à l'administrateur)
// ---------------------------------------------------------------------------------------------------------------------

export const PointHistorique = z.strictObject({
  /** `AAAA-MM`. */
  mois: z.string().regex(/^\d{4}-\d{2}$/),
  /** Jour auquel le nombre est lu : dernier jour du mois, ou jour courant pour le mois en cours. */
  jour: DateIso,
  nombre: z.number().int().min(0),
  palier: z.number().int().min(1),
  encours: z.boolean(),
})
export type PointHistorique = z.infer<typeof PointHistorique>

/** Aucun champ ne désigne une personne : seuls des nombres, des dates et des codes. */
export const VueLicence = z.strictObject({
  jour: DateIso,
  fenetreJours: z.literal(FENETRE_CONTRIBUTEUR_JOURS),
  /** Premier jour de la fenêtre courante. */
  depuis: DateIso,
  courant: z.number().int().min(0),
  palier: Palier,
  /** Plafonds de tous les paliers, croissants. */
  paliers: z.array(z.number().int().min(1)),
  historique: z.array(PointHistorique),
  alertes: z.array(AlerteLicence),
  /** Objets dont l'activité a été examinée (transparence du calcul). */
  objetsExamines: z.number().int().min(0),
  /** Objets dont l'historique n'a pas pu être relu entièrement. */
  objetsIllisibles: z.number().int().min(0),
})
export type VueLicence = z.infer<typeof VueLicence>

/** Assemble la vue à partir des écritures qualifiantes : seule fonction qui voit les auteurs, elle ne rend que des agrégats. */
export const composerVueLicence = (entree: {
  readonly ecritures: readonly EcritureContribution[]
  readonly jour: DateIso
  readonly paliers: readonly number[]
  readonly objetsExamines: number
  readonly objetsIllisibles: number
}): VueLicence => {
  const { ecritures, jour, paliers } = entree
  const courant = compterContributeursActifs(ecritures, jour)
  const palier = palierDe(courant, paliers)
  return {
    jour,
    fenetreJours: FENETRE_CONTRIBUTEUR_JOURS,
    depuis: debutFenetre(jour),
    courant,
    palier,
    paliers: [...paliers],
    historique: moisDeReference(jour).map((m) => {
      const nombre = compterContributeursActifs(ecritures, m.jour)
      return { mois: m.mois, jour: m.jour, nombre, palier: palierDe(nombre, paliers).rang, encours: m.encours }
    }),
    alertes: [...evaluerAlertesLicence(courant, palier, entree.objetsIllisibles)],
    objetsExamines: entree.objetsExamines,
    objetsIllisibles: entree.objetsIllisibles,
  }
}
