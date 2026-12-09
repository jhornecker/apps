import { err, objetVisible, ok, TYPES_OBJET, type DateIso, type NiveauCapacite, type Result, type TypeObjet } from '@cadre/domaine'
import { estDecidable, validation, type ErreurCommande } from '../commandes/commun.ts'
import type { ResumeObjet } from '../ports/index-objets.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'
import { extensionsActives } from '../extensions.ts'

export const REFERENCES_MAX = 20
export const REFERENCES_DEFAUT = 10

/** Suggestion d'un champ de recherche d'objet lié. `date` et `instance` : revues seulement (elles se retrouvent par leur date). */
export type ResumeReference = ResumeObjet & { readonly date?: DateIso | undefined; readonly instance?: string | undefined }

const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'] as const

/** Minuscules, sans accents ni ponctuation de bord : « Décembre » et « decembre » se valent. */
const normaliser = (s: string): string =>
  s.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase().replaceAll(/\s+/g, ' ').trim()

/** Textes sous lesquels une revue se retrouve : `2026-12-03`, `3 decembre 2026`, `decembre 2026`. */
const formesDeDate = (date: DateIso): string[] => {
  const [a = '', m = '', j = ''] = date.split('-')
  const mois = MOIS[Number(m) - 1] ?? ''
  return [date, `${String(Number(j))} ${mois} ${a}`, `${mois} ${a}`, `${j} ${mois}`]
}

type Candidat = { readonly resume: ResumeReference; readonly cle: string; readonly titre: string; readonly id: string; readonly autres: readonly string[] }

/**
 * Rang d'un candidat pour la saisie (plus petit = mieux), ou `undefined` s'il ne correspond pas :
 * 0 ID exact · 1 ID qui commence par la saisie · 2 libellé qui commence par la saisie · 3 date de revue · 4 contient.
 */
const rang = (c: Candidat, q: string): number | undefined => {
  if (c.cle === q) return 0
  if (c.cle.startsWith(q)) return 1
  if (c.titre.startsWith(q)) return 2
  if (c.autres.some((a) => a.startsWith(q))) return 3
  if (c.cle.includes(q) || c.titre.includes(q) || c.autres.some((a) => a.includes(q))) return 4
  return undefined
}

/**
 * Suggestions pour un champ de recherche d'objet lié : types obligatoires, classement par pertinence d'ID et de libellé
 * (une revue se retrouve aussi par sa date), plafonné. Saisie vide : les premiers objets du type (revues : prochaines dates).
 * Lecture seule sur l'index ; ouverte à tout rôle reconnu.
 */
export const chercherReferences =
  (deps: DepsRequete) =>
  async (entree: {
    texte: string
    types: readonly TypeObjet[]
    statuts?: readonly string[]
    limite?: number
    /** Capacités seulement : ne propose que ces niveaux (le parent attendu d'une nouvelle capacité). Sans effet sur les autres types. */
    niveaux?: readonly NiveauCapacite[]
    /** `ordre_du_jour` : ne propose que ce qu'on peut mettre à l'ordre du jour d'une revue (ADR décidables, initiatives non closes). */
    pour?: 'ordre_du_jour' | undefined
  }): Promise<Result<readonly ResumeReference[], ErreurCommande>> => {
    const acces = autoriser(deps, 'chercherReferences')
    if (!acces.ok) return acces
    const texte = entree.texte.trim()
    if (texte.length > 100) return err(validation('texte', 'longueur_invalide'))
    if (entree.types.length === 0 || entree.types.length > TYPES_OBJET.length || new Set(entree.types).size !== entree.types.length) {
      return err(validation('types', 'types_invalides'))
    }
    if (entree.pour === 'ordre_du_jour' && entree.types.some((t) => t !== 'decision' && t !== 'initiative')) return err(validation('types', 'types_invalides'))
    const limite = Math.min(Math.max(entree.limite ?? REFERENCES_DEFAUT, 1), REFERENCES_MAX)
    const statuts = entree.statuts === undefined || entree.statuts.length === 0 ? undefined : new Set(entree.statuts)
    const q = normaliser(texte)
    const aujourdhui = deps.horloge.aujourdhui()

    const candidats: Candidat[] = []
    for (const type of entree.types) {
      for (const r of await deps.index.lister(type)) {
        if (statuts !== undefined && !statuts.has(r.statut)) continue
        if (type === 'exercice' || ((type === 'decision' || type === 'instance') && !extensionsActives(deps).includes('architecture'))) {
          const o = await deps.index.lire(r.id)
          if (o !== null && !objetVisible(o as { type: string; typeDecision?: string; typeInstance?: string }, extensionsActives(deps))) continue
        }
        if (type === 'capacite' && entree.niveaux !== undefined) {
          const capacite = await deps.index.lire(r.id)
          if (capacite?.type !== 'capacite' || !entree.niveaux.includes(capacite.niveau)) continue
        }
        if (entree.pour === 'ordre_du_jour') {
          if (type === 'initiative' && (r.statut === 'cloturee' || r.statut === 'abandonnee')) continue
          if (type === 'decision') {
            const adr = await deps.index.lire(r.id)
            if (adr?.type !== 'decision' || !estDecidable(adr)) continue
          }
        }
        let resume: ResumeReference = r
        let autres: string[] = []
        if (type === 'instance') {
          const revue = await deps.index.lire(r.id)
          if (revue?.type === 'instance') {
            resume = { ...r, date: revue.date, instance: revue.organe ?? revue.typeInstance }
            autres = [...formesDeDate(revue.date), normaliser((revue.organe ?? revue.typeInstance).replaceAll('_', ' '))]
          }
        }
        candidats.push({ resume, cle: normaliser(r.id), titre: normaliser(r.titre), id: r.id, autres })
      }
    }

    const classes =
      q === ''
        ? candidats.map((c) => ({ c, r: 0 }))
        : candidats.flatMap((c) => {
            const r = rang(c, q)
            return r === undefined ? [] : [{ c, r }]
          })
    classes.sort((a, b) => {
      if (a.r !== b.r) return a.r - b.r
      // Revues : les prochaines d'abord (à partir d'aujourd'hui), puis les passées de la plus récente à la plus ancienne ; sinon ordre des ID.
      const da = a.c.resume.date
      const db = b.c.resume.date
      if (da !== undefined && db !== undefined && da !== db) {
        const [aVenir, bVenir] = [da >= aujourdhui, db >= aujourdhui]
        if (aVenir !== bVenir) return aVenir ? -1 : 1
        if (aVenir) {
          if (da < db) return -1
          return 1
        }
        if (da < db) return 1
        return -1
      }
      return a.c.id.localeCompare(b.c.id)
    })
    return ok(classes.slice(0, limite).map((x) => x.c.resume))
  }
