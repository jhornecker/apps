import { codesEnjeux, err, objetVisible, ok, TYPES_OBJET, type DateIso, type NiveauCapacite, type Result, type TypeObjet } from '@cadre/domaine'
import { estDecidable, validation, type ErreurCommande } from '../commandes/commun.ts'
import type { ResumeObjet } from '../ports/index-objets.ts'
import { autoriser } from '../securite/autoriser.ts'
import { tous, type DepsRequete } from './commun.ts'
import { extensionsActives } from '../extensions.ts'

export const REFERENCES_MAX = 20
export const REFERENCES_DEFAUT = 10

/** Suggestion d'un champ de recherche d'objet lié. `date` et `instance` : revues seulement (elles se retrouvent par leur date). */
export type ResumeReference = ResumeObjet & { readonly date?: DateIso | undefined; readonly instance?: string | undefined; readonly code?: string | undefined; /** Recherche par synonyme du client : `V360 → CRM` (F03). */ readonly via?: string | undefined; /** Capacité : ses ancêtres, du plus haut au plus proche (`Zone › Quartier`), pour la situer sans lire son code. */ readonly chemin?: string | undefined }

/** Codes calculés des enjeux (S1, O1.1…), par identifiant : une seule définition, celle du domaine (UX-E20-F08, RG-INI-063). */
export const codesEnjeuxIndex = async (deps: DepsRequete): Promise<ReadonlyMap<string, string>> => codesEnjeux(await tous(deps.index, 'enjeu'))

const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'] as const

/** Minuscules, sans accents ni ponctuation de bord : « Décembre » et « decembre » se valent. */
const normaliser = (s: string): string =>
  s.normalize('NFD').replaceAll(/\p{Diacritic}/gu, '').toLowerCase().replaceAll(/\s+/g, ' ').trim()

/** Textes sous lesquels une revue se retrouve : `2026-12-03`, `3 decembre 2026`, `decembre 2026`. */
export const formesDeDate = (date: DateIso): string[] => {
  const [a = '', m = '', j = ''] = date.split('-')
  const mois = MOIS[Number(m) - 1] ?? ''
  return [date, `${String(Number(j))} ${mois} ${a}`, `${mois} ${a}`, `${j} ${mois}`]
}

/** Texte de recherche normalisé (sans accents, en minuscules), partagé avec la recherche globale. */
export const normaliserRecherche = normaliser

/** Date en clair, à la française : `2027-01-14` → `14 janvier 2027` (accents rendus ; jamais d'ISO à l'écran). */
export const dateEnClair = (date: DateIso): string => {
  const [a = '', m = '', j = ''] = date.split('-')
  const mois = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'][Number(m) - 1] ?? ''
  return `${String(Number(j))}${Number(j) === 1 ? 'er' : ''} ${mois} ${a}`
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

/** Refus de la saisie (texte trop long, types vides, en double ou incompatibles avec l'ordre du jour) ; `null` si elle est valable. */
const erreurRecherche = (texte: string, types: readonly TypeObjet[], pour: 'ordre_du_jour' | undefined): ErreurCommande | null => {
  if (texte.length > 100) return validation('texte', 'longueur_invalide')
  if (types.length === 0 || types.length > TYPES_OBJET.length || new Set(types).size !== types.length) return validation('types', 'types_invalides')
  if (pour === 'ordre_du_jour' && types.some((t) => t !== 'decision' && t !== 'initiative')) return validation('types', 'types_invalides')
  return null
}

/** Vrai si l'objet ne doit pas être proposé : statut filtré, extension inactive, niveau de capacité refusé, ou inadapté à l'ordre du jour. */
const estEcarte = async (
  deps: DepsRequete, type: TypeObjet, r: ResumeObjet, statuts: ReadonlySet<string> | undefined,
  entree: { niveaux?: readonly NiveauCapacite[]; pour?: 'ordre_du_jour' | undefined },
): Promise<boolean> => {
  if (statuts !== undefined && !statuts.has(r.statut)) return true
  if (type === 'exercice' || ((type === 'decision' || type === 'instance') && !extensionsActives(deps).includes('architecture'))) {
    const o = await deps.index.lire(r.id)
    if (o !== null && !objetVisible(o as { type: string; typeDecision?: string; typeInstance?: string }, extensionsActives(deps))) return true
  }
  // UX-E42 (RG-DEP-06) : un enjeu déprécié ne reçoit plus de lien, il n'est donc plus proposé.
  if (type === 'enjeu') {
    const enjeu = await deps.index.lire(r.id)
    if (enjeu?.type === 'enjeu' && enjeu.depreciation !== null) return true
  }
  if (type === 'capacite' && entree.niveaux !== undefined) {
    const capacite = await deps.index.lire(r.id)
    if (capacite?.type !== 'capacite' || !entree.niveaux.includes(capacite.niveau)) return true
  }
  if (entree.pour !== 'ordre_du_jour') return false
  if (type === 'initiative') return r.statut === 'cloturee' || r.statut === 'abandonnee'
  if (type !== 'decision') return false
  const adr = await deps.index.lire(r.id)
  return adr?.type !== 'decision' || !estDecidable(adr)
}

/** Candidat à classer ; une revue porte sa date, son organe et les formes de date sous lesquelles on la retrouve. */
const candidatDe = async (deps: DepsRequete, type: TypeObjet, r: ResumeObjet, codes: ReadonlyMap<string, string>): Promise<Candidat> => {
  let resume: ResumeReference = r
  let autres: string[] = []
  // Enjeu : son code (O1.1) s'affiche avec son titre et se cherche comme un libellé.
  const code = type === 'enjeu' ? codes.get(r.id) : undefined
  if (code !== undefined) {
    resume = { ...r, code }
    autres = [normaliser(code)]
  }
  if (type === 'capacite') {
    const ancetres: string[] = []
    let courant = await deps.index.lire(r.id)
    // Au plus 5 niveaux ; un cycle de données ne boucle pas.
    for (let n = 0; n < 5 && courant?.type === 'capacite' && courant.parent !== null; n++) {
      courant = await deps.index.lire(courant.parent)
      if (courant?.type === 'capacite') ancetres.unshift(courant.titre)
    }
    if (ancetres.length > 0) resume = { ...r, chemin: ancetres.join(' › ') }
  }
  if (type === 'instance') {
    const revue = await deps.index.lire(r.id)
    if (revue?.type === 'instance') {
      resume = { ...r, date: revue.date, instance: revue.organe ?? revue.typeInstance }
      autres = [...formesDeDate(revue.date), normaliser((revue.organe ?? revue.typeInstance).replaceAll('_', ' '))]
    }
  }
  return { resume, cle: normaliser(r.id), titre: normaliser(r.titre), id: r.id, autres }
}

/** Ordre de deux revues datées : les prochaines d'abord (à partir d'aujourd'hui), puis les passées de la plus récente à la plus ancienne. */
const comparerDates = (da: DateIso, db: DateIso, aujourdhui: string): number => {
  const [aVenir, bVenir] = [da >= aujourdhui, db >= aujourdhui]
  if (aVenir !== bVenir) return aVenir ? -1 : 1
  if (aVenir) return da < db ? -1 : 1
  return da < db ? 1 : -1
}

const comparerClasses = (a: { c: Candidat; r: number }, b: { c: Candidat; r: number }, aujourdhui: string): number => {
  if (a.r !== b.r) return a.r - b.r
  const da = a.c.resume.date
  const db = b.c.resume.date
  // Revues : ordre des dates ; sinon ordre des ID.
  if (da !== undefined && db !== undefined && da !== db) return comparerDates(da, db, aujourdhui)
  return a.c.id.localeCompare(b.c.id)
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
    const invalide = erreurRecherche(texte, entree.types, entree.pour)
    if (invalide !== null) return err(invalide)
    const limite = Math.min(Math.max(entree.limite ?? REFERENCES_DEFAUT, 1), REFERENCES_MAX)
    const statuts = entree.statuts === undefined || entree.statuts.length === 0 ? undefined : new Set(entree.statuts)
    const q = normaliser(texte)
    const aujourdhui = deps.horloge.aujourdhui()

    const codes = entree.types.includes('enjeu') ? await codesEnjeuxIndex(deps) : new Map<string, string>()
    const candidats: Candidat[] = []
    for (const type of entree.types) {
      for (const r of await deps.index.lister(type)) {
        if (await estEcarte(deps, type, r, statuts, entree)) continue
        candidats.push(await candidatDe(deps, type, r, codes))
      }
    }

    const classes =
      q === ''
        ? candidats.map((c) => ({ c, r: 0 }))
        : candidats.flatMap((c) => {
            const r = rang(c, q)
            return r === undefined ? [] : [{ c, r }]
          })
    classes.sort((a, b) => comparerClasses(a, b, aujourdhui))
    return ok(classes.slice(0, limite).map((x) => x.c.resume))
  }
