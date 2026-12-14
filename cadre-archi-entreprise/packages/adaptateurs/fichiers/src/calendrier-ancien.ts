import { indexDe, trimestreDe } from '@cadre/domaine'

// Conversion d'une initiative d'avant UX-E20 (LLD fiche-initiative-serveur § 3) : `echeance` retirée (la fin est calculée), coût de `valeur.cout` repris dans le
// budget (sous-enveloppe par défaut, run), champs calculés (`taille`, `chargeJh`, `accompagnementPct`) retirés. Fonction pure sur l'en-tête en camelCase :
// partagée par la lecture tolérante (`format.ts`, un fichier d'avant se lit correctement) et par l'étape de migration (qui écrit et journalise).

export type NoteConversion = { readonly action: 'modifie' | 'ignore' | 'a_saisir'; readonly detail: string }
export type ConversionCalendrier = { readonly entete: Record<string, unknown>; readonly notes: readonly NoteConversion[]; readonly aConvertir: boolean }

const TRIMESTRE = /^\d{4}-T[1-4]$/
const ANNEE = /^\d{4}$/
const DATE = /^(\d{4})-(\d{2})-(\d{2})$/
const CHAMPS_CALCULES = ['taille', 'chargeJh', 'accompagnementPct'] as const
const DUREE_MAX = 40

const objet = (v: unknown): Record<string, unknown> | null => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null)
const nombre = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const trimestre = (v: unknown): string | null => (typeof v === 'string' && TRIMESTRE.test(v) ? v : null)

/** Trimestre d'une échéance `2027-T3` ou `2027-09-30` ; une année seule n'en désigne aucun. */
const trimestreDeEcheance = (echeance: unknown): string | null => {
  if (typeof echeance !== 'string') return null
  if (TRIMESTRE.test(echeance)) return echeance
  const d = DATE.exec(echeance)
  return d === null ? null : `${d[1] ?? ''}-T${String(Math.ceil(Number(d[2]) / 3))}`
}

type Calendrier = { readonly retouches: Record<string, unknown>; readonly notes: readonly NoteConversion[] }

/** Début, durée et échéance → nouvelles valeurs de `dateSouhaitee` et `dureeTrimestres`, et ce que le journal doit dire. */
const convertirEcheance = (e: Record<string, unknown>): Calendrier => {
  const echeance = e['echeance']
  const debut = trimestre(e['demarrage']) ?? trimestre(e['dateSouhaitee'])
  const duree = nombre(e['dureeTrimestres'])
  const fin = trimestreDeEcheance(echeance)
  if (echeance === null || echeance === undefined) return { retouches: {}, notes: [] }
  if (debut !== null && duree !== null) {
    const calculee = trimestreDe(indexDe(debut) + duree - 1)
    const identique = fin === null ? typeof echeance === 'string' && ANNEE.test(echeance) && calculee.startsWith(echeance) : fin === calculee
    return { retouches: {}, notes: identique ? [{ action: 'modifie', detail: 'echeance_retiree' }] : [{ action: 'ignore', detail: 'echeance_redondante' }] }
  }
  if (debut !== null && fin !== null) {
    const trimestres = indexDe(fin) - indexDe(debut) + 1
    if (trimestres >= 1 && trimestres <= DUREE_MAX) return { retouches: { dureeTrimestres: trimestres }, notes: [{ action: 'modifie', detail: `echeance_vers_duree:${String(trimestres)}` }] }
    return { retouches: {}, notes: [{ action: 'a_saisir', detail: 'calendrier' }] }
  }
  if (debut === null && trimestre(echeance) !== null && duree === null) {
    return { retouches: { dateSouhaitee: echeance, dureeTrimestres: 1 }, notes: [{ action: 'a_saisir', detail: 'calendrier' }] }
  }
  if (debut === null && fin !== null && duree !== null) {
    const debutCalcule = trimestreDe(indexDe(fin) - duree + 1)
    return { retouches: { dateSouhaitee: debutCalcule }, notes: [{ action: 'modifie', detail: 'echeance_vers_debut' }] }
  }
  return { retouches: {}, notes: [{ action: 'a_saisir', detail: 'calendrier' }] }
}

type Cout = { readonly build: number; readonly runAnnuel: number; readonly devise: string }
const coutDe = (valeur: Record<string, unknown> | null): Cout | null => {
  const c = objet(valeur?.['cout'])
  const build = nombre(c?.['build'])
  const run = nombre(c?.['runAnnuel'])
  return c === null || build === null || run === null ? null : { build, runAnnuel: run, devise: typeof c['devise'] === 'string' ? c['devise'] : 'EUR' }
}

/** Coût de `valeur.cout` → sous-enveloppe par défaut et run du budget ; le budget fait foi s'il existe déjà. */
const convertirCout = (e: Record<string, unknown>): Calendrier => {
  const valeur = objet(e['valeur'])
  const cout = coutDe(valeur)
  if (valeur === null || cout === null) return { retouches: {}, notes: [] }
  const notes: NoteConversion[] = []
  const retouches: Record<string, unknown> = {}
  const sousEnveloppes = Array.isArray(e['sousEnveloppes']) ? (e['sousEnveloppes'] as unknown[]) : []
  const somme = sousEnveloppes.reduce<number>((t, s) => t + (nombre(objet(s)?.['montant']) ?? 0), 0)
  let different = false
  if (sousEnveloppes.length === 0) {
    if (cout.build > 0) {
      retouches['sousEnveloppes'] = [{ libelle: null, montant: cout.build, nature: 'capex', source: 'interne' }]
      notes.push({ action: 'modifie', detail: 'cout_vers_sous_enveloppe' })
    }
  } else if (somme !== cout.build) different = true
  const run = objet(e['run'])
  if (run === null) {
    if (cout.runAnnuel > 0) {
      retouches['run'] = { annuel: cout.runAnnuel, debut: 'livraison', nature: 'autre' }
      notes.push({ action: 'modifie', detail: 'cout_vers_run' })
    }
  } else if (nombre(run['annuel']) !== cout.runAnnuel) different = true
  if (different) notes.push({ action: 'ignore', detail: 'cout_valeur_different' })
  if (cout.devise !== 'EUR') notes.push({ action: 'a_saisir', detail: 'devise' })
  if (notes.length === 0) notes.push({ action: 'modifie', detail: 'cout_retire' })
  return { retouches, notes }
}

const sans = (o: Record<string, unknown>, retirer: readonly string[]): Record<string, unknown> => Object.fromEntries(Object.entries(o).filter(([k]) => !retirer.includes(k)))

/**
 * Convertit un en-tête d'initiative au modèle courant. `aConvertir` : le fichier porte encore une clé retirée (`echeance`, un champ calculé) ou un coût
 * de valeur non nul (`avecCout`, vrai pour la migration seulement : le schéma accepte encore `valeur.cout`, la lecture le laisse) ; les autres en-têtes (et les autres types) sont rendus tels quels. Le coût de valeur nul n'est pas une raison de réécrire.
 */
export const convertirCalendrierAncien = (entete: Record<string, unknown>, avecCout = true): ConversionCalendrier => {
  if (entete['type'] !== 'initiative') return { entete, notes: [], aConvertir: false }
  const retirees = [...(('echeance' in entete) ? ['echeance'] : []), ...CHAMPS_CALCULES.filter((c) => c in entete)]
  const cout = avecCout ? coutDe(objet(entete['valeur'])) : null
  if (retirees.length === 0 && cout === null) return { entete, notes: [], aConvertir: false }
  const calendrier = convertirEcheance(entete)
  const budget = avecCout ? convertirCout(entete) : { retouches: {}, notes: [] }
  const calcules: NoteConversion[] = retirees.some((c) => (CHAMPS_CALCULES as readonly string[]).includes(c))
    ? [{ action: 'ignore', detail: `champ_calcule:${retirees.filter((c) => c !== 'echeance').join(',')}` }]
    : []
  const notes = [...calendrier.notes, ...budget.notes, ...calcules]
  const valeur = objet(entete['valeur'])
  const converti = {
    ...sans(entete, retirees),
    ...calendrier.retouches,
    ...budget.retouches,
    ...(valeur === null || !avecCout ? {} : { valeur: sans(valeur, ['cout']) }),
  }
  return { entete: converti, notes: notes.length === 0 ? [{ action: 'modifie', detail: 'echeance_retiree' }] : notes, aConvertir: true }
}
