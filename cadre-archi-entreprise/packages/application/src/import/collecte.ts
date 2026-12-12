import {
  AXES_VALEUR, compacterWsjf, CRITERES_SAISIS, fusionnerWsjf, MontantEuros, NombreUtilisateurs, NoteTaille, noteProposee, err, ok, Portefeuille, retenueImportee,
  RunInitiative, SousEnveloppe,
  type Application, type CritereSaisi, type ErreurLigne, type Initiative, type Result, type SaisieWsjf,
} from '@cadre/domaine'
import { lireSaisieValeur } from '../commandes/valeur.ts'
import { appliquerCriteres } from '../commandes/renseigner-criteres.ts'
import { entreesProposition } from '../requetes/notation.ts'
import { validation, type ErreurCommande } from '../commandes/commun.ts'
import type { TypeFeuille } from './gabarits.ts'

/**
 * Colonnes de la collecte en masse (UX-E11-F02, RG-COL-10, 13) : les cellules lues à plat sont converties ici en champs du modèle qui
 * existent déjà (aucun champ ajouté). Les contrôles sont ceux du domaine : `lireSaisieValeur` (notes de valeur, natures), `NoteTaille`,
 * `MontantEuros`, `NombreUtilisateurs` ; aucune règle n'est réimplémentée.
 */

/** Critères de notation et nombre d'utilisateurs d'une application : posés à l'intégration (trace : auteur, date, provenance `importe`). */
export type NotationLue = { readonly criteres: Partial<Record<CritereSaisi, string>>; readonly utilisateurs?: number }

/** `saisieWsjf` : les seules notes fournies (une mise à jour ne touche pas les autres) ; `champs.wsjf` les porte pour une création. */
export type Compose = { readonly champs: Record<string, unknown>; readonly notation: NotationLue | null; readonly saisieWsjf: SaisieWsjf | null; readonly erreurs: readonly ErreurLigne[] }

const COLONNES_VALEUR = [...AXES_VALEUR, 'taille', 'natureValeur', 'valeurAttendue'] as const

const sans = (champs: Record<string, unknown>, cles: readonly string[]): Record<string, unknown> =>
  Object.fromEntries(Object.entries(champs).filter(([k]) => !cles.includes(k)))

/** Coût (sous-enveloppe capex interne, libellé nul — Q4 de l'EPIC) et run annuel (nature « autre », à la livraison) ; renvoie les erreurs de colonne. */
const poserCouts = (lus: Record<string, unknown>, champs: Record<string, unknown>): ErreurLigne[] => {
  const erreurs: ErreurLigne[] = []
  if (lus['coutBuild'] !== undefined) {
    const montant = MontantEuros.safeParse(lus['coutBuild'])
    if (montant.success) champs['sousEnveloppes'] = [SousEnveloppe.parse({ montant: montant.data })]
    else erreurs.push({ colonne: 'coutBuild', code: 'valeur_invalide' })
  }
  if (lus['runAnnuel'] !== undefined) {
    const run = RunInitiative.safeParse({ annuel: lus['runAnnuel'] })
    if (run.success) champs['run'] = run.data
    else erreurs.push({ colonne: 'runAnnuel', code: 'valeur_invalide' })
  }
  return erreurs
}

const noteDe = (lus: Record<string, unknown>, cle: string): number | undefined => (typeof lus[cle] === 'string' ? Number(lus[cle]) : undefined)

/** Bloc `valeur` de l'initiative (nature, valeur attendue) ; `undefined` s'il n'y a rien à poser. */
const blocValeur = (nature: readonly string[] | undefined, valeurAttendue: string | null | undefined): Record<string, unknown> | undefined => {
  if (nature === undefined && (valeurAttendue === undefined || valeurAttendue === null)) return undefined
  return { ...(nature === undefined ? {} : { nature: [...nature] }), ...(valeurAttendue === undefined ? {} : { valeurAttendue }) }
}

/** Valeur : mêmes contrôles que l'onglet Valeur (`noterValeur`), la taille par l'échelle du WSJF. */
const composerValeur = (lus: Record<string, unknown>, champs: Record<string, unknown>, erreurs: ErreurLigne[]): Compose => {
  const note = (cle: string): number | undefined => noteDe(lus, cle)
  const saisie = lireSaisieValeur({
    valeurMetier: note('valeurMetier'), urgence: note('urgence'), reductionRisque: note('reductionRisque'), effetLevier: note('effetLevier'),
    nature: Array.isArray(lus['natureValeur']) ? (lus['natureValeur'] as string[]) : undefined,
    valeurAttendue: typeof lus['valeurAttendue'] === 'string' ? lus['valeurAttendue'] : undefined,
  })
  if (!saisie.ok) {
    const chemin = saisie.erreur.code === 'validation' ? saisie.erreur.chemin : ''
    erreurs.push({ colonne: chemin === 'nature' ? 'natureValeur' : chemin, code: 'valeur_invalide' })
    return { champs, notation: null, saisieWsjf: null, erreurs }
  }
  const taille = note('taille') === undefined ? undefined : NoteTaille.safeParse(note('taille'))
  if (taille?.success === false) erreurs.push({ colonne: 'taille', code: 'valeur_invalide' })
  const saisieWsjf: SaisieWsjf = { ...saisie.valeur.notes, ...(taille?.success === true ? { taille: taille.data } : {}) }
  const wsjf = compacterWsjf(fusionnerWsjf(null, saisieWsjf))
  if (wsjf !== null) champs['wsjf'] = wsjf
  const valeur = blocValeur(saisie.valeur.nature, saisie.valeur.valeurAttendue)
  if (valeur !== undefined) champs['valeur'] = valeur
  return { champs, notation: null, saisieWsjf: wsjf === null ? null : saisieWsjf, erreurs }
}

const composerInitiative = (lus: Record<string, unknown>): Compose => {
  const erreurs: ErreurLigne[] = []
  const champs = sans(lus, ['coutBuild', 'runAnnuel', ...COLONNES_VALEUR])
  erreurs.push(...poserCouts(lus, champs))
  return composerValeur(lus, champs, erreurs)
}

const composerApplication = (lus: Record<string, unknown>): Compose => {
  const erreurs: ErreurLigne[] = []
  const champs = sans(lus, ['utilisateurs', ...CRITERES_SAISIS])
  const criteres = Object.fromEntries(CRITERES_SAISIS.flatMap((c) => (typeof lus[c] === 'string' ? [[c, lus[c]]] : []))) as NotationLue['criteres']
  let utilisateurs: number | undefined
  if (lus['utilisateurs'] !== undefined) {
    const n = NombreUtilisateurs.shape.valeur.safeParse(lus['utilisateurs'])
    if (n.success) utilisateurs = n.data
    else erreurs.push({ colonne: 'utilisateurs', code: 'valeur_invalide' })
  }
  const vide = Object.keys(criteres).length === 0 && utilisateurs === undefined
  return { champs, notation: vide ? null : { criteres, ...(utilisateurs === undefined ? {} : { utilisateurs }) }, saisieWsjf: null, erreurs }
}

/** Portefeuille : contrôlé par le schéma du paramétrage (RG-COL-01) ; une erreur par colonne fautive. */
const composerPortefeuille = (lus: Record<string, unknown>): Compose => {
  const lu = Portefeuille.safeParse({ ...lus })
  const erreurs: ErreurLigne[] = lu.success ? [] : [...new Set(lu.error.issues.map((p) => String(p.path[0] ?? '')))].map((colonne) => ({ colonne, code: 'valeur_invalide' as const }))
  return { champs: lus, notation: null, saisieWsjf: null, erreurs }
}

/** Champs du modèle à partir des cellules lues ; erreurs des colonnes de la collecte. Les autres types passent tels quels. */
export const composer = (type: TypeFeuille, lus: Record<string, unknown>): Compose => {
  if (type === 'initiative') return composerInitiative(lus)
  if (type === 'application') return composerApplication(lus)
  if (type === 'portefeuille') return composerPortefeuille(lus)
  return { champs: lus, notation: null, saisieWsjf: null, erreurs: [] }
}

/**
 * Notation d'une application importée (RG-COL-13, 14) : critères et utilisateurs par `appliquerCriteres`, provenance `importe` sur les
 * seules valeurs changées ; une note de santé ou d'adéquation posée ou changée est retenue comme dans le classeur du parc (`retenueImportee` :
 * manuelle sans critère, forcée si elle diffère de la proposée) et date la revue de la notation. `avant` : l'application existante d'une mise
 * à jour (nulle pour une création). Rien de changé : l'application est rendue telle quelle.
 */
export const notationImportee = (app: Application, avant: Application | null, notation: NotationLue | null, par: string, le: string): Result<Application, ErreurCommande> => {
  let a = app
  if (notation !== null) {
    const saisis = appliquerCriteres(app, { criteres: notation.criteres, ...(notation.utilisateurs === undefined ? {} : { nombreUtilisateurs: notation.utilisateurs }) }, par, le)
    if (!saisis.ok) return saisis
    const importe = <T extends { provenance: string } | null>(v: T, change: boolean): T => (v === null || !change ? v : { ...v, provenance: 'importe' })
    a = {
      ...saisis.valeur,
      criteres: Object.fromEntries(Object.entries(saisis.valeur.criteres).map(([k, v]) => [k, importe(v, k in notation.criteres && app.criteres[k as CritereSaisi]?.valeur !== v?.valeur)])) as Application['criteres'],
      nombreUtilisateurs: importe(saisis.valeur.nombreUtilisateurs, app.nombreUtilisateurs?.valeur !== saisis.valeur.nombreUtilisateurs?.valeur),
    }
  }
  const entrees = entreesProposition(a, [], le, null)
  for (const [axe, cleNote, cleRetenue] of [['sante', 'santeTechnique', 'retenueSante'], ['adequation', 'adequationFonctionnelle', 'retenueAdequation']] as const) {
    const note = a[cleNote]
    if (note === null || (avant === null ? a[cleRetenue] !== null : avant[cleNote] === note)) continue
    a = { ...a, [cleRetenue]: retenueImportee(note, noteProposee(axe, entrees).note, par, le), revueNotationLe: le }
  }
  return ok(a)
}

/**
 * Mise à jour d'une initiative par le classeur (décision du porteur du 7 décembre 2026) : seules les colonnes remplies comptent. Les notes
 * fournies remplacent les leurs (`fusionnerWsjf`), natures et valeur attendue s'ajoutent à `valeur` sans toucher au reste ; le coût de
 * construction remplace le montant de la seule sous-enveloppe (refusé si l'enveloppe est découpée et le total diffère : le découpage se fait
 * dans la fiche) ; le run garde son début et sa nature. La priorité n'est jamais touchée (aucune colonne ne la porte).
 */
export const fusionnerInitiative = (existante: Initiative, compose: Compose): Result<Initiative, ErreurCommande> => {
  // `wsjf` : les seules notes fournies passent par `saisieWsjf` (une note absente du fichier reste en place).
  const { sousEnveloppes, run, valeur, ...reste } = compose.champs
  const autres = Object.fromEntries(Object.entries(reste).filter(([k]) => k !== 'wsjf'))
  let i: Initiative = { ...existante, ...(autres as Partial<Initiative>) }
  if (compose.saisieWsjf !== null) i = { ...i, wsjf: compacterWsjf(fusionnerWsjf(existante.wsjf, compose.saisieWsjf)) }
  if (valeur !== undefined) i = { ...i, valeur: { ...existante.valeur, ...(valeur as Partial<Initiative['valeur']>) } }
  if (Array.isArray(sousEnveloppes)) {
    const montant = (sousEnveloppes as Initiative['sousEnveloppes'])[0]?.montant ?? 0
    const total = existante.sousEnveloppes.reduce((n, e) => n + e.montant, 0)
    const [seule, ...reste] = existante.sousEnveloppes
    if (total !== montant) {
      if (reste.length > 0) return err(validation('coutBuild', 'cout_decoupe'))
      i = { ...i, sousEnveloppes: seule === undefined ? (sousEnveloppes as Initiative['sousEnveloppes']) : [{ ...seule, montant }] }
    }
  }
  if (run !== undefined && run !== null) {
    const annuel = (run as NonNullable<Initiative['run']>).annuel
    i = { ...i, run: existante.run === null ? (run as Initiative['run']) : { ...existante.run, annuel } }
  }
  return ok(i)
}
