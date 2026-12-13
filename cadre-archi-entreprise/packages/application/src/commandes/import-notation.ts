import {
  AppId, conformiteRenseignee, err, NombreUtilisateurs, noteArchitectureCascade, noteGlobaleEffective, noteProposee, ok, retenueImportee, textePourTableur,
  type Application, type AxeNotation, type Evaluation, type Objet, type Regle, type Result, type Technologie,
} from '@cadre/domaine'
import { z } from 'zod'
import { COLONNES_NOTATION, FEUILLE_NOTATION } from '../import/gabarit-notation.ts'
import type { Langue } from '../import/gabarits.ts'
import type { Cellule, FabriqueGabarits, LecteurClasseur } from '../ports/import.ts'
import { entreesProposition, evaluationRetenueDe, technologiesDe } from '../requetes/notation.ts'
import { autoriser } from '../securite/autoriser.ts'
import { appliquerCriteres } from './renseigner-criteres.ts'
import { charger, enEcriture, enregistrer, noteAction, validation, type DepsEcriture, type ErreurCommande } from './commun.ts'

// Export et import xlsx de la notation du parc (UX-E10-F14, LLD docs/lld/UX-E10-F14.md) : un fichier en base64 dans la réponse, rien
// n'est stocké ; l'aperçu n'est pas une autorité, le classeur est relu et revalidé à l'application.

export type DepsImportNotation = DepsEcriture & { lecteur?: LecteurClasseur | undefined; gabarits?: FabriqueGabarits | undefined; tailleMaxImport?: number | undefined; langue?: Langue | undefined }

export const TAILLE_MAX_NOTATION = 10 * 1024 * 1024
export const LIGNES_MAX_NOTATION = 2000
const MOTIF_MAX = 500

const CODES: Readonly<Record<string, readonly string[]>> = Object.fromEntries(FEUILLE_NOTATION.colonnes.flatMap((c) => ('valeurs' in c ? [[c.cle, c.valeurs]] : [])))
const CRITERES = ['dette', 'stabilite', 'completude', 'satisfaction', 'contournements'] as const
const NOTES = ['architecture', 'sante', 'adequation'] as const

/** Colonnes de texte libre (UX-E19) : l'avis général de chaque onglet. */
const AVIS = ['avis_fonctionnel', 'avis_technique'] as const
const AVIS_MAX = 2000

export type ChampNotationImporte = 'criticite' | 'utilisateurs' | (typeof CRITERES)[number] | (typeof NOTES)[number] | (typeof AVIS)[number]
export type ValeurChamp = string | number | null
export type ErreurLigneNotation = { colonne: string; code: 'id_inconnu' | 'doublon' | 'valeur_invalide' | 'note_invalide' }
export type LigneImportNotation = {
  ligne: number
  application: string
  titre: string | null
  changements: { champ: ChampNotationImporte; avant: ValeurChamp; apres: ValeurChamp }[]
  sante: { avant: number | null; apres: number | null }
  adequation: { avant: number | null; apres: number | null }
  erreurs: ErreurLigneNotation[]
}
/** `aAppliquer` : lignes sans erreur qui changent quelque chose (rendu par le serveur, audit m6). */
export type ApercuImportNotation = { lignes: LigneImportNotation[]; inchangees: number; erreurs: number; aAppliquer: number }

type Contexte = { technologies: (app: Application) => Promise<Technologie[]>; evaluations: readonly Objet[]; regles: readonly Regle[]; le: string }

const contexte = async (deps: DepsEcriture): Promise<Contexte> => {
  const cache = new Map<string, Objet | undefined>()
  const lire = async (id: Objet['id']): Promise<Objet | undefined> => {
    if (!cache.has(id)) { const r = await deps.depot.lire(id); cache.set(id, r.ok ? r.valeur : undefined) }
    return cache.get(id)
  }
  const regles = (await deps.depot.lister('regle')).filter((o): o is Regle => o.type === 'regle')
  return { technologies: (app) => technologiesDe(app, lire), evaluations: await deps.depot.lister('evaluation'), regles, le: deps.horloge.aujourdhui() }
}

const proposees = async (app: Application, c: Contexte): Promise<Record<AxeNotation, number | null>> => {
  const e = entreesProposition(app, await c.technologies(app), c.le, evaluationRetenueDe(app, c.evaluations) as Evaluation | null, c.regles)
  return { sante: noteProposee('sante', e).note, adequation: noteProposee('adequation', e).note }
}

/** Note globale d'architecture en place (UX-E19) : la cascade de la conformité si elle est renseignée, sinon l'ancienne note de l'architecte. */
const noteGlobale = (app: Application, regles: readonly Regle[]): number | null =>
  conformiteRenseignee(app.conformite) ? noteGlobaleEffective(app.conformite, regles) : (app.architecture.noteArchitecte?.note ?? null)

const valeurActuelle = (app: Application, champ: ChampNotationImporte, regles: readonly Regle[]): ValeurChamp => {
  switch (champ) {
    case 'criticite': return app.criticite
    case 'utilisateurs': return app.nombreUtilisateurs?.valeur ?? null
    case 'architecture': return noteGlobale(app, regles)
    case 'avis_fonctionnel': return app.avisFonctionnel?.texte ?? null
    case 'avis_technique': return app.avisTechnique?.texte ?? null
    case 'sante': return app.santeTechnique
    case 'adequation': return app.adequationFonctionnelle
    default: return app.criteres[champ]?.valeur ?? null
  }
}

// --- Export ---

export type ResultatExportNotation = { nom: string; contenu: Uint8Array; lignes: number }

/** Export de la notation du parc (N14-1, N14-9) : une ligne par application non décommissionnée, triées par ID ; valeurs seulement. */
export const exporterNotationParc =
  (deps: DepsImportNotation) =>
  async (): Promise<Result<ResultatExportNotation, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterNotationParc')
    if (!acces.ok) return acces
    if (deps.gabarits === undefined) return err(validation('gabarits', 'indisponible'))
    const apps = ((await deps.depot.lister('application')) as Application[]).filter((a) => a.statut !== 'decommissionnee').toSorted((a, b) => a.id.localeCompare(b.id))
    const regles = (await deps.depot.lister('regle')).filter((o): o is Regle => o.type === 'regle')
    const lignes = apps.map((a): Cellule[] => {
      const valeurs: Record<string, Cellule> = {
        id: a.id, titre: textePourTableur(a.titre), criticite: a.criticite, utilisateurs: a.nombreUtilisateurs?.valeur ?? null,
        architecture: noteGlobale(a, regles), sante: a.santeTechnique, adequation: a.adequationFonctionnelle, motif: null,
        avis_fonctionnel: textePourTableur(a.avisFonctionnel?.texte ?? ''), avis_technique: textePourTableur(a.avisTechnique?.texte ?? ''),
        time: a.time, revue: a.revueNotationLe ?? null,
        ...Object.fromEntries(CRITERES.map((c) => [c, a.criteres[c]?.valeur ?? null])),
      }
      return COLONNES_NOTATION.map((c) => valeurs[c] ?? null)
    })
    return ok({ nom: `notation-parc-${deps.horloge.aujourdhui()}.xlsx`, contenu: deps.gabarits.remplir(FEUILLE_NOTATION, lignes, deps.langue ?? 'fr'), lignes: lignes.length })
  }

// --- Lecture et analyse ---

type LigneLue = { ligne: number; valeurs: Readonly<Record<string, Cellule>> }
const vide = (c: Cellule | undefined): boolean => c === null || c === undefined || (typeof c === 'string' && c.trim() === '')

const lireFeuille = (deps: DepsImportNotation, entree: { nom: string; contenu: Uint8Array }): Result<LigneLue[], ErreurCommande> => {
  if (!/\.xlsx$/i.test(entree.nom) || entree.contenu.byteLength === 0) return err({ code: 'import_refuse', raison: 'format' })
  if (entree.contenu.byteLength > (deps.tailleMaxImport ?? TAILLE_MAX_NOTATION)) return err({ code: 'import_refuse', raison: 'taille' })
  if (deps.lecteur === undefined) return err(validation('lecteur', 'indisponible'))
  const classeur = deps.lecteur.lire(entree.contenu)
  if (!classeur.ok) return classeur
  const feuille = classeur.valeur.feuilles.find((f) => f.nom === FEUILLE_NOTATION.nom)
  const entete = (feuille?.lignes[0] ?? []).map((c) => (typeof c === 'string' ? c.trim() : ''))
  if (feuille === undefined || !entete.includes('id')) return err({ code: 'import_refuse', raison: 'structure', feuille: FEUILLE_NOTATION.nom })
  const lignes: LigneLue[] = []
  for (const [i, cells] of feuille.lignes.slice(2).entries()) {
    if (cells.every((c) => vide(c))) continue
    if (lignes.length >= LIGNES_MAX_NOTATION) return err({ code: 'import_refuse', raison: 'taille', feuille: FEUILLE_NOTATION.nom })
    lignes.push({ ligne: i + 3, valeurs: Object.fromEntries(entete.map((cle, j) => [cle, cells[j] ?? null]).filter(([cle]) => cle !== '')) })
  }
  return ok(lignes)
}

/** Valeur lue d'une cellule : `undefined` pour une cellule vide (ne change rien, N14-5), `null` pour une valeur invalide. */
const lireValeur = (champ: ChampNotationImporte, c: Cellule | undefined): ValeurChamp | undefined => {
  if (vide(c)) return undefined
  if ((AVIS as readonly string[]).includes(champ)) return typeof c === 'string' && c.trim().length <= AVIS_MAX ? c.trim() : null
  if (champ in CODES) return typeof c === 'string' && (CODES[champ] as readonly string[]).includes(c.trim()) ? c.trim() : null
  const n = typeof c === 'number' ? c : typeof c === 'string' && /^\d+$/.test(c.trim()) ? Number(c.trim()) : Number.NaN
  if (champ === 'utilisateurs') return NombreUtilisateurs.shape.valeur.safeParse(n).success ? n : null
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n : null
}

type Analyse = { ligne: LigneImportNotation; app: Application | null; appliquee: Application | null }

/**
 * Application de la ligne en mémoire (N14-7) : mêmes mutations que la saisie (`appliquerCriteres`, `appliquerNoteArchitecte`, le
 * commentaire de l'architecte est gardé), puis provenance `importe` sur les valeurs posées ; notes d'axe par `retenueImportee`.
 */
const appliquerLigne = async (app: Application, valeurs: ReadonlyMap<ChampNotationImporte, ValeurChamp>, motif: string | null, par: string, c: Contexte): Promise<Application> => {
  const importe = <T extends { provenance: string } | null>(v: T): T => (v === null ? v : { ...v, provenance: 'importe' })
  let a: Application = app
  const criticite = valeurs.get('criticite')
  if (criticite !== undefined) a = { ...a, criticite: criticite as Application['criticite'] }
  const criteres = Object.fromEntries(CRITERES.flatMap((k) => (valeurs.has(k) ? [[k, valeurs.get(k) as string]] : [])))
  const utilisateurs = valeurs.get('utilisateurs')
  const saisis = appliquerCriteres(a, { criteres, ...(utilisateurs === undefined ? {} : { nombreUtilisateurs: utilisateurs as number }) }, par, c.le)
  // Les valeurs ont été lues contre les listes du gabarit : un refus ici ne peut venir que d'une incohérence, la ligne reste inchangée.
  if (saisis.ok) {
    const lues = saisis.valeur
    a = {
      ...lues,
      criteres: Object.fromEntries(Object.entries(lues.criteres).map(([k, v]) => [k, k in criteres ? importe(v) : v])) as Application['criteres'],
      nombreUtilisateurs: utilisateurs === undefined ? lues.nombreUtilisateurs : importe(lues.nombreUtilisateurs),
    }
  }
  // Note globale d'architecture (UX-E19) : forcée seulement si elle diffère du calcul (D9), provenance `importe`.
  const globale = valeurs.get('architecture')
  if (typeof globale === 'number') {
    const calculee = noteArchitectureCascade(a.conformite, c.regles).calculee
    a = { ...a, conformite: { ...a.conformite, globale: globale === calculee ? null : { note: globale, motif: a.conformite.globale?.motif ?? null, provenance: 'importe', par, le: c.le } } }
  }
  for (const [champ, cle] of [['avis_fonctionnel', 'avisFonctionnel'], ['avis_technique', 'avisTechnique']] as const) {
    const texte = valeurs.get(champ)
    if (typeof texte === 'string') a = { ...a, [cle]: { texte, par, le: c.le } }
  }
  const p = await proposees(a, c)
  for (const axe of ['sante', 'adequation'] as const) {
    const note = valeurs.get(axe)
    if (typeof note !== 'number') continue
    const retenue = retenueImportee(note, p[axe], par, c.le)
    const champs = { ...retenue, motif: retenue.mode === 'forcee' ? motif : null }
    a = axe === 'sante'
      ? { ...a, santeTechnique: note, retenueSante: champs, revueNotationLe: c.le, revueTechniqueLe: c.le }
      : { ...a, adequationFonctionnelle: note, retenueAdequation: champs, revueNotationLe: c.le, revueFonctionnelLe: c.le }
  }
  return a
}

/** Erreurs de la ligne (identifiant inconnu ou en double, valeurs illisibles) et valeurs qui diffèrent de l'application. */
const lireChampsLigne = (l: LigneLue, app: Application | null, doublon: boolean, regles: readonly Regle[]): { erreurs: ErreurLigneNotation[]; valeurs: Map<ChampNotationImporte, ValeurChamp> } => {
  const erreurs: ErreurLigneNotation[] = []
  if (app === null) erreurs.push({ colonne: 'id', code: 'id_inconnu' })
  else if (doublon) erreurs.push({ colonne: 'id', code: 'doublon' })
  const valeurs = new Map<ChampNotationImporte, ValeurChamp>()
  for (const champ of ['criticite', 'utilisateurs', ...CRITERES, ...NOTES, ...AVIS] as const) {
    const v = lireValeur(champ, l.valeurs[champ])
    if (v === undefined) continue
    if (v === null) { erreurs.push({ colonne: champ, code: (NOTES as readonly string[]).includes(champ) ? 'note_invalide' : 'valeur_invalide' }); continue }
    if (app !== null && valeurActuelle(app, champ, regles) !== v) valeurs.set(champ, v)
  }
  return { erreurs, valeurs }
}

const motifDeLigne = (brut: unknown): string | null => (typeof brut === 'string' && brut.trim() !== '' ? brut.trim().slice(0, MOTIF_MAX) : null)

const analyser = async (deps: DepsImportNotation, lues: readonly LigneLue[], par: string, parmi?: readonly Application[]): Promise<Analyse[]> => {
  const c = await contexte(deps)
  const apps = new Map((parmi ?? ((await deps.depot.lister('application')) as Application[])).filter((a) => a.statut !== 'decommissionnee').map((a) => [a.id as string, a]))
  const idDe = (l: LigneLue): string => (typeof l.valeurs.id === 'string' ? l.valeurs.id.trim() : '')
  // Un identifiant présent sur deux lignes : aucune des deux n'est appliquée (laquelle ferait foi est indécidable).
  const occurrences = new Map<string, number>()
  for (const l of lues) occurrences.set(idDe(l), (occurrences.get(idDe(l)) ?? 0) + 1)
  const resultat: Analyse[] = []
  for (const l of lues) {
    const id = idDe(l)
    const app = AppId.safeParse(id).success ? apps.get(id) ?? null : null
    const { erreurs, valeurs } = lireChampsLigne(l, app, (occurrences.get(id) ?? 0) > 1, c.regles)
    const motif = motifDeLigne(l.valeurs.motif)
    const avant = app === null ? { sante: null, adequation: null } : await proposees(app, c)
    const appliquee = app === null || erreurs.length > 0 || valeurs.size === 0 ? null : await appliquerLigne(app, valeurs, motif, par, c)
    const apres = appliquee === null ? avant : await proposees(appliquee, c)
    resultat.push({
      app, appliquee,
      ligne: {
        ligne: l.ligne, application: id, titre: app?.titre ?? null, erreurs,
        changements: app === null ? [] : [...valeurs].map(([champ, apresV]) => ({ champ, avant: valeurActuelle(app, champ, c.regles), apres: apresV })),
        sante: { avant: avant.sante, apres: apres.sante }, adequation: { avant: avant.adequation, apres: apres.adequation },
      },
    })
  }
  return resultat
}

const EntreeImport = z.strictObject({ nom: z.string().max(255), contenu: z.instanceof(Uint8Array), retenus: z.array(z.string().max(20)).max(LIGNES_MAX_NOTATION).optional() })

/** Aperçu (N14-6) : changements, notes proposées avant et après, erreurs par ligne ; compte des lignes inchangées. Rien n'est écrit. */
export const previsualiserImportNotation =
  (deps: DepsImportNotation) =>
  async (entree: { nom: string; contenu: Uint8Array }): Promise<Result<ApercuImportNotation, ErreurCommande>> => {
    const acces = autoriser(deps, 'previsualiserImportNotation')
    if (!acces.ok) return acces
    const lu = EntreeImport.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const lues = lireFeuille(deps, lu.data)
    if (!lues.ok) return lues
    const analyses = await analyser(deps, lues.valeur, acces.valeur.id)
    const utiles = analyses.filter((a) => a.ligne.erreurs.length > 0 || a.ligne.changements.length > 0)
    const erreurs = utiles.filter((a) => a.ligne.erreurs.length > 0).length
    return ok({ lignes: utiles.map((a) => a.ligne), inchangees: analyses.length - utiles.length, erreurs, aAppliquer: utiles.length - erreurs })
  }

export type ResultatImportNotation = { appliquees: number; ecartees: number; applications: string[]; echecs: { application: string; code: string }[] }

/**
 * Application (N14-7) : le classeur est relu et revalidé ; chaque application changée, sans erreur et retenue (toutes par défaut) est écrite
 * une fois, relue sous le verrou, note d'écriture `importerNotation`. Une ligne en erreur n'est pas appliquée ; les autres passent.
 */
export const appliquerImportNotation =
  (deps: DepsImportNotation) =>
  async (entree: { nom: string; contenu: Uint8Array; retenus?: string[] | undefined }): Promise<Result<ResultatImportNotation, ErreurCommande>> => {
    const acces = autoriser(deps, 'appliquerImportNotation')
    if (!acces.ok) return acces
    const par = acces.valeur.id
    const lu = EntreeImport.safeParse(entree)
    if (!lu.success) return err(validation(lu.error.issues[0]?.path.join('.') ?? '', 'valeur_invalide'))
    const lues = lireFeuille(deps, lu.data)
    if (!lues.ok) return lues
    const retenus = lu.data.retenus === undefined ? null : new Set(lu.data.retenus)
    const applications: string[] = []
    const echecs: ResultatImportNotation['echecs'] = []
    let ecartees = 0
    for (const a of await analyser(deps, lues.valeur, par)) {
      if (a.ligne.changements.length === 0 && a.ligne.erreurs.length === 0) continue
      if (a.app === null || a.appliquee === null || (retenus !== null && !retenus.has(a.app.id))) { ecartees += 1; continue }
      const l = lues.valeur.find((x) => x.ligne === a.ligne.ligne)
      const ecrit = await enEcriture(async () => {
        const actuel = await charger(deps.depot, a.app?.id ?? '', 'application')
        if (!actuel.ok) return actuel
        // Relu sous le verrou : l'analyse est rejouée sur la version courante (une saisie concurrente n'est pas écrasée par l'aperçu).
        const [rejouee] = await analyser(deps, l === undefined ? [] : [l], par, [actuel.valeur])
        if (rejouee?.appliquee === null || rejouee === undefined) return ok(null)
        return enregistrer(deps, rejouee.appliquee, par, noteAction('importerNotation', { motif: typeof l?.valeurs.motif === 'string' ? l.valeurs.motif.trim().slice(0, MOTIF_MAX) || null : null }))
      })
      // Un échec d'écriture n'interrompt pas l'import : les applications déjà écrites le restent, celle-ci est rendue en échec.
      if (!ecrit.ok) echecs.push({ application: a.app.id, code: ecrit.erreur.code })
      else if (ecrit.valeur !== null) applications.push(a.app.id)
    }
    return ok({ appliquees: applications.length, ecartees, applications, echecs })
  }
